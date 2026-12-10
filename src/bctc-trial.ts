import { fixedString, parseFixed } from './financial-decimal.ts';
import type { TrialRow } from './tt99-types.ts';

export const trialFields = ['openingDebit','openingCredit','debit','credit','closingDebit','closingCredit'] as const;
export const trialHeaders = ['Số hiệu tài khoản','Tên tài khoản','Dư Nợ đầu kỳ','Dư Có đầu kỳ','Phát sinh Nợ','Phát sinh Có','Dư Nợ cuối kỳ','Dư Có cuối kỳ'];

/** Retain an invalid draft cell; never silently turn it into zero. */
export function trialTotals(rows: TrialRow[]): (string | null)[] {
  return trialFields.map(field => {
    if (!rows.length) return null;
    try {
      const value = rows.reduce((total,row) => total + parseFixed(row[field],6),0n);
      return fixedString(value,6).replace(/0+$/,'').replace(/\.$/,'');
    } catch { return null; }
  });
}
