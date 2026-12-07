import { exactTotal, hasValue, moneyText, MONEY_SCALE } from './core.ts';
import type { Amount, EvidenceRef, Observation, Period, ReportData } from './core.ts';
import { decimalBound, parseFixed } from '../financial-decimal.ts';

/** Explicitly mapped evidence adapter. Not a parser for arbitrary books or MISA exports. */
export const TT58_LEDGER_LIMIT = 512 * 1024;
const legacyHeader = 'Kỳ\tNhóm\tMã dòng sổ\tSố dư tiền hoặc nguyên giá\tHao mòn lũy kế\tCăn cứ';
const header = 'Kỳ\tNhóm\tMã dòng sổ\tSố dư hoặc nguyên giá\tHao mòn lũy kế\tCăn cứ';
const definitions = {
  '110':{groups:['Tiền mặt','Tiền gửi không kỳ hạn'],section:'b1',page:108,formula:'Tiền = tiền mặt + tiền gửi không kỳ hạn'},
  '120':{groups:['Nợ phải thu'],section:'b1',page:108,formula:'Nợ phải thu = tổng số dư chi tiết đã phân loại phải thu'},
  '130':{groups:['Hàng tồn kho'],section:'b1',page:108,formula:'Hàng tồn kho = tổng giá trị tồn kho cuối kỳ theo sổ chi tiết'},
  '140':{groups:['TSCĐ'],section:'b1',page:108,formula:'TSCĐ = nguyên giá − hao mòn lũy kế'},
  '310':{groups:['Nợ phải trả'],section:'b2',page:109,formula:'Nợ phải trả = tổng số dư chi tiết phải trả, không gồm nghĩa vụ thuế'},
  '320':{groups:['Thuế còn phải nộp'],section:'b2',page:109,formula:'Thuế còn phải nộp = tổng số dư chi tiết nghĩa vụ còn phải nộp'},
  '150':{groups:['Tài sản khác'],section:'b1',page:108,formula:'Tài sản khác = tổng số dư ngoài các nhóm 110–140'},
  '410':{groups:['Vốn đã góp'],section:'b3',page:109,formula:'Vốn đầu tư của chủ sở hữu = tổng vốn đã thực góp theo sổ chi tiết'},
  '420':{groups:['Lãi hoặc lỗ chưa phân phối'],section:'b3',page:109,formula:'Lợi nhuận chưa phân phối = số dư sau thuế đã xác định theo sổ vốn'},
  '430':{groups:['Các quỹ thuộc vốn chủ'],section:'b3',page:109,formula:'Các quỹ thuộc vốn chủ = tổng số dư quỹ theo sổ vốn'},
  '01':{groups:['Doanh thu và thu nhập trước giảm trừ','Giảm trừ doanh thu'],section:'b1',page:110,
    formula:'Doanh thu và thu nhập thuần = tổng trước giảm trừ − tổng giảm trừ'},
  '02':{groups:['Các khoản chi phí trong kỳ'],section:'b2',page:111,formula:'Các khoản chi phí = tổng chi phí trong kỳ theo sổ (không bao gồm chi phí thuế TNDN)'},
  '10':{groups:['Chi phí thuế TNDN trong kỳ'],section:'b4',page:111,formula:'Chi phí thuế TNDN = thuế TNDN phải nộp trong năm theo sổ doanh thu, chi phí'},

} as const;
type BookCode = keyof typeof definitions;
const isIncomeBook=(code:BookCode) => code === '01' || code === '02' || code === '10';
export const tt58BookRule = (code:BookCode) => ({
  ...definitions[code],form:isIncomeBook(code)?'B02-DNSN':'B01-DNSN',
  legalSection:'Điều 10.2.2.'+(isIncomeBook(code)?'2.':'1.')+definitions[code].section,
});
const entries=Object.entries(definitions) as [BookCode,(typeof definitions)[BookCode]][];
const groupKeys=new Map<string,BookCode>(entries.flatMap(([code,{groups}])=>groups.map(g=>[g,code])));
export const TT58_LEDGER_TEMPLATE = [header,...['Cuối năm','Đầu năm','Năm nay','Năm trước'].flatMap(period=>
  [...groupKeys].filter(([,code])=>period.startsWith('Năm')===isIncomeBook(code))
    .map(([group])=>[period,group,'','','',''].join('\t')))].join('\n')+'\n';

export type TT58BookSelection = {period:Period; code:BookCode; observation:Observation};

export function readTT58BookDetails(sourceId:string,tsv:string):TT58BookSelection[] {
  if (tsv.length>TT58_LEDGER_LIMIT || new TextEncoder().encode(tsv).byteLength>TT58_LEDGER_LIMIT)
    throw new Error('Tệp chi tiết sổ TT58 vượt 512 KiB.');
  const lines=tsv.replace(/^\uFEFF/,'').split(/\r\n|\r|\n/);
  if(lines[0]!==header && lines[0]!==legacyHeader) throw new Error('Dòng 1: Không đúng mẫu chi tiết sổ TT58.');
  if(lines.length>2002) throw new Error('Chỉ nhận tối đa 2.000 dòng chi tiết sổ TT58.');
  const groups=new Map<string,Amount[]>();
  const refs=new Set<string>();
  for(let i=1;i<lines.length;i++){
    if(!lines[i].trim()) continue;
    const cells=lines[i].split('\t').map(s=>s.trim());
    const [p,g,key,raw,rawWear,note]=cells;
    const code=groupKeys.get(g);
    const period=code && isIncomeBook(code) ? (p==='Năm nay'?'current':p==='Năm trước'?'comparison':null)
      : (p==='Cuối năm'?'current':p==='Đầu năm'?'comparison':null);
    if (cells.length===6 && period && code && !key && !raw && !rawWear && !note) continue;
    const label='Dòng '+(i+1)+': ';
    if(cells.length!==6||!period||!code||!key||!raw||!note)
      throw new Error(label+'Cần kỳ, nhóm sổ, mã dòng, số tiền và căn cứ.');
    const rowKey=JSON.stringify([code && isIncomeBook(code) ? 'flows' : 'balances',period,key.normalize('NFC').toUpperCase()]);
    if(refs.has(rowKey)) throw new Error(label+'Trùng mã dòng trong cùng kỳ; dùng mã chỉ định một dòng và cột sổ.');
    refs.add(rowKey);
    const evidence:EvidenceRef={sourceId,location:'Dòng '+(i+1)+' · '+p+' · '+g+' '+key+' · '+note};
    try{
      const base=parseFixed(raw,MONEY_SCALE);
      if(base<0n && !['420','02'].includes(code))
        throw new Error('Số dư/nguyên giá hoặc trị số của nhóm này không được âm; không đảo dấu tự động.');
      if(code!=='140' && rawWear) throw new Error('Chỉ nhóm TSCĐ có hao mòn.');
      if(code==='140'&&!rawWear) throw new Error('Thiếu hao mòn, ghi 0 nếu đã kiểm tra.');
      const wear=code==='140'?parseFixed(rawWear,MONEY_SCALE):0n;
      if(code==='140' && (wear<0n||wear>base)) throw new Error('Hao mòn phải từ 0 đến nguyên giá.');
      const list=groups.get(period+'/'+g)??[];
      list.push({status:'value',units:decimalBound(g==='Giảm trừ doanh thu'?-base:base-wear),evidence:[evidence]});
      groups.set(period+'/'+g,list);
    }catch(e){throw new Error(label+(e instanceof Error?e.message:'Số liệu chi tiết không hợp lệ.'))}
  }
  const selections:TT58BookSelection[]=[];
  for(const period of ['current','comparison'] as const){
    for(const [code,{groups:needed}] of entries){
      const present=needed.map(g=>groups.get(period+'/'+g));
      if(present.every(g=>!g)) continue;
      if(present.some(g=>!g)) throw new Error(code+' · '+(period==='current'?'Hiện tại':'So sánh')+': nhập đủ nhóm, ghi 0 có căn cứ nếu không có số dư hoặc phát sinh.');
      const rows=present.flatMap(g=>g??[]);
      const total=exactTotal(rows.map((_,i)=>({code:String(i),sign:1})),i=>rows[Number(i)]);
      if(!hasValue(total)||!total.evidence[0]) throw new Error('Thiếu căn cứ nguồn chi tiết.');
      selections.push({period,code,observation:{status:'value',text:moneyText(total.units),evidence:total.evidence[0],supporting:total.evidence.slice(1)}});
    }
  }
  if(!selections.length) throw new Error('Chưa có dòng chi tiết sổ TT58.');
  return selections;
}

export function mergeTT58BookDetails(data:ReportData,details:readonly TT58BookSelection[]):ReportData {
  const result={...data};
  for(const {code,period,observation} of details){
    const {form:id}=tt58BookRule(code);
    const form={...result[id]};
    const prior=form[period]?.[code];
    if(prior && prior.status!=='missing') throw new Error(id+' mã '+code+' đã nhập cả chỉ tiêu tổng hợp và chi tiết sổ; không cộng trùng.');
    result[id]={...form,[period]:{...form[period],[code]:observation}};
  }
  return result;
}
