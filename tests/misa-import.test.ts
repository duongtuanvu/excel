import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as XLSX from 'xlsx';
import { readTT99Upload } from '../src/tt99-import.ts';
import { mapAccountingSources } from '../src/tt99-mapping.ts';

const year = { start: '2026-01-01', end: '2026-12-31' };
function readExcel(rows: unknown[][], setup?: (sheet: XLSX.WorkSheet) => void) {
  const book = XLSX.utils.book_new(), sheet = XLSX.utils.aoa_to_sheet(rows);
  setup?.(sheet);
  XLSX.utils.book_append_sheet(book, sheet, 'Sổ');
  return readTT99Upload('MISA.xlsx', XLSX.write(book, { type: 'array', bookType: 'xlsx' }), year);
}
const csv = (raw: string, options = year) => readTT99Upload('MISA.csv', new TextEncoder().encode(raw).buffer, options);
const balances = [
  ['Công ty cổ phần A'], ['BẢNG CÂN ĐỐI TÀI KHOẢN'], ['Từ ngày 01/01/2026 đến ngày 31/12/2026'],
  ['Số hiệu tài khoản', 'Tên tài khoản', 'Số dư đầu kỳ', null, 'Số phát sinh trong kỳ', null, 'Số dư cuối kỳ', null],
  [null, null, 'Nợ', 'Có', 'Nợ', 'Có', 'Nợ', 'Có'],
  ['111', 'Tiền mặt', 0, 0, 1320000, 0, 1320000, 0],
  ['1111', 'Tiền Việt Nam', null, null, 1320000, null, 1320000, null],
  ['1111.HN', 'Quỹ Hà Nội', null, null, 1320000, null, 1320000, null],
  ['511', 'Doanh thu', 0, 0, 0, 1200000, 0, 1200000],
  ['33311', 'Thuế GTGT', 0, 0, 0, 120000, 0, 120000],
  [null, 'Tổng cộng', null, null, 1320000, 1320000, 1320000, 1320000],
  ['Người lập biểu'], ['Nguyễn Văn A'],
];

test('MISA hierarchical balances retain verified leaves and physical rows', () => {
  const data = readExcel(balances);
  assert.deepEqual(data.nativeRoles, ['trial']);
  assert.deepEqual(data.sources.trial?.map(r => [r.account, r.openingCredit, r.debit, r.source]), [
    ['1111.HN', '0', '1320000', 'MISA.xlsx · Sổ!8'], ['511', '0', '0', 'MISA.xlsx · Sổ!9'], ['33311', '0', '0', 'MISA.xlsx · Sổ!10'],
  ]);
  const missingDetail = balances.map(r => [...r]);
  missingDetail[7][4] = 1200000;
  assert.throws(() => readExcel(missingDetail), /TK 1111 không khớp/);
  assert.throws(() => readExcel(balances.map((r, i) => i === 10 ? [null, 'Tổng cộng', 0, 0, 10, 10, 10, 10] : r)), /Sổ!11.*Tổng cộng/);
  assert.throws(() => readExcel(balances.map((r, i) => i === 2 ? ['Năm 2025'] : r)), /không trùng kỳ/);
  assert.throws(() => readExcel([['Đơn vị tính: Nghìn đồng'], ...balances]), /đơn vị đồng/);
  assert.throws(() => readExcel([['ĐVT: 1.000 VND'], ...balances]), /đơn vị đồng/);
  assert.throws(() => readExcel(balances.map((r, i) => i === 3 ? [...r, 'Mã khách hàng'] : r)), /chi tiết theo đối tượng/);
  assert.throws(() => readExcel([['Tổng hợp công nợ phải trả'], ...balances]), /sổ chi tiết/);
  assert.throws(() => readExcel([['Quý III năm 2026'], ...balances]), /tháng\/quý/);
});

const split = ['Ngày hạch toán', 'Số chứng từ', 'Diễn giải', 'Tài khoản', 'TK đối ứng', 'Phát sinh Nợ', 'Phát sinh Có'];
test('MISA cash receipts use the line narrative over the voucher narrative when mapping B03', () => {
  const sales = 'Thu tiền bán hàng hóa', disposal = 'Thu tiền thanh lý TSCĐ theo hợp đồng TL01';
  const paired = readExcel([
    ['Ngày', 'Số CT', 'TK Nợ', 'TK Có', 'Số tiền', 'Diễn giải', 'Diễn giải chi tiết', 'Diễn giải chung'],
    ['01/02/2026','PT01','112','131',100,'Thu tiền hàng',sales,'Thu nợ'],
    ['01/02/2026','PT01','112','131',50,'Thu tiền hàng',disposal,'Thu nợ'],
  ]);
  const twoLegs = readExcel([[...split,'Diễn giải chi tiết'],
    ['01/02/2026','PT01','Thu tiền hàng','112','131',100,0,sales],
    ['01/02/2026','PT01','Thu tiền hàng','131','112',0,100],
    ['01/02/2026','PT01','Thu tiền hàng','112','131',50,0,disposal],
    ['01/02/2026','PT01','Thu tiền hàng','131','112',0,50],
  ]);
  for (const upload of [paired, twoLegs]) {
    const mapped = mapAccountingSources({ trial: [], journal: upload.sources.journal! });
    assert.deepEqual(mapped.journal.map(r => [r.amount, r.b03, r.voucher, r.description]), [
      ['100','01','PT01',sales], ['50','22','PT01',disposal],
    ]);
    assert.match(mapped.journal[1].source, /MISA\.xlsx · Sổ!/);
  }
  const fallback = readExcel([
    ['Ngày','TK Nợ','TK Có','Số tiền','Diễn giải','Diễn giải chi tiết','Diễn giải chung'],
    ['01/02/2026','112','131',1,sales,'','Thu nợ'], ['01/02/2026','112','131',2,'','',disposal],
  ]);
  assert.deepEqual(fallback.sources.journal?.map(r => r.description), [sales, disposal]);
});
test('MISA split journal verifies reciprocals, explicit merged date and voucher, and prior fiscal year', () => {
  const data = readExcel([
    ['SỔ NHẬT KÝ CHUNG'], split,
    [46023, 'PT01', 'Thu tiền hàng', '1111', '131', 123.456, null],
    [null, null, 'Thu tiền hàng', '131', '1111', null, 123.456],
    ['31/12/2025', 'PC08', 'Chi lương', '334', '1111', 500, 0],
    ['31/12/2025', 'PC08', 'Chi lương', '1111', '334', 0, 500],
    [null, null, 'Tổng cộng', null, null, 623.456, 623.456],
  ], sheet => {
    sheet.A3.z = 'dd/mm/yyyy';
    sheet['!merges'] = ['A3:A4', 'B3:B4'].map(XLSX.utils.decode_range);
  });
  assert.deepEqual(data.nativeRoles, ['journal']);
  assert.deepEqual(data.sources.journal?.map(r => [r.period, r.date, r.amount, r.debitAccount, r.creditAccount, r.voucher, r.description]), [
    ['current', '2026-01-01', '123.456', '1111', '131', 'PT01', 'Thu tiền hàng'],
    ['prior', '2025-12-31', '500', '334', '1111', 'PC08', 'Chi lương'],
  ]);
  assert.match(data.sources.journal![0].source, /Sổ!3.*Sổ!4/);
});

test('one-to-many vouchers split only when amounts and supplied counterpart accounts reconcile', () => {
  const rows = [
    split,
    ['01/02/2026','BH01','Bán hàng','131','511, 33311', 110, 0],
    ['01/02/2026','BH01','Doanh thu','511','131', 0, 100],
    ['01/02/2026','BH01','Thuế GTGT','33311','131', 0, 10],
  ];
  assert.deepEqual(readExcel(rows).sources.journal?.map(r => [r.debitAccount, r.creditAccount, r.amount]), [
    ['131','511','100'], ['131','33311','10'],
  ]);
  assert.throws(() => readExcel(rows.slice(0, -1)), /BH01.*không khớp/);
  const ambiguous = [split,
    ['01/02/2026','BH01','','111','', 100, 0], ['01/02/2026','BH01','','131','', 10, 0],
    ['01/02/2026','BH01','','511','', 0, 100], ['01/02/2026','BH01','','33311','', 0, 10],
  ];
  assert.throws(() => readExcel(ambiguous), /BH01.*từng cặp/);
  assert.throws(() => readExcel([split, ['01/02/2026','','','131','', 110, 0]]), /Sổ!2.*số chứng từ/);
  assert.throws(() => readExcel([split, ['01/02/2026','BH01','','131','', 10, 10]]), /Sổ!2.*một bên/);
});

test('paired journal CSV preserves Vietnamese decimal strings and uses the supplied non-calendar fiscal year', () => {
  const header = 'Ngày ghi sổ;Số CT;TK Nợ;TK Có;Số tiền;Diễn giải';
  const raw = header + '\n01/04/2025;PT01;111;131;123.456.789.123.456,01;Thu tiền\n' +
    '31/03/2027;PT02;112;131;1.000;Thu qua ngân hàng\n;;;;;';
  const data = csv(raw, { start: '2026-04-01', end: '2027-03-31' });
  assert.deepEqual(data.sources.journal?.map(r => [r.period, r.amount]), [
    ['prior', '123456789123456.01'], ['current', '1000'],
  ]);
  assert.throws(() => csv(header + '\n30/02/2026;PT00;111;131;1;Sai ngày'), /Số|Ngày hạch toán không hợp lệ/);
  assert.throws(() => csv(header + '\n31/12/2024;PT00;111;131;1;Khác năm'), /ngoài kỳ/);
  assert.throws(() => csv(header + '\n01/01/2026;PT00;111;131;;Thiếu tiền'), /Thiếu số tiền/);
});

test('foreign currency controls require the domestic amount and preserve legacy explicit assignments', () => {
  assert.throws(() => readExcel([['Ngày','TK Nợ','TK Có','Số tiền','Loại tiền'], ['01/01/2026',111,131,2,'USD']]), /quy đổi/);
  assert.equal(readExcel([['Ngày','TK Nợ','TK Có','Số tiền','Số tiền quy đổi','Loại tiền'], ['01/01/2026',111,131,2,50000,'USD']]).sources.journal![0].amount, '50000');
  const currency = [...split, 'Loại tiền'];
  assert.throws(() => readExcel([currency, ['01/01/2026','PT01','Thu','111','131',2,0,'USD']]), /quy đổi/);
  const foreign = readExcel([[...currency, 'Phát sinh Nợ NT', 'Phát sinh Có NT'],
    ['01/01/2026','PT01','Thu','111','131',50000,0,'USD',2,0],
    ['01/01/2026','PT01','Thu','131','111',0,50000,'USD',0,2]]);
  assert.equal(foreign.sources.journal![0].amount, '50000');
  const canonical = csv('Kỳ,Ngày,Tài khoản Nợ,Tài khoản Có,Số tiền,Mã B03\nHiện tại,01/01/2026,111,131,10,01');
  assert.deepEqual(canonical.nativeRoles, []);
  assert.equal(canonical.sources.journal![0].b03, '01');
  assert.throws(() => readExcel([['Sổ'], ['Ngày','TK Nợ','TK Có','Số tiền','Mã B03'], ['01/01/2026','111','131',2,'01']]), /giữ các mã/);
});
