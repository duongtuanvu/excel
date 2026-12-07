import { TT99_B09_MOVEMENT_GROUPS } from './tt99-b09-movements.ts';
import { TT99_B09_LOAN_CASH_TIES, TT99_B09_SELLING_ADMIN_NET, TT99_B09_SELLING_ADMIN_REF } from './tt99-b09-supplement.ts';
import { plus } from './b09-extra.ts';
import { TT99_B09_EQUITY_TIES, TT99_B09_CAPITAL_REF } from './tt99-b09-equity.ts';
import { TT133_B09_OTHER_ASSET_TIES, TT133_B09_OTHER_ASSET_TOTAL } from './tt133-b09-other-assets.ts';
import { TT99_B09_BIOLOGY_TIES } from './tt99-b09-biology.ts';
import { TT133_B09_MOVEMENT_GROUPS } from './tt133-b09-movements.ts';
import { TT99_B09_INVESTMENT_TIES } from './tt99-b09-investments.ts';
import { TT133_B09_PROPERTY_TIES, TT133_B09_OTHER_PAYABLE } from './tt133-b09-property.ts';
import { TT99_B09_PROPERTY_REF, TT99_B09_PROPERTY_TIES, TT99_B09_OTHER_PAYABLE_TIES } from './tt99-b09-property.ts';
import { TT99_B09_TAX_DIVIDEND_TIES } from './tt99-b09-tax-dividends.ts';
import { TT133_B09_TAX_EQUITY_TIES } from './tt133-b09-tax-equity.ts';
import { TT99_B09_ASSET_TIES } from './tt99-b09-assets.ts';
import { TT99_B09_ACCRUAL_TIES } from './tt99-b09-accruals.ts';
import { TT99_B09_PROVISIONS_REF, TT99_B09_DEFERRED_BALANCE_REF, TT99_B09_TAX_PAYABLE } from './tt99-b09-liabilities.ts';
import { TT133_B09_DEBT_REF, TT133_B09_PROVISIONS_REF } from './tt133-b09-liabilities.ts';
import { TT133_OTHER_BALANCE_TIES } from './tt133-b09-inventory-cip.ts';
import { TT133_FIXED_REFERENCE, TT133_FIXED_TIES } from './tt133-b09-fixed.ts';
import { TT133_B09_TRADE_TIES } from './tt133-b09.ts';
import { TT99_B09, TT99_B09_CASH_REF, TT99_B09_TAX_REF, TT99_B09_INVENTORY_REF, TT99_B09_INVENTORY_GROUPS, TT99_B09_TRADE_TIES, TT99_B09_FIXED_ASSETS } from './tt99-b09.ts';
import { tt58BookRule } from './tt58-ledger-bridge.ts';
import { TT133_B09, TT133_B09_REFERENCE, TT133_B09_CASH_REFERENCE,TT133_B09_FIN_COST_REFERENCE,TT133_B09_MANAGEMENT_COST_REFERENCE } from './tt133-b09.ts';
import type { TT58BookSelection } from './tt58-ledger-bridge.ts';
import { TT99_B01, TT99_B01_STOCK } from './tt99-b01.ts';
import { TT99_B03_DIRECT, TT99_B03_INDIRECT } from './tt99-b03.ts';
import { TT99_B02 } from './tt99-b02.ts';
import { TT133_B03_DIRECT, TT133_B03_INDIRECT } from './tt133-b03.ts';
import { amount, exactTotal, hasValue, missing, moneyText, PERIODS } from './core.ts';
import type { Amount, Form, Issue, LegalReference, Period, ReportData, Term } from './core.ts';
import { TT58_FORMS, tt58Ref } from './tt58.ts';
import { TT133_B02, TT133_B01A } from './tt133.ts';
import { TT133_B01B } from './tt133-b01b.ts';

type Row = { form: string; code: string; period: Period; value: Amount };
type Reader = (form: string, code: string, period: Period) => Amount;

type BalanceRule = { form: string; asset: string; funding: string; reference: LegalReference };
type FormSet = { forms: readonly Form[]; reference: LegalReference; balance?: BalanceRule };

function inspect({forms, reference, balance}: FormSet, data: ReportData, mode: 'compile' | 'validate') {
  const issues: Issue[] = [];
  const rows: Row[] = [];
  for (const form of forms) for (const period of PERIODS) {
    const entries = data[form.id]?.[period];
    const index = new Map(form.indicators.map(definition => [definition.code, definition]));
    const states = new Map<string, Amount>();
    const computing = new Set<string>();
    const read = (code: string): Amount => {
      const cached = states.get(code);
      if (cached) return cached;
      const definition = index.get(code);
      if (!definition) throw new Error('Thiếu định nghĩa mã chỉ tiêu ' + code);
      if (computing.has(code)) throw new Error('Có vòng lặp trong công thức tại mã ' + code);
      computing.add(code);
      let value = missing;
      try {
        const entry = entries && Object.hasOwn(entries, code) ? entries[code] : undefined;
        if (mode === 'compile' && definition.terms) {
          if (entry && entry.status !== 'missing') issues.push({
            status: 'ERROR', id: 'INPUT_FOR_DERIVED', form: form.id, code, period, reference: definition.reference,
            evidence: [], message: 'Chỉ tiêu tổng hợp được tính; không nhận số nhập trực tiếp.',
          });
          value = exactTotal(definition.terms, read);
        } else value = amount(entry);
      } catch (e) {
        issues.push({ status: 'ERROR', id: 'INVALID_VALUE', form: form.id, code, period, reference: definition.reference,
          evidence: [], message: e instanceof Error ? e.message : 'Số liệu không hợp lệ.' });
      } finally { computing.delete(code); }
      states.set(code, value);
      return value;
    };
    for (const code of Object.keys(entries ?? {})) if (!index.has(code)) issues.push({
      status: 'ERROR', id: 'UNKNOWN_INDICATOR', form: form.id, code, period, reference: form.indicators[0].reference,
      evidence: [], message: 'Mã chỉ tiêu không có trong mẫu này.',
    });
    for (const definition of form.indicators) {
      if(definition.currentOnly&&period==='comparison') {
        const datum=entries?.[definition.code];
        const value:Amount={status:'not-applicable',evidence:[]};
        rows.push({form:form.id,code:definition.code,period,value});
        if(datum&&datum.status!=='missing') issues.push({
          status:'ERROR',id:'INVALID_PERIOD_INPUT',form:form.id,code:definition.code,period,reference:definition.reference,
          evidence:[datum.evidence],message:'Chỉ nhận số phát sinh của năm nay tại kỳ hiện tại.',
        });
        continue;
      }
      const value = read(definition.code);
      rows.push({ form: form.id, code: definition.code, period, value });
      const suppliedComponent=definition.optional&&definition.terms?.some(t=>read(t.code).status!=='missing');
      if (!hasValue(value)&&!(definition.optional&&value.status==='missing'&&!(mode==='compile'&&suppliedComponent))) issues.push({
        status: value.status === 'missing' ? 'NOT_VERIFIABLE' : 'REVIEW_REQUIRED',
        id: 'INDICATOR_UNAVAILABLE', form: form.id, code: definition.code, period, reference: definition.reference, evidence: value.evidence,
        message: value.status === 'missing' ? 'Chưa có số liệu hoặc thiếu căn cứ để tính.' : 'Cần xác minh căn cứ không áp dụng; không quy về 0.',
      });
      const sign=definition.sign;
      if (sign && hasValue(value) && (sign==='non-positive' ? value.units>0n : value.units<0n)) issues.push({
        status: 'ERROR', id: 'INVALID_SIGN', form: form.id, code: definition.code, period, reference: definition.reference,
        evidence: value.evidence, actual: moneyText(value.units),
        message: sign==='non-positive'?'Chỉ tiêu phải được trình bày âm hoặc bằng 0.':'Chỉ tiêu cần trị số không âm.',
      });
      if (mode === 'validate' && definition.terms &&
          !(definition.optional && value.status==='missing' && !suppliedComponent)) {
        const formula = definition.terms.map((t, i) => (t.sign < 0 ? ' − ' : i ? ' + ' : '') + t.code).join('');
        let expected: Amount;
        try { expected = exactTotal(definition.terms, read); }
        catch {
          issues.push({ status: 'ERROR', id: 'TOTAL_OVERFLOW', form: form.id, code: definition.code, period,
            reference: definition.reference, formula, evidence: value.evidence, message: 'Kết quả tính vượt giới hạn số.' });
          continue;
        }
        issues.push(compare({ id: 'FORMULA', form: form.id, code: definition.code, period, reference: definition.reference, formula }, value, expected));
      }
    }
  }
  const known = new Set(forms.map(f => f.id));
  for (const id of Object.keys(data)) {
    if (!known.has(id)) issues.push({ status: 'ERROR', id: 'UNKNOWN_FORM', form: id, code: '', period: 'current',
      reference, evidence: [], message: 'Biểu mẫu chưa được hỗ trợ trong bộ kiểm tra này.' });
  }
  const indexed = new Map(rows.map(row => [JSON.stringify([row.form,row.code,row.period]),row.value]));
  const read: Reader = (form, code, period) => indexed.get(JSON.stringify([form,code,period])) ?? missing;
  if (balance) for (const period of PERIODS) issues.push(compare({
    id: 'BALANCE', form: balance.form, code: balance.asset, period, reference: balance.reference, formula: balance.asset + ' = ' + balance.funding,
  }, read(balance.form,balance.asset,period), read(balance.form,balance.funding,period)));
  return { rows, issues };
}

function compare(rule: Pick<Issue, 'id' | 'form' | 'code' | 'period' | 'reference' | 'formula'>, actual: Amount, expected: Amount): Issue {
  const evidence = [...actual.evidence, ...expected.evidence];
  if (!hasValue(actual) || !hasValue(expected)) return {
    ...rule, evidence, status: 'NOT_VERIFIABLE', message: 'Thiếu dữ liệu đối chiếu; không thể kết luận đạt.',
  };
  const diff = actual.units - expected.units;
  return { ...rule, evidence, status: diff === 0n ? 'PASS' : 'ERROR',
    message: diff === 0n ? 'Số liệu khớp phép kiểm tra.' : 'Số liệu lệch phép kiểm tra.',
    actual: moneyText(actual.units), expected: moneyText(expected.units), difference: moneyText(diff) };
}

/** Reconcile two independently reported sets of signed amounts, preserving both sources. */
function reconcileNotes(
  rule:Pick<Issue,'id'|'form'|'code'|'period'|'reference'|'formula'>,
  left:readonly Term[], readLeft:(code:string)=>Amount,
  right:readonly Term[], readRight:(code:string)=>Amount,
):Issue|undefined {
  const sources=[...left.map(t=>readLeft(t.code)),...right.map(t=>readRight(t.code))];
  if(sources.every(value=>value.status==='missing')) return;
  try { return compare(rule,exactTotal(left,readLeft),exactTotal(right,readRight)); }
  catch {
    return {...rule,status:'ERROR',message:'Phép đối chiếu thuyết minh vượt giới hạn số.',
      evidence:sources.flatMap(value=>value.evidence)};
  }
}
const termLabel=(terms:readonly Term[],prefix:string)=>terms.map(({code,sign},i)=>
  (sign<0?(i?' − ':'− '):i?' + ':'')+prefix+'.'+code).join('');

const tt58: FormSet = {forms:TT58_FORMS,reference:tt58Ref('Điều 10.2.1',106),balance:{form:'B01-DNSN',asset:'200',funding:'500',reference:tt58Ref('Điều 10.2.2.1.b3',110)}};
const tt133Income: FormSet = {forms:[TT133_B02],reference:TT133_B02.indicators[0].reference};

const tt133Balance: FormSet = {forms:[TT133_B01A],reference:TT133_B01A.indicators[0].reference,
  balance:{form:'B01a-DNN',asset:'200',funding:'500',reference:TT133_B01A.indicators.at(-1)!.reference}};

export const buildTT133BaseBalance = (sources: ReportData) => inspect(tt133Balance,sources,'compile');
export const validateTT133BaseBalance = (report: ReportData) => ({
  ...inspect(tt133Balance,report,'validate'), coverage:'B01a-DNN-only', ledgerReconciliation:'NOT_VERIFIABLE',
} as const);
export const buildTT58 = (sources: ReportData) => inspect(tt58, sources, 'compile');
export const buildTT133BaseIncome = (sources: ReportData) => inspect(tt133Income,sources,'compile');
export const validateTT133BaseIncome = (report: ReportData) => ({
  ...inspect(tt133Income,report,'validate'), coverage: 'B02-DNN-only', ledgerReconciliation: 'NOT_VERIFIABLE',
} as const);

/** Independent arithmetic pass. Does not attest agreement with any ledger or correctness of the selected regime. */
export function validateTT58(report: ReportData,bookDetails:readonly TT58BookSelection[] = []) {
  const result = inspect(tt58, report, 'validate');
  const checks = bookDetails.map(({code,period,observation})=>{
    const {page,legalSection,formula,form}=tt58BookRule(code);
    return compare({id:'TT58_BOOK_RECONCILIATION',form,code,period,
      reference:tt58Ref(legalSection,page),formula},
      result.rows.find(r=>r.form===form&&r.code===code&&r.period===period)?.value ?? missing,amount(observation));
  });
  return { ...result,issues:[...result.issues,...checks],ledgerReconciliation: 'NOT_VERIFIABLE' } as const;
}

const tt133ClassifiedBalance: FormSet = {forms:[TT133_B01B],reference:TT133_B01B.indicators[0].reference,
  balance:{form:'B01b-DNN',asset:'300',funding:'600',reference:TT133_B01B.indicators.at(-1)!.reference}};
export const validateTT133ClassifiedBalance = (report: ReportData) => ({
  ...inspect(tt133ClassifiedBalance,report,'validate'), coverage:'B01b-DNN-only', ledgerReconciliation:'NOT_VERIFIABLE',
} as const);

const tt133CashFlow: FormSet = {forms:[TT133_B03_DIRECT],reference:TT133_B03_DIRECT.indicators[0].reference};
export type CashMethod133 = 'direct'|'indirect';
const tt133CashForm = (method: CashMethod133) => method === 'indirect' ? TT133_B03_INDIRECT : TT133_B03_DIRECT;
export const validateTT133IndirectCashFlow = (report: ReportData) => ({
  ...inspect({forms:[TT133_B03_INDIRECT],reference:TT133_B03_INDIRECT.indicators[0].reference},report,'validate'),
  coverage:'B03-DNN-indirect-only',ledgerReconciliation:'NOT_VERIFIABLE',
} as const);

export const validateTT133DirectCashFlow = (report: ReportData) => ({
  ...inspect(tt133CashFlow,report,'validate'), coverage:'B03-DNN-direct-only', ledgerReconciliation:'NOT_VERIFIABLE',
} as const);


/** Only compare the current cash-flow period to this year's matching balance-sheet dates.
 *  The opening balance on that sheet is not the opening cash of the comparison year. */
export function validateTT133CashFlowAgainstBalance(data: ReportData, balanceId: 'B01a-DNN' | 'B01b-DNN') {
  const selected = balanceId === 'B01a-DNN' ? tt133Balance : tt133ClassifiedBalance;
  const report = inspect({...selected,forms:[...selected.forms,TT133_B03_DIRECT]},data,'validate');
  return {...report,issues:[...report.issues,...cashBalanceChecks(report.rows,balanceId)],
    coverage:'B01-and-B03-DNN-direct',ledgerReconciliation:'NOT_VERIFIABLE'} as const;
}

function cashBalanceChecks(rows:readonly Row[], balanceId:TT133DraftBalance,method:CashMethod133='direct') {
  const read: Reader = (form,code,period) =>
    rows.find(row=>row.form===form && row.code===code && row.period===period)?.value ?? missing;
  return ([['60','comparison'],['70','current']] as const).map(([code,period]) => compare({
    id:'CASH_BALANCE_RECONCILIATION',form:'B03-DNN',code,period:'current',
    formula:'B03.'+code+' = '+balanceId+'.110 ('+(period==='current'?'cuối năm':'đầu năm')+')',
    reference:tt133CashForm(method).indicators.find(def=>def.code===code)!.reference,
  },read('B03-DNN',code,'current'),read(balanceId,'110',period)));
}


const tt133Notes: FormSet = {forms:[TT133_B02,TT133_B09],reference:TT133_B09_REFERENCE};
function tt133NotesChecks(rows:readonly Row[],balanceId?:TT133DraftBalance):Issue[] {
  const read:Reader=(form,code,period)=>rows.find(r=>r.form===form&&r.code===code&&r.period===period)?.value ?? missing;
  const coverage:Issue = {id:'B09_PARTIAL_SCOPE',form:'B09-DNN',code:'',period:'current',status:'NOT_VERIFIABLE',
    reference:TT133_B09_REFERENCE,evidence:[],message:'Mới bao phủ tiền, công nợ, tồn kho, xây dựng dở dang, tài sản cố định, bất động sản đầu tư, số dư vay, dự phòng, thuế phải nộp, vốn chủ sở hữu, cùng các bảng số liệu đã liệt kê ở mục VI; không kiểm tra được toàn bộ bản thuyết minh.'};
  const checks=[coverage];
  for(const {code,reference} of TT133_B09_MOVEMENT_GROUPS) {
    const current=read('B09-DNN',code,'current'), opening=read('B09-DNN',code,'comparison');
    const increase=read('B09-DNN',code+'.I','current'), decrease=read('B09-DNN',code+'.O','current');
    if(increase.status==='missing'&&decrease.status==='missing') continue;
    const rule={id:'TT133_B09_ROLLFORWARD',form:'B09-DNN',code,period:'current' as const,reference,
      formula:'B09 '+code+' cuối năm = đầu năm + tăng − giảm'};
    const evidence=[...opening.evidence,...increase.evidence,...decrease.evidence];
    const source={opening,increase,decrease};
    try {
      const expected=Object.values(source).some(value=>hasValue(value)&&value.units<0n)?{status:'missing' as const,evidence}:
        exactTotal([{code:'opening',sign:1},{code:'increase',sign:1},{code:'decrease',sign:-1}],
          key=>source[key as keyof typeof source]);
      checks.push(compare(rule,current,expected));
    } catch {
      checks.push({...rule,status:'ERROR',message:'Số biến động vượt giới hạn số.',
        evidence:[...current.evidence,...evidence]});
    }
  }
  for(const period of PERIODS) {
    for(const [noteCode,formCode] of [['VI1.T','01'],['VI2.T','02'],['VI3.T','11'],['VI4.T','21']] as const)
      checks.push(compare({id:'B09_INCOME_RECONCILIATION',form:'B09-DNN',code:noteCode,period,
        reference:TT133_B09.indicators.find(def=>def.code===noteCode)!.reference,formula:'B09 '+noteCode+' = B02.'+formCode,
      },read('B09-DNN',noteCode,period),read('B02-DNN',formCode,period)));
    for(const [code,formula,reference,terms] of [
      ['22','B02.22 = tổng chi phí VI.5 − các khoản ghi giảm',TT133_B09_FIN_COST_REFERENCE,
        [...Array.from({length:6},(_,i):Term=>({code:'VI5.'+(i+1),sign:1})),{code:'VI5.7',sign:-1}]],
      ['24','B02.24 = chi phí quản lý doanh nghiệp + bán hàng − ghi giảm VI.6',TT133_B09_MANAGEMENT_COST_REFERENCE,
        [{code:'VI6.1',sign:1},{code:'VI6.2',sign:1},{code:'VI6.3',sign:-1},{code:'VI6.4',sign:-1}]],
    ] as const) {
      const rule={id:'B09_NET_EXPENSE',form:'B02-DNN',code,period,reference,formula};
      let expected:Amount=missing;
      const rows=terms.map(t=>read('B09-DNN',t.code,period));
      try {
        if(!rows.some((v,i)=>terms[i].sign===-1 && hasValue(v) && v.units<0n))
          expected=exactTotal(terms,k=>read('B09-DNN',k,period));
        else expected={status:'missing',evidence:rows.flatMap(v=>v.evidence)};
      }catch{
        checks.push({...rule,status:'ERROR',message:'Tổng chi phí vượt giới hạn số.',evidence:rows.flatMap(v=>v.evidence)});
        continue;
      }
      checks.push(compare(rule,read('B02-DNN',code,period),expected));
    }
    checks.push(compare({id:'B09_INTEREST_COST',form:'B09-DNN',code:'VI5.1',period,
      reference:TT133_B09_FIN_COST_REFERENCE,formula:'B09 VI.5 Lãi tiền vay tính vào chi phí = B02.23',
    },read('B09-DNN','VI5.1',period),read('B02-DNN','23',period)));
    checks.push(compare({id:'B09_CURRENT_TAX_RECONCILIATION',form:'B09-DNN',code:'VI9.T',period,
      reference:{...TT133_B09_REFERENCE,section:'B09 VI.9 và B02-DNN mã 51 (Công báo 1103+1104 tr.38)'},
      formula:'B09 VI.9 Tổng chi phí thuế TNDN hiện hành = B02.51',
    },read('B09-DNN','VI9.T',period),read('B02-DNN','51',period)));
    if(balanceId) checks.push(compare({id:'B09_CASH_RECONCILIATION',form:'B09-DNN',code:'V1.T',period,
      reference:TT133_B09_CASH_REFERENCE,
      formula:'B09 V.1 Cộng = '+balanceId+'.110 ('+(period==='current'?'cuối năm':'đầu năm')+')',
    },read('B09-DNN','V1.T',period),read(balanceId,'110',period)));
    if(balanceId) for(const {code,heading,name,reference,simple,classified} of TT133_OTHER_BALANCE_TIES) {
      const target=balanceId==='B01a-DNN'?simple:classified;
      const note=read('B09-DNN',code,period);
      const expected=hasValue(note)&&note.units<0n?{status:'missing' as const,evidence:note.evidence}:note;
      checks.push(compare({id:'TT133_B09_GROSS_BALANCE',form:balanceId,code:target,period,reference,
        formula:balanceId+'.'+target+' = B09 '+heading+' · Cộng '+name},
      read(balanceId,target,period),expected));
    }
    if(balanceId) for(const {simple,classified,terms} of TT133_FIXED_TIES) {
      const code=balanceId==='B01a-DNN'?simple:classified;
      const formula=balanceId+'.'+code+' = '+(terms[0].sign<0?'−':'')+'tổng B09 V.5 (hữu hình + vô hình + thuê tài chính)';
      const rule={id:'TT133_B09_FIXED_ASSET',form:balanceId,code,period,reference:TT133_FIXED_REFERENCE,formula};
      const parts=terms.map(term=>read('B09-DNN',term.code,period));
      const evidence=parts.flatMap(part=>part.evidence);
      let expected:Amount;
      try{
        expected=parts.some(part=>hasValue(part)&&part.units<0n)?{status:'missing',evidence}:
          exactTotal(terms,key=>read('B09-DNN',key,period));
      }catch{
        checks.push({...rule,status:'ERROR',message:'Tổng tài sản cố định vượt giới hạn số.',evidence});
        continue;
      }
      checks.push(compare(rule,read(balanceId,code,period),expected));
    }
    if(balanceId) {
      const code='V12.T';
      const provisionCodes=balanceId==='B01a-DNN'?['318']:['417','426'];
      const target=read('B09-DNN',code,period);
      const rule={id:'TT133_B09_PROVISIONS',form:'B09-DNN',code,period,reference:TT133_B09_PROVISIONS_REF,
        formula:'B09 V.12 = '+provisionCodes.map(id=>balanceId+'.'+id).join(' + ')};
      try {
        const expected=exactTotal(provisionCodes.map(id=>({code:id,sign:1})),id=>read(balanceId,id,period));
        checks.push(compare(rule,target,expected));
      } catch(e) {
        checks.push({...rule,status:'ERROR',message:e instanceof Error?e.message:'Tổng dự phòng vượt giới hạn số.',evidence:target.evidence});
      }
      // The B01 aggregates can include redeemable preference shares, which are not V.11 loan principal.
      const loan=read('B09-DNN','V11.T',period);
      const preferred=read('B09-DNN','V11.PREF',period);
      if(loan.status!=='missing'||preferred.status!=='missing') {
        const codes=balanceId==='B01a-DNN'?['316']:['416','425'];
        const result=reconcileNotes({id:'TT133_B09_LOAN_SCOPE',form:'B09-DNN',code:'V11.T',period,reference:TT133_B09_DEBT_REF,
          formula:'B09.V11.T + phần cổ phiếu ưu đãi phân loại là nợ = '+termLabel(plus(codes),balanceId)},
          plus(['V11.T','V11.PREF']),key=> key==='V11.PREF'&&hasValue(preferred)&&preferred.units<0n ?
            {status:'missing',evidence:preferred.evidence}:read('B09-DNN',key,period),plus(codes),key=>read(balanceId,key,period));
        if(result) checks.push(result.status==='NOT_VERIFIABLE'?{...result,
          message:'Cần đủ số dư cùng kỳ và số cổ phiếu ưu đãi thực tế gộp trong chỉ tiêu B01; không tự coi phần đó bằng 0.'}:result);
      }
    }
    if(balanceId) {
      for(const {simple,classified,terms,reference} of TT133_B09_PROPERTY_TIES) {
        const code=balanceId==='B01a-DNN'?simple:classified;
        const actual=read(balanceId,code,period);
        const parts=terms.map(term=>read('B09-DNN',term.code,period));
        if(actual.status==='missing'&&parts.every(part=>part.status==='missing')) continue;
        const rule={id:'TT133_B09_INVESTMENT_PROPERTY',form:balanceId,code,period,reference,
          formula:balanceId+'.'+code+' = '+terms.map(term=>(term.sign<0?'−':'')+'B09 '+term.code).join(' + ')};
        const evidence=parts.flatMap(part=>part.evidence);
        try {
          const expected=parts.some(part=>hasValue(part)&&part.units<0n)?{status:'missing' as const,evidence}:
            exactTotal(terms,key=>read('B09-DNN',key,period));
          checks.push(compare(rule,actual,expected));
        } catch {
          checks.push({...rule,status:'ERROR',message:'Tổng bất động sản đầu tư vượt giới hạn số.',evidence});
        }
      }
      const payable=read('B09-DNN','V9.C',period);
      const {simple,classified,reference}=TT133_B09_OTHER_PAYABLE;
      const codes=balanceId==='B01a-DNN'?simple:classified;
      const evidence=[...payable.evidence,...codes.flatMap(code=>read(balanceId,code,period).evidence)];
      if(payable.status!=='missing'||codes.some(code=>read(balanceId,code,period).status!=='missing')) {
        const rule={id:'TT133_B09_OTHER_PAYABLE',form:'B09-DNN',code:'V9.C',period,reference,
          formula:'B09 V9.C = '+codes.map(code=>balanceId+'.'+code).join(' + ')};
        try {
          checks.push(compare(rule,payable,exactTotal(codes.map(code=>({code,sign:1})),code=>read(balanceId,code,period))));
        } catch {
          checks.push({...rule,status:'ERROR',message:'Tổng phải trả khác vượt giới hạn số.',evidence});
        }
      }
    }
    if(balanceId) {
      const note=(code:string)=>read('B09-DNN',code,period);
      const balance=(code:string)=>read(balanceId,code,period);
      const isSimple=balanceId==='B01a-DNN';
      for(const tie of TT133_B09_OTHER_ASSET_TIES) {
        const terms=isSimple?('simple' in tie?tie.simple:undefined):tie.classified;
        if(!terms) continue;
        const result=reconcileNotes({id:'TT133_B09_OTHER_ASSETS',form:'B09-DNN',code:tie.note,period,
          reference:tie.reference,formula:'B09.'+tie.note+' = '+termLabel(terms,balanceId)},plus([tie.note]),note,terms,balance);
        if(result) checks.push(result);
      }
      const {simple,classified,reference,terms}=TT133_B09_OTHER_ASSET_TOTAL;
      const targets=plus(isSimple?[simple]:classified);
      const result=reconcileNotes({id:'TT133_B09_OTHER_ASSETS',form:'B09-DNN',code:'V8',period,reference,
        formula:termLabel(terms,'B09')+' = '+termLabel(targets,balanceId)},terms,note,targets,balance);
      if(result) checks.push(result);
    }
    if(balanceId) for(const {code,simple,classified,reference} of TT133_B09_TAX_EQUITY_TIES) {
      const codes:readonly string[]=balanceId==='B01a-DNN'?simple:classified;
      const note=read('B09-DNN',code,period);
      const sources=codes.map(id=>read(balanceId,id,period));
      if(note.status==='missing'&&sources.every(value=>value.status==='missing')) continue;
      const rule={id:'TT133_B09_TAX_EQUITY',form:'B09-DNN',code,period,reference,
        formula:'B09 '+code+' = '+codes.map(id=>balanceId+'.'+id).join(' + ')};
      try {
        const expected=exactTotal(codes.map(id=>({code:id,sign:1})),id=>read(balanceId,id,period));
        checks.push(compare(rule,note,expected));
      } catch(e) {
        checks.push({...rule,status:'ERROR',message:e instanceof Error?e.message:'Tổng số dư vượt giới hạn.',
          evidence:[...note.evidence,...sources.flatMap(value=>value.evidence)]});
      }
    }
    if(balanceId) for(const {code,simple,classified,reference} of TT133_B09_TRADE_TIES) {
      const codes:readonly string[]=balanceId==='B01a-DNN'?[simple]:classified;
      const formula='B09 '+code+' = '+codes.map(key=>balanceId+'.'+key).join(' + ');
      const target=read('B09-DNN',code,period);
      let expected:Amount;
      try {expected=exactTotal(codes.map(item=>({code:item,sign:1})),key=>read(balanceId,key,period));}
      catch(e){
        checks.push({id:'B09_TRADE_BALANCE',form:'B09-DNN',code,period,reference,formula,status:'ERROR',
          message:e instanceof Error?e.message:'Tổng công nợ vượt giới hạn số.',evidence:target.evidence});
        continue;
      }
      checks.push(compare({id:'B09_TRADE_BALANCE',form:'B09-DNN',code,period,reference,formula},target,expected));
    }
  }
  return checks;
}

export function validateTT133NotesAgainstIncome(data:ReportData,balanceId?:TT133DraftBalance) {
  const b=balanceId==='B01a-DNN'?tt133Balance:balanceId==='B01b-DNN'?tt133ClassifiedBalance:undefined;
  const result=inspect(b?{...b,forms:[...b.forms,...tt133Notes.forms]}:tt133Notes,data,'validate');
  return {...result,issues:[...result.issues,...tt133NotesChecks(result.rows,balanceId)],coverage:'B09-numeric-excerpts',ledgerReconciliation:'NOT_VERIFIABLE'} as const;
}

export type TT133DraftBalance = 'B01a-DNN' | 'B01b-DNN';
export const tt133DraftForms = (choice: TT133DraftBalance, includeCash = false, method: CashMethod133 = 'direct', includeNotes = false): readonly Form[] =>
  [choice === 'B01a-DNN' ? TT133_B01A : TT133_B01B,TT133_B02,...(includeCash ? [tt133CashForm(method)] : []),...(includeNotes ? [TT133_B09] : [])];

export function buildTT133Draft(data: ReportData, choice: TT133DraftBalance, includeCash = false, method: CashMethod133 = 'direct', includeNotes = false) {
  const selected = choice === 'B01a-DNN' ? tt133Balance : tt133ClassifiedBalance;
  const report = inspect({...selected,forms:tt133DraftForms(choice,includeCash,method,includeNotes)},data,'compile');
  const issues = [...report.issues,...(includeCash ? cashBalanceChecks(report.rows,choice,method) : []),...(includeNotes ? tt133NotesChecks(report.rows,choice) : [])];
  if (includeCash && method === 'indirect') for (const period of PERIODS) {
    const read = (form:string,code:string) => report.rows.find(row=>row.form===form&&row.code===code&&row.period===period)?.value ?? missing;
    issues.push(compare({id:'CASH_PROFIT_RECONCILIATION',form:'B03-DNN',code:'01',period,
      formula:'B03.01 = B02.50',reference:TT133_B03_INDIRECT.indicators[0].reference},read('B03-DNN','01'),read('B02-DNN','50')));
  }
  return {...report,issues};
}

export type TT133FullCheck='B01a+B02+B03+B09'|'B01b+B02+B03+B09'|'B01a+B02+B03g+B09'|'B01b+B02+B03g+B09';
const tt133FullChoices:readonly TT133FullCheck[]=['B01a+B02+B03+B09','B01b+B02+B03+B09','B01a+B02+B03g+B09','B01b+B02+B03g+B09'];
export const isTT133FullCheck=(value:string|undefined):value is TT133FullCheck=>tt133FullChoices.some(x=>x===value);
const tt133FullChoice=(check:TT133FullCheck):readonly [TT133DraftBalance,CashMethod133]=>
  [check.startsWith('B01a')?'B01a-DNN':'B01b-DNN',check.includes('B03g')?'indirect':'direct'];
export const tt133FullForms=(check:TT133FullCheck) => {
  const [balance,method]=tt133FullChoice(check);
  return tt133DraftForms(balance,true,method,true);
};
export function validateTT133FullSet(data:ReportData,check:TT133FullCheck) {
  const [choice,method]=tt133FullChoice(check);
  const balance=choice==='B01a-DNN'?tt133Balance:tt133ClassifiedBalance;
  const result=inspect({...balance,forms:tt133FullForms(check)},data,'validate');
  result.issues.push(...cashBalanceChecks(result.rows,choice,method),...tt133NotesChecks(result.rows,choice));
  if(method==='indirect') for(const period of PERIODS) {
    const read=(form:string,code:string)=>result.rows.find(r=>r.form===form&&r.code===code&&r.period===period)?.value??missing;
    result.issues.push(compare({id:'CASH_PROFIT_RECONCILIATION',form:'B03-DNN',code:'01',period,
      formula:'B03.01 = B02.50',reference:TT133_B03_INDIRECT.indicators[0].reference},read('B03-DNN','01'),read('B02-DNN','50')));
  }
  return result;
}

export const validateTT99BaseIncome = (data: ReportData) => ({
  ...inspect({forms:[TT99_B02],reference:TT99_B02.indicators[0].reference},data,'validate'),
  coverage:'B02-DN-arithmetic-only',ledgerReconciliation:'NOT_VERIFIABLE',
} as const);


const tt99SingleForms = {income:TT99_B02,balance:TT99_B01,'balance-stock':TT99_B01_STOCK,'cash-direct':TT99_B03_DIRECT,'cash-indirect':TT99_B03_INDIRECT} as const;
const tt99OrdinaryIncome:Form={...TT99_B02,indicators:TT99_B02.indicators.filter(item=>!['70','71'].includes(item.code))};
const tt99Bundles = {
  'set-direct':[TT99_B01,tt99OrdinaryIncome,TT99_B03_DIRECT],
  'set-indirect':[TT99_B01,tt99OrdinaryIncome,TT99_B03_INDIRECT],
  'set-direct-stock':[TT99_B01_STOCK,TT99_B02,TT99_B03_DIRECT],
  'set-indirect-stock':[TT99_B01_STOCK,TT99_B02,TT99_B03_INDIRECT],
  'set-notes':[TT99_B01,tt99OrdinaryIncome,TT99_B09],
  'set-notes-stock':[TT99_B01_STOCK,TT99_B02,TT99_B09],
  'set-direct-notes':[TT99_B01,tt99OrdinaryIncome,TT99_B03_DIRECT,TT99_B09],
  'set-indirect-notes':[TT99_B01,tt99OrdinaryIncome,TT99_B03_INDIRECT,TT99_B09],
  'set-direct-notes-stock':[TT99_B01_STOCK,TT99_B02,TT99_B03_DIRECT,TT99_B09],
  'set-indirect-notes-stock':[TT99_B01_STOCK,TT99_B02,TT99_B03_INDIRECT,TT99_B09],
} as const;
export type TT99Check = keyof typeof tt99SingleForms | keyof typeof tt99Bundles;
export function isTT99Check(check:unknown):check is TT99Check {
  return typeof check==='string' && (Object.hasOwn(tt99SingleForms,check)||Object.hasOwn(tt99Bundles,check));
}
export function isTT99Bundle(check:TT99Check|undefined):check is keyof typeof tt99Bundles {
  return !!check && Object.hasOwn(tt99Bundles,check);
}
export const isTT99NotesBundle = (check:TT99Check|undefined) => check?.includes('notes') ?? false;
function tt99NotesChecks(rows:readonly Row[]):Issue[] {
  const read:Reader=(form,code,period)=>rows.find(row=>row.form===form&&row.code===code&&row.period===period)?.value ?? missing;
  const issues:Issue[]=[{id:'TT99_B09_PARTIAL_SCOPE',form:'B09-DN',code:'',period:'current',status:'NOT_VERIFIABLE',
    reference:TT99_B09_CASH_REF,evidence:[],message:'Chỉ kiểm trích mục tiền, đầu tư tài chính, công nợ, tài sản thiếu, xây dựng dở dang, chi phí chờ phân bổ, tồn kho, tài sản cố định, súc vật trưởng thành, bất động sản đầu tư, nợ thuê và quá hạn, chi phí phải trả, dự phòng, doanh thu và thuế; chưa kiểm toàn bộ B09-DN.'}];
  for(const {code,reference} of TT99_B09_MOVEMENT_GROUPS) {
    const balance=(key:string)=>read('B09-DN',code,key==='closing'?'current':'comparison');
    const movement=(key:string)=>{
      if(key==='opening') return balance(key);
      const value=read('B09-DN',code+'.'+key,'current');
      // A wrong-sign entry is already an INVALID_SIGN; do not also mark its total as verified.
      return hasValue(value)&&value.units<0n?{status:'missing' as const,evidence:value.evidence}:value;
    };
    if(['I','O'].every(key=>read('B09-DN',code+'.'+key,'current').status==='missing')) continue;
    const issue=reconcileNotes({id:'TT99_B09_ROLLFORWARD',form:'B09-DN',code,period:'current',reference,
      formula:'B09 '+code+' cuối năm = đầu năm + tăng − giảm'},plus(['closing']),balance,
      [...plus(['opening','I']),{code:'O',sign:-1}],movement);
    if(issue) issues.push(issue);
  }
  for(const period of PERIODS) {
    const periodLabel=period==='current'?'cuối năm':'đầu năm';
    const formulas = [
      ['TT99_B09_CASH','V1.T','B01-DN','110','B09 V.1 Cộng = B01.110 ('+periodLabel+')', TT99_B09_CASH_REF],
      ['TT99_B09_PRETAX','VII11.P','B02-DN','50','B09 VII.11 Lợi nhuận trước thuế = B02.50',TT99_B09.indicators.find(def=>def.code==='VII11.P')!.reference],
      ['TT99_B09_CURRENT_TAX','VII11.C','B02-DN','51','B09 VII.11 Thuế hiện hành = B02.51',TT99_B09_TAX_REF],
      ['TT99_B09_DEFERRED_TAX','VII11.D','B02-DN','52','B09 VII.11 Thuế hoãn lại = B02.52',TT99_B09_TAX_REF],
      ['TT99_B09_DEFERRED_DETAIL','VII11.DT','B09-DN','VII11.D','B09 VII.11 Tổng thuế hoãn lại (**) = dòng thuế hoãn lại',TT99_B09_TAX_REF],
    ] as const;
    for(const [id,code,form,expectCode,formula,reference] of formulas)
      issues.push(compare({id,form:'B09-DN',code,period,reference,formula},read('B09-DN',code,period),read(form,expectCode,period)));
    for(const [noteCode,indicator] of [['VII1.T','01'],['VII2.T','02'],['VII3.T','11'],['VII4.T','21'],['VII5.T','22'],['VII6.T','23'],['VII6.1','24']] as const)
      issues.push(compare({id:'TT99_B09_INCOME',form:'B09-DN',code:noteCode,period,
        reference:TT99_B09.indicators.find(item=>item.code===noteCode)!.reference,formula:'B09 '+noteCode+' = B02.'+indicator,
      },read('B09-DN',noteCode,period),read('B02-DN',indicator,period)));
    for(const {code,indicator,reference} of TT99_B09_TRADE_TIES)
      issues.push(compare({id:'TT99_B09_TRADE_BALANCE',form:'B09-DN',code,period,reference,
        formula:'B09 '+code+' = B01.'+indicator+' ('+periodLabel+')'},
      read('B09-DN',code,period),read('B01-DN',indicator,period)));
    for(const {prefix,balance:[gross,depr,net],reference} of TT99_B09_FIXED_ASSETS) {
      for(const [suffix,b01Code,sign] of [['G',gross,1],['D',depr,-1],['N',net,1]] as const) {
        const code=prefix+'.'+suffix;
        const value=read('B09-DN',code,period);
        const expected=hasValue(value)&&value.units<0n?{status:'missing' as const,evidence:value.evidence}:
          hasValue(value)&&sign<0?{...value,units:-value.units}:value;
        issues.push(compare({id:'TT99_B09_FIXED_ASSET',form:'B01-DN',code:b01Code,period,
          formula:'B01.'+b01Code+' = '+(sign<0?'−':'')+'B09 '+code+' ('+periodLabel+')',reference},
          read('B01-DN',b01Code,period),expected));
      }
    }
    for(const {code,terms} of TT99_B09_PROPERTY_TIES) {
      const actual=read('B01-DN',code,period);
      const parts=terms.map(term=>read('B09-DN',term.code,period));
      if(actual.status==='missing'&&parts.every(part=>part.status==='missing')) continue;
      const formula='B01.'+code+' = '+terms.map((term,i)=>(term.sign===-1?'− ':i?' + ':'')+'B09 '+term.code).join(' ').replace(/ +/g,' ');
      const rule={id:'TT99_B09_INVESTMENT_PROPERTY',form:'B01-DN',code,period,formula,reference:TT99_B09_PROPERTY_REF};
      const evidence=parts.flatMap(part=>part.evidence);
      try {
        const expected=parts.some(part=>hasValue(part)&&part.units<0n)?{status:'missing' as const,evidence}:
          exactTotal(terms,part=>read('B09-DN',part,period));
        issues.push(compare(rule,actual,expected));
      }catch {
        issues.push({...rule,status:'ERROR',message:'Tổng bất động sản đầu tư vượt giới hạn số.',evidence});
      }
    }
    for(const {code,b01,reference,sign} of TT99_B09_INVESTMENT_TIES) {
      const actual=read('B01-DN',b01,period), note=read('B09-DN',code,period);
      if(actual.status==='missing'&&note.status==='missing') continue;
      const expected=hasValue(note)&&note.units<0n?{status:'missing' as const,evidence:note.evidence}:
        hasValue(note)&&sign<0?{...note,units:-note.units}:note;
      issues.push(compare({id:'TT99_B09_INVESTMENTS',form:'B01-DN',code:b01,period,reference,
        formula:'B01.'+b01+' = '+(sign<0?'−':'')+'B09 '+code+' ('+periodLabel+')'},actual,expected));
    }
    for(const {code,b01,reference} of [...TT99_B09_ASSET_TIES,...TT99_B09_OTHER_PAYABLE_TIES,...TT99_B09_BIOLOGY_TIES]) {
      const note=read('B09-DN',code,period), balance=read('B01-DN',b01,period);
      if(note.status==='missing'&&balance.status==='missing') continue;
      issues.push(compare({id:code.startsWith('V21.')?'TT99_B09_OTHER_PAYABLE':'TT99_B09_ASSET_DETAIL',form:'B09-DN',code,period,reference,
        formula:'B09 '+code+' = B01.'+b01},note,balance));
    }
    for(const {code,b01,reference} of TT99_B09_TAX_DIVIDEND_TIES) {
      const note=read('B09-DN',code,period), balance=read('B01-DN',b01,period);
      if(note.status==='missing'&&balance.status==='missing') continue;
      issues.push(compare({id:'TT99_B09_TAX_DIVIDEND',form:'B09-DN',code,period,reference,
        formula:'B09 '+code+' = B01.'+b01},note,balance));
    }
    for(const {code,b01,reference} of TT99_B09_ACCRUAL_TIES) {
      const note=read('B09-DN',code,period), balance=read('B01-DN',b01,period);
      if(note.status==='missing'&&balance.status==='missing') continue;
      issues.push(compare({id:'TT99_B09_ACCRUAL',form:'B09-DN',code,period,reference,
        formula:'B09 '+code+' = B01.'+b01},note,balance));
    }
    for(const [code,b01Code] of [['V25.S','322'],['V25.L','343']] as const) {
      const note=read('B09-DN',code,period);
      if(note.status==='missing'&&read('B01-DN',b01Code,period).status==='missing') continue;
      issues.push(compare({id:'TT99_B09_PROVISIONS',form:'B09-DN',code,period,
        reference:TT99_B09_PROVISIONS_REF,formula:'B09 '+code+' = B01.'+b01Code},note,read('B01-DN',b01Code,period)));
    }
    const taxAsset=read('B09-DN','V26.AT',period);
    const deferredBalanceRef=TT99_B09_DEFERRED_BALANCE_REF;
    const debtParts=TT99_B09_TAX_PAYABLE.map(term=>read('B09-DN',term.code,period));
    const assetOffset=read('B09-DN','V26.AO',period), debtOffset=read('B09-DN','V26.BO',period);
    if(taxAsset.status!=='missing'||debtParts.some(part=>part.status!=='missing')||assetOffset.status!=='missing'||
      ['272','342'].some(code=>read('B01-DN',code,period).status!=='missing')){
      issues.push(compare({id:'TT99_B09_TAX_OFFSET',form:'B09-DN',code:'V26.AO',period,reference:deferredBalanceRef,
        formula:'B09 V26.AO = V26.BO (số bù trừ đã xác nhận, không tự bù trừ)'},assetOffset,debtOffset));
      issues.push(compare({id:'TT99_B09_DEFERRED_BALANCE',form:'B09-DN',code:'V26.AT',period,
        reference:deferredBalanceRef,formula:'B09 V26.AT = B01.272'},taxAsset,read('B01-DN','272',period)));
      const rule={id:'TT99_B09_DEFERRED_BALANCE',form:'B01-DN',code:'342',period,
        reference:deferredBalanceRef,formula:'B01.342 = B09 V26.B1 − V26.BO'};
      const evidence=debtParts.flatMap(part=>part.evidence);
      try {
        const expected=debtParts.some(part=>hasValue(part)&&part.units<0n)?{status:'missing' as const,evidence}:
          exactTotal(TT99_B09_TAX_PAYABLE,code=>read('B09-DN',code,period));
        if(hasValue(expected)&&expected.units<0n)
          issues.push({...rule,status:'ERROR',message:'Số bù trừ lớn hơn thuế hoãn lại phải trả trước bù trừ.',evidence});
        else issues.push(compare(rule,read('B01-DN','342',period),expected));
      }catch{
        issues.push({...rule,status:'ERROR',message:'Phép tính thuế hoãn lại vượt giới hạn số.',evidence});
      }
    }
    const note=(code:string)=>read('B09-DN',code,period);
    const balance=(code:string)=>read('B01-DN',code,period);
    for(const {code,balance:terms,reference} of TT99_B09_EQUITY_TIES) {
      const issue=reconcileNotes({id:'TT99_B09_EQUITY_OTHER',form:'B09-DN',code,period,reference,
        formula:'B09.'+code+' = '+termLabel(terms,'B01-DN')},plus([code]),note,terms,balance);
      if(issue) issues.push(issue);
    }
    if(period==='current') for(const [code,sourcePeriod] of [['V27C.E','current'],['V27C.B','comparison']] as const) {
      const issue=reconcileNotes({id:'TT99_B09_CAPITAL',form:'B09-DN',code,period,reference:TT99_B09_CAPITAL_REF,
        formula:'B09.'+code+' của năm nay = B01-DN.411 '+(sourcePeriod==='current'?'cuối năm':'đầu năm')},
        plus([code]),note,plus(['411']),key=>read('B01-DN',key,sourcePeriod));
      if(issue) issues.push(issue);
    }
    if(rows.some(row=>row.form==='B03-DN')) for(const {code,target,sign,reference} of TT99_B09_LOAN_CASH_TIES) {
      if(note(code).status==='missing') continue;
      const issue=reconcileNotes({id:'TT99_B09_BORROWING_CASH',form:'B09-DN',code,period,reference,
        formula:'B09.'+code+' = '+(sign<0?'− ':'')+'B03-DN.'+target},plus([code]),note,
        [{code:target,sign}],key=>read('B03-DN',key,period));
      if(issue) issues.push(issue);
    }
    const admin=TT99_B09_SELLING_ADMIN_NET;
    if(admin.some(t=>note(t.code).status!=='missing')) {
      const issue=reconcileNotes({id:'TT99_B09_SELLING_ADMIN',form:'B09-DN',code:'VII9.A.T',period,
        reference:TT99_B09_SELLING_ADMIN_REF,formula:termLabel(admin,'B09')+' = B02-DN.25 + B02-DN.26'},
        admin,note,plus(['25','26']),key=>read('B02-DN',key,period));
      if(issue) issues.push(issue);
    }
    const gross:Term[]=TT99_B09_INVENTORY_GROUPS.map((_,i)=>({code:'V7.G'+(i+1),sign:1}));
    const reserve:Term[]=TT99_B09_INVENTORY_GROUPS.map((_,i)=>({code:'V7.D'+(i+1),sign:-1}));
    for(const [b01Code,formula,terms] of [
      ['141','B01.141 = tổng giá gốc tồn kho B09 V.7',gross],
      ['142','B01.142 = − tổng trị số dự phòng tồn kho B09 V.7',reserve],
      ['140','B01.140 = giá gốc − dự phòng tồn kho B09 V.7',[...gross,...reserve]],
    ] as const) {
      const rule={id:'TT99_B09_INVENTORY',form:'B01-DN',code:b01Code,period,formula,reference:TT99_B09_INVENTORY_REF};
      const raw=terms.map(t=>read('B09-DN',t.code,period));
      if(raw.every(v=>v.status==='missing')) continue;
      let expected:Amount=missing;
      try{
        if(!raw.some(v=>hasValue(v)&&v.units<0n)) expected=exactTotal(terms,code=>read('B09-DN',code,period));
        else expected={status:'missing',evidence:raw.flatMap(v=>v.evidence)};
      }catch{
        issues.push({...rule,status:'ERROR',message:'Tổng tồn kho vượt giới hạn số.',evidence:raw.flatMap(v=>v.evidence)});
        continue;
      }
      issues.push(compare(rule,read('B01-DN',b01Code,period),expected));
    }
  }
  return issues;
}
export const tt99CheckForms = (check:TT99Check):readonly Form[] => isTT99Bundle(check) ? tt99Bundles[check] : [tt99SingleForms[check]];
export type TT99DraftChoice = {
  companyType:'ordinary'|'stock'; cashMethod:'direct'|'indirect'; eligibleAndGoingConcern:true; includeNotes?:true;
};
const tt99DraftCheck=(choice:TT99DraftChoice) =>
  (choice.companyType==='stock' ? (choice.cashMethod==='direct'?'set-direct-stock':'set-indirect-stock')
    : choice.cashMethod==='direct'?'set-direct':'set-indirect') as keyof typeof tt99Bundles;
export const tt99DraftForms = (choice:TT99DraftChoice):readonly Form[] =>
  [...tt99CheckForms(tt99DraftCheck(choice)),...(choice.includeNotes?[TT99_B09]:[])];
export function buildTT99Draft(data:ReportData,choice:TT99DraftChoice) {
  const result=assessTT99(data,tt99DraftCheck(choice),'compile',tt99DraftForms(choice));
  if(!choice.includeNotes) result.issues.push({id:'TT99_B09_REQUIRED_FOR_COMPLETE_SET',form:'B09-DN',code:'',
    status:'NOT_VERIFIABLE',period:'current',reference:TT99_B09_CASH_REF,evidence:[],
    message:'Chưa kèm B09-DN; bộ BCTC năm chưa đầy đủ.'});
  return result;
}
export function validateTT99Statement(data:ReportData,check:Exclude<TT99Check,'income'>) {
  return assessTT99(data,check,'validate',tt99CheckForms(check));
}
function assessTT99(data:ReportData,check:Exclude<TT99Check,'income'>,mode:'compile'|'validate',forms:readonly Form[]) {
  const form=forms[0];
  const reference=form.indicators[0].reference;
  const balance=form.id === 'B01-DN'
    ? {form:form.id,asset:'280',funding:'440',reference:{...reference,section:'Phụ lục IV · B01-DN · 280 = 440',page:39}}
    : undefined;
  const result=inspect({forms,reference,balance},data,mode);
  if (forms.some(f=>f.id==='B09-DN')) result.issues.push(...tt99NotesChecks(result.rows));
  if (forms.some(f=>f.id==='B03-DN') && isTT99Bundle(check)) {
    const ref=(section:string,page:number):LegalReference=>({...reference,section:'Công báo 1581+1582 · Phụ lục IV · '+section,page});
    const read:Reader=(form,code,period)=>result.rows.find(row=>row.form===form&&row.code===code&&row.period===period)?.value ?? missing;
    for(const [code,period,page] of [['60','comparison',34],['70','current',35]] as const)
      result.issues.push(compare({id:'TT99_CASH_BALANCE',form:'B03-DN',code,period:'current',
        formula:'B03.'+code+' = B01.110 ('+(period==='current'?'cuối năm':'đầu năm')+')',reference:ref('mục 4.4',page)},
      read('B03-DN',code,'current'),read('B01-DN','110',period)));
    if (check.includes('indirect')) for (const period of PERIODS)
      result.issues.push(compare({id:'TT99_CASH_PROFIT',form:'B03-DN',code:'01',period,formula:'B03.01 = B02.50',
        reference:ref('mục 4.1, phương pháp gián tiếp',16)},read('B03-DN','01',period),read('B02-DN','50',period)));
  }
  return {...result,coverage:check,ledgerReconciliation:'NOT_VERIFIABLE'} as const;
}
