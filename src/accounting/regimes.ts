import { TT99_B09 } from './tt99-b09.ts';
import { TT133_B09 } from './tt133-b09.ts';
import { TT99_B01, TT99_B01_STOCK } from './tt99-b01.ts';
import { TT99_B03_DIRECT, TT99_B03_INDIRECT } from './tt99-b03.ts';
import { TT99_B02 } from './tt99-b02.ts';
import { TT133_B03_DIRECT, TT133_B03_INDIRECT } from './tt133-b03.ts';
import { TT58_FORMS } from './tt58.ts';
import { TT133_B02, TT133_B01A } from './tt133.ts';
import { TT133_B01B } from './tt133-b01b.ts';

export const REGIMES = {
  TT99: { document: '99/2025/TT-BTC', from: '2026-01-01', ruleset: 'tt99-standard-draft-v22', forms: [TT99_B01,TT99_B01_STOCK,TT99_B02,TT99_B03_DIRECT,TT99_B03_INDIRECT,TT99_B09] },
  TT133: { document: '133/2016/TT-BTC', from: '2017-01-01', ruleset: 'tt133-b09-f01-draft-v22', forms: [TT133_B01A, TT133_B01B, TT133_B02, TT133_B03_DIRECT, TT133_B03_INDIRECT, TT133_B09] },
  TT58: { document: '58/2026/TT-BTC', from: '2026-07-01', ruleset: 'tt58-article-10-books-v6', forms: TT58_FORMS },
} as const;
export type Regime = keyof typeof REGIMES;

export function periodStartAllowed(regime: Regime, start: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(start) || start < REGIMES[regime].from) return false;
  const date = new Date(start + 'T00:00:00Z');
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === start;
}

export type TT58Context = {
  start: string;
  microEnterprise: boolean | null;
  vat: 'turnover' | 'deduction' | null;
  corporateTax: 'turnover' | 'taxable-income' | null;
  managementElection?: boolean;
  otherLegalRequirement: 'none' | 'present' | 'unknown';
};

export function tt58Obligation(context: TT58Context) {
  if (!periodStartAllowed('TT58', context.start) || context.microEnterprise === false)
    return { status: 'OUT_OF_SCOPE', books: [] } as const;
  if (context.microEnterprise === null || !context.vat || !context.corporateTax)
    return { status: 'REVIEW_REQUIRED', books: [] } as const;
  const taxableIncome = context.corporateTax === 'taxable-income';
  const generalBooks = taxableIncome || context.managementElection === true;
  const article = generalBooks ? (context.vat === 'turnover' ? 6 : 8) : (context.vat === 'turnover' ? 5 : 7);
  const books = article === 5 ? ['S1-DNSN']
    : article === 6 ? ['S2a-DNSN', 'S2b-DNSN', 'S2c-DNSN', 'S2d-DNSN']
    : article === 7 ? ['S3a-DNSN', 'S3b-DNSN']
    : ['S2b-DNSN', 'S2c-DNSN', 'S2d-DNSN', 'S3b-DNSN'];
  const status = context.otherLegalRequirement !== 'none' ? 'REVIEW_REQUIRED'
    : taxableIncome ? 'REQUIRED' : generalBooks ? 'INTERNAL_ONLY' : 'NOT_REQUIRED';
  return { status, books, article } as const;
}
