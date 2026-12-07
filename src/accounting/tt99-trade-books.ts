import { amount, exactTotal, hasValue, moneyText, PERIODS } from './core.ts';
import type { Amount, Issue, LegalReference, Observation, Period, ReportData } from './core.ts';

const header='Kỳ\tTài khoản\tBên số dư\tKỳ hạn\tMã đối tượng\tSố dư\tCăn cứ';
export const TT99_TRADE_BOOK_TEMPLATE=header+'\n';
export const TT99_TRADE_BOOK_LIMIT=256*1024;
const map={
  '131/Nợ/Ngắn hạn':['131',60], '131/Nợ/Dài hạn':['211',66],
  '131/Có/Ngắn hạn':['312',76], '131/Có/Dài hạn':['332',80],
  '331/Nợ/Ngắn hạn':['132',60], '331/Nợ/Dài hạn':['212',66],
  '331/Có/Ngắn hạn':['311',76], '331/Có/Dài hạn':['331',80],
  '352/Có/Ngắn hạn':['322',78], '352/Có/Dài hạn':['343',83],
} as const;
type TradeKey=keyof typeof map;
type Code=typeof map[TradeKey][0];
const ref=(code:Code,page:number):LegalReference=>({document:'99/2025/TT-BTC',
  section:'Phụ lục IV · B01-DN mã '+code+' · Công báo 1579+1580',page,
  url:'https://congbao.chinhphu.vn/tai-ve-van-ban-so-99-2025-tt-btc-46529-59655#page='+(page-1)});
type Group={key:TradeKey; period:Period; values:Amount[]};
export type TradeBookForm='B01-DN'|'B01a-DNN'|'B01b-DNN';
export type TradeBookInput={sourceId:string;tsv:string;scopeConfirmed:true};
const tt133Simple={'131/Nợ':'131','131/Có':'312','331/Nợ':'132','331/Có':'311','352/Có':'318'} as const;
const tt133Classified:Record<TradeKey,string>={
  '131/Nợ/Ngắn hạn':'131','131/Nợ/Dài hạn':'211','131/Có/Ngắn hạn':'412','131/Có/Dài hạn':'422',
  '331/Nợ/Ngắn hạn':'132','331/Nợ/Dài hạn':'212','331/Có/Ngắn hạn':'411','331/Có/Dài hạn':'421',
  '352/Có/Ngắn hạn':'417','352/Có/Dài hạn':'426',
};
export function compareTradeBooks(input:TradeBookInput,report:ReportData,form:TradeBookForm):Issue[] {
  if(input.scopeConfirmed!==true) throw new Error('Cần xác nhận phạm vi sổ 131/331/352 trước khi đối chiếu.');
  const {sourceId,tsv}=input;
  if(new TextEncoder().encode(tsv).length>TT99_TRADE_BOOK_LIMIT) throw new Error('Sổ 131/331/352 vượt 256 KiB.');
  const lines=tsv.replace(/^\uFEFF/,'').split(/\r\n|\n|\r/);
  if(lines[0]!==header) throw new Error('Tiêu đề không đúng mẫu chi tiết 131/331/352 KySheet.');
  if(lines.length>2002) throw new Error('Chi tiết sổ 131/331/352 tối đa 2.000 dòng.');
  const groups=new Map<string,Group>(), seen=new Set<string>();
  for(let i=1;i<lines.length;i++){
    if(!lines[i].trim()) continue;
    const cols=lines[i].split('\t').map(x=>x.trim());
    const [date,acc,side,term,counterparty,balance,from]=cols;
    const period=date==='Cuối năm'?'current':date==='Đầu năm'?'comparison':undefined;
    const key=[acc,side,term].join('/') as TradeKey;
    const loc='Dòng '+(i+1);
    if(cols.length!==7||!period||!Object.hasOwn(map,key)||!counterparty||!balance||!from)
      throw new Error(loc+': cần kỳ đầu/cuối năm, TK 131/331 hoặc TK 352 bên Có, kỳ hạn đã phân loại, mã đối tượng, số dư và căn cứ.');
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
  const handled=new Set<string>();
  const totalBySide=form==='B01a-DNN';
  const familyOf=(key:TradeKey)=>key.slice(0,key.lastIndexOf('/')) as keyof typeof tt133Simple;
  const codeFor=(key:TradeKey)=>form==='B01-DN'?map[key][0]:totalBySide?tt133Simple[familyOf(key)]:tt133Classified[key];
  const candidates:{key:TradeKey;period:Period}[]=[...groups.values()];
  const provisionScope=[...groups.values()].some(group=>group.key.startsWith('352/'));
  const tradeScope=[...groups.values()].some(group=>!group.key.startsWith('352/'));
  for(const period of PERIODS) for(const key of Object.keys(map) as TradeKey[]) {
    if(key.startsWith('352/')?!provisionScope:!tradeScope) continue;
    const observed=report[form]?.[period]?.[codeFor(key)];
    if(observed&&observed.status!=='missing') candidates.push({key,period});
  }
  for(const {key,period} of candidates){
    const [normal,page]=map[key];
    const family=familyOf(key);
    const code=codeFor(key);
    const unique=period+'/'+code;
    if(handled.has(unique)) continue;
    handled.add(unique);
    const short=groups.get(period+'/'+family+'/Ngắn hạn');
    const long=groups.get(period+'/'+family+'/Dài hạn');
    const specific=groups.get(period+'/'+key);
    const values=totalBySide?[...(short?.values??[]),...(long?.values??[])]:specific?.values??[];
    const provision=key.startsWith('352/');
    const provisionPage=totalBySide?20:code==='417'?30:32;
    const reference=form==='B01-DN'?ref(normal,page):provision?{
      document:'133/2016/TT-BTC',section:'Phụ lục 2 · '+form+' mã '+code+' · TK 352',page:provisionPage,
      url:'https://congbao.chinhphu.vn/tai-ve-van-ban-so-133-2016-tt-btc-21048-15524?format=pdf#page='+(provisionPage-1),
    }:{document:'133/2016/TT-BTC',
      section:'Điều 81, mẫu '+form+', mã '+code,
      url:'https://congbao.chinhphu.vn/van-ban/thong-tu-so-133-2016-tt-btc-21048.htm'};
    const base={id:provision?'B01_PROVISION_LEDGER':form==='B01-DN'?'TT99_TRADE_LEDGER':'TT133_TRADE_LEDGER',form,code,period,reference,
      formula:(form==='B01-DN'?'B01':form)+'.'+code+' = cộng số dư '+(totalBySide?family+' cả ngắn và dài hạn':key)+(provision?' theo mã nghĩa vụ':' theo đối tượng')};
    let expected:Amount, actual:Amount;
    try {
      actual=amount(report[form]?.[period]?.[code]);
      if(totalBySide ? !short||!long : !specific){
        issues.push({...base,status:'NOT_VERIFIABLE',
          message:totalBySide
            ?'B01a gộp hai kỳ hạn. Cần nạp cả ngắn hạn và dài hạn; nếu một nhóm không có số dư, ghi rõ KPH hoặc 0 có căn cứ.'
            :'Chưa có nhóm sổ tương ứng với số B01; không coi phần chưa nạp là 0 hoặc KPH.',
          evidence:[...actual.evidence,...values.flatMap(v=>v.evidence)]});
        continue;
      }
      expected=exactTotal(values.map((_,i)=>({code:String(i),sign:1})),code=>values[+code]);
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

export const compareTT99TradeBooks=(input:TradeBookInput,report:ReportData)=>compareTradeBooks(input,report,'B01-DN');
