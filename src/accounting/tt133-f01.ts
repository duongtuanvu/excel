import { amount, hasValue, missing, moneyText, exactTotal } from './core.ts';
import type { Amount, EvidenceRef, Issue, LegalReference } from './core.ts';
import { decimalBound } from '../financial-decimal.ts';

export const F01_REFERENCE: LegalReference = {
  document:'133/2016/TT-BTC',section:'Điều 71.1.a, Phụ lục 2 III · F01-DNN',
  page:32,url:'https://congbao.chinhphu.vn/tai-ve-van-ban-so-133-2016-tt-btc-21048-15526?format=pdf#page=31',
};
export const F01_METHOD_REFERENCE:LegalReference = {
  document:'133/2016/TT-BTC',section:'Điều 83.2 · Sổ Cái, số dư đầu/cuối kỳ, phát sinh lũy kế và tổng F01',
  page:70,url:'https://congbao.chinhphu.vn/tai-ve-van-ban-so-133-2016-tt-btc-21048-15524?format=pdf#page=69',
};
export const F01_LIMIT = 512 * 1024;
export const F01_COLUMNS = ['Nợ đầu kỳ','Có đầu kỳ','Nợ phát sinh','Có phát sinh','Nợ cuối kỳ','Có cuối kỳ'] as const;
const HEADER = ['Mã tài khoản','Tên tài khoản','Cộng tổng',...F01_COLUMNS,'Căn cứ'].join('\t');
export const F01_DRAFT_TEMPLATE = HEADER + '\n';
export const F01_TEMPLATE = HEADER + '\nTỔNG\tTổng cộng\t\t\t\t\t\t\t\t\n';
export type F01Row = { code:string; name:string; included:boolean; entries:Amount[]; source:EvidenceRef };

export function checkTT133F01(sourceId:string,tsv:string,scopeConfirmed:boolean,mode:'validate'|'compile'='validate') {
  if (tsv.length > F01_LIMIT || new TextEncoder().encode(tsv).length > F01_LIMIT) throw new Error('Mẫu F01-DNN vượt 512 KiB.');
  const lines = tsv.replace(/^\uFEFF/,'').split(/\r\n|\r|\n/);
  if (lines[0] !== HEADER) throw new Error('Dòng 1: Cần đúng tiêu đề mẫu F01-DNN KySheet.');
  if (lines.length > 4003) throw new Error('Mẫu F01-DNN vượt giới hạn 4.000 dòng tài khoản.');
  const issues:Issue[] = [];
  const rows:F01Row[] = [];
  const codes = new Set<string>();
  let declared:F01Row | undefined;
  let malformed = false;
  function check(id:string,code:string,status:Issue['status'],message:string,evidence:readonly EvidenceRef[],extra?:Partial<Issue>) {
    issues.push({id,code,status,form:'F01-DNN',period:'current',message,evidence,reference:F01_METHOD_REFERENCE,...extra});
  }
  for (let i=1;i<lines.length;i++) {
    if (!lines[i].trim()) continue;
    const cells = lines[i].split('\t').map(v=>v.trim());
    const [code,name,flag,...rest] = cells;
    const source = {sourceId,location:'Dòng '+(i+1)+(cells.length===10 && rest[6] ? ' · '+rest[6] : '')};
    const total = code === 'TỔNG';
    if (cells.length!==10 || (!total && (!/^[0-9][0-9a-zA-Z.\/_-]{0,31}$/.test(code) || !name || !['Có','Không'].includes(flag))) || (total && flag)) {
      malformed = true;
      check('F01_INVALID_ROW',code ?? '', 'ERROR','Dòng không theo mẫu: cần mã, tên, cờ Có/Không và đúng số cột.',[source]);
      continue;
    }
    if (codes.has(code.toUpperCase())) {
      malformed = true;
      check('F01_DUPLICATE_ROW',code,'ERROR','Mã tài khoản hoặc dòng tổng bị trùng; chưa thể cộng cột.',[source]);
      continue;
    }
    codes.add(code.toUpperCase());
    if (mode==='compile' && (total || !rest[6])) {
      malformed=true;
      check('F01_INVALID_SOURCE',code,'ERROR',total
        ? 'Bản lập tự cộng dòng Tổng; không nhập tổng ghi sẵn.'
        : 'Cần nêu dòng Sổ Cái hoặc F01 kỳ trước dùng làm căn cứ.',[source]);
      continue;
    }
    const entries = rest.slice(0,6).map((v,column) => {
      if (!v) return missing;
      try {
        const value = amount(v === 'KPH' ? {status:'no-activity',evidence:source} : {status:'value',text:v,evidence:source});
        if (hasValue(value) && value.units < 0n) throw new Error('Cột Nợ/Có cần trị số không âm.');
        return value;
      } catch (error) {
        check('F01_INVALID_CELL',code,'ERROR',F01_COLUMNS[column]+': '+(error instanceof Error ? error.message : 'Số không hợp lệ.'),[source],{actual:v});
        return missing;
      }
    });
    if (mode==='compile') for (const [column,value] of entries.entries())
      if (!hasValue(value)) check('F01_INCOMPLETE_DRAFT',code,'NOT_VERIFIABLE',
        F01_COLUMNS[column]+': Thiếu số liệu nguồn; không tự điền 0 hoặc phân bổ Nợ/Có.',[source]);
    const row = {code,name,included:flag==='Có',entries,source};
    if (total) declared=row; else rows.push(row);
  }
  function compare(id:string,code:string,formula:string,actual:Amount,expected:Amount) {
    const evidence = [...actual.evidence,...expected.evidence];
    if (!hasValue(actual) || !hasValue(expected))
      return check(id,code,'NOT_VERIFIABLE','Thiếu ô hợp lệ để đối chiếu; không quy ô trống thành 0.',evidence,{formula});
    const difference=actual.units-expected.units;
    check(id,code,difference===0n?'PASS':'ERROR',difference===0n?'Số liệu khớp.':'Số liệu chênh lệch.',
      evidence,{formula,actual:moneyText(actual.units),expected:moneyText(expected.units),difference:moneyText(difference)});
  }
  const calc = (code:string,formula:string,fn:()=>Amount):Amount => {
    try { return fn(); } catch {
      check('F01_LIMIT',code,'ERROR','Kết quả tính vượt giới hạn số.',[],{formula}); return missing;
    }
  };
  const movement = (row:F01Row) => {
    const diff = (indices:number[]) => calc(row.code,'Đối chiếu số dư và phát sinh',()=>{
      const cells = indices.map(i=>row.entries[i]);
      if (!cells.every(hasValue)) return missing;
      const total = cells.reduce((sum,item,i)=>sum+(i%2===0?item.units:-item.units),0n);
      return {status:'value',units:decimalBound(total),evidence:[row.source]};
    });
    compare('F01_ROLL_FORWARD',row.code,'Nợ cuối − Có cuối = Nợ đầu − Có đầu + Nợ phát sinh − Có phát sinh',
      diff([4,5]),diff([0,1,2,3]));
  };
  rows.forEach(movement);
  const participating = rows.filter(r=>r.included);
  if (!scopeConfirmed || malformed || !participating.length) {
    check('F01_AGGREGATE_SCOPE','TỔNG','NOT_VERIFIABLE',
      'Cần xác nhận phạm vi đủ tài khoản, không cộng trùng dòng tổng hợp và chi tiết; sửa lỗi dòng trước khi cộng.',[]);
    return {rows,declared,computed:undefined,issues,ledgerReconciliation:'NOT_VERIFIABLE' as const};
  }
  if (mode==='validate' && !declared) check('F01_TOTAL_ABSENT','TỔNG','NOT_VERIFIABLE','Chưa nhập dòng TỔNG của báo cáo để so sánh.',[]);
  const computed = F01_COLUMNS.map((label,i) => {
    const expected = calc('TỔNG',label,()=>exactTotal(participating.map((_,ix)=>({code:String(ix),sign:1})),
      code=>participating[Number(code)].entries[i]));
    if (declared) compare('F01_COLUMN_TOTAL','TỔNG',label+' ghi trên báo cáo = tổng các dòng được chọn',declared.entries[i],expected);
    return expected;
  });
  for (const i of [0,2,4]) compare('F01_DOUBLE_ENTRY','TỔNG',F01_COLUMNS[i]+' = '+F01_COLUMNS[i+1],computed[i],computed[i+1]);
  return {rows,declared,computed,issues,ledgerReconciliation:'NOT_VERIFIABLE' as const};
}

export type F01Draft = ReturnType<typeof buildTT133F01>;
export function buildTT133F01(sourceId:string,tsv:string) {
  const result=checkTT133F01(sourceId,tsv,true,'compile');
  const scope:Issue={id:'F01_LEDGER_SCOPE',status:'NOT_VERIFIABLE',form:'F01-DNN',code:'',
    period:'current',message:'Lập từ số liệu người dùng chép có căn cứ. KySheet chưa đối chiếu trực tiếp Sổ Cái hoặc F01 kỳ trước.',
    reference:F01_METHOD_REFERENCE,evidence:[]};
  return {rows:result.rows,computed:result.computed,issues:[...result.issues,scope]};
}
