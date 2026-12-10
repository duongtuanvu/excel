import { readFileSync } from 'node:fs';
import * as XLSX from 'xlsx';
import type { Page, TestInfo } from '@playwright/test';
import { test, expect } from './account-fixture';
import { reviewLedgerImport } from './import-helper';
import { parseTT99Project } from '../../src/tt99-project';

const mimeType='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
function customFile(rows:unknown[][],name='sổ-riêng.xlsx') {
  const book=XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book,XLSX.utils.aoa_to_sheet(rows),'Dữ liệu');
  return {name,mimeType,buffer:XLSX.write(book,{type:'buffer',bookType:'xlsx'})};
}
const headers=['Booked on','Debit code','Credit code','Paid'];
const validRows=[['Sổ nội bộ'],headers,['04/03/2027','111','411','1.234,56'],['05/03/2027','112','411','2.000,01']];
async function openBCTC(page:Page) {
  await page.goto('/');
  await page.getByRole('button',{name:'BCTC',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Lập báo cáo tài chính',exact:true})).toBeVisible();
  if(await page.getByRole('button',{name:'Thiết lập & nhập sổ'}).isVisible())await page.getByRole('button',{name:'Thiết lập & nhập sổ'}).click();
  await page.getByLabel('Tên doanh nghiệp',{exact:true}).fill('MST 0123');
  await page.getByLabel('Ngày bắt đầu năm tài chính').fill('2027-01-01');
  await page.getByLabel('Ngày kết thúc năm tài chính').fill('2027-12-31');
}
async function configureJournal(page:Page) {
  const wizard=page.getByRole('region',{name:'Nhập sổ và ghép cột'});
  await wizard.getByLabel('Dòng tiêu đề',{exact:true}).fill('2');
  await wizard.getByRole('combobox',{name:'Loại sổ',exact:true}).selectOption('journal');
  for(const [field,col] of [['Ngày','1'],['Tài khoản Nợ','2'],['Tài khoản Có','3'],['Số tiền','4']])
    await wizard.getByLabel('Cột nguồn · '+field,{exact:true}).selectOption(col);
  await wizard.getByLabel('Định dạng số dạng chữ').selectOption('vi');
  await wizard.getByLabel('Đơn vị số tiền').selectOption('1000');
  await wizard.getByRole('combobox',{name:'Định dạng ngày',exact:true}).selectOption('dmy');
  return wizard;
}
async function dossier(page:Page,info:TestInfo) {
  const download=page.waitForEvent('download');
  await page.getByRole('button',{name:'Lưu hồ sơ',exact:true}).click();
  const path=info.outputPath('dossier-'+Date.now()+'.json');
  await (await download).saveAs(path);
  return parseTT99Project(readFileSync(path,'utf8'));
}

test('manual preview blocks invalid rows and imports exact scaled money only after review; cancellation retains the dossier',async({page},info)=>{
  await openBCTC(page);
  const rows=[...validRows.slice(0,3),['bad-date','112','411','2.000,01']];
  await page.getByLabel('Nhập sổ kế toán').setInputFiles(customFile(rows));
  const wizard=await configureJournal(page);
  await expect(wizard.getByRole('table').first()).toContainText('1.234,56');
  await wizard.getByRole('button',{name:'Kiểm tra dữ liệu',exact:true}).click();
  await expect(wizard.getByRole('alert')).toContainText('Dữ liệu!4');
  await expect(wizard.getByRole('button',{name:'Xác nhận nhập sổ',exact:true})).toBeDisabled();
  await wizard.getByRole('button',{name:'Sửa ghép cột',exact:true}).click();
  await wizard.getByLabel('Dòng bỏ qua (tổng cộng, ghi chú…)').fill('4');
  await wizard.getByRole('button',{name:'Kiểm tra dữ liệu',exact:true}).click();
  await expect(wizard).toContainText('1234560');
  await expect(wizard).toContainText('đã bỏ qua 1 dòng');
  await wizard.getByRole('checkbox',{name:'Lưu cấu hình ghép cột để dùng lại'}).check();
  await wizard.getByLabel('Tên cấu hình nhập sổ').fill('Sổ nội bộ');
  await wizard.getByRole('button',{name:'Xác nhận nhập sổ',exact:true}).click();
  await expect(wizard).toHaveCount(0);
  const first=await dossier(page,info);
  expect(first.journal).toHaveLength(1);
  expect(first.journal[0]).toMatchObject({date:'2027-03-04',amount:'1234560',period:'current'});
  expect(first.journal[0].source).toContain('Dữ liệu!3');
  const storage=await page.evaluate(()=>localStorage.getItem('kysheet.bctc.import.v1.test-user'));
  expect(storage).toContain('Sổ nội bộ');
  expect(storage).not.toMatch(/1234560|1\.234,56|excludedRows|endRow/);
  await page.getByLabel('Nhập sổ kế toán').setInputFiles(customFile(validRows,'thay-sổ.xlsx'));
  await configureJournal(page);
  await wizard.getByRole('button',{name:'Kiểm tra dữ liệu',exact:true}).click();
  await expect(wizard).toContainText('Thay dữ liệu đang có');
  await wizard.getByRole('button',{name:'Hủy nhập',exact:true}).click();
  expect((await dossier(page,info)).journal).toEqual(first.journal);
});

test('saved company profile survives reload, remaps reordered headers, resets row limits and rejects renamed headers',async({page},info)=>{
  await openBCTC(page);
  await page.getByLabel('Nhập sổ kế toán').setInputFiles(customFile(validRows));
  let wizard=await configureJournal(page);
  await wizard.getByRole('button',{name:'Kiểm tra dữ liệu',exact:true}).click();
  await wizard.getByRole('checkbox',{name:'Lưu cấu hình ghép cột để dùng lại'}).check();
  await wizard.getByLabel('Tên cấu hình nhập sổ').fill('Cấu hình A');
  await wizard.getByRole('button',{name:'Xác nhận nhập sổ',exact:true}).click();
  await page.reload();
  await page.getByRole('button',{name:'BCTC',exact:true}).click();
  await page.getByLabel('Tên doanh nghiệp',{exact:true}).fill('MST 0123');
  await page.getByLabel('Ngày bắt đầu năm tài chính').fill('2027-01-01');
  await page.getByLabel('Ngày kết thúc năm tài chính').fill('2027-12-31');
  const reordered=[['Sổ mới'],['Paid','Credit code','Booked on','Debit code'],['100,01','411','06/03/2027','111'],['200','411','07/03/2027','112'],['300','411','08/03/2027','111']];
  await page.getByLabel('Nhập sổ kế toán').setInputFiles(customFile(reordered));
  wizard=page.getByRole('region',{name:'Nhập sổ và ghép cột'});
  await wizard.getByLabel('Dòng tiêu đề',{exact:true}).fill('2');
  const profile=wizard.getByLabel('Cấu hình đã lưu trên thiết bị');
  await wizard.getByLabel('Doanh nghiệp / mã số thuế lưu cấu hình').fill('Other company');
  await expect(profile.getByRole('option')).toHaveCount(1);
  await wizard.getByLabel('Doanh nghiệp / mã số thuế lưu cấu hình').fill('mst 0123');
  await profile.selectOption({index:1});
  await wizard.getByRole('button',{name:'Áp dụng cấu hình',exact:true}).click();
  await expect(wizard.getByLabel('Cột nguồn · Ngày',{exact:true})).toHaveValue('3');
  await expect(wizard.getByLabel('Cột nguồn · Số tiền',{exact:true})).toHaveValue('1');
  await expect(wizard.getByLabel('Dòng dữ liệu cuối',{exact:true})).toHaveValue('5');
  await expect(wizard.getByLabel('Đơn vị số tiền')).toHaveValue('1000');
  await reviewLedgerImport(page);
  const imported=await dossier(page,info);
  expect(imported.journal.map((r:{amount:string})=>r.amount)).toEqual(['100010','200000','300000']);
  const renamed=[['Sổ mới'],['Paid renamed','Credit code','Booked on','Debit code'],...reordered.slice(2)];
  await page.getByLabel('Nhập sổ kế toán').setInputFiles(customFile(renamed));
  await wizard.getByLabel('Dòng tiêu đề',{exact:true}).fill('2');
  await profile.selectOption({index:1});
  await wizard.getByRole('button',{name:'Áp dụng cấu hình',exact:true}).click();
  await expect(wizard.getByRole('status')).toContainText('Tiêu đề đã đổi');
  await wizard.getByRole('button',{name:'Hủy nhập',exact:true}).click();
  expect((await dossier(page,info)).journal).toEqual(imported.journal);
});

test('manual mapping remains usable at 375 px and invalid header coordinates can be corrected',async({page})=>{
  await page.setViewportSize({width:375,height:812});
  await openBCTC(page);
  await page.getByLabel('Nhập sổ kế toán').setInputFiles(customFile(validRows));
  const wizard=await configureJournal(page);
  await expect(wizard.getByLabel('Cột nguồn · Số tiền',{exact:true})).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await wizard.getByLabel('Dòng tiêu đề',{exact:true}).fill('99');
  await wizard.getByRole('combobox',{name:'Loại sổ',exact:true}).selectOption('trial');
  await wizard.getByRole('button',{name:'Kiểm tra dữ liệu',exact:true}).click();
  await expect(wizard.getByRole('button',{name:'Xác nhận nhập sổ',exact:true})).toBeDisabled();
  await wizard.getByRole('button',{name:'Sửa ghép cột',exact:true}).click();
  await configureJournal(page);
  await wizard.getByRole('button',{name:'Kiểm tra dữ liệu',exact:true}).click();
  await expect(wizard.getByRole('button',{name:'Xác nhận nhập sổ',exact:true})).toBeEnabled();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});
