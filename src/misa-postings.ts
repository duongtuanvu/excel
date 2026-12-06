import { fixedString } from './financial-decimal.ts';
import { LIMITS } from './model.ts';
import type { JournalRow, PeriodKey } from './tt99-types.ts';

export interface MisaEntry {
  account: string;
  opposite: string;
  amount: bigint;
  side: 'debit' | 'credit';
  date: string;
  period: PeriodKey;
  voucher: string;
  description: string;
  descriptionRank: number;
  source: string;
}

export const asDecimal = (value: bigint) => fixedString(value, 6).replace(/0+$/, '').replace(/\.$/, '');
const sum = (entries: MisaEntry[]) => entries.reduce((acc, entry) => acc + entry.amount, 0n);

function matchEntries(entries: MisaEntry[]): JournalRow[] {
  const debits = entries.filter(e => e.side === 'debit'), credits = entries.filter(e => e.side === 'credit');
  const first = entries[0];
  const errorAt = first.source + ' · ' + first.voucher + ' — ';
  const ambiguous = () => new Error(errorAt + 'Chứng từ có nhiều dòng Nợ/Có chưa xác định được từng cặp. Hãy xuất báo cáo phát sinh theo từng cặp định khoản.');
  if (!debits.length || !credits.length || sum(debits) !== sum(credits)) {
    throw new Error(errorAt + 'Hai bên Nợ/Có không khớp. Hãy xuất đầy đủ hai bên của nhật ký.');
  }
  const emit = (debit: MisaEntry, credit: MisaEntry, amount: bigint): JournalRow => {
    const allows = (raw: string, account: string) => !raw || raw.split(/[,;]/).some(v => v.trim() === account);
    if (!allows(debit.opposite, credit.account) || !allows(credit.opposite, debit.account)) throw ambiguous();
    const rank = Math.max(debit.descriptionRank, credit.descriptionRank);
    const descriptions = [debit, credit].filter(entry => entry.descriptionRank === rank && entry.description).map(entry => entry.description);
    const description = [...new Set(descriptions)].join(' · ');
    if (description.length > LIMITS.textLength) throw new Error(errorAt + 'Diễn giải hai dòng vượt giới hạn độ dài.');
    return {
      date: debit.date, period: debit.period, debitAccount: debit.account, creditAccount: credit.account,
      amount: asDecimal(amount), voucher: debit.voucher, ...(description ? { description } : {}),
      source: debit.source + ' ↔ ' + credit.source,
    };
  };
  if (debits.length === 1) return credits.map(credit => emit(debits[0], credit, credit.amount));
  if (credits.length === 1) return debits.map(debit => emit(debit, credits[0], debit.amount));
  // A repeated pair can have several identical amounts. Match the detail
  // narrative too in that case so the audit trail points at the right credit.
  if (new Set(debits.map(e => e.account)).size !== 1 || new Set(credits.map(e => e.account)).size !== 1) throw ambiguous();
  const byAmount = new Map<bigint, MisaEntry[]>();
  for (const credit of credits) {
    const group = byAmount.get(credit.amount);
    if (group) group.push(credit); else byAmount.set(credit.amount, [credit]);
  }
  const queues = new Map<bigint, Map<string, MisaEntry[]>>();
  for (const [amount, group] of byAmount) {
    const buckets = new Map<string, MisaEntry[]>();
    for (const entry of group.reverse()) {
      const bucket = buckets.get(entry.description);
      if (bucket) bucket.push(entry); else buckets.set(entry.description, [entry]);
    }
    queues.set(amount, buckets);
  }
  const result = debits.map(debit => {
    const buckets = queues.get(debit.amount);
    const key = buckets?.has(debit.description) ? debit.description : buckets?.size === 1 ? buckets.keys().next().value : undefined;
    const bucket = key === undefined ? undefined : buckets!.get(key);
    const credit = bucket?.pop();
    if (!credit) throw ambiguous();
    if (!bucket!.length) buckets!.delete(key!);
    return emit(debit, credit, debit.amount);
  });
  if (result.length !== credits.length) throw ambiguous();
  return result;
}

export function pairVoucher(entries: MisaEntry[]): JournalRow[] {
  if (!entries.every(e => e.opposite && !/[,;]/.test(e.opposite))) return matchEntries(entries);
  const pairs = new Map<string, MisaEntry[]>();
  for (const entry of entries) {
    const key = entry.side === 'debit' ? [entry.account, entry.opposite] : [entry.opposite, entry.account];
    const id = key.join(':');
    const group = pairs.get(id);
    if (group) group.push(entry); else pairs.set(id, [entry]);
  }
  return [...pairs.values()].flatMap(matchEntries);
}
