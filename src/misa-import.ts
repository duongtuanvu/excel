import { parseFixed } from './financial-decimal.ts';
import { LIMITS } from './model.ts';
import { convertSchemaCell } from './schema-model.ts';
import { balanceFields, label } from './misa-layout.ts';
import type { MisaLayout, MisaPeriod } from './misa-layout.ts';
import { asDecimal, pairVoucher } from './misa-postings.ts';
import type { MisaEntry } from './misa-postings.ts';
import type { JournalRow, PeriodKey, TrialRow } from './tt99-types.ts';

const accountPattern = /^\d{3}[A-Za-z0-9./_-]{0,47}$/;
const empty = (v: unknown) => v == null || String(v).trim() === '';
const dateToken = /\b(?:\d{4}-\d{2}-\d{2}|\d{1,2}\/\d{1,2}\/\d{4})\b/g;
const grandTotal = /^(tong cong|cong phat sinh|cong so phat sinh|tong phat sinh|tong so phat sinh|cong)($| toan (so|bang)$)/;
const pageTotal = /^(so (luy ke )?(trang|ky) truoc chuyen (sang|qua)|cong (mang|chuyen) sang|cong (trang|luy ke)|luy ke tu dau)/;
const footer = /^(nguoi lap|ke toan truong|giam doc|nguoi ghi so|dai dien|ky ho ten|ngay \d{0,2} ?thang|ngay thang|so trang|trang \d)/;

function text(value: unknown): string {
  const result = String(value ?? '').trim();
  if (result.length > LIMITS.textLength) throw new Error('Nội dung ô vượt giới hạn độ dài.');
  return result;
}
function parseDate(raw: unknown): string {
  const iso = convertSchemaCell(raw, /^\d{4}-/.test(String(raw)) ? 'date' : 'date-vi');
  if (typeof iso !== 'string') throw new Error('Ngày hạch toán không hợp lệ: ' + text(raw) + '.');
  return iso.slice(0, 10);
}

function decimal(value: unknown): bigint {
  if (empty(value) || value === '-') return 0n;
  let raw = text(value);
  if (typeof value === 'string' && /^\d{1,3}(?:\.\d{3})+(?:,\d+)?$/.test(raw)) raw = raw.replaceAll('.', '');
  if (/^\d+,\d+$/.test(raw)) raw = raw.replace(',', '.');
  try {
    const amount = parseFixed(raw, 6);
    if (amount >= 0n) return amount;
  } catch { /* Show the source representation below. */ }
  throw new Error('Số tiền Nợ/Có không hợp lệ: “' + text(value).slice(0, 60) + '”. Hãy xuất số không âm bằng đồng tiền hạch toán.');
}

export function getPeriod(date: string, options?: MisaPeriod): PeriodKey {
  if (!options) throw new Error('Chọn kỳ báo cáo trước khi nhập nhật ký chưa có cột Kỳ.');
  if (date >= options.start && date <= options.end) return 'current';
  let priorStart = (Number(options.start.slice(0, 4)) - 1) + options.start.slice(4);
  if (!convertSchemaCell(priorStart, 'date')) priorStart = priorStart.slice(0, 8) + '28';
  if (date >= priorStart && date < options.start) return 'prior';
  throw new Error('Ngày hạch toán ' + date + ' nằm ngoài kỳ báo cáo và kỳ so sánh.');
}

function checkMetadata(rows: unknown[][], role: MisaLayout['role'], converted: boolean, options?: MisaPeriod) {
  if (options && (!convertSchemaCell(options.start, 'date') || !convertSchemaCell(options.end, 'date') || options.start > options.end)) {
    throw new Error('Kỳ báo cáo chưa hợp lệ.');
  }
  for (const row of rows) {
    const raw = row.filter(v => !empty(v)).join(' '), normalized = label(raw);
    const units = /\b(?:don vi tinh|dvt|don vi tien(?: te)?) ([a-z]{3})\b/.exec(normalized)?.[1];
    const filterCurrency = /\bloai tien ([a-z]{3})\b/.exec(normalized)?.[1];
    if ((units && !['vnd', 'mot'].includes(units)) || (!converted && filterCurrency && !['vnd', 'tat', 'cac'].includes(filterCurrency)) ||
        /\b(nghin|ngan|trieu|ty|1 000|1 000 000|1000|1000000) (dong|vnd)\b/.test(normalized)) {
      throw new Error('Hãy xuất sổ bằng đồng Việt Nam (VND), đơn vị đồng.');
    }
    if (role !== 'trial') continue;
    if (/\b(?:tong hop cong no|chi tiet cong no|so chi tiet (?:tai khoan|thanh toan)|chi tiet (?:theo )?(?:khach hang|nha cung cap|doi tuong))\b/.test(normalized)) {
      throw new Error('Đây là sổ chi tiết. Hãy xuất Bảng cân đối tài khoản toàn doanh nghiệp.');
    }
    if (!options) continue;
    const dates = raw.match(dateToken);
    if (dates?.length === 2 && (parseDate(dates[0]) !== options.start || parseDate(dates[1]) !== options.end)) {
      throw new Error('Kỳ trên bảng cân đối tài khoản không trùng kỳ báo cáo đã chọn.');
    }
    if (dates?.length === 1 && ((/\btu ngay\b/.test(normalized) && parseDate(dates[0]) !== options.start) ||
      (/\bden ngay\b/.test(normalized) && parseDate(dates[0]) !== options.end))) {
      throw new Error('Ngày trên bảng cân đối tài khoản không trùng kỳ báo cáo đã chọn.');
    }
    if (/^(?:ky bao cao )?(?:thang \d{1,2}|quy [\divx]{1,4}|[369] thang (?:dau|cuoi)) (?:nam )?\d{4}$/.test(normalized)) {
      throw new Error('Bảng cân đối tài khoản theo tháng/quý. Hãy xuất lại cho đầy đủ kỳ báo cáo năm đã chọn.');
    }
    const year = /^(?:nam|nam tai chinh|ky bao cao nam) (\d{4})$/.exec(normalized)?.[1];
    if (year && (options.start !== year + '-01-01' || options.end !== year + '-12-31')) {
      throw new Error('Năm trên bảng cân đối tài khoản không trùng kỳ báo cáo đã chọn.');
    }
  }
}

export function leafBalances(rows: TrialRow[]): TrialRow[] {
  const byAccount = new Map<string, TrialRow>();
  for (const row of rows) {
    if (byAccount.has(row.account)) throw new Error(row.source + ' — Trùng tài khoản ' + row.account + '.');
    byAccount.set(row.account, row);
  }
  const sums = new Map<string, bigint[]>();
  // Add each immediate child once, even when a report expands multiple levels.
  for (const row of rows) {
    for (let i = row.account.length - 1; i >= 3; i--) {
      const parent = row.account.slice(0, i);
      if (!byAccount.has(parent)) continue;
      const totals = sums.get(parent) ?? balanceFields.map(() => 0n);
      balanceFields.forEach((f, j) => { totals[j] += parseFixed(row[f], 6); });
      sums.set(parent, totals);
      break;
    }
  }
  for (const [account, totals] of sums) {
    const parent = byAccount.get(account)!;
    if (balanceFields.some((f, j) => parseFixed(parent[f], 6) !== totals[j])) {
      throw new Error(parent.source + ' — TK ' + account + ' không khớp tổng các tài khoản chi tiết. Hãy xuất đầy đủ tài khoản con hoặc chỉ lấy tài khoản tổng hợp.');
    }
  }
  return rows.filter(row => !sums.has(row.account));
}

export function readMisaSheet(rows: unknown[][], layout: MisaLayout, at: (row: number) => string, options?: MisaPeriod) {
  const cols = layout.columns;
  const paired = cols.debitAccount !== undefined && cols.creditAccount !== undefined && cols.amount !== undefined;
  const fields = layout.role === 'trial' ? balanceFields : paired ? ['amount'] as const : ['debit', 'credit'] as const;
  const trial: TrialRow[] = [], journal: JournalRow[] = [];
  const vouchers = new Map<string, MisaEntry[]>(), totals: { source: string; amounts: bigint[] }[] = [];
  const headers = rows[layout.endHeader].map(label);
  const hasConvertedAmounts = layout.role !== 'trial' && (paired ? /quy doi|hach toan|vnd/.test(headers[cols.amount!])
    : (['debit', 'credit'] as const).every((f, j) => /quy doi|vnd/.test(headers[cols[f]!]) ||
      headers.includes('phat sinh ' + ['no', 'co'][j] + ' nt')));
  checkMetadata(rows.slice(0, layout.header), layout.role, hasConvertedAmounts, options);
  let inFooter = false;
  for (let i = layout.endHeader + 1; i < rows.length; i++) {
    const row = rows[i];
    if (row.every(empty)) continue;
    if (row.length === rows[layout.header].length && row.every((v, j) => label(v) === label(rows[layout.header][j]))) {
      if (layout.header !== layout.endHeader && rows[i + 1]?.every((v, j) => label(v) === headers[j])) i++;
      continue;
    }
    const source = at(i);
    const cell = (field: keyof typeof cols) => cols[field] === undefined ? undefined : row[cols[field]!];
    const acct = (field: keyof typeof cols) => {
      const value = text(cell(field));
      if (!accountPattern.test(value)) throw new Error('Số hiệu tài khoản không hợp lệ: “' + value + '”.');
      return value;
    };
    try {
      const account = text(cell('account')), debitAccount = text(cell('debitAccount')), creditAccount = text(cell('creditAccount'));
      if (![account, debitAccount, creditAccount].some(v => accountPattern.test(v))) {
        const labels = row.filter(v => !empty(v)).map(label);
        if (labels.some(v => grandTotal.test(v))) {
          totals.push({ source, amounts: fields.map(f => decimal(cell(f))) });
          continue;
        }
        if (labels.some(v => pageTotal.test(v))) continue;
        if (i === layout.endHeader + 1 && labels.every(v => /^[a-z]$|^\d{1,2}$/.test(v))) continue;
        if (fields.every(f => empty(cell(f))) && (inFooter || labels.some(v => footer.test(v)))) {
          inFooter = true;
          continue;
        }
      }
      if (layout.role === 'trial') {
        const balance = (f: typeof balanceFields[number]) => asDecimal(decimal(cell(f)));
        trial.push({
          account: acct('account'), ...(text(cell('accountName')) ? {accountName:text(cell('accountName'))} : {}), openingDebit: balance('openingDebit'), openingCredit: balance('openingCredit'),
          debit: balance('debit'), credit: balance('credit'), closingDebit: balance('closingDebit'), closingCredit: balance('closingCredit'), source,
        });
        continue;
      }
      const date = parseDate(cell('date')), period = getPeriod(date, options);
      const voucher = text(cell('voucher'));
      const detail = text(cell('detailDescription')), narrative = text(cell('description'));
      const description = detail || narrative || text(cell('generalDescription'));
      const currency = label(cell('currency'));
      if (currency && !['vnd', 'vnd dong', 'dong', 'd'].includes(currency) && !hasConvertedAmounts) {
        throw new Error('Cần cột số tiền quy đổi ra VND cho chứng từ ngoại tệ.');
      }
      if (paired) {
        if (empty(cell('amount'))) throw new Error('Thiếu số tiền của cặp định khoản.');
        journal.push({ date, period, debitAccount: acct('debitAccount'), creditAccount: acct('creditAccount'), amount: asDecimal(decimal(cell('amount'))),
          ...(voucher ? { voucher } : {}), ...(description ? { description } : {}), source });
        continue;
      }
      if (!voucher) throw new Error('Thiếu số chứng từ để đối chiếu hai bên phát sinh.');
      const debit = decimal(cell('debit')), credit = decimal(cell('credit'));
      if ((!debit && !credit) || (debit && credit)) throw new Error('Mỗi dòng nhật ký phải có phát sinh một bên Nợ hoặc Có.');
      const id = JSON.stringify([date, voucher, text(cell('branch')), text(cell('voucherType'))]);
      const entry: MisaEntry = { date, period, voucher, description, descriptionRank: detail ? 2 : narrative ? 1 : 0,
        account: acct('account'), opposite: text(cell('opposite')),
        amount: debit || credit, side: debit ? 'debit' : 'credit', source };
      const group = vouchers.get(id);
      if (group) group.push(entry); else vouchers.set(id, [entry]);
    } catch (error) {
      throw new Error(source + ' — ' + (error instanceof Error ? error.message : String(error)));
    }
  }
  const leaves = leafBalances(trial);
  for (const entries of vouchers.values()) for (const posting of pairVoucher(entries)) journal.push(posting);
  if (!leaves.length && !journal.length) throw new Error('Sổ không có dòng dữ liệu để nhập.');
  if (totals.length) {
    const postingsTotal = journal.reduce((s, row) => s + parseFixed(row.amount, 6), 0n);
    const sums = layout.role === 'trial' ? balanceFields.map(f => leaves.reduce((s, row) => s + parseFixed(row[f], 6), 0n))
      : fields.map(() => postingsTotal);
    for (const total of totals) {
      if (total.amounts.some((amount, j) => amount !== sums[j])) {
        throw new Error(total.source + ' — Tổng cộng trên sổ không khớp các dòng đã đọc.');
      }
    }
  }
  return layout.role === 'trial' ? { trial: leaves } : { journal };
}
