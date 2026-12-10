import { readFileSync } from 'node:fs';
import * as XLSX from 'xlsx';
import {test,expect} from './account-fixture';
import {emptyTT99Project,serializeTT99Project} from '../../src/tt99-project';
import {activeForms,statementDefinitions} from '../../src/bctc-regimes';

test('switch regimes, choose TT133 options and reopen the saved settings', async ({page},info) => {
  await page.goto('/');
  await page.getByRole('button',{name:'BCTC',exact:true}).click();
  await page.getByLabel('Chế độ kế toán',{exact:true}).selectOption('TT133');
  await expect(page.getByRole('button',{name:'B01a-DNN',exact:true})).toBeVisible();
  await expect(page.getByRole('button',{name:'B03-DNN',exact:true})).toHaveCount(0);
  await page.getByLabel('Lập B03-DNN (tùy chọn)').check();
  await expect(page.getByRole('button',{name:'B03-DNN',exact:true})).toBeVisible();
  await page.getByLabel('Mẫu báo cáo tình hình tài chính').selectOption('b');
  await expect(page.getByRole('button',{name:'B01b-DNN',exact:true})).toBeVisible();
  const pending=page.waitForEvent('download');
  await page.getByRole('button',{name:'Lưu hồ sơ',exact:true}).click();
  const path=info.outputPath('tt133.json'); await (await pending).saveAs(path);
  await page.getByLabel('Chế độ kế toán',{exact:true}).selectOption('TT58');
  await expect(page.getByRole('button',{name:'B01-DNSN',exact:true})).toBeVisible();
  await page.getByLabel('Tệp hồ sơ BCTC').setInputFiles({name:'tt133.json',mimeType:'application/json',buffer:readFileSync(path)});
  await page.getByRole('button',{name:'Xác nhận thay dữ liệu',exact:true}).click();
  await expect(page.getByLabel('Chế độ kế toán',{exact:true})).toHaveValue('TT133');
  await expect(page.getByLabel('Mẫu báo cáo tình hình tài chính')).toHaveValue('b');
  await expect(page.getByLabel('Lập B03-DNN (tùy chọn)')).toBeChecked();
});

test('TT58 final download and regime-change confirmation retain the original until accepted', async ({page},info) => {
  const p={...emptyTT99Project(),regime:'TT58' as const,start:'2027-01-01',end:'2027-12-31',name:'Công ty thử',address:'Hà Nội'};
  for(const form of activeForms(p)) for(const row of statementDefinitions(form,p).filter(r=>!r.terms)) for(const period of ['current','prior'] as const)
    p.lines.push({form,code:row.code,period,amount:form==='B01' && ['110','410'].includes(row.code)?'100':'0',source:'Sổ kiểm thử đã đối chiếu'});
  await page.goto('/');await page.getByRole('button',{name:'BCTC',exact:true}).click();
  await page.getByLabel('Tệp hồ sơ BCTC').setInputFiles({name:'micro.json',mimeType:'application/json',buffer:Buffer.from(serializeTT99Project(p))});
  await expect(page.getByRole('button',{name:'Xuất BCTC Excel',exact:true})).toBeEnabled();
  const pending=page.waitForEvent('download');await page.getByRole('button',{name:'Xuất BCTC Excel',exact:true}).click();
  const path=info.outputPath('micro.xlsx');await (await pending).saveAs(path);
  expect(XLSX.read(readFileSync(path)).SheetNames).toEqual(['B01-DNSN','B02-DNSN']);
  await page.getByLabel('Chế độ kế toán',{exact:true}).selectOption('TT133');
  await page.getByRole('button',{name:'Giữ hồ sơ hiện tại',exact:true}).click();
  await expect(page.getByLabel('Chế độ kế toán',{exact:true})).toHaveValue('TT58');
  await page.getByLabel('Chế độ kế toán',{exact:true}).selectOption('TT133');
  await page.getByRole('button',{name:'Xác nhận thay dữ liệu',exact:true}).click();
  await expect(page.getByRole('button',{name:'Xuất BCTC Excel',exact:true})).toBeDisabled();
  await expect(page.locator('tr[data-code="110"]').getByRole('button').first()).toHaveText('Cần bổ sung');
});
