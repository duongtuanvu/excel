import { amount, exactTotal, hasValue, moneyText } from './core.ts';
import type { Amount, Issue, LegalReference, Observation, Period, ReportData } from './core.ts';

const header='Kỳ\tTài khoản\tBên số dư\tKỳ hạn\tMã đối tượng\tSố dư\tCăn cứ';
export const TT99_TRADE_BOOK_TEMPLATE=header+'\n';
export const TT99_TRADE_BOOK_LIMIT=256*1024;
const map={
  '131/Nợ/Ngắn hạn':['131',60], '131/Nợ/Dài hạn':['211',66],
  '131/Có/Ngắn hạn':['312',76], '131/Có/Dài hạn':['332',80],
  '331/Nợ/Ngắn hạn':['132',60], '331/Nợ/Dài hạn':['212',66],
  '331/Có/Ngắn hạn':['311',76], '331/Có/Dài hạn':['331',80],
} as const;
type TradeKey=keyof typeof map;
type Code=typeof map[TradeKey][0];
const ref=(code:Code,page:number):LegalReference=>({document:'99/2025/TT-BTC',
  section:'Phụ lục IV · B01-DN mã '+code+' · Công báo 1579+1580',page,
  url:'https://congbao.chinhphu.vn/tai-ve-van-ban-so-99-2025-tt-btc-46529-59655#page='+(page-1)});
type Group={key:TradeKey; period:Period; values:Amount[]};
export function compareTT99TradeBooks(input:{sourceId:string;tsv:string;scopeConfirmed:true},report:ReportData):Issue[] {
  if(input.scopeConfirmed!==true) throw new Error('Cần xác nhận phạm vi sổ 131/331 trước khi đối chiếu.');
  const {sourceId,tsv}=input;
  if(new TextEncoder().encode(tsv).length>TT99_TRADE_BOOK_LIMIT) throw new Error('Sổ TT99 vượt 256 KiB.');
  const lines=tsv.replace(/^\uFEFF/,'').split(/\r\n|\n|\r/);
  if(lines[0]!==header) throw new Error('Tiêu đề không đúng mẫu chi tiết 131/331 KySheet.');
  if(lines.length>2002) throw new Error('Chi tiết sổ TT99 tối đa 2.000 dòng.');
  const groups=new Map<string,Group>(), seen=new Set<string>();
  for(let i=1;i<lines.length;i++){
    if(!lines[i].trim()) continue;
    const cols=lines[i].split('\t').map(x=>x.trim());
    const [date,acc,side,term,counterparty,balance,from]=cols;
    const period=date==='Cuối năm'?'current':date==='Đầu năm'?'comparison':undefined;
    const key=[acc,side,term].join('/') as TradeKey;
    const loc='Dòng '+(i+1);
    if(cols.length!==7||!period||!Object.hasOwn(map,key)||!counterparty||!balance||!from)
      throw new Error(loc+': cần kỳ đầu/cuối năm, TK 131/331, bên số dư, kỳ hạn đã phân loại, mã đối tượng, số dư và căn cứ.');
    const groupId=period+'/'+key;
    const unique=groupId+'/'+counterparty.normalize('NFC').toLocaleUpperCase('vi');
    if(seen.has(unique)) throw new Error(loc+': trùng đối tượng trong cùng kỳ, tài khoản, bên số dư và kỳ hạn.');
    seen.add(unique);
    const evidence={sourceId,location:loc+' · '+from};
    const observation:Observation=balance==='KPH'?{status:'no-activity',evidence}:{status:'value',text:balance,evidence};
    let value:Amount;
    try {value=amount(observation);}
    catch(e){throw new Error(loc+': '+(e instanceof Error?e.message:'số dư không hợp lệ.'));}
    if(!hasValue(value)||value.units<0n) throw new Error(loc+': số dư nhập theo trị số không âm; tách bên Nợ/Có.');
    const existing=groups.get(groupId)??{key,period,values:[]};
    existing.values.push(value); groups.set(groupId,existing);
  }
  if(!groups.size) throw new Error('Không có số dư 131/331 để đối chiếu.');
  const issues:Issue[]=[];
  for(const {key,period,values} of groups.values()){
    const [code,page]=map[key];
    const base={id:'TT99_TRADE_LEDGER',form:'B01-DN',code,period,reference:ref(code,page),
      formula:'B01.'+code+' = cộng số dư '+key+' theo đối tượng'};
    let expected:Amount, actual:Amount;
    try {
      expected=exactTotal(values.map((_,i)=>({code:String(i),sign:1})),code=>values[+code]);
      actual=amount(report['B01-DN']?.[period]?.[code]);
    } catch(e) {
      issues.push({...base,status:'ERROR',message:e instanceof Error?e.message:'Không tính được tổng.',
        evidence:values.flatMap(v=>v.evidence)});
      continue;
    }
    const evidence=[...actual.evidence,...expected.evidence];
    if(!hasValue(actual)||!hasValue(expected)){
      issues.push({...base,status:'NOT_VERIFIABLE',message:'Thiếu số đã trình bày trên B01 hoặc số sổ để đối chiếu.',evidence});
      continue;
    }
    const diff=actual.units-expected.units;
    issues.push({...base,status:diff===0n?'PASS':'ERROR',message:diff===0n?'Số báo cáo khớp số dư chi tiết trong phạm vi đã xác nhận.':'Số báo cáo lệch số dư chi tiết đã nạp.',
      actual:moneyText(actual.units),expected:moneyText(expected.units),difference:moneyText(diff),evidence});
  }
  return issues;
}
