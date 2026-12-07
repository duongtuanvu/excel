import { decimalBound, fixedString, parseFixed } from '../financial-decimal.ts';

export const MONEY_SCALE = 6;
export type Period = 'current' | 'comparison';
export const PERIODS = ['current', 'comparison'] as const;
export type EvidenceRef = { sourceId: string; location: string };
export type Observation =
  | { status: 'value'; text: string; evidence: EvidenceRef; supporting?: readonly EvidenceRef[] }
  | { status: 'no-activity'; evidence: EvidenceRef }
  | { status: 'not-applicable'; evidence: EvidenceRef }
  | { status: 'missing' };
export type Amount =
  | { status: 'value' | 'no-activity'; units: bigint; evidence: readonly EvidenceRef[] }
  | { status: 'missing' | 'not-applicable'; evidence: readonly EvidenceRef[] };
export type LegalReference = { document: string; section: string; page?: number; url: string };
export type Term = { code: string; sign: 1 | -1 };
export type Indicator = { code: string; label: string; reference: LegalReference; sign?: 'non-positive' | 'non-negative'; currentOnly?: true; optional?: true } &
  ({ input: string; terms?: never } | { input?: never; terms: readonly Term[] });
export type Form = { id: string; title: string; indicators: readonly Indicator[] };
export type FormData = Partial<Record<Period, Readonly<Record<string, Observation | undefined>>>>;
export type ReportData = Readonly<Record<string, FormData | undefined>>;
export type IssueStatus = 'PASS' | 'ERROR' | 'WARNING' | 'REVIEW_REQUIRED' | 'NOT_VERIFIABLE' | 'NOT_APPLICABLE';
export type Issue = {
  status: IssueStatus; id: string; form: string; code: string; period: Period;
  reference: LegalReference; message: string; formula?: string; actual?: string; expected?: string;
  difference?: string; evidence: readonly EvidenceRef[];
};
export const missing: Amount = { status: 'missing', evidence: [] };

export function amount(observation?: Observation): Amount {
  if (!observation || observation.status === 'missing') return missing;
  const e = observation.evidence;
  if (!e.sourceId.trim() || !e.location.trim()) throw new Error('Thiếu nguồn hoặc vị trí đối chiếu.');
  const evidence = [e, ...(observation.status === 'value' ? observation.supporting ?? [] : [])];
  if (evidence.some(ref=>!ref.sourceId.trim() || !ref.location.trim())) throw new Error('Thiếu nguồn hoặc vị trí đối chiếu.');
  if (observation.status === 'not-applicable') return { status: 'not-applicable', evidence };
  return observation.status === 'no-activity'
    ? { status: 'no-activity', units: 0n, evidence }
    : { status: 'value', units: parseFixed(observation.text, MONEY_SCALE), evidence };
}

export function hasValue(a: Amount): a is Extract<Amount, {units: bigint}> {
  return a.status === 'value' || a.status === 'no-activity';
}

export function moneyText(units: bigint): string {
  return fixedString(units, MONEY_SCALE).replace(/0+$/, '').replace(/\.$/, '');
}

export function exactTotal(terms: readonly Term[], read: (code: string) => Amount): Amount {
  let units = 0n, unavailable = false;
  const seen = new Map<string, EvidenceRef>();
  for (const term of terms) {
    const part = read(term.code);
    for (const source of part.evidence) seen.set(JSON.stringify([source.sourceId, source.location]), source);
    if (!hasValue(part)) unavailable = true;
    else units += term.sign === 1 ? part.units : -part.units;
  }
  const evidence = [...seen.values()];
  return unavailable ? { status: 'missing', evidence } : { status: 'value', units: decimalBound(units), evidence };
}
