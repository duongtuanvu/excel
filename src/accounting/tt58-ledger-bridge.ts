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
  '410':{groups:['Vốn đã góp'],section:'b3',page:109,formula:'Vốn đầu tư của chủ sở hữu = tổng vốn đã thực góp theo sổ chi tiết'},
} as const;
type BookCode = keyof typeof definitions;
export const tt58BookRule = (code:BookCode) => definitions[code];
const entries=Object.entries(definitions) as [BookCode,(typeof definitions)[BookCode]][];
const groupKeys=new Map<string,BookCode>(entries.flatMap(([code,{groups}])=>groups.map(g=>[g,code])));
export const TT58_LEDGER_TEMPLATE = [header,...['Cuối năm','Đầu năm'].flatMap(period=>
  [...groupKeys.keys()].map(group=>[period,group,'','','',''].join('\t')))].join('\n')+'\n';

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
    const period=p==='Cuối năm'?'current':p==='Đầu năm'?'comparison':null;
    const code=groupKeys.get(g);
    if (cells.length===6 && period && code && !key && !raw && !rawWear && !note) continue;
    const label='Dòng '+(i+1)+': ';
    if(cells.length!==6||!period||!code||!key||!raw||!note)
      throw new Error(label+'Cần kỳ, nhóm sổ, mã dòng, số tiền và căn cứ.');
    const rowKey=JSON.stringify([period,key.normalize('NFC').toUpperCase()]);
    if(refs.has(rowKey)) throw new Error(label+'Trùng mã dòng trong cùng kỳ; dùng mã chỉ định một dòng và cột sổ.');
    refs.add(rowKey);
    const evidence:EvidenceRef={sourceId,location:'Dòng '+(i+1)+' · '+g+' '+key+' · '+note};
    try{
      const base=parseFixed(raw,MONEY_SCALE);
      if(base<0n) throw new Error('Số dư/nguyên giá không được âm trong mẫu này.');
      if(code!=='140' && rawWear) throw new Error('Chỉ nhóm TSCĐ có hao mòn.');
      if(code==='140'&&!rawWear) throw new Error('Thiếu hao mòn, ghi 0 nếu đã kiểm tra.');
      const wear=code==='140'?parseFixed(rawWear,MONEY_SCALE):0n;
      if(wear<0n||wear>base) throw new Error('Hao mòn phải từ 0 đến nguyên giá.');
      const list=groups.get(period+'/'+g)??[];
      list.push({status:'value',units:decimalBound(base-wear),evidence:[evidence]});
      groups.set(period+'/'+g,list);
    }catch(e){throw new Error(label+(e instanceof Error?e.message:'Số liệu chi tiết không hợp lệ.'))}
  }
  const selections:TT58BookSelection[]=[];
  for(const period of ['current','comparison'] as const){
    for(const [code,{groups:needed}] of entries){
      const present=needed.map(g=>groups.get(period+'/'+g));
      if(present.every(g=>!g)) continue;
      if(present.some(g=>!g)) throw new Error((period==='current'?'Cuối năm':'Đầu năm')+' · mã '+code+': nhập đủ nhóm, ghi 0 có căn cứ nếu không có số dư.');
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
  const form={...data['B01-DNSN']};
  for(const {code,period,observation} of details){
    const prior=form[period]?.[code];
    if(prior && prior.status!=='missing') throw new Error('Mã '+code+' đã nhập cả chỉ tiêu tổng hợp và chi tiết sổ; không cộng trùng.');
    form[period]={...form[period],[code]:observation};
  }
  return {...data,'B01-DNSN':form};
}
