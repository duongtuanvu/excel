import type { ReportData } from './core.ts';
import { buildTT58, validateTT58, validateTT133BaseIncome, validateTT133BaseBalance, validateTT133ClassifiedBalance, validateTT133DirectCashFlow, validateTT133CashFlowAgainstBalance } from './report.ts';
import { REGIMES, tt58Obligation } from './regimes.ts';
import type { TT58Context } from './regimes.ts';

export type TT58ReportMetadata = {
  company: string;
  address: string;
  start: string;
  end: string;
  unit: 'VND';
};
export type TT58SnapshotInput = {
  metadata: TT58ReportMetadata;
  context?: TT58Context;
  mode: 'compile' | 'validate';
  validationRegime?: 'TT133';
  validationForm?: 'B01a-DNN' | 'B01b-DNN' | 'B03-DNN' | 'B01a+B03' | 'B01b+B03';
  comparableStatements?: true;
  data: ReportData;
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
  if ((input.mode === 'compile' && input.validationRegime) || (input.validationForm && input.validationRegime !== 'TT133'))
    throw new Error('Không hỗ trợ lập hoặc kiểm bộ mẫu đã chọn.');
  const paired = input.validationForm === 'B01a+B03' || input.validationForm === 'B01b+B03';
  if (paired && input.comparableStatements !== true)
    throw new Error('Chỉ đối chiếu hai báo cáo của cùng doanh nghiệp, kỳ và đơn vị trình bày.');
  const regime = input.validationRegime ?? 'TT58';
  const payload = { ...structuredClone(input), regime, ruleset: REGIMES[regime].ruleset };
  const calculation = payload.mode === 'compile' ? buildTT58(payload.data)
    : regime === 'TT133'
      ? (paired ? validateTT133CashFlowAgainstBalance(payload.data,input.validationForm === 'B01a+B03' ? 'B01a-DNN' : 'B01b-DNN')
        : payload.validationForm === 'B01a-DNN' ? validateTT133BaseBalance(payload.data)
        : payload.validationForm === 'B01b-DNN' ? validateTT133ClassifiedBalance(payload.data)
        : payload.validationForm === 'B03-DNN' ? validateTT133DirectCashFlow(payload.data)
        : validateTT133BaseIncome(payload.data))
      : validateTT58(payload.data);
  const obligation = payload.context ? tt58Obligation(payload.context) : null;
  return freeze({ payload, calculation, obligation, checkedAt: new Date().toISOString(),
    fingerprint: await sha256(payload), release: 'DRAFT_ONLY' as const, ledgerReconciliation: 'NOT_VERIFIABLE' as const });
}

export type TT58Snapshot = Awaited<ReturnType<typeof checkTT58Snapshot>>;

export async function snapshotMatches(snapshot: TT58Snapshot, input: TT58SnapshotInput) {
  const regime = input.validationRegime ?? 'TT58';
  return snapshot.fingerprint === await sha256({ ...input, regime, ruleset: REGIMES[regime].ruleset });
}
