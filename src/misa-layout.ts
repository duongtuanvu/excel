export type MisaPeriod = { start: string; end: string };
export type MisaRole = 'trial' | 'journal';
export const balanceFields = ['openingDebit', 'openingCredit', 'debit', 'credit', 'closingDebit', 'closingCredit'] as const;
type Field = 'accountName' | 'account' | 'debitAccount' | 'creditAccount' | 'opposite' | 'date' | 'voucher' | 'amount' |
  'detailDescription' | 'description' | 'generalDescription' | 'branch' | 'voucherType' | 'currency' | typeof balanceFields[number];
type Columns = Partial<Record<Field, number>>;
export type MisaLayout = { role: MisaRole; header: number; endHeader: number; columns: Columns };

export function label(value: unknown): string {
  return String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[Đđ]/g, 'd')
    .toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

const aliases: Record<Field, string[]> = {
  accountName: ['ten tai khoan','ten tk'],
  account: ['tai khoan', 'so hieu tai khoan', 'so hieu tk', 'so tai khoan', 'tk', 'ma tai khoan', 'tk hach toan'],
  debitAccount: ['tk no', 'tai khoan no', 'so hieu tk no', 'ma tk no'],
  creditAccount: ['tk co', 'tai khoan co', 'so hieu tk co', 'ma tk co'],
  opposite: ['tk doi ung', 'tai khoan doi ung', 'ma tk doi ung'],
  date: ['ngay hach toan', 'ngay ghi so', 'ngay thang ghi so', 'ngay'],
  voucher: ['so chung tu', 'so ct', 'so hieu chung tu', 'chung tu so hieu', 'chung tu so'],
  amount: ['so tien quy doi', 'so tien hach toan', 'so tien vnd', 'so tien', 'thanh tien'],
  detailDescription: ['dien giai chi tiet', 'noi dung hach toan'],
  description: ['dien giai', 'noi dung'],
  generalDescription: ['dien giai chung'], branch: ['chi nhanh', 'ma chi nhanh'], voucherType: ['loai chung tu'],
  currency: ['loai tien', 'ma loai tien'],
  openingDebit: [], openingCredit: [], closingDebit: [], closingCredit: [], debit: [], credit: [],
};
for (const [side, fields] of [['no', ['openingDebit', 'debit', 'closingDebit']], ['co', ['openingCredit', 'credit', 'closingCredit']]] as const) {
  for (const [pos, key] of [['dau', fields[0]], ['cuoi', fields[2]]] as const) {
    for (const unit of ['ky', 'nam']) {
      aliases[key].push(...['du', 'so du'].flatMap(prefix => [prefix + ' ' + side + ' ' + pos + ' ' + unit, prefix + ' ' + pos + ' ' + unit + ' ' + side]));
      aliases[key].push(pos + ' ' + unit + ' ' + side);
    }
  }
  aliases[fields[1]].push(...['phat sinh', 'so phat sinh', 'phat sinh trong ky', 'so phat sinh trong ky', 'ps', 'so tien'].map(prefix => prefix + ' ' + side));
  aliases[fields[1]].unshift(...['quy doi', 'vnd'].map(suffix => 'phat sinh ' + side + ' ' + suffix));
}

function identify(headers: string[], header: number, endHeader: number): MisaLayout | undefined {
  const columns: Columns = {};
  const duplicate: Field[] = [];
  for (const field of Object.keys(aliases) as Field[]) {
    for (const name of aliases[field]) {
      const index = headers.indexOf(name);
      if (index === -1) continue;
      columns[field] = index;
      if (headers.lastIndexOf(name) !== index) duplicate.push(field);
      break;
    }
  }
  const trial = columns.account !== undefined && balanceFields.every(f => columns[f] !== undefined);
  const paired = columns.debitAccount !== undefined && columns.creditAccount !== undefined && columns.amount !== undefined;
  const split = columns.voucher !== undefined && columns.account !== undefined && columns.debit !== undefined && columns.credit !== undefined;
  if (!trial && (columns.date === undefined || (!paired && !split))) return;
  if (trial && headers.some(h => /^(?:(?:ma|ten|so hieu) )?(?:khach hang|nha cung cap|doi tuong|vat tu|kho|kh|ncc)(?: |$)|^(?:tai khoan|tk) cong no$/.test(h))) {
    throw new Error('Bảng có cột chi tiết theo đối tượng. Hãy xuất Bảng cân đối tài khoản toàn doanh nghiệp để nhập làm nguồn B01.');
  }
  if (duplicate.length) throw new Error('Cột nguồn bị trùng: ' + headers[columns[duplicate[0]]!] + '.');
  if (trial && (paired || split && columns.date !== undefined)) throw new Error('Không tách được bảng cân đối tài khoản và nhật ký trong cùng bảng.');
  return { role: trial ? 'trial' : 'journal', header, endHeader, columns };
}

// Print layouts place Nợ/Có below three horizontal groups. Carry group titles
// only across their own subheaders, never into account, voucher or date columns.
export function findMisaLayout(rows: unknown[][]): MisaLayout | undefined {
  for (let r = 0; r < Math.min(100, rows.length); r++) {
    const headers = rows[r].map(label);
    const simple = identify(headers, r, r);
    if (simple) return simple;
    if (r + 1 === rows.length) continue;
    let group = '';
    const lower = rows[r + 1].map(label);
    if (!lower.some(v => ['no', 'co', 'so hieu', 'so'].includes(v))) continue;
    const combined = Array.from({ length: Math.max(headers.length, lower.length) }, (_, c) => {
      const top = headers[c] ?? '', sub = lower[c] ?? '';
      if (top) group = top;
      return sub === 'no' || sub === 'co' || (group === 'chung tu' && ['so', 'so hieu'].includes(sub))
        ? group + ' ' + sub : top || sub;
    });
    const multi = identify(combined, r, r + 1);
    if (multi) return multi;
  }
}
