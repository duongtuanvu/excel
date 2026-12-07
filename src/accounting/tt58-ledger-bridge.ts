import { exactTotal, hasValue, moneyText, MONEY_SCALE } from './core.ts';
import type { Amount, EvidenceRef, Observation, Period, ReportData } from './core.ts';
import { decimalBound, parseFixed } from '../financial-decimal.ts';

/** Explicitly mapped evidence adapter. Not a parser for arbitrary books or MISA exports. */
export const TT58_LEDGER_LIMIT = 512 * 1024;
const header = 'Kỳ\tNhóm\tMã dòng sổ\tSố dư tiền hoặc nguyên giá\tHao mòn lũy kế\tCăn cứ';
export const TT58_LEDGER_TEMPLATE = header+'\nCuối năm\tTiền mặt\t\t\t\t\nCuối năm\tTiền gửi không kỳ hạn\t\t\t\t\nCuối năm\tTSCĐ\t\t\t\t\nĐầu năm\tTiền mặt\t\t\t\t\nĐầu năm\tTiền gửi không kỳ hạn\t\t\t\t\nĐầu năm\tTSCĐ\t\t\t\t\n';

export type TT58BookSelection = {period:Period; code:'110'|'140'; observation:Observation};

export function readTT58BookDetails(sourceId:string,tsv:string):TT58BookSelection[] {
  if (tsv.length>TT58_LEDGER_LIMIT || new TextEncoder().encode(tsv).byteLength>TT58_LEDGER_LIMIT)
    throw new Error('Tệp chi tiết sổ TT58 vượt 512 KiB.');
  const lines=tsv.replace(/^\uFEFF/,'').split(/\r\n|\r|\n/);
  if(lines[0]!==header) throw new Error('Dòng 1: Không đúng mẫu chi tiết sổ tiền/TSCĐ TT58.');
  if(lines.length>2002) throw new Error('Chỉ nhận tối đa 2.000 dòng chi tiết sổ TT58.');
  const groupKeys=['Tiền mặt','Tiền gửi không kỳ hạn','TSCĐ'] as const;
  const groups=new Map<string,Amount[]>();
  const refs=new Set<string>();
  for(let i=1;i<lines.length;i++){
    if(!lines[i].trim()) continue;
    const cells=lines[i].split('\t').map(s=>s.trim());
    const [p,g,key,raw,rawWear,note]=cells;
    const period=p==='Cuối năm'?'current':p==='Đầu năm'?'comparison':null;
    const group=groupKeys.find(x=>x===g);
    const label='Dòng '+(i+1)+': ';
    if(cells.length!==6||!period||!group||!key||!raw||!note)
      throw new Error(label+'Cần kỳ, nhóm sổ, mã dòng, số tiền và căn cứ.');
    const rowKey=[period,group==='TSCĐ'?'TSCĐ':'Tiền',key.toUpperCase()].join('/');
    if(refs.has(rowKey)) throw new Error(label+'Trùng mã dòng trong cùng sổ và kỳ.');
    refs.add(rowKey);
    const evidence:EvidenceRef={sourceId,location:'Dòng '+(i+1)+' · '+group+' '+key+' · '+note};
    try{
      const base=parseFixed(raw,MONEY_SCALE);
      if(base<0n) throw new Error('Số dư tiền/nguyên giá không được âm trong mẫu này.');
      if(group!=='TSCĐ' && rawWear) throw new Error('Dòng tiền không có hao mòn.');
      if(group==='TSCĐ'&&!rawWear) throw new Error('Thiếu hao mòn, ghi 0 nếu đã kiểm tra.');
      const wear=group==='TSCĐ'?parseFixed(rawWear,MONEY_SCALE):0n;
      if(wear<0n||wear>base) throw new Error('Hao mòn phải từ 0 đến nguyên giá.');
      const list=groups.get(period+'/'+group)??[];
      list.push({status:'value',units:decimalBound(base-wear),evidence:[evidence]});
      groups.set(period+'/'+group,list);
    }catch(e){throw new Error(label+(e instanceof Error?e.message:'Số liệu chi tiết không hợp lệ.'))}
  }
  const selections:TT58BookSelection[]=[];
  for(const period of ['current','comparison'] as const){
    for(const [code,needed] of [['110',['Tiền mặt','Tiền gửi không kỳ hạn']],['140',['TSCĐ']]] as const){
      const present=needed.map(g=>groups.get(period+'/'+g));
      if(present.every(g=>!g)) continue;
      if(present.some(g=>!g)) throw new Error((period==='current'?'Cuối năm':'Đầu năm')+' · mã '+code+': nhập đủ nhóm, ghi 0 có căn cứ nếu không có số dư.');
      const rows=present.flatMap(g=>g??[]);
      const total=exactTotal(rows.map((_,i)=>({code:String(i),sign:1})),i=>rows[Number(i)]);
      if(!hasValue(total)||!total.evidence[0]) throw new Error('Thiếu căn cứ nguồn chi tiết.');
      selections.push({period,code,observation:{status:'value',text:moneyText(total.units),evidence:total.evidence[0],supporting:total.evidence.slice(1)}});
    }
  }
  if(!selections.length) throw new Error('Chưa có dòng chi tiết sổ tiền hoặc TSCĐ.');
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
