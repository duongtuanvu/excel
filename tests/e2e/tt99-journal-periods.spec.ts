import * as XLSX from 'xlsx';
import { test, expect } from './account-fixture';

function misaJournal(year: number, amounts: number[]) {
  const rows = amounts.map((amount, i) => ['05/01/' + year, 'UNC' + (i + 1), 'Thanh toán công nợ', '331', '1121', amount]);
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet([
    ['Ngày hạch toán', 'Số chứng từ', 'Diễn giải', 'TK Nợ', 'TK Có', 'Số tiền'], ...rows,
  ]), 'Nhật ký chung');
  return {
    name: 'nhat-ky-' + year + '.xlsx',
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    buffer: XLSX.write(book, {type: 'buffer', bookType: 'xlsx'}),
  };
}

test('replace the current MISA journal and its approvals while preserving the comparative year', async ({page}) => {
  await page.goto('/');
  await page.getByRole('button', {name: 'BCTC TT99', exact: true}).click();
  await page.getByLabel('Ngày bắt đầu năm tài chính').fill('2026-01-01');
  await page.getByLabel('Ngày kết thúc năm tài chính').fill('2026-12-31');
  const file = page.getByLabel('Nhập sổ kế toán');
  const review = page.getByRole('region', {name: 'Phân loại sổ kế toán'});
  const chooseCode = async (code: string, evidence: string) => {
    await review.getByLabel('Chỉ tiêu báo cáo').selectOption(code);
    await review.getByLabel(/Căn cứ phân loại/).fill(evidence);
  };
  const payments = page.locator('tr[data-code="02"]').getByRole('button');
  const equipment = page.locator('tr[data-code="21"]').getByRole('button');
  await file.setInputFiles(misaJournal(2025, [100]));
  await review.getByRole('button', {name: /B03-DN.*331.*Năm trước/}).click();
  await chooseCode('02', 'UNC1 thanh toán tiền hàng năm trước.');
  await review.getByRole('button', {name: 'Duyệt nhóm'}).click();
  await page.getByRole('button', {name: 'B03-DN', exact: true}).click();
  await expect(payments.nth(1)).toHaveText('-100');

  await file.setInputFiles(misaJournal(2026, [400, 600]));
  await review.getByRole('button', {name: /B03-DN.*331.*Năm nay/}).click();
  await review.getByRole('listitem').filter({hasText: 'UNC2'}).getByRole('button', {name: 'Duyệt riêng'}).click();
  await chooseCode('21', 'UNC2 thanh toán thiết bị theo hóa đơn tài sản cố định.');
  await review.getByRole('button', {name: 'Duyệt dòng này'}).click();
  await review.getByRole('button', {name: 'Quay lại duyệt nhóm'}).click();
  await chooseCode('02', 'UNC1 thanh toán hàng hóa, UNC2 đã phân loại riêng.');
  await review.getByRole('button', {name: 'Duyệt nhóm'}).click();
  await expect(payments.nth(0)).toHaveText('-400');
  await expect(payments.nth(1)).toHaveText('-100');
  await expect(equipment.nth(0)).toHaveText('-600');

  await file.setInputFiles(misaJournal(2026, [350, 600]));
  const confirmation = page.getByRole('group', {name: 'Xác nhận thay dữ liệu'});
  await expect(confirmation).toContainText('Cần duyệt lại 2 quyết định phân loại');
  await confirmation.getByRole('button', {name: 'Xác nhận thay dữ liệu'}).click();
  await expect(payments.nth(0)).toHaveText('Cần bổ sung');
  await expect(equipment.nth(0)).toHaveText('Cần bổ sung');
  await expect(payments.nth(1)).toHaveText('-100');
  await expect(review.getByRole('button', {name: /Đã duyệt/})).toHaveText('Đã duyệt (1)');
});
