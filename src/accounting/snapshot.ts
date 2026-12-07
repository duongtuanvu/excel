import { reviewB09Narratives } from './b09-narrative.ts';
import type { B09Narratives } from './b09-narrative.ts';
import { compareTradeBooks } from './tt99-trade-books.ts';
import { financialTrendWarnings } from './anomalies.ts';
import { reconcilePriorBalance } from './prior-balance.ts';
import type { PriorBalance } from './prior-balance.ts';
import { buildTT133F01 } from './tt133-f01.ts';
import { mergeTT58BookDetails } from './tt58-ledger-bridge.ts';
import type { TT58BookSelection } from './tt58-ledger-bridge.ts';
import type { ReportData } from './core.ts';
import { isTT99Check, isTT99Bundle, tt133DraftForms, buildTT133Draft, validateTT99BaseIncome, validateTT99Statement, buildTT58, validateTT58, validateTT133BaseIncome, validateTT133BaseBalance, validateTT133ClassifiedBalance, validateTT133DirectCashFlow, validateTT133IndirectCashFlow, validateTT133CashFlowAgainstBalance, validateTT133NotesAgainstIncome, buildTT99Draft,tt99DraftForms, isTT133FullCheck, validateTT133FullSet, tt99CheckForms } from './report.ts';
import { REGIMES, periodStartAllowed, tt58Obligation } from './regimes.ts';
import type { Regime, TT58Context } from './regimes.ts';
import type { TT133DraftBalance, CashMethod133, TT99Check, TT99DraftChoice,TT133FullCheck } from './report.ts';
import { TT58_FORMS } from './tt58.ts';

export type TT58ReportMetadata = {
  company: string;
  address: string;
  start: string;
  end: string;
  unit: 'VND';
  taxId?: string;
  preparer?: string;
  chiefAccountant?: string;
  legalRepresentative?: string;
};
export type TT58SnapshotInput = {
  metadata: TT58ReportMetadata;
  context?: TT58Context;
  mode: 'compile' | 'validate';
  validationRegime?: 'TT133' | 'TT99';
  tt133Draft?: { balance: TT133DraftBalance; eligibleAndGoingConcern: true; includeCash?: true; cashMethod?: CashMethod133; includeNotes?: true };
  tt99Check?: TT99Check;
  tt99Draft?: TT99DraftChoice;
  priorBalance?: PriorBalance;
  analytics?: { thresholdPct:number; comparableYears:true };
  tt133F01?: { sourceId:string; tsv:string; scopeConfirmed:true };
  validationForm?: 'B01a-DNN' | 'B01b-DNN' | 'B03-DNN' | 'B03-DNN-indirect' | 'B01a+B03' | 'B01b+B03' | 'B02+B09' | 'B01a+B02+B09' | 'B01b+B02+B09' | TT133FullCheck;
  comparableStatements?: true;
  data: ReportData;
  b09Narratives?:B09Narratives;
  tt58BookDetails?: readonly TT58BookSelection[];
  tt58ScopeConfirmed?: true;
  tradeBooks?: {sourceId:string;tsv:string;scopeConfirmed:true};
};

function canonical(value: unknown): string {
  if (typeof value === 'bigint') return JSON.stringify(value.toString());
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']';
  return '{' + Object.entries(value).filter(([, v]) => v !== undefined)
    .sort(([a],[b]) => a < b ? -1 : a > b ? 1 : 0)
    .map(([k,v]) => JSON.stringify(k) + ':' + canonical(v)).join(',') + '}';
}

function freeze<T>(value: T): T {
  if (value && typeof value === 'object') {
    for (const v of Object.values(value)) freeze(v);
    Object.freeze(value);
  }
  return value;
}

async function sha256(input: unknown) {
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(canonical(input)))),
    v => v.toString(16).padStart(2,'0')).join('');
}

export async function checkTT58Snapshot(input: TT58SnapshotInput) {
  if(input.tt99Draft && (input.tt99Draft.eligibleAndGoingConcern!==true || input.mode!=='compile' || input.tt133Draft || input.context ||
    !['ordinary','stock'].includes(input.tt99Draft.companyType) || !['direct','indirect'].includes(input.tt99Draft.cashMethod)))
    throw new Error('Chỉ lập bản nháp TT99 năm riêng của doanh nghiệp thuộc phạm vi và hoạt động liên tục.');
  if ((input.mode === 'compile' && input.validationRegime) || (input.validationForm && input.validationRegime !== 'TT133') ||
      (input.tt99Check && (input.validationRegime !== 'TT99' || !isTT99Check(input.tt99Check))) ||
      (input.tt133Draft && (input.mode !== 'compile' || input.context || input.tt133Draft.eligibleAndGoingConcern !== true ||
        (!['B01a-DNN','B01b-DNN'].includes(input.tt133Draft.balance) || (input.tt133Draft.cashMethod != null &&
          (!input.tt133Draft.includeCash || !['direct','indirect'].includes(input.tt133Draft.cashMethod)))))))
    throw new Error('Không hỗ trợ lập hoặc kiểm bộ mẫu đã chọn.');
  const paired = input.validationForm === 'B01a+B03' || input.validationForm === 'B01b+B03';
  const notesBalance=input.validationForm==='B01a+B02+B09'?'B01a-DNN':input.validationForm==='B01b+B02+B09'?'B01b-DNN':undefined;
  const notes=!!notesBalance || input.validationForm==='B02+B09';
  const full133=isTT133FullCheck(input.validationForm);
  if ((paired || notes || full133 || isTT99Bundle(input.tt99Check)) && input.comparableStatements !== true)
    throw new Error('Chỉ đối chiếu các báo cáo của cùng doanh nghiệp, kỳ và đơn vị trình bày.');
  if (input.tt133F01 && (!input.tt133Draft || input.tt133F01.scopeConfirmed!==true))
    throw new Error('F01 chỉ lập trong bản nháp TT133 khi đã xác nhận phạm vi sổ.');
  const regime = regimeFor(input);
  if(input.tt58BookDetails && (regime!=='TT58'||input.tt58ScopeConfirmed!==true))
    throw new Error('Cần xác nhận cùng đơn vị, kỳ và đủ phạm vi sổ chi tiết TT58.');
  if (input.tt99Draft && (!input.metadata.company.trim() || !input.metadata.address.trim() ||
      !isFullAnnualPeriod('TT99',input.metadata.start,input.metadata.end)))
    throw new Error('TT99: cần đủ tên, địa chỉ và kỳ hợp lệ dài 12 tháng bắt đầu từ ngày 01/01/2026.');
  if (input.tt133Draft && (!input.metadata.company.trim() || !input.metadata.address.trim() ||
      !isFullAnnualPeriod('TT133',input.metadata.start,input.metadata.end)))
    throw new Error('TT133: cần đủ tên, địa chỉ và kỳ hợp lệ dài 12 tháng.');
  const obligation = input.context ? tt58Obligation(input.context) : null;
  if(input.mode==='compile'&&regime==='TT58') {
    if(!input.metadata.company.trim()||!input.metadata.address.trim()||input.metadata.unit!=='VND'||
      !isFullAnnualPeriod('TT58',input.metadata.start,input.metadata.end))
      throw new Error('TT58: cần đủ tên, địa chỉ, VND và kỳ hợp lệ dài 12 tháng theo hiệu lực của thông tư.');
    if(input.context?.start!==input.metadata.start||!obligation||
      (obligation.status!=='REQUIRED'&&obligation.status!=='INTERNAL_ONLY'))
      throw new Error('Chưa xác nhận căn cứ lập BCTC TT58 cho cùng kỳ báo cáo.');
  }
  const payload = { ...structuredClone(input), regime, ruleset: REGIMES[regime].ruleset };
  const calculation = payload.mode === 'compile'
    ? (payload.tt99Draft ? buildTT99Draft(payload.data,payload.tt99Draft) : payload.tt133Draft ? buildTT133Draft(payload.data,payload.tt133Draft.balance,payload.tt133Draft.includeCash,payload.tt133Draft.cashMethod,payload.tt133Draft.includeNotes) : buildTT58(payload.tt58BookDetails ? mergeTT58BookDetails(payload.data,payload.tt58BookDetails) : payload.data))
    : regime === 'TT99' ? (payload.tt99Check && payload.tt99Check !== 'income'
      ? validateTT99Statement(payload.data,payload.tt99Check) : validateTT99BaseIncome(payload.data))
    : regime === 'TT133'
      ? (isTT133FullCheck(payload.validationForm) ? validateTT133FullSet(payload.data,payload.validationForm)
        : paired ? validateTT133CashFlowAgainstBalance(payload.data,input.validationForm === 'B01a+B03' ? 'B01a-DNN' : 'B01b-DNN')
        : notes ? validateTT133NotesAgainstIncome(payload.data,notesBalance)
        : payload.validationForm === 'B01a-DNN' ? validateTT133BaseBalance(payload.data)
        : payload.validationForm === 'B01b-DNN' ? validateTT133ClassifiedBalance(payload.data)
        : payload.validationForm === 'B03-DNN-indirect' ? validateTT133IndirectCashFlow(payload.data)
        : payload.validationForm === 'B03-DNN' ? validateTT133DirectCashFlow(payload.data)
        : validateTT133BaseIncome(payload.data))
      : validateTT58(payload.data,payload.tt58BookDetails);
  const prior = payload.priorBalance;
  let priorIssues:ReturnType<typeof reconcilePriorBalance>=[];
  if(prior) {
    const formId=calculation.rows.find(row=>row.form.startsWith('B01'))?.form;
    const supported=regime==='TT99'&&payload.tt99Check ? tt99CheckForms(payload.tt99Check) : REGIMES[regime].forms;
    const balance=supported.find(form=>form.id===formId);
    if(payload.mode!=='validate'||!balance) throw new Error('Chỉ nhập B01 năm trước trong chế độ kiểm có B01 tương ứng.');
    if(!periodStartAllowed(regime,prior.priorStart)||!periodStartAllowed(regime,prior.currentStart))
      throw new Error('Chưa hỗ trợ đối chiếu hai kỳ khác chế độ hoặc bắt đầu trước hiệu lực của thông tư.');
    priorIssues=reconcilePriorBalance(regime,balance,payload.data,prior);
  }
  const f01 = payload.tt133F01 ? buildTT133F01(payload.tt133F01.sourceId,payload.tt133F01.tsv) : undefined;
  if (payload.analytics && payload.analytics.comparableYears!==true)
    throw new Error('Cần xác nhận số so sánh và số năm nay có thể so sánh trước khi phân tích.');
  const analytics=payload.analytics ? financialTrendWarnings(regime,calculation.rows,payload.analytics.thresholdPct) : [];
  const tradeForm=calculation.rows.find(row=>row.form==='B01-DN'||row.form==='B01a-DNN'||row.form==='B01b-DNN')?.form;
  let trade:ReturnType<typeof compareTradeBooks>=[];
  if(payload.tradeBooks){
    if(payload.mode!=='validate'||(tradeForm!=='B01-DN'&&tradeForm!=='B01a-DNN'&&tradeForm!=='B01b-DNN'))
      throw new Error('Chỉ đối chiếu sổ 131/331/352 trong bộ kiểm TT99 hoặc TT133 có B01 tương ứng.');
    trade=compareTradeBooks(payload.tradeBooks,payload.data,tradeForm);
  }
  const hasB09 = (regime==='TT99'||regime==='TT133') && calculation.rows.some(row=>row.form==='B09-DN'||row.form==='B09-DNN');
  if(payload.b09Narratives && !hasB09) throw new Error('Chỉ nhập diễn giải khi bộ báo cáo có B09 tương ứng.');
  const narrativeIssues=hasB09 ? reviewB09Narratives(regime,payload.b09Narratives) : [];
  const checked = f01 || prior || payload.analytics || trade.length || narrativeIssues.length
    ? {...calculation,issues:[...calculation.issues,...(f01?.issues ?? []),...priorIssues,...analytics,...trade,...narrativeIssues]} : calculation;
  return freeze({ payload, calculation:checked, f01, obligation, checkedAt: new Date().toISOString(),
    fingerprint: await sha256(payload), release: 'DRAFT_ONLY' as const, ledgerReconciliation: 'NOT_VERIFIABLE' as const });
}

export type TT58Snapshot = Awaited<ReturnType<typeof checkTT58Snapshot>>;

export async function snapshotMatches(snapshot: TT58Snapshot, input: TT58SnapshotInput) {
  const regime = regimeFor(input);
  return snapshot.fingerprint === await sha256({ ...input, regime, ruleset: REGIMES[regime].ruleset });
}


const regimeFor = (input:TT58SnapshotInput):Regime => input.tt99Draft ? 'TT99' : input.tt133Draft ? 'TT133' : input.validationRegime ?? 'TT58';

export function isFullAnnualPeriod(regime:Regime,start:string,end:string) {
  if (!periodStartAllowed(regime,start) || !periodStartAllowed(regime,end) || start > end) return false;
  const until = new Date(start+'T00:00:00Z');
  until.setUTCFullYear(until.getUTCFullYear()+1);
  until.setUTCDate(until.getUTCDate()-1);
  return until.toISOString().slice(0,10) === end;
}

export function draftSnapshotForms(snapshot:TT58Snapshot) {
  if (snapshot.payload.mode !== 'compile' || snapshot.release !== 'DRAFT_ONLY')
    throw new Error('Chỉ xuất ảnh chụp bộ số liệu được lập ở chế độ bản nháp.');
  return snapshot.payload.tt99Draft ? tt99DraftForms(snapshot.payload.tt99Draft) : snapshot.payload.tt133Draft ? tt133DraftForms(snapshot.payload.tt133Draft.balance,snapshot.payload.tt133Draft.includeCash,snapshot.payload.tt133Draft.cashMethod,snapshot.payload.tt133Draft.includeNotes) : TT58_FORMS;
}
