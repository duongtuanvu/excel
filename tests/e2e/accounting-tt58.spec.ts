import { expect, test } from './account-fixture';
import { tt58Template } from '../../src/accounting/tt58-tsv';

test('TT58 draft is local on mobile, retains amount and invalidates export after changing the period', async ({ page, browserName }) => {
  await page.setViewportSize({width:375,height:812});
  const outward: string[] = [];
  page.on('request',r=>{ if ((r.postData() ?? '').includes('9007199254740993.01')) outward.push(r.url()); });
  await page.goto('/');
  await page.getByRole('button',{name:'Lập BCTC'}).click();
  const panel = page.getByRole('main',{name:'Lập BCTC'});
  await panel.getByLabel('Tên doanh nghiệp').fill('Doanh nghiệp kiểm thử');
  await panel.getByLabel('Địa chỉ doanh nghiệp').fill('Dữ liệu tổng hợp');
  await panel.getByLabel('Bắt đầu kỳ').fill('2026-07-01');
  await panel.getByLabel('Kết thúc kỳ').fill('2027-06-30');
  await panel.getByLabel('Doanh nghiệp siêu nhỏ').selectOption('true');
  await panel.getByLabel('Thuế GTGT').selectOption('deduction');
  await panel.getByLabel('Thuế TNDN').selectOption('taxable-income');
  await panel.getByLabel('Quy định khác về lập/nộp BCTC').selectOption('none');
  const tsv = tt58Template('compile').replace('B01-DNSN\t110\tHiện tại\t\t','B01-DNSN\t110\tHiện tại\t9007199254740993.01\tS2d!D5');
  await panel.getByLabel('Tệp chỉ tiêu nguồn TSV').setInputFiles({name:'mau.tsv',mimeType:'text/tab-separated-values',buffer:Buffer.from(tsv)});
  await panel.getByRole('button',{name:'Lập và kiểm tra bản nháp'}).click();
  await expect(panel.getByRole('cell',{name:/9007199254740993[.]01/})).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
  if (process.env.KYSHEET_PDF_TEST_FILE && browserName === 'chromium') {
    await page.pdf({path:process.env.KYSHEET_PDF_TEST_FILE,preferCSSPageSize:true});
  }
  const download = page.waitForEvent('download');
  await panel.getByRole('button',{name:'Xuất Excel bản nháp'}).click();
  expect((await download).suggestedFilename()).toContain('BAN-NHAP');
  await panel.getByLabel('Kết thúc kỳ').fill('2027-06-29');
  await expect(panel.getByRole('button',{name:'Xuất Excel bản nháp'})).toHaveCount(0);
  expect(outward).toEqual([]);
});

test('independent BCTC validator shows a one-dong error and does not offer official export', async ({page}) => {
  await page.goto('/');
  await page.getByRole('button',{name:'Kiểm tra BCTC'}).click();
  const panel = page.getByRole('main',{name:'Kiểm tra BCTC'});
  const tsv = ['Mẫu\tMã\tKỳ\tGiá trị\tCăn cứ','B02-DNSN\t01\tHiện tại\t100\t','B02-DNSN\t02\tHiện tại\t40\t','B02-DNSN\t03\tHiện tại\t61\t'].join('\n');
  await panel.getByLabel('Tệp báo cáo TT58 TSV').setInputFiles({name:'bao-cao.tsv',mimeType:'text/tab-separated-values',buffer:Buffer.from(tsv)});
  await panel.getByRole('button',{name:'Kiểm tra số học'}).click();
  await expect(panel.getByText(/Lệch 1 VND/)).toBeVisible();
  await expect(panel.getByText(/Đối chiếu sổ: chưa thực hiện/)).toBeVisible();
  await expect(panel.getByRole('button',{name:/Xuất/})).toHaveCount(0);
  const audit=page.waitForEvent('download');
  await panel.getByRole('button',{name:'Tải kết quả kiểm tra nội bộ'}).click();
  expect((await audit).suggestedFilename()).toBe('KySheet-TT58-KET-QUA-NOI-BO.xlsx');

});

test('validator offers TT133 B02 explicitly and requires a fresh file after switching', async ({page})=>{
  await page.goto('/');
  await page.getByRole('button',{name:'Kiểm tra BCTC'}).click();
  await page.getByLabel('Chọn chế độ kiểm tra').selectOption('B02-DNN');
  await expect(page.getByText('Chỉ kiểm tra số học B02-DNN mẫu mặc định.',{exact:false})).toBeVisible();
  const tsv = ['Mẫu\tMã\tKỳ\tGiá trị\tCăn cứ','B02-DNN\t50\tHiện tại\t100\t','B02-DNN\t51\tHiện tại\t20\t','B02-DNN\t60\tHiện tại\t81\t'].join('\n');
  await page.getByLabel('Tệp báo cáo TT133 TSV').setInputFiles({name:'bao-cao.tsv',mimeType:'text/tab-separated-values',buffer:Buffer.from(tsv)});
  await page.getByRole('button',{name:'Kiểm tra số học'}).click();
  await expect(page.getByText(/Lệch 1 VND/)).toBeVisible();
  await page.getByLabel('Chọn chế độ kiểm tra').selectOption('TT58');
  await expect(page.getByRole('button',{name:'Kiểm tra số học'})).toBeDisabled();
  await expect(page.getByText(/Lệch 1 VND/)).toHaveCount(0);
});

test('TT99 can cancel a local import worker without modifying the open project', async ({page})=>{
  await page.goto('/');
  await page.getByRole('button',{name:'BCTC TT99'}).click();
  let unpause: () => void = () => {};
  const hold = new Promise<void>(resolve=>{unpause=resolve;});
  await page.route('**/assets/tt99-upload.worker-*.js',async route=>{
    await hold;
    await route.continue().catch(()=>{});
  });
  try {
    await page.getByLabel('Tên doanh nghiệp',{exact:true}).fill('Hồ sơ đang mở');
    const uploader = page.getByLabel('Nhập sổ kế toán',{exact:true});
    await uploader.setInputFiles({name:'pending.tsv',mimeType:'text/tab-separated-values',buffer:Buffer.from('nguồn đang đọc')});
    await page.getByRole('button',{name:'Dừng nhập tệp'}).click();
    await expect(page.getByText('Đã dừng nhập tệp. Hồ sơ hiện tại chưa thay đổi.')).toBeVisible();
    await expect(page.getByLabel('Tên doanh nghiệp',{exact:true})).toHaveValue('Hồ sơ đang mở');
    await expect(page.getByRole('button',{name:'Dừng nhập tệp'})).toHaveCount(0);
  } finally { unpause(); }
});

test('TT133 B01a exposes exact balance mismatch and sign error without changing reported values', async ({page})=>{
  await page.goto('/');
  await page.getByRole('button',{name:'Kiểm tra BCTC'}).click();
  await page.getByLabel('Chọn chế độ kiểm tra').selectOption('B01a-DNN');
  const tsv = ['Mẫu\tMã\tKỳ\tGiá trị\tCăn cứ','B01a-DNN\t152\tHiện tại\t12\t','B01a-DNN\t200\tHiện tại\t1000\t','B01a-DNN\t500\tHiện tại\t999\t'].join('\n');
  await page.getByLabel('Tệp báo cáo TT133 TSV').setInputFiles({name:'can-doi.tsv',mimeType:'text/tab-separated-values',buffer:Buffer.from(tsv)});
  await page.getByRole('button',{name:'Kiểm tra số học'}).click();
  await expect(page.getByText(/Lệch 1 VND/)).toBeVisible();
  await expect(page.getByText(/Chỉ tiêu phải được trình bày âm hoặc bằng 0/)).toBeVisible();
  await expect(page.getByRole('table',{name:/Báo cáo tình hình tài chính/}).getByRole('cell',{name:/^999/})).toBeVisible();
});

test('TT133 B01b checks the classified balance without inferring missing ledger details', async ({page})=>{
  await page.goto('/');
  await page.getByRole('button',{name:'Kiểm tra BCTC'}).click();
  await page.getByLabel('Chọn chế độ kiểm tra').selectOption('B01b-DNN');
  const tsv = ['Mẫu\tMã\tKỳ\tGiá trị\tCăn cứ','B01b-DNN\t300\tHiện tại\t9007199254740993.01\t','B01b-DNN\t600\tHiện tại\t9007199254740993.00\t'].join('\n');
  await page.getByLabel('Tệp báo cáo TT133 TSV').setInputFiles({name:'phan-loai.tsv',mimeType:'text/tab-separated-values',buffer:Buffer.from(tsv)});
  await page.getByRole('button',{name:'Kiểm tra số học'}).click();
  await expect(page.getByText(/300 = 600.*Lệch 0\.01 VND/)).toBeVisible();
  await expect(page.getByRole('table',{name:/ngắn hạn \/ dài hạn/}).getByRole('cell',{name:/^9007199254740993\.01/})).toBeVisible();
  await expect(page.getByText(/Đối chiếu sổ: chưa thực hiện/)).toBeVisible();
});

test('TT133 B03 direct checks the exchange adjustment and preserves the reported amount', async ({page})=>{
  await page.goto('/');
  await page.getByRole('button',{name:'Kiểm tra BCTC'}).click();
  await page.getByLabel('Chọn chế độ kiểm tra').selectOption('B03-DNN');
  const tsv = ['Mẫu\tMã\tKỳ\tGiá trị\tCăn cứ','B03-DNN\t50\tHiện tại\t180\t','B03-DNN\t60\tHiện tại\t50\t',
    'B03-DNN\t61\tHiện tại\t-30\t','B03-DNN\t70\tHiện tại\t230\t'].join('\n');
  await page.getByLabel('Tệp báo cáo TT133 TSV').setInputFiles({name:'luu-chuyen.tsv',mimeType:'text/tab-separated-values',buffer:Buffer.from(tsv)});
  await page.getByRole('button',{name:'Kiểm tra số học'}).click();
  await expect(page.getByText(/50 \+ 60 \+ 61.*Lệch 30 VND/)).toBeVisible();
  await expect(page.getByRole('table',{name:/lưu chuyển tiền tệ.*trực tiếp/i}).getByRole('cell',{name:/^230/})).toBeVisible();
});

test('TT133 B01a+B03 reconciles same-period opening and closing cash only after user confirms scope', async ({page})=>{
  await page.goto('/');
  await page.getByRole('button',{name:'Kiểm tra BCTC'}).click();
  await page.getByLabel('Chọn chế độ kiểm tra').selectOption('B01a+B03');
  const tsv = ['Mẫu\tMã\tKỳ\tGiá trị\tCăn cứ','B01a-DNN\t110\tHiện tại\t101\t','B01a-DNN\t110\tSo sánh\t50\t',
    'B03-DNN\t60\tHiện tại\t50\t','B03-DNN\t70\tHiện tại\t100\t'].join('\n');
  await page.getByLabel('Tệp báo cáo TT133 TSV').setInputFiles({name:'doi-chieu.tsv',mimeType:'text/tab-separated-values',buffer:Buffer.from(tsv)});
  const check = page.getByRole('button',{name:'Kiểm tra số học'});
  await expect(check).toBeDisabled();
  await page.getByRole('checkbox',{name:/Hai báo cáo cùng doanh nghiệp/}).check();
  await check.click();
  const link = page.getByText(/B03\.70 = B01a-DNN\.110.*Lệch -1 VND/).getByRole('link',{name:'B03-DNN · 70'});
  await link.click();
  await expect(page.getByRole('table',{name:/lưu chuyển tiền tệ.*trực tiếp/i})).toBeVisible();
  await page.getByRole('checkbox',{name:/Hai báo cáo cùng doanh nghiệp/}).uncheck();
  await expect(page.getByRole('region',{name:'Kết quả kiểm tra'})).toHaveCount(0);
});

test('TT133 draft scopes the form, checks cash, and labels Excel/PDF output as draft', async ({page})=>{
  await page.goto('/');
  await page.getByRole('button',{name:'Lập BCTC',exact:true}).click();
  const panel = page.getByRole('main',{name:'Lập BCTC',exact:true});
  await panel.getByLabel('Thông tư lập bản nháp').selectOption('TT133');
  await panel.getByLabel('Mẫu tình hình tài chính').selectOption('B01b-DNN');
  await panel.getByLabel('Thêm B03-DNN theo phương pháp trực tiếp').check();
  await panel.getByLabel('Tên doanh nghiệp').fill('Doanh nghiệp mô phỏng');
  await panel.getByLabel('Địa chỉ doanh nghiệp').fill('Địa chỉ mẫu');
  await panel.getByLabel('Bắt đầu kỳ').fill('2026-01-01');
  await panel.getByLabel('Kết thúc kỳ').fill('2026-12-31');
  const tsv = ['Mẫu\tMã\tKỳ\tGiá trị\tCăn cứ','B01b-DNN\t110\tSo sánh\t100\tSổ đầu năm',
    'B02-DNN\t01\tHiện tại\t1000\tSổ doanh thu','B03-DNN\t60\tHiện tại\t99\tSổ tiền'].join('\n');
  await panel.getByLabel('Tệp chỉ tiêu nguồn TSV').setInputFiles({name:'tt133.tsv',mimeType:'text/tab-separated-values',buffer:Buffer.from(tsv)});
  const compile = panel.getByRole('button',{name:'Lập và kiểm tra bản nháp'});
  await expect(compile).toBeDisabled();
  await panel.getByLabel('Doanh nghiệp thuộc phạm vi TT133 và hoạt động liên tục').check();
  await compile.click();
  await expect(panel.getByText(/B03\.60 = B01b-DNN\.110.*Lệch -1 VND/)).toBeVisible();
  const downloaded = page.waitForEvent('download');
  await panel.getByRole('button',{name:'Xuất Excel bản nháp'}).click();
  expect((await downloaded).suggestedFilename()).toBe('KySheet-TT133-BAN-NHAP.xlsx');
  await page.emulateMedia({media:'print'});
  await expect(page.locator('.finance-paper').getByText('B03-DNN · Thông tư 133/2016/TT-BTC')).toBeVisible();
});

test('TT99 B02 independent validation flags deferred-tax mismatch and does not export official files', async ({page})=>{
  await page.goto('/');
  await page.getByRole('button',{name:'Kiểm tra BCTC'}).click();
  await page.getByLabel('Chọn chế độ kiểm tra').selectOption('TT99');
  const tsv = ['Mẫu\tMã\tKỳ\tGiá trị\tCăn cứ','B02-DN\t50\tHiện tại\t360\t',
    'B02-DN\t51\tHiện tại\t30\t','B02-DN\t52\tHiện tại\t-10\t','B02-DN\t60\tHiện tại\t330\t'].join('\n');
  await page.getByLabel('Tệp báo cáo TT99 TSV').setInputFiles({name:'tt99.tsv',mimeType:'text/tab-separated-values',buffer:Buffer.from(tsv)});
  await page.getByRole('button',{name:'Kiểm tra số học'}).click();
  await expect(page.getByText(/50 − 51 − 52.*Lệch -10 VND/)).toBeVisible();
  await expect(page.getByRole('button',{name:'Xuất Excel bản nháp'})).toHaveCount(0);
});

test('TT99 indirect B03 uses a separate worksheet shape and cannot reuse a direct file',async({page})=>{
  await page.goto('/');
  await page.getByRole('button',{name:'Kiểm tra BCTC'}).click();
  await page.getByLabel('Chọn chế độ kiểm tra').selectOption('TT99');
  const method = page.getByLabel('Mẫu TT99 kiểm tra');
  const upload = (s:string)=>page.getByLabel('Tệp báo cáo TT99 TSV').setInputFiles({name:'cash.tsv',mimeType:'text/tab-separated-values',
    buffer:Buffer.from(['Mẫu\tMã\tKỳ\tGiá trị\tCăn cứ',s].join('\n'))});
  const go = page.getByRole('button',{name:'Kiểm tra số học'});
  await method.selectOption('cash-direct');
  await upload('B03-DN\t01\tHiện tại\t400\t');
  await method.selectOption('cash-indirect');
  await expect(go).toBeDisabled();
  await upload(['B03-DN\t01\tHiện tại\t140\t','B03-DN\t02\tHiện tại\t30\t','B03-DN\t03\tHiện tại\t2\t','B03-DN\t04\tHiện tại\t-3\t',
    'B03-DN\t05\tHiện tại\t-9\t','B03-DN\t06\tHiện tại\t10\t','B03-DN\t07\tHiện tại\t0\t','B03-DN\t08\tHiện tại\t171\t'].join('\n'));
  await go.click();
  await expect(page.getByText(/01 \+ 02 \+ 03 \+ 04 \+ 05 \+ 06 \+ 07.*Lệch 1 VND/)).toBeVisible();
  await expect(page.getByRole('table',{name:/lưu chuyển tiền tệ.*gián tiếp/i})).toBeVisible();
});

test('TT99 B01 stock variant checks capital breakdown and balance inequality',async({page})=>{
  await page.goto('/');
  await page.getByRole('button',{name:'Kiểm tra BCTC'}).click();
  await page.getByLabel('Chọn chế độ kiểm tra').selectOption('TT99');
  await page.getByLabel('Mẫu TT99 kiểm tra').selectOption('balance-stock');
  const tsv = ['Mẫu\tMã\tKỳ\tGiá trị\tCăn cứ','B01-DN\t280\tHiện tại\t500\t','B01-DN\t440\tHiện tại\t499\t',
    'B01-DN\t411\tHiện tại\t500\t','B01-DN\t411a\tHiện tại\t200\t','B01-DN\t411b\tHiện tại\t298\t'].join('\n');
  await page.getByLabel('Tệp báo cáo TT99 TSV').setInputFiles({name:'balance.tsv',mimeType:'text/tab-separated-values',buffer:Buffer.from(tsv)});
  await page.getByRole('button',{name:'Kiểm tra số học'}).click();
  await expect(page.getByText(/411a \+ 411b.*Lệch 2 VND/)).toBeVisible();
  await expect(page.getByText(/280 = 440.*Lệch 1 VND/)).toBeVisible();
  await expect(page.getByRole('columnheader',{name:'Số đầu năm'})).toBeVisible();
});

test('TT133 indirect shows its own subtotal and does not mix with the direct form',async({page})=>{
  await page.goto('/');
  await page.getByRole('button',{name:'Kiểm tra BCTC'}).click();
  await page.getByLabel('Chọn chế độ kiểm tra').selectOption('B03-DNN-indirect');
  const tsv = ['Mẫu\tMã\tKỳ\tGiá trị\tCăn cứ',
    ...['03','04','05','06','07','08'].map(k=>'B03-DNN\t'+k+'\tHiện tại\t1\t'),
    'B03-DNN\t02\tHiện tại\t5\t'].join('\n');
  await page.getByLabel('Tệp báo cáo TT133 TSV').setInputFiles({name:'b03.tsv',mimeType:'text/tab-separated-values',buffer:Buffer.from(tsv)});
  await page.getByRole('button',{name:'Kiểm tra số học'}).click();
  await expect(page.getByText(/03 \+ 04 \+ 05 \+ 06 \+ 07 \+ 08.*Lệch -1 VND/)).toBeVisible();
  await expect(page.getByRole('table',{name:/lưu chuyển tiền tệ.*gián tiếp/i})).toBeVisible();
});

test('TT133 F01 preserves blanks and gates grand totals on account scope',async({page})=>{
  await page.goto('/');
  await page.getByRole('button',{name:'Kiểm tra BCTC'}).click();
  await page.getByLabel('Chọn chế độ kiểm tra').selectOption('F01');
  const tsv = ['Mã tài khoản\tTên tài khoản\tCộng tổng\tNợ đầu kỳ\tCó đầu kỳ\tNợ phát sinh\tCó phát sinh\tNợ cuối kỳ\tCó cuối kỳ\tCăn cứ',
    '111\tTiền\tCó\t100\t0\t0\t0\t99\t0\tSổ tiền',
    '411\tVốn\tCó\t0\t100\t0\t0\t0\t100\tSổ vốn',
    'TỔNG\tTổng cộng\t\t100\t100\t0\t0\t100\t100\tF01 nguồn'].join('\n');
  await page.getByLabel('Tệp F01-DNN TSV').setInputFiles({name:'f01.tsv',mimeType:'text/tab-separated-values',buffer:Buffer.from(tsv)});
  const action=page.getByRole('button',{name:'Kiểm tra F01-DNN',exact:true});
  await action.click();
  await expect(page.getByText(/111 · ERROR.*Lệch -1 VND/)).toBeVisible();
  await expect(page.getByRole('table',{name:'Đối chiếu dòng tổng F01-DNN'})).toHaveCount(0);
  await page.getByRole('checkbox',{name:/không tính trùng tổng hợp/}).check();
  await action.click();
  await expect(page.getByRole('table',{name:'Đối chiếu dòng tổng F01-DNN'})).toBeVisible();
  await expect(page.getByText(/Nợ cuối kỳ = Có cuối kỳ.*Lệch -1 VND/)).toBeVisible();
});

test('TT58 compares a reported balance to supporting cash and asset rows without substituting it',async({page})=>{
  await page.goto('/');
  await page.getByRole('button',{name:'Kiểm tra BCTC'}).click();
  const type='text/tab-separated-values';
  await page.getByLabel('Tệp báo cáo TT58 TSV').setInputFiles({name:'bao-cao.tsv',mimeType:type,buffer:Buffer.from(
    'Mẫu\tMã\tKỳ\tGiá trị\tCăn cứ\nB01-DNSN\t110\tHiện tại\t49\t\nB01-DNSN\t140\tHiện tại\t80\t\nB01-DNSN\t120\tHiện tại\t74\t\nB02-DNSN\t10\tHiện tại\t30\t')});
  await page.getByText('Chi tiết sổ TT58 (tùy chọn)',{exact:true}).click();
  const s='Kỳ\tNhóm\tMã dòng sổ\tSố dư tiền hoặc nguyên giá\tHao mòn lũy kế\tCăn cứ\n'+
    'Cuối năm\tTiền mặt\tQ1\t20\t\tSổ quỹ\nCuối năm\tTiền gửi không kỳ hạn\tNH1\t30\t\tSổ tiền\n'+
    'Cuối năm\tTSCĐ\tC1\t100\t20\tSổ TSCĐ\nCuối năm\tNợ phải thu\tCN1\t75\t\tS4a\nNăm nay\tChi phí thuế TNDN trong kỳ\tTH1\t45\t\tS2b';
  await page.getByLabel('Tệp chi tiết sổ TT58').setInputFiles({name:'chi-tiet.tsv',mimeType:type,buffer:Buffer.from(s)});
  const run=page.getByRole('button',{name:'Kiểm tra số học'});
  await expect(run).toBeDisabled();
  await page.getByRole('checkbox',{name:/Đã đối chiếu cùng doanh nghiệp/}).check();
  await run.click();
  await expect(page.getByText(/Chi phí thuế TNDN = thuế TNDN.*Lệch -15 VND/)).toBeVisible();
  await expect(page.getByText(/Nợ phải thu = tổng số dư.*Lệch -1 VND/)).toBeVisible();
  await expect(page.getByText(/Tiền = tiền mặt \+ tiền gửi không kỳ hạn.*Lệch -1 VND/)).toBeVisible();
  await expect(page.getByRole('table',{name:/tình hình tài chính/i}).getByRole('cell',{name:/^49/})).toBeVisible();
});

test('TT99 same-set checking waits for confirmation and compares pretax and opening or closing cash',async({page})=>{
  await page.goto('/');
  await page.getByRole('button',{name:'Kiểm tra BCTC'}).click();
  await page.getByLabel('Chọn chế độ kiểm tra').selectOption('TT99');
  await page.getByLabel('Mẫu TT99 kiểm tra').selectOption('set-indirect');
  const tsv=['Mẫu\tMã\tKỳ\tGiá trị\tCăn cứ','B01-DN\t110\tSo sánh\t50\t','B01-DN\t110\tHiện tại\t101\t',
    'B02-DN\t50\tHiện tại\t73\t','B03-DN\t01\tHiện tại\t70\t','B03-DN\t60\tHiện tại\t50\t','B03-DN\t70\tHiện tại\t100\t'].join('\n');
  await page.getByLabel('Tệp báo cáo TT99 TSV').setInputFiles({name:'tt99-bo.tsv',mimeType:'text/tab-separated-values',buffer:Buffer.from(tsv)});
  const run=page.getByRole('button',{name:'Kiểm tra số học'});
  await expect(run).toBeDisabled();
  await page.getByRole('checkbox',{name:/Ba báo cáo cùng doanh nghiệp/}).check();
  await run.click();
  await expect(page.getByText(/B03\.70 = B01\.110.*Lệch -1 VND/)).toBeVisible();
  await expect(page.getByText(/B03\.01 = B02\.50.*Lệch -3 VND/)).toBeVisible();
});

test('TT133 B09 shows partial coverage, preserves values and checks tax against B02',async({page})=>{
  await page.goto('/');
  await page.getByRole('button',{name:'Kiểm tra BCTC'}).click();
  await page.getByLabel('Chọn chế độ kiểm tra').selectOption('B02+B09');
  const tsv=[
    'Mẫu\tMã\tKỳ\tGiá trị\tCăn cứ','B09-DNN\tVI9.1\tHiện tại\t21\tThuế năm',
    'B09-DNN\tVI9.2\tHiện tại\t-4\tĐiều chỉnh','B09-DNN\tVI9.T\tHiện tại\t17\tThuyết minh',
    'B02-DNN\t51\tHiện tại\t16\tBáo cáo','B09-DNN\tVI3.T\tHiện tại\t13\tThuyết minh','B02-DNN\t11\tHiện tại\t12\tBáo cáo',
    'B02-DNN\t22\tHiện tại\t89\tBáo cáo',
    ...['40','20','15','10','20','5','20'].map((x,i)=>'B09-DNN\tVI5.'+(i+1)+'\tHiện tại\t'+x+'\tThuyết minh'),
  ].join('\n');
  await page.getByLabel('Tệp báo cáo TT133 TSV').setInputFiles({name:'thuyet-minh.tsv',mimeType:'text/tab-separated-values',buffer:Buffer.from(tsv)});
  const run=page.getByRole('button',{name:'Kiểm tra số học'});
  await expect(run).toBeDisabled();
  await page.getByRole('checkbox',{name:/Hai báo cáo cùng doanh nghiệp/}).check();
  await run.click();
  await expect(page.getByText(/B09 VI.9.*B02.51.*Lệch 1 VND/)).toBeVisible();
  await expect(page.getByText(/B09 VI3.T = B02.11.*Lệch 1 VND/)).toBeVisible();
  await expect(page.getByText(/B02.22 = tổng chi phí VI.5.*Lệch -1 VND/)).toBeVisible();
  await expect(page.getByText(/không kiểm tra được toàn bộ bản thuyết minh/)).toBeVisible();
  await page.getByRole('button',{name:'B09-DNN',exact:true}).click();
  await expect(page.getByRole('table',{name:/trích mục VI.7/i}).getByRole('cell',{name:/^17/})).toBeVisible();
});

test('TT133 drafts F01 from the provided ledger values and includes the same table in print and Excel',async({page,browserName})=>{
  await page.goto('/');
  await page.getByRole('button',{name:'Lập BCTC',exact:true}).click();
  await page.getByLabel('Thông tư lập bản nháp').selectOption('TT133');
  await page.getByLabel('Tên doanh nghiệp').fill('Doanh nghiệp mẫu');
  await page.getByLabel('Địa chỉ doanh nghiệp').fill('Địa chỉ mẫu');
  await page.getByLabel('Bắt đầu kỳ').fill('2026-01-01');
  await page.getByLabel('Kết thúc kỳ').fill('2026-12-31');
  await page.getByRole('checkbox',{name:/Doanh nghiệp thuộc phạm vi TT133/}).check();
  const type='text/tab-separated-values';
  await page.getByLabel('Tệp chỉ tiêu nguồn TSV').setInputFiles({name:'tt133.tsv',mimeType:type,
    buffer:Buffer.from('Mẫu\tMã\tKỳ\tGiá trị\tCăn cứ\nB01a-DNN\t110\tHiện tại\t105\tSổ tiền')});
  await page.getByText('Thêm bảng cân đối tài khoản F01-DNN (tùy chọn)',{exact:true}).click();
  const src=['Mã tài khoản\tTên tài khoản\tCộng tổng\tNợ đầu kỳ\tCó đầu kỳ\tNợ phát sinh\tCó phát sinh\tNợ cuối kỳ\tCó cuối kỳ\tCăn cứ',
    '111\tTiền\tCó\t100\t0\t5\t0\t105\t0\tSổ Cái',
    '411\tVốn\tCó\t0\t100\t0\t5\t0\t105\tSổ Cái'].join('\n');
  await page.getByLabel('Tệp nguồn lập F01-DNN').setInputFiles({name:'so-cai.tsv',mimeType:type,buffer:Buffer.from(src)});
  const run=page.getByRole('button',{name:'Lập và kiểm tra bản nháp'});
  await expect(run).toBeDisabled();
  await page.getByRole('checkbox',{name:/Sổ F01 đúng doanh nghiệp/}).check();
  await run.click();
  await page.getByRole('button',{name:'F01-DNN',exact:true}).click();
  const table=page.getByRole('region',{name:'Bảng F01-DNN'});
  await expect(table.getByRole('row',{name:/111/})).toContainText('105');
  const downloaded=page.waitForEvent('download');
  await page.getByRole('button',{name:'Xuất Excel bản nháp'}).click();
  expect((await downloaded).suggestedFilename()).toBe('KySheet-TT133-BAN-NHAP.xlsx');
  await page.emulateMedia({media:'print'});
  await expect(page.locator('.finance-paper').getByRole('row',{name:/111/})).toContainText('105');
  if (process.env.KYSHEET_PDF_F01 && browserName==='chromium') await page.pdf({path:process.env.KYSHEET_PDF_F01,preferCSSPageSize:true});
  await page.emulateMedia({media:'screen'});
  await page.getByLabel('Địa chỉ doanh nghiệp').fill('Địa chỉ đổi');
  await expect(run).toBeDisabled();
  await expect(page.getByRole('button',{name:'Xuất Excel bản nháp'})).toHaveCount(0);
});

test('TT99 B09 checks only the verified note tables and shows cash and tax discrepancies',async({page})=>{
  await page.goto('/');
  await page.getByRole('button',{name:'Kiểm tra BCTC'}).click();
  await page.getByLabel('Chọn chế độ kiểm tra').selectOption('TT99');
  await page.getByLabel('Mẫu TT99 kiểm tra').selectOption('set-notes');
  const tsv=['Mẫu\tMã\tKỳ\tGiá trị\tCăn cứ','B01-DN\t110\tHiện tại\t81\t','B09-DN\tV1.T\tHiện tại\t80\t',
    'B02-DN\t52\tHiện tại\t-4\t','B09-DN\tVII11.D\tHiện tại\t-5\t',
    'B02-DN\t21\tHiện tại\t-5\t','B09-DN\tVII4.T\tHiện tại\t-4\t',
    'B01-DN\t131\tSo sánh\t55\t','B09-DN\tV3.S\tSo sánh\t57\t'].join('\n');
  await page.getByLabel('Tệp báo cáo TT99 TSV').setInputFiles({name:'thu-b09.tsv',mimeType:'text/tab-separated-values',buffer:Buffer.from(tsv)});
  const run=page.getByRole('button',{name:'Kiểm tra số học'});
  await expect(run).toBeDisabled();
  await page.getByRole('checkbox',{name:/Ba báo cáo cùng doanh nghiệp/}).check();
  await run.click();
  await expect(page.getByText(/B09 V.1 Cộng = B01.110.*Lệch -1 VND/)).toBeVisible();
  await expect(page.getByText(/Thuế hoãn lại = B02.52.*Lệch -1 VND/)).toBeVisible();
  await expect(page.getByText(/B09 VII4.T = B02.21.*Lệch 1 VND/)).toBeVisible();
  await expect(page.getByText(/B09 V3.S = B01.131 \(đầu năm\).*Lệch 2 VND/)).toBeVisible();
  await expect(page.getByText(/chưa kiểm toàn bộ B09-DN/)).toBeVisible();
  await page.getByRole('button',{name:'B09-DN',exact:true}).click();
  await expect(page.getByRole('columnheader',{name:'Đầu năm / Năm trước'})).toBeVisible();
});

test('TT58 builds B02 from book data without a dummy statement file',async({page})=>{
  await page.goto('/');
  await page.getByRole('button',{name:'Lập BCTC',exact:true}).click();
  const panel=page.getByRole('main',{name:'Lập BCTC'});
  await panel.getByLabel('Tên doanh nghiệp').fill('Công ty mẫu');
  await panel.getByLabel('Địa chỉ doanh nghiệp').fill('Địa chỉ mẫu');
  await panel.getByLabel('Bắt đầu kỳ').fill('2026-07-01');
  await panel.getByLabel('Kết thúc kỳ').fill('2027-06-30');
  await panel.getByLabel('Doanh nghiệp siêu nhỏ').selectOption('true');
  await panel.getByLabel('Thuế GTGT').selectOption('deduction');
  await panel.getByLabel('Thuế TNDN').selectOption('taxable-income');
  await panel.getByLabel('Quy định khác về lập/nộp BCTC').selectOption('none');
  await panel.getByText('Chi tiết sổ TT58 (tùy chọn)',{exact:true}).click();
  const tsv=['Kỳ\tNhóm\tMã dòng sổ\tSố dư hoặc nguyên giá\tHao mòn lũy kế\tCăn cứ',
    'Năm nay\tDoanh thu và thu nhập trước giảm trừ\tD1\t105\t\tS2b',
    'Năm nay\tGiảm trừ doanh thu\tG1\t5\t\tS2b',
    'Năm nay\tCác khoản chi phí trong kỳ\tC1\t70\t\tS2b',
    'Năm nay\tChi phí thuế TNDN trong kỳ\tT1\t6\t\tS2b'].join('\n');
  await panel.getByLabel('Tệp chi tiết sổ TT58').setInputFiles({name:'so-58.tsv',mimeType:'text/tab-separated-values',buffer:Buffer.from(tsv)});
  const run=panel.getByRole('button',{name:'Lập và kiểm tra bản nháp'});
  await expect(run).toBeDisabled();
  await panel.getByRole('checkbox',{name:/Đã đối chiếu cùng doanh nghiệp/}).check();
  await run.click();
  await panel.getByRole('button',{name:'B02-DNSN',exact:true}).click();
  await expect(panel.getByRole('row',{name:/Lợi nhuận sau thuế TNDN/})).toContainText('24');
  await expect(panel.getByRole('button',{name:'Xuất Excel bản nháp'})).toBeVisible();
});

test('TT99 assembles the indirect cash-flow draft and keeps its MISA workflow available',async({page,browserName})=>{
  await page.goto('/');
  await expect(page.getByRole('button',{name:'BCTC TT99',exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Lập BCTC',exact:true}).click();
  await page.getByLabel('Thông tư lập bản nháp').selectOption('TT99');
  await page.getByLabel('Tên doanh nghiệp').fill('Công ty mẫu TT99');
  await page.getByLabel('Địa chỉ doanh nghiệp').fill('Địa chỉ mẫu');
  await page.getByLabel('Bắt đầu kỳ').fill('2026-01-01');
  await page.getByLabel('Kết thúc kỳ').fill('2026-12-31');
  await page.getByLabel('Phương pháp lập B03-DN').selectOption('indirect');
  await page.getByRole('checkbox',{name:/Thêm trích B09-DN V.1/}).check();
  const type='text/tab-separated-values', header='Mẫu\tMã\tKỳ\tGiá trị\tCăn cứ';
  const lines=[header,...['01','02','03','04','05','06','07'].map(c=>'B03-DN\t'+c+'\tHiện tại\t'+(c==='01'?'100':c==='02'?'20':'0')+'\tSổ nguồn')];
  await page.getByLabel('Tệp chỉ tiêu nguồn TSV').setInputFiles({name:'tt99-indirect.tsv',mimeType:type,buffer:Buffer.from(lines.join('\n'))});
  const run=page.getByRole('button',{name:'Lập và kiểm tra bản nháp'});
  await expect(run).toBeDisabled();
  await page.getByRole('checkbox',{name:/Doanh nghiệp thuộc phạm vi TT99/}).check();
  await run.click();
  await page.getByRole('button',{name:'B03-DN',exact:true}).click();
  await expect(page.getByRole('row',{name:/Lợi nhuận từ hoạt động kinh doanh trước thay đổi vốn lưu động/})).toContainText('120');
  await expect(page.getByRole('button',{name:'B09-DN',exact:true})).toBeVisible();
  if (process.env.KYSHEET_PDF_99 && browserName==='chromium') await page.pdf({path:process.env.KYSHEET_PDF_99,preferCSSPageSize:true});
  await page.getByLabel('Phương pháp lập B03-DN').selectOption('direct');
  await expect(run).toBeDisabled();
  await expect(page.getByRole('button',{name:'Xuất Excel bản nháp'})).toHaveCount(0);
});

test('TT133 B09 reconciles cash to the selected B01 variant for opening and closing dates',async({page})=>{
  await page.goto('/');
  await page.getByRole('button',{name:'Kiểm tra BCTC'}).click();
  await page.getByLabel('Chọn chế độ kiểm tra').selectOption('B01a+B02+B09');
  const rows=['Mẫu\tMã\tKỳ\tGiá trị\tCăn cứ','B01a-DNN\t110\tSo sánh\t75\t','B09-DNN\tV1.T\tSo sánh\t74\t',
    'B01a-DNN\t110\tHiện tại\t100\t','B09-DNN\tV1.T\tHiện tại\t100\t',
    'B01a-DNN\t311\tHiện tại\t120\t','B09-DNN\tV9.A\tHiện tại\t123\t'];
  await page.getByLabel('Tệp báo cáo TT133 TSV').setInputFiles({name:'kiem-tra-bo.tsv',mimeType:'text/tab-separated-values',buffer:Buffer.from(rows.join('\n'))});
  const run=page.getByRole('button',{name:'Kiểm tra số học'});
  await expect(run).toBeDisabled();
  await page.getByRole('checkbox',{name:/Ba báo cáo cùng doanh nghiệp/}).check();
  await run.click();
  await expect(page.getByText(/B01a-DNN.110 \(đầu năm\).*Lệch -1 VND/)).toBeVisible();
  await expect(page.getByText(/B09 V9.A = B01a-DNN.311.*Lệch 3 VND/)).toBeVisible();
  await page.getByRole('button',{name:'B09-DNN',exact:true}).click();
  await expect(page.getByRole('columnheader',{name:'Đầu năm / Năm trước'})).toBeVisible();
});

test('independent validator reads a local KySheet XLSX and cites the original Excel cell',async({page})=>{
  const XLSX=await import('xlsx');
  const book=XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book,XLSX.utils.aoa_to_sheet([
    ['Mẫu kiểm tra BCTC'],['Đơn vị tính','VND'],['Mã','Chỉ tiêu','Năm nay','Năm trước'],
    ['01','Doanh thu và thu nhập thuần','9007199254740993.01'],['02','Các khoản chi phí',3.01],
    ['03','Lợi nhuận kế toán trước thuế TNDN','9007199254740990.01'],
  ]),'B02-DNSN');
  const body=XLSX.write(book,{type:'buffer',bookType:'xlsx',compression:true}) as Buffer;
  const outgoing:string[]=[];
  page.on('request',r=>{if((r.postData()??'').includes('9007199254740993.01'))outgoing.push(r.url());});
  await page.goto('/');
  await page.getByRole('button',{name:'Kiểm tra BCTC'}).click();
  await page.getByLabel('Tệp báo cáo TT58 TSV').setInputFiles({name:'kiem-tra.xlsx',mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',buffer:body});
  await page.getByRole('button',{name:'Kiểm tra số học'}).click();
  await expect(page.getByText(/Lệch 0.01 VND/)).toBeVisible();
  await page.getByRole('button',{name:'B02-DNSN',exact:true}).click();
  const amount=page.getByRole('row',{name:/Doanh thu và thu nhập thuần/});
  await expect(amount).toContainText('9007199254740993.01');
  await amount.getByText('Nguồn',{exact:true}).click();
  await expect(amount.getByText('kiem-tra.xlsx · B02-DNSN!C4')).toBeVisible();
  expect(outgoing).toEqual([]);
  const downloaded=page.waitForEvent('download');
  await page.getByRole('button',{name:'Tải mẫu Excel kiểm tra'}).click();
  expect((await downloaded).suggestedFilename()).toBe('KySheet-TT58-kiem-tra.xlsx');
});

test('TT133 checks B01 B02 B03 and a B09 excerpt side by side with one supplied set',async({page})=>{
  await page.goto('/');
  await page.getByRole('button',{name:'Kiểm tra BCTC'}).click();
  await page.getByLabel('Chọn chế độ kiểm tra').selectOption('B01b+B02+B03g+B09');
  const values=[
    'Mẫu\tMã\tKỳ\tGiá trị\tCăn cứ','B01b-DNN\t110\tHiện tại\t80\t','B02-DNN\t50\tHiện tại\t13\t',
    'B03-DNN\t01\tHiện tại\t12\t','B03-DNN\t70\tHiện tại\t80\t','B09-DNN\tV1.T\tHiện tại\t79\t',
  ];
  await page.getByLabel('Tệp báo cáo TT133 TSV').setInputFiles({name:'bo-tt133.tsv',mimeType:'text/tab-separated-values',buffer:Buffer.from(values.join('\n'))});
  const go=page.getByRole('button',{name:'Kiểm tra số học'});
  await expect(go).toBeDisabled();
  await page.getByRole('checkbox',{name:/Bốn báo cáo cùng doanh nghiệp/}).check();
  await go.click();
  await expect(page.getByText(/B03.01 = B02.50.*Lệch -1 VND/)).toBeVisible();
  await expect(page.getByText(/B09 V.1.*B01b-DNN.110.*Lệch -1 VND/)).toBeVisible();
  await expect(page.getByRole('navigation',{name:'Biểu mẫu'}).getByRole('button')).toHaveCount(4);
});

test('validation issues disclose actual, expected and evidence and navigate to the right report row',async({page})=>{
  await page.goto('/');
  await page.getByRole('button',{name:'Kiểm tra BCTC'}).click();
  const tsv=['Mẫu\tMã\tKỳ\tGiá trị\tCăn cứ','B02-DNSN\t01\tHiện tại\t100\tDoanh thu đã chép',
    'B02-DNSN\t02\tHiện tại\t50\tChi phí đã chép','B02-DNSN\t03\tHiện tại\t49\tLợi nhuận đã chép'].join('\n');
  await page.getByLabel('Tệp báo cáo TT58 TSV').setInputFiles({name:'doi-chieu.tsv',mimeType:'text/tab-separated-values',buffer:Buffer.from(tsv)});
  await page.getByRole('button',{name:'Kiểm tra số học'}).click();
  const error=page.getByRole('listitem').filter({hasText:/Lệch -1 VND/});
  await error.getByText('Chi tiết phép kiểm tra',{exact:true}).click();
  await expect(error.getByText('Số trên báo cáo: 49 VND')).toBeVisible();
  await expect(error.getByText('Số đối chiếu: 50 VND')).toBeVisible();
  await expect(error.getByText(/doi-chieu.tsv · dòng 2/)).toBeVisible();
  await error.getByRole('link',{name:'B02-DNSN · 03'}).click();
  await expect(page.getByRole('row',{name:/Lợi nhuận kế toán trước thuế TNDN/})).toBeFocused();
  for(const width of [320,375,768,1280]){
    await page.setViewportSize({width,height:810});
    const horizontal=await page.evaluate(()=>({
      width:document.documentElement.scrollWidth,
      offenders:[...document.querySelectorAll('main.finance-beta *')].filter(el=>!el.closest('.finance-table') && el.getBoundingClientRect().right>innerWidth+1)
        .slice(0,8).map(el=>[el.tagName,el.className,Math.round(el.getBoundingClientRect().right)]),
    }));
    expect(horizontal.width,JSON.stringify(horizontal.offenders)).toBeLessThanOrEqual(width);
    await expect(error.getByText('Số đối chiếu: 50 VND')).toBeVisible();
  }

});

test('TT133 shows a prior-period opening discrepancy as review-required without altering the imported balance',async({page})=>{
  await page.goto('/');
  await page.getByRole('button',{name:'Kiểm tra BCTC'}).click();
  await page.getByLabel('Chọn chế độ kiểm tra').selectOption('B01a-DNN');
  const header='Mẫu\tMã\tKỳ\tGiá trị\tCăn cứ\n';
  const mimeType='text/tab-separated-values';
  await page.getByLabel('Tệp báo cáo TT133 TSV').setInputFiles({name:'2027.tsv',mimeType,buffer:Buffer.from(header+'B01a-DNN\t110\tSo sánh\t80\tSố đầu năm')});
  await page.getByText('Đối chiếu B01 với báo cáo năm trước (tùy chọn)',{exact:true}).click();
  await page.getByLabel('Tệp B01 năm trước TSV').setInputFiles({name:'2026.tsv',mimeType,buffer:Buffer.from(header+'B01a-DNN\t110\tHiện tại\t75\tSố cuối năm')});
  await page.getByLabel('Bắt đầu năm trước').fill('2026-01-01');
  await page.getByLabel('Kết thúc năm trước').fill('2026-12-31');
  await page.getByLabel('Bắt đầu năm hiện tại').fill('2027-01-01');
  await page.getByLabel('Kết thúc năm hiện tại').fill('2027-12-31');
  const run=page.getByRole('button',{name:'Kiểm tra số học'});
  await expect(run).toBeDisabled();
  await page.getByRole('checkbox',{name:/Hai B01 cùng doanh nghiệp/}).check();
  await run.click();
  const issue=page.getByRole('listitem').filter({hasText:/REVIEW_REQUIRED.*hồi tố.*Lệch 5 VND/});
  await expect(issue).toBeVisible();
  await issue.getByText('Chi tiết phép kiểm tra',{exact:true}).click();
  await expect(issue.getByText(/Năm trước: 2026.tsv/)).toBeVisible();
  await expect(page.getByRole('row',{name:/Tiền và các khoản tương đương tiền/})).toContainText('80');
});

test('opt-in TT58 trend warning stays separate from arithmetic errors',async({page})=>{
  await page.goto('/');
  await page.getByRole('button',{name:'Kiểm tra BCTC'}).click();
  const content=['Mẫu\tMã\tKỳ\tGiá trị\tCăn cứ','B02-DNSN\t01\tHiện tại\t150\t','B02-DNSN\t01\tSo sánh\t100\t'].join('\n');
  await page.getByLabel('Tệp báo cáo TT58 TSV').setInputFiles({name:'doanh-thu.tsv',mimeType:'text/tab-separated-values',buffer:Buffer.from(content)});
  await page.getByText('Cảnh báo biến động doanh thu và chi phí (tùy chọn)',{exact:true}).click();
  await page.getByRole('checkbox',{name:'Bật cảnh báo biến động'}).check();
  const run=page.getByRole('button',{name:'Kiểm tra số học'});
  await expect(run).toBeDisabled();
  await page.getByRole('checkbox',{name:/Hai năm cùng đơn vị trình bày/}).check();
  await run.click();
  await expect(page.getByText(/WARNING.*tăng khoảng 50,0%/)).toBeVisible();
  await expect(page.getByText(/0 lỗi · 1 cảnh báo/)).toBeVisible();
  await page.getByLabel('Ngưỡng biến động (%)').fill('51');
  await run.click();
  await expect(page.getByText(/0 lỗi · 0 cảnh báo/)).toBeVisible();
});

test('TT99 B09 V.7 checks gross inventory independently of its provisions',async({page})=>{
  await page.goto('/');
  await page.getByRole('button',{name:'Kiểm tra BCTC'}).click();
  await page.getByLabel('Chọn chế độ kiểm tra').selectOption('TT99');
  await page.getByLabel('Mẫu TT99 kiểm tra').selectOption('set-notes');
  const lines=['Mẫu\tMã\tKỳ\tGiá trị\tCăn cứ','B01-DN\t141\tHiện tại\t91\tB01',
    ...Array.from({length:8},(_,i)=>'B09-DN\tV7.G'+(i+1)+'\tHiện tại\t'+(i===0?'90':'0')+'\tB09')];
  await page.getByLabel('Tệp báo cáo TT99 TSV').setInputFiles({name:'ton-kho.tsv',mimeType:'text/tab-separated-values',buffer:Buffer.from(lines.join('\n'))});
  await page.getByRole('checkbox',{name:/Ba báo cáo cùng doanh nghiệp/}).check();
  await page.getByRole('button',{name:'Kiểm tra số học'}).click();
  await expect(page.getByText(/B01.141 = tổng giá gốc tồn kho B09 V.7.*Lệch 1 VND/)).toBeVisible();
  await expect(page.getByRole('row',{name:/^141 /})).toContainText('91');
});

test('TT99 B01 reconciles independently sourced 131/331 after scope confirmation',async({page})=>{
  await page.goto('/');
  await page.getByRole('button',{name:'Kiểm tra BCTC'}).click();
  await page.getByLabel('Chọn chế độ kiểm tra').selectOption('TT99');
  await page.getByLabel('Mẫu TT99 kiểm tra').selectOption('balance');
  const mimeType='text/tab-separated-values';
  const report='Mẫu\tMã\tKỳ\tGiá trị\tCăn cứ\nB01-DN\t131\tHiện tại\t136\tB01\nB01-DN\t311\tHiện tại\t20\tB01 phải trả';
  await page.getByLabel('Tệp báo cáo TT99 TSV').setInputFiles({name:'b01.tsv',mimeType,buffer:Buffer.from(report)});
  await page.getByText('Đối chiếu sổ chi tiết 131/331/352 TT99 (tùy chọn)',{exact:true}).click();
  const ledger=['Kỳ\tTài khoản\tBên số dư\tKỳ hạn\tMã đối tượng\tSố dư\tCăn cứ',
    'Cuối năm\t131\tNợ\tNgắn hạn\tKH1\t100\tSổ chi tiết, dòng 3',
    'Cuối năm\t131\tNợ\tNgắn hạn\tKH2\t35\tSổ chi tiết, dòng 8',
    'Cuối năm\t131\tCó\tNgắn hạn\tKH3\t19\tSổ chi tiết, dòng 9'].join('\n');
  await page.getByLabel('Tệp sổ chi tiết 131/331/352').setInputFiles({name:'so-131-331.tsv',mimeType,buffer:Buffer.from(ledger)});
  const go=page.getByRole('button',{name:'Kiểm tra số học'});
  await expect(go).toBeDisabled();
  await page.getByRole('checkbox',{name:/Sổ 131\/331\/352 cùng doanh nghiệp/}).check();
  await go.click();
  const issue=page.getByRole('listitem').filter({hasText:/B01.131 = cộng số dư 131\/Nợ\/Ngắn hạn.*Lệch 1 VND/});
  await issue.getByText('Chi tiết phép kiểm tra',{exact:true}).click();
  await expect(issue.getByText(/so-131-331.tsv · Dòng 3/)).toBeVisible();
  await expect(page.getByRole('row',{name:/^131 /})).toContainText('136');
  const missing=page.getByRole('listitem').filter({hasText:/Chưa có nhóm sổ.*B01\.311 = cộng số dư 331\/Có\/Ngắn hạn/});
  await missing.getByText('Chi tiết phép kiểm tra',{exact:true}).click();
  await expect(missing.getByText(/b01.tsv.*B01 phải trả/)).toBeVisible();
});

test('TT133 B01a trade ledger checks opening and closing groups without silently assuming missing maturities',async({page})=>{
  await page.goto('/');
  await page.getByRole('button',{name:'Kiểm tra BCTC'}).click();
  await page.getByLabel('Chọn chế độ kiểm tra').selectOption('B01a-DNN');
  const mimeType='text/tab-separated-values';
  await page.getByLabel('Tệp báo cáo TT133 TSV').setInputFiles({name:'b01a.tsv',mimeType,
    buffer:Buffer.from('Mẫu\tMã\tKỳ\tGiá trị\tCăn cứ\nB01a-DNN\t311\tHiện tại\t8\tB01a')});
  await page.getByText('Đối chiếu sổ chi tiết 131/331/352 TT133 (tùy chọn)',{exact:true}).click();
  const h='Kỳ\tTài khoản\tBên số dư\tKỳ hạn\tMã đối tượng\tSố dư\tCăn cứ';
  const short='Cuối năm\t331\tCó\tNgắn hạn\tNCC1\t9\tSổ chi tiết';
  const long='Cuối năm\t331\tCó\tDài hạn\tNCC1\tKPH\tĐã rà soát';
  const fill=(data:string)=>page.getByLabel('Tệp sổ chi tiết 131/331/352')
    .setInputFiles({name:'so.tsv',mimeType,buffer:Buffer.from(data)});
  await fill([h,short].join('\n'));
  const run=page.getByRole('button',{name:'Kiểm tra số học'});
  await expect(run).toBeDisabled();
  const scope=page.getByRole('checkbox',{name:/Sổ 131\/331\/352 cùng doanh nghiệp/});
  await scope.check();
  await run.click();
  await expect(page.getByText(/B01a gộp hai kỳ hạn/)).toBeVisible();
  await fill([h,short,long].join('\n'));
  await scope.check();
  await run.click();
  await expect(page.getByText(/B01a-DNN.311 = cộng số dư 331\/Có.*Lệch -1 VND/)).toBeVisible();
});

test('validator can read a named XLSX sheet in statutory column order without reordering amounts',async({page})=>{
  const XLSX=await import('xlsx');
  const book=XLSX.utils.book_new();
  const sheet=XLSX.utils.aoa_to_sheet([
    ['Báo cáo mẫu'],['Đơn vị tính: VND'],['Chỉ tiêu (1)','Mã số (2)','Thuyết minh (3)','Năm nay (4)','Năm trước (5)'],
    ['Doanh thu và thu nhập thuần',1,'V.1',105,101],['Các khoản chi phí','02','V.2',70,10],
    ['Lợi nhuận kế toán trước thuế TNDN','03','','34',91],
  ]);
  sheet.B4.z='00';
  XLSX.utils.book_append_sheet(book,sheet,'B02-DNSN');
  await page.goto('/');
  await page.getByRole('button',{name:'Kiểm tra BCTC'}).click();
  await page.getByLabel('Tệp báo cáo TT58 TSV').setInputFiles({name:'bctc-layout.xlsx',
    mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    buffer:XLSX.write(book,{type:'buffer',bookType:'xlsx',compression:true}) as Buffer});
  await page.getByRole('button',{name:'Kiểm tra số học'}).click();
  const issue=page.getByRole('listitem').filter({hasText:/Lệch -1 VND/});
  await issue.getByText('Chi tiết phép kiểm tra',{exact:true}).click();
  await expect(issue.getByText('bctc-layout.xlsx · B02-DNSN!D4')).toBeVisible();
  await expect(issue.getByText('Số đối chiếu: 35 VND')).toBeVisible();
});

test('TT99 B09 flags depreciation carried to B01 without changing either source value',async({page})=>{
  await page.goto('/');
  await page.getByRole('button',{name:'Kiểm tra BCTC'}).click();
  await page.getByLabel('Chọn chế độ kiểm tra').selectOption('TT99');
  await page.getByLabel('Mẫu TT99 kiểm tra').selectOption('set-notes');
  const rows=['Mẫu\tMã\tKỳ\tGiá trị\tCăn cứ','B01-DN\t223\tHiện tại\t-12\tB01',
    'B09-DN\tV9.G\tHiện tại\t100\tTổng nguyên giá','B09-DN\tV9.D\tHiện tại\t13\tTổng hao mòn',
    'B09-DN\tV9.N\tHiện tại\t87\tGiá trị còn lại'];
  await page.getByLabel('Tệp báo cáo TT99 TSV').setInputFiles({name:'tscd.tsv',mimeType:'text/tab-separated-values',buffer:Buffer.from(rows.join('\n'))});
  await page.getByRole('checkbox',{name:/Ba báo cáo cùng doanh nghiệp/}).check();
  await page.getByRole('button',{name:'Kiểm tra số học'}).click();
  const issue=page.getByRole('listitem').filter({hasText:/B01.223 = −B09 V9.D.*Lệch 1 VND/});
  await issue.getByText('Chi tiết phép kiểm tra',{exact:true}).click();
  await expect(issue.getByText(/tscd.tsv.*Tổng hao mòn/)).toBeVisible();
  await expect(issue.getByText('Số đối chiếu: -13 VND')).toBeVisible();
});

test('TT133 B09 V.5 uses B01b fixed-asset codes and preserves sources',async({page})=>{
  await page.goto('/');
  await page.getByRole('button',{name:'Kiểm tra BCTC'}).click();
  await page.getByLabel('Chọn chế độ kiểm tra').selectOption('B01b+B02+B09');
  const rows=['Mẫu\tMã\tKỳ\tGiá trị\tCăn cứ','B01b-DNN\t222\tHiện tại\t-6\tHao mòn trên B01b',
    'B09-DNN\tV5.A.D\tHiện tại\t3\tHao mòn hữu hình','B09-DNN\tV5.B.D\tHiện tại\t0\tHao mòn vô hình',
    'B09-DNN\tV5.C.D\tHiện tại\t2\tHao mòn thuê tài chính'];
  await page.getByLabel('Tệp báo cáo TT133 TSV').setInputFiles({name:'tt133-tscd.tsv',mimeType:'text/tab-separated-values',buffer:Buffer.from(rows.join('\n'))});
  await page.getByRole('checkbox',{name:/cùng doanh nghiệp.*cùng kỳ/}).first().check();
  await page.getByRole('button',{name:'Kiểm tra số học'}).click();
  const issue=page.getByRole('listitem').filter({hasText:/B01b-DNN.222 = −tổng B09 V.5.*Lệch -1 VND/});
  await issue.getByText('Chi tiết phép kiểm tra',{exact:true}).click();
  await expect(issue.getByText(/tt133-tscd.tsv.*Hao mòn thuê tài chính/)).toBeVisible();
  await expect(issue.getByText('Số đối chiếu: -5 VND')).toBeVisible();
});

test('TT133 B09 V.4 reconciles gross and not net inventory on both the report and the evidence',async({page})=>{
  await page.goto('/');
  await page.getByRole('button',{name:'Kiểm tra BCTC'}).click();
  await page.getByLabel('Chọn chế độ kiểm tra').selectOption('B01a+B02+B09');
  const rows=['Mẫu\tMã\tKỳ\tGiá trị\tCăn cứ','B01a-DNN\t140\tHiện tại\t90\tTồn kho ròng',
    'B01a-DNN\t141\tHiện tại\t100\tTồn kho trước dự phòng','B01a-DNN\t142\tHiện tại\t-10\tDự phòng tồn kho',
    'B09-DNN\tV4.T\tHiện tại\t90\tTổng thuyết minh đã nhập nhầm giá trị ròng'];
  await page.getByLabel('Tệp báo cáo TT133 TSV').setInputFiles({name:'tk-tt133.tsv',mimeType:'text/tab-separated-values',buffer:Buffer.from(rows.join('\n'))});
  await page.getByRole('checkbox',{name:/Ba báo cáo cùng doanh nghiệp/}).check();
  await page.getByRole('button',{name:'Kiểm tra số học'}).click();
  const issue=page.getByRole('listitem').filter({hasText:/B01a-DNN.141 = B09 V.4.*Lệch 10 VND/});
  await issue.getByText('Chi tiết phép kiểm tra',{exact:true}).click();
  await expect(issue.getByText(/tk-tt133.tsv.*Tổng thuyết minh/)).toBeVisible();
  await expect(issue.getByText('Số đối chiếu: 90 VND')).toBeVisible();
});

test('TT99 B09 VII.3 compares cost of sales separately from disposal of investment property',async({page})=>{
  await page.goto('/');
  await page.getByRole('button',{name:'Kiểm tra BCTC'}).click();
  await page.getByLabel('Chọn chế độ kiểm tra').selectOption('TT99');
  await page.getByLabel('Mẫu TT99 kiểm tra').selectOption('set-notes');
  const report=['Mẫu\tMã\tKỳ\tGiá trị\tCăn cứ','B02-DN\t11\tHiện tại\t171\tSổ giá vốn',
    'B02-DN\t21\tHiện tại\t900\tLãi bán BĐSĐT','B09-DN\tVII3.T\tHiện tại\t170\tThuyết minh giá vốn',
    'B09-DN\tVII4.T\tHiện tại\t900\tThuyết minh BĐSĐT'];
  await page.getByLabel('Tệp báo cáo TT99 TSV').setInputFiles({name:'gia-von.tsv',mimeType:'text/tab-separated-values',buffer:Buffer.from(report.join('\n'))});
  await page.getByRole('checkbox',{name:/Ba báo cáo cùng doanh nghiệp/}).check();
  await page.getByRole('button',{name:'Kiểm tra số học'}).click();
  const issue=page.getByRole('listitem').filter({hasText:/B09 VII3.T = B02.11.*Lệch -1 VND/});
  await issue.getByText('Chi tiết phép kiểm tra',{exact:true}).click();
  await expect(issue.getByText(/gia-von.tsv.*Thuyết minh giá vốn/)).toBeVisible();
});

test('TT99 B09 VII.6 distinguishes borrowing cost from all financial costs',async({page})=>{
  await page.goto('/');
  await page.getByRole('button',{name:'Kiểm tra BCTC'}).click();
  await page.getByLabel('Chọn chế độ kiểm tra').selectOption('TT99');
  await page.getByLabel('Mẫu TT99 kiểm tra').selectOption('set-notes');
  const report=['Mẫu\tMã\tKỳ\tGiá trị\tCăn cứ','B02-DN\t23\tHiện tại\t100\tChi phí tài chính trên B02',
    'B02-DN\t24\tHiện tại\t10\tChi phí đi vay trên B02','B09-DN\tVII6.T\tHiện tại\t100\tTổng thuyết minh',
    'B09-DN\tVII6.1\tHiện tại\t9\tChi phí đi vay trên B09'];
  await page.getByLabel('Tệp báo cáo TT99 TSV').setInputFiles({name:'cp-tai-chinh.tsv',mimeType:'text/tab-separated-values',buffer:Buffer.from(report.join('\n'))});
  await page.getByRole('checkbox',{name:/Ba báo cáo cùng doanh nghiệp/}).check();
  await page.getByRole('button',{name:'Kiểm tra số học'}).click();
  const issue=page.getByRole('listitem').filter({hasText:/B09 VII6.1 = B02.24.*Lệch -1 VND/});
  await issue.getByText('Chi tiết phép kiểm tra',{exact:true}).click();
  await expect(issue.getByText(/cp-tai-chinh.tsv.*Chi phí đi vay trên B09/)).toBeVisible();
});

test('printed B02 rejects a mismatched formula written in the indicator label before checking money',async({page})=>{
  const XLSX=await import('xlsx');
  const book=XLSX.utils.book_new();
  const sheet=XLSX.utils.aoa_to_sheet([
    ['Đơn vị tính: Đồng Việt Nam'],['Chỉ tiêu','Mã số','Thuyết minh','Năm nay','Năm trước'],
    [1,2,3,4,5],['1. Doanh thu bán hàng và cung cấp dịch vụ','01',null,100,90],
    ['3. Doanh thu thuần về bán hàng và cung cấp dịch vụ (10 = 01 + 02)','10',null,100,80],
  ]);
  XLSX.utils.book_append_sheet(book,sheet,'B02-DN');
  await page.goto('/');
  await page.getByRole('button',{name:'Kiểm tra BCTC'}).click();
  await page.getByLabel('Chọn chế độ kiểm tra').selectOption('TT99');
  await page.getByLabel('Tệp báo cáo TT99 TSV').setInputFiles({name:'b02-in-sai.xlsx',
    mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    buffer:XLSX.write(book,{type:'buffer',bookType:'xlsx',compression:true}) as Buffer});
  await page.getByRole('button',{name:'Kiểm tra số học'}).click();
  await expect(page.getByRole('alert')).toContainText('B02-DN!A5: tên chỉ tiêu hoặc công thức in kèm không khớp');
});

test('TT133 B09 V.12 compares both B01b maturity groups without treating borrowing as equal',async({page})=>{
  await page.goto('/');
  await page.getByRole('button',{name:'Kiểm tra BCTC'}).click();
  await page.getByLabel('Chọn chế độ kiểm tra').selectOption('B01b+B02+B09');
  const data=['Mẫu\tMã\tKỳ\tGiá trị\tCăn cứ','B01b-DNN\t417\tHiện tại\t10\tNgắn hạn',
    'B01b-DNN\t426\tHiện tại\t20\tDài hạn','B09-DNN\tV12.T\tHiện tại\t31\tDự phòng trên B09',
    'B09-DNN\tV11.T\tHiện tại\t101\tVay trên B09'].join('\n');
  await page.getByLabel('Tệp báo cáo TT133 TSV').setInputFiles({name:'du-phong.tsv',mimeType:'text/tab-separated-values',buffer:Buffer.from(data)});
  await page.getByRole('checkbox',{name:/Ba báo cáo cùng doanh nghiệp/}).check();
  await page.getByRole('button',{name:'Kiểm tra số học'}).click();
  const issue=page.getByRole('listitem').filter({hasText:/B09 V.12 = B01b-DNN.417 \+ B01b-DNN.426.*Lệch 1 VND/});
  await issue.getByText('Chi tiết phép kiểm tra',{exact:true}).click();
  await expect(issue.getByText(/du-phong.tsv.*Dự phòng trên B09/)).toBeVisible();
  await expect(page.getByText(/Chưa đối chiếu vay và thuê tài chính với B01/)).toBeVisible();
});

test('TT99 B09 V.26 shows inconsistent offset with original rows instead of netting it again',async({page})=>{
  await page.goto('/');
  await page.getByRole('button',{name:'Kiểm tra BCTC'}).click();
  await page.getByLabel('Chọn chế độ kiểm tra').selectOption('TT99');
  await page.getByLabel('Mẫu TT99 kiểm tra').selectOption('set-notes');
  const data=['Mẫu\tMã\tKỳ\tGiá trị\tCăn cứ','B01-DN\t342\tHiện tại\t81\tNợ thuế trên B01',
    'B09-DN\tV26.AO\tHiện tại\t10\tBù trừ phần tài sản','B09-DN\tV26.B1\tHiện tại\t90\tNợ thuế gốc',
    'B09-DN\tV26.BO\tHiện tại\t9\tBù trừ phần nợ'].join('\n');
  await page.getByLabel('Tệp báo cáo TT99 TSV').setInputFiles({name:'bu-tru.tsv',mimeType:'text/tab-separated-values',buffer:Buffer.from(data)});
  await page.getByRole('checkbox',{name:/Ba báo cáo cùng doanh nghiệp/}).check();
  await page.getByRole('button',{name:'Kiểm tra số học'}).click();
  const issue=page.getByRole('listitem').filter({hasText:/B09 V26.AO = V26.BO.*Lệch 1 VND/});
  await issue.getByText('Chi tiết phép kiểm tra',{exact:true}).click();
  await expect(issue.getByText(/bu-tru.tsv.*Bù trừ phần tài sản/)).toBeVisible();
  await expect(issue.getByText(/bu-tru.tsv.*Bù trừ phần nợ/)).toBeVisible();
});

test('TT99 B09 V.16d flags total lease payment differing from principal plus interest by one dong',async({page})=>{
  await page.goto('/');
  await page.getByRole('button',{name:'Kiểm tra BCTC'}).click();
  await page.getByLabel('Chọn chế độ kiểm tra').selectOption('TT99');
  await page.getByLabel('Mẫu TT99 kiểm tra').selectOption('set-notes');
  const report=['Mẫu\tMã\tKỳ\tGiá trị\tCăn cứ','B09-DN\tV16D.1.I\tHiện tại\t5\tTiền lãi',
    'B09-DN\tV16D.1.P\tHiện tại\t20\tTiền gốc','B09-DN\tV16D.1.A\tHiện tại\t26\tTổng tiền thuê'].join('\n');
  await page.getByLabel('Tệp báo cáo TT99 TSV').setInputFiles({name:'lich-thue.tsv',mimeType:'text/tab-separated-values',buffer:Buffer.from(report)});
  await page.getByRole('checkbox',{name:/Ba báo cáo cùng doanh nghiệp/}).check();
  await page.getByRole('button',{name:'Kiểm tra số học'}).click();
  const issue=page.getByRole('listitem').filter({hasText:/V16D.1.I \+ V16D.1.P.*Lệch 1 VND/});
  await issue.getByText('Chi tiết phép kiểm tra',{exact:true}).click();
  await expect(issue.getByText(/lich-thue.tsv.*Tổng tiền thuê/)).toBeVisible();
  await expect(issue.getByText('Số đối chiếu: 25 VND')).toBeVisible();
});

test('TT133 independently checks provision amounts against credit rows from ledger 352',async({page})=>{
  await page.goto('/');
  await page.getByRole('button',{name:'Kiểm tra BCTC'}).click();
  await page.getByLabel('Chọn chế độ kiểm tra').selectOption('B01b-DNN');
  const mimeType='text/tab-separated-values';
  await page.getByLabel('Tệp báo cáo TT133 TSV').setInputFiles({name:'b01b.tsv',mimeType,
    buffer:Buffer.from('Mẫu\tMã\tKỳ\tGiá trị\tCăn cứ\nB01b-DNN\t417\tHiện tại\t101\tDự phòng trên B01b')});
  await page.getByText('Đối chiếu sổ chi tiết 131/331/352 TT133 (tùy chọn)',{exact:true}).click();
  const ledger='Kỳ\tTài khoản\tBên số dư\tKỳ hạn\tMã đối tượng\tSố dư\tCăn cứ\nCuối năm\t352\tCó\tNgắn hạn\tBH-01\t100\tSố dư sổ 352';
  await page.getByLabel('Tệp sổ chi tiết 131/331/352').setInputFiles({name:'so352.tsv',mimeType,buffer:Buffer.from(ledger)});
  await page.getByRole('checkbox',{name:/Sổ 131\/331\/352 cùng doanh nghiệp/}).check();
  await page.getByRole('button',{name:'Kiểm tra số học'}).click();
  const issue=page.getByRole('listitem').filter({hasText:/B01b-DNN.417 = cộng số dư 352.*Lệch 1 VND/});
  await issue.getByText('Chi tiết phép kiểm tra',{exact:true}).click();
  await expect(issue.getByText(/so352.tsv.*Số dư sổ 352/)).toBeVisible();
  await expect(issue.getByText('Số đối chiếu: 100 VND')).toBeVisible();
});

test('XLSX printed code identifies an external sheet while links retain its true name',async({page})=>{
  const XLSX=await import('xlsx');
  const book=XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book,XLSX.utils.aoa_to_sheet([
    ['Đơn vị báo cáo','Công ty kiểm thử',null,'Mẫu số B 02 – DN'],
    ['BÁO CÁO KẾT QUẢ HOẠT ĐỘNG KINH DOANH',null,null,'Đơn vị tính:', 'Đồng Việt Nam'],
    ['Chỉ tiêu','Mã số','Thuyết minh','Năm nay','Năm trước'],
    ['1. Doanh thu bán hàng và cung cấp dịch vụ','01',null,100,0],
    ['2. Các khoản giảm trừ doanh thu','02',null,10,0],
    ['3. Doanh thu thuần về bán hàng và cung cấp dịch vụ (10 = 01 − 02)','10',null,89,0],
  ]),'Ket qua năm');
  await page.goto('/');
  await page.getByRole('button',{name:'Kiểm tra BCTC'}).click();
  await page.getByLabel('Chọn chế độ kiểm tra').selectOption('TT99');
  await page.getByLabel('Tệp báo cáo TT99 TSV').setInputFiles({name:'bao-cao-nam.xlsx',
    mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    buffer:XLSX.write(book,{type:'buffer',bookType:'xlsx',compression:true}) as Buffer});
  await page.getByRole('button',{name:'Kiểm tra số học'}).click();
  const issue=page.getByRole('listitem').filter({hasText:/B02-DN.*01 − 02.*Lệch -1 VND/});
  await issue.getByText('Chi tiết phép kiểm tra',{exact:true}).click();
  await expect(issue.getByText('bao-cao-nam.xlsx · Ket qua năm!D6')).toBeVisible();
});

test('TT99 B09 V.22 points to the correct B01 deferred revenue maturity and source',async({page})=>{
  await page.goto('/');
  await page.getByRole('button',{name:'Kiểm tra BCTC'}).click();
  await page.getByLabel('Chọn chế độ kiểm tra').selectOption('TT99');
  await page.getByLabel('Mẫu TT99 kiểm tra').selectOption('set-notes');
  const rows=['Mẫu\tMã\tKỳ\tGiá trị\tCăn cứ','B01-DN\t319\tHiện tại\t101\tNgắn hạn B01',
    'B01-DN\t337\tHiện tại\t700\tDài hạn B01','B09-DN\tV22.S\tHiện tại\t100\tNgắn hạn B09'].join('\n');
  await page.getByLabel('Tệp báo cáo TT99 TSV').setInputFiles({name:'cho-phan-bo.tsv',mimeType:'text/tab-separated-values',buffer:Buffer.from(rows)});
  await page.getByRole('checkbox',{name:/Ba báo cáo cùng doanh nghiệp/}).check();
  await page.getByRole('button',{name:'Kiểm tra số học'}).click();
  const issue=page.getByRole('listitem').filter({hasText:/B09 V22.S = B01.319.*Lệch -1 VND/});
  await issue.getByText('Chi tiết phép kiểm tra',{exact:true}).click();
  await expect(issue.getByText(/cho-phan-bo.tsv.*Ngắn hạn B01/)).toBeVisible();
  await expect(page.getByText(/NOT_VERIFIABLE.*B09 V22.L = B01.337/)).toBeVisible();
});

test('TT99 V.14 confirms prepaid balances are compared without transferring between maturities',async({page})=>{
  await page.goto('/');
  await page.getByRole('button',{name:'Kiểm tra BCTC'}).click();
  await page.getByLabel('Chọn chế độ kiểm tra').selectOption('TT99');
  await page.getByLabel('Mẫu TT99 kiểm tra').selectOption('set-notes');
  const rows=['Mẫu\tMã\tKỳ\tGiá trị\tCăn cứ','B01-DN\t161\tHiện tại\t10\tNgắn hạn B01',
    'B01-DN\t271\tHiện tại\t50\tDài hạn B01','B09-DN\tV14.S\tHiện tại\t11\tNgắn hạn B09',
    'B09-DN\tV14.L\tHiện tại\t49\tDài hạn B09','B09-DN\tV14.T\tHiện tại\t60\tTổng B09'].join('\n');
  await page.getByLabel('Tệp báo cáo TT99 TSV').setInputFiles({name:'phan-bo-ts.tsv',mimeType:'text/tab-separated-values',buffer:Buffer.from(rows)});
  await page.getByRole('checkbox',{name:/Ba báo cáo cùng doanh nghiệp/}).check();
  await page.getByRole('button',{name:'Kiểm tra số học'}).click();
  await expect(page.getByText(/B09 V14.S = B01.161.*Lệch 1 VND/)).toBeVisible();
  await expect(page.getByText(/B09 V14.L = B01.271.*Lệch -1 VND/)).toBeVisible();
});

test('TT133 B09 compares the combined funds and retained earnings to both explicit B01 values',async({page})=>{
  await page.goto('/');
  await page.getByRole('button',{name:'Kiểm tra BCTC'}).click();
  await page.getByLabel('Chọn chế độ kiểm tra').selectOption('B01a+B02+B09');
  const rows=['Mẫu\tMã\tKỳ\tGiá trị\tCăn cứ','B01a-DNN\t416\tHiện tại\t27\tQuỹ vốn chủ',
    'B01a-DNN\t417\tHiện tại\t-4\tLỗ chưa phân phối','B09-DNN\tV13.C6\tHiện tại\t24\tTổng thuyết minh'].join('\n');
  await page.getByLabel('Tệp báo cáo TT133 TSV').setInputFiles({name:'von-chu.tsv',mimeType:'text/tab-separated-values',buffer:Buffer.from(rows)});
  await page.getByRole('checkbox',{name:/Ba báo cáo cùng doanh nghiệp/}).check();
  await page.getByRole('button',{name:'Kiểm tra số học'}).click();
  const issue=page.getByRole('listitem').filter({hasText:/B09 V13.C6 = B01a-DNN.416 \+ B01a-DNN.417.*Lệch 1 VND/});
  await issue.getByText('Chi tiết phép kiểm tra',{exact:true}).click();
  await expect(issue.getByText(/von-chu.tsv.*Lỗ chưa phân phối/)).toBeVisible();
});

test('XLSX B03 with a declared indirect method cannot enter the direct checker',async({page})=>{
  const XLSX=await import('xlsx');
  const book=XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book,XLSX.utils.aoa_to_sheet([
    ['Mẫu số B03-DN'],
    ['(Theo phương pháp gián tiếp) (*)'],
    ['Đơn vị tính: VND'],
    ['Chỉ tiêu','Mã số','Thuyết minh','Năm nay','Năm trước'],
    ['II. Lưu chuyển tiền từ hoạt động đầu tư'],
    ['2. Tiền thu từ thanh lý, nhượng bán TSCĐ và các tài sản dài hạn khác','22',null,11,10],
  ]),'Bao cao dong tien');
  await page.goto('/');
  await page.getByRole('button',{name:'Kiểm tra BCTC'}).click();
  await page.getByLabel('Chọn chế độ kiểm tra').selectOption('TT99');
  await page.getByLabel('Mẫu TT99 kiểm tra').selectOption('cash-direct');
  await page.getByLabel('Tệp báo cáo TT99 TSV').setInputFiles({name:'lctt.xlsx',
    mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    buffer:XLSX.write(book,{type:'buffer',bookType:'xlsx',compression:true}) as Buffer});
  await page.getByRole('button',{name:'Kiểm tra số học'}).click();
  await expect(page.getByRole('alert')).toContainText('phương pháp lưu chuyển tiền in trên tệp không khớp phương pháp đã chọn');
});

test('TT99 B09 V.19a reports the tax liability B01 maturity difference with the matching source',async({page})=>{
  await page.goto('/');
  await page.getByRole('button',{name:'Kiểm tra BCTC'}).click();
  await page.getByLabel('Chọn chế độ kiểm tra').selectOption('TT99');
  await page.getByLabel('Mẫu TT99 kiểm tra').selectOption('set-notes');
  const rows=['Mẫu\tMã\tKỳ\tGiá trị\tCăn cứ','B01-DN\t314\tHiện tại\t91\tThuế ngắn hạn B01',
    'B01-DN\t333\tHiện tại\t50\tThuế dài hạn B01','B09-DN\tV19.S\tHiện tại\t90\tThuế ngắn hạn B09',
    'B09-DN\tV19.L\tHiện tại\t51\tThuế dài hạn B09'].join('\n');
  await page.getByLabel('Tệp báo cáo TT99 TSV').setInputFiles({name:'thue-phai-nop.tsv',mimeType:'text/tab-separated-values',buffer:Buffer.from(rows)});
  await page.getByRole('checkbox',{name:/Ba báo cáo cùng doanh nghiệp/}).check();
  await page.getByRole('button',{name:'Kiểm tra số học'}).click();
  const issue=page.getByRole('listitem').filter({hasText:/B09 V19.S = B01.314.*Lệch -1 VND/});
  await issue.getByText('Chi tiết phép kiểm tra',{exact:true}).click();
  await expect(issue.getByText(/thue-phai-nop.tsv.*Thuế ngắn hạn B01/)).toBeVisible();
  await expect(page.getByText(/B09 V19.L = B01.333.*Lệch 1 VND/)).toBeVisible();
});

test('TT99 B09 V.13 shows property impairment as a deduction from B01 gross and keeps evidence',async({page})=>{
  await page.goto('/');
  await page.getByRole('button',{name:'Kiểm tra BCTC'}).click();
  await page.getByLabel('Chọn chế độ kiểm tra').selectOption('TT99');
  await page.getByLabel('Mẫu TT99 kiểm tra').selectOption('set-notes');
  const rows=['Mẫu\tMã\tKỳ\tGiá trị\tCăn cứ','B01-DN\t241\tHiện tại\t300\tNguyên giá B01',
    'B09-DN\tV13.R.G\tHiện tại\t100\tGốc cho thuê',
    'B09-DN\tV13.H.G\tHiện tại\t200\tGốc chờ tăng giá','B09-DN\tV13.H.L\tHiện tại\t30\tTổn thất gốc B09'].join('\n');
  await page.getByLabel('Tệp báo cáo TT99 TSV').setInputFiles({name:'bat-dong-san.tsv',mimeType:'text/tab-separated-values',buffer:Buffer.from(rows)});
  await page.getByRole('checkbox',{name:/Ba báo cáo cùng doanh nghiệp/}).check();
  await page.getByRole('button',{name:'Kiểm tra số học'}).click();
  const issue=page.getByRole('listitem').filter({hasText:/B01.241 = B09 V13.R.G .*B09 V13.H.L.*Lệch 30 VND/});
  await issue.getByText('Chi tiết phép kiểm tra',{exact:true}).click();
  await expect(issue.getByText(/bat-dong-san.tsv.*Tổn thất gốc B09/)).toBeVisible();
});

test('TT133 B09 V.9c checks all B01b maturities without assuming a blank amount is zero',async({page})=>{
  await page.goto('/');
  await page.getByRole('button',{name:'Kiểm tra BCTC'}).click();
  await page.getByLabel('Chọn chế độ kiểm tra').selectOption('B01b+B02+B09');
  const rows=['Mẫu\tMã\tKỳ\tGiá trị\tCăn cứ','B01b-DNN\t415\tHiện tại\t30\tPhải trả ngắn hạn',
    'B01b-DNN\t424\tHiện tại\t50\tPhải trả dài hạn','B09-DNN\tV9.C\tHiện tại\t81\tTổng B09',
    'B01b-DNN\t415\tSo sánh\t12\tSố đầu năm','B09-DNN\tV9.C\tSo sánh\t12\tTổng đầu năm B09'].join('\n');
  await page.getByLabel('Tệp báo cáo TT133 TSV').setInputFiles({name:'phai-tra-khac.tsv',mimeType:'text/tab-separated-values',buffer:Buffer.from(rows)});
  await page.getByRole('checkbox',{name:/Ba báo cáo cùng doanh nghiệp/}).check();
  await page.getByRole('button',{name:'Kiểm tra số học'}).click();
  const issue=page.getByRole('listitem').filter({hasText:/B09 V9.C = B01b-DNN.415 \+ B01b-DNN.424.*Lệch 1 VND/});
  await issue.getByText('Chi tiết phép kiểm tra',{exact:true}).click();
  await expect(issue.getByText(/phai-tra-khac.tsv.*Phải trả dài hạn/)).toBeVisible();
  await expect(page.getByText(/NOT_VERIFIABLE.*B09 V9.C = B01b-DNN.415 \+ B01b-DNN.424/)).toBeVisible();
});

test('TT58 S2d workbook is read locally as evidence for B01 cash without fixing the submitted balance',async({page})=>{
  const {s2dXlsx}=await import('../fixtures/tt58-s2d-synthetic');
  const leaks:string[]=[];
  page.on('request',request=>{if((request.postData()??'').includes('9007199254741043.0')) leaks.push(request.url());});
  await page.goto('/');
  await page.getByRole('button',{name:'Kiểm tra BCTC'}).click();
  await page.getByLabel('Tệp báo cáo TT58 TSV').setInputFiles({name:'b01.tsv',mimeType:'text/tab-separated-values',
    buffer:Buffer.from('Mẫu\tMã\tKỳ\tGiá trị\tCăn cứ\nB01-DNSN\t110\tHiện tại\t9007199254741043.03\tB01 tiền')});
  await page.getByText('Chi tiết sổ TT58 (tùy chọn)',{exact:true}).click();
  await page.getByLabel('Tệp chi tiết sổ TT58').setInputFiles({name:'s2d.xlsx',
    mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',buffer:Buffer.from(s2dXlsx())});
  await page.getByRole('checkbox',{name:/Đã đối chiếu cùng doanh nghiệp/}).check();
  await page.getByRole('button',{name:'Kiểm tra số học'}).click();
  const issue=page.getByRole('listitem').filter({hasText:/Tiền = tiền mặt \+ tiền gửi không kỳ hạn.*Lệch 0.01 VND/});
  await issue.getByText('Chi tiết phép kiểm tra',{exact:true}).click();
  await expect(issue.getByText(/s2d.xlsx.*Sổ tiền!D13/)).toBeVisible();
  await expect(page.getByRole('table',{name:/tình hình tài chính/i}).getByRole('cell',{name:/9007199254741043[.]03/})).toBeVisible();
  expect(leaks).toEqual([]);
});

test('TT58 S2d alone compiles a draft cash row, rejects a different book year, and leaves other amounts missing',async({page})=>{
  const {s2dRows,s2dXlsx}=await import('../fixtures/tt58-s2d-synthetic');
  await page.goto('/');
  await page.getByRole('button',{name:'Lập BCTC'}).click();
  const panel=page.getByRole('main',{name:'Lập BCTC'});
  await panel.getByLabel('Tên doanh nghiệp').fill('Mẫu tổng hợp');
  await panel.getByLabel('Địa chỉ doanh nghiệp').fill('Dữ liệu kiểm thử');
  await panel.getByLabel('Bắt đầu kỳ').fill('2027-01-01');
  await panel.getByLabel('Kết thúc kỳ').fill('2027-12-31');
  await panel.getByLabel('Doanh nghiệp siêu nhỏ').selectOption('true');
  await panel.getByLabel('Thuế GTGT').selectOption('deduction');
  await panel.getByLabel('Thuế TNDN').selectOption('taxable-income');
  await panel.getByLabel('Quy định khác về lập/nộp BCTC').selectOption('none');
  await panel.getByText('Chi tiết sổ TT58 (tùy chọn)',{exact:true}).click();
  const input=panel.getByLabel('Tệp chi tiết sổ TT58');
  const confirm=panel.getByRole('checkbox',{name:/Đã đối chiếu cùng doanh nghiệp/});
  const build=panel.getByRole('button',{name:'Lập và kiểm tra bản nháp'});
  const rows=s2dRows();
  rows[3][1]=2028;
  const mimeType='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  await input.setInputFiles({name:'wrong-year.xlsx',mimeType,buffer:Buffer.from(s2dXlsx(rows))});
  await confirm.check(); await build.click();
  await expect(panel.getByRole('alert')).toContainText('khớp năm kết thúc kỳ');
  await input.setInputFiles({name:'s2d.xlsx',mimeType,buffer:Buffer.from(s2dXlsx())});
  await confirm.check(); await build.click();
  const table=panel.getByRole('table',{name:/tình hình tài chính/i});
  await expect(table.getByRole('cell',{name:/9007199254741043[.]02/})).toBeVisible();
  const receivables=table.getByRole('row',{name:/^120 /});
  await expect(receivables.getByText(/Chưa có dữ liệu/i).first()).toBeVisible();
  await expect(panel.getByRole('button',{name:'Xuất Excel bản nháp'})).toBeVisible();
});

test('TT99 V.2c does not move short-term BCC loss allowance into the other equity investments line',async({page})=>{
  await page.goto('/');
  await page.getByRole('button',{name:'Kiểm tra BCTC'}).click();
  await page.getByLabel('Chọn chế độ kiểm tra').selectOption('TT99');
  await page.getByLabel('Mẫu TT99 kiểm tra').selectOption('set-notes-stock');
  const rows=['Mẫu\tMã\tKỳ\tGiá trị\tCăn cứ','B01-DN\t126\tHiện tại\t-3\tBCC ngắn hạn B01',
    'B01-DN\t264\tHiện tại\t-7\tDự phòng đầu tư B01','B09-DN\tV2C.DS\tHiện tại\t3\tBCC ngắn hạn B09',
    'B09-DN\tV2C.DL\tHiện tại\t8\tDự phòng phần dài hạn B09'].join('\n');
  await page.getByLabel('Tệp báo cáo TT99 TSV').setInputFiles({name:'dau-tu.tsv',mimeType:'text/tab-separated-values',buffer:Buffer.from(rows)});
  await page.getByRole('checkbox',{name:/Ba báo cáo cùng doanh nghiệp/}).check();
  await page.getByRole('button',{name:'Kiểm tra số học'}).click();
  const issue=page.getByRole('listitem').filter({hasText:/B01.264 = −B09 V2C.DL.*Lệch 1 VND/});
  await issue.getByText('Chi tiết phép kiểm tra',{exact:true}).click();
  await expect(issue.getByText(/dau-tu.tsv.*Dự phòng phần dài hạn B09/)).toBeVisible();
});

test('TT58 internal-only draft preserves tax ID and signers in both Excel and printable PDF',async({page,browserName})=>{
  await page.goto('/');
  await page.getByRole('button',{name:'Lập BCTC'}).click();
  const panel=page.getByRole('main',{name:'Lập BCTC'});
  await panel.getByLabel('Tên doanh nghiệp').fill('Công ty mẫu');
  await panel.getByLabel('Địa chỉ doanh nghiệp').fill('Địa chỉ mẫu');
  await panel.getByText('Mã số thuế và người ký (tùy chọn cho bản nháp)',{exact:true}).click();
  await panel.getByLabel('Mã số thuế',{exact:true}).fill('0012345678-001');
  await panel.getByLabel('Người lập biểu',{exact:true}).fill('Nguyễn An');
  await panel.getByLabel('Kế toán trưởng hoặc phụ trách kế toán').fill('Trần Thị Mẫu');
  await panel.getByLabel('Người đại diện theo pháp luật').fill('Phạm Báo');
  await panel.getByLabel('Bắt đầu kỳ').fill('2027-01-01');
  await panel.getByLabel('Kết thúc kỳ').fill('2027-12-31');
  await panel.getByLabel('Doanh nghiệp siêu nhỏ').selectOption('true');
  await panel.getByLabel('Thuế GTGT').selectOption('deduction');
  await panel.getByLabel('Thuế TNDN').selectOption('turnover');
  await panel.getByLabel('Quy định khác về lập/nộp BCTC').selectOption('none');
  await panel.getByRole('checkbox',{name:/Chọn sổ Điều 6\/8/}).check();
  const text=tt58Template('compile').replace('B01-DNSN\t110\tHiện tại\t\t','B01-DNSN\t110\tHiện tại\t100\tS2d!D13');
  await panel.getByLabel('Tệp chỉ tiêu nguồn TSV').setInputFiles({name:'nguon.tsv',mimeType:'text/tab-separated-values',buffer:Buffer.from(text)});
  await panel.getByRole('button',{name:'Lập và kiểm tra bản nháp'}).click();
  const download=page.waitForEvent('download');
  await panel.getByRole('button',{name:'Xuất Excel bản nháp'}).click();
  const result=await download;
  const XLSX=await import('xlsx');
  const {readFile}=await import('node:fs/promises');
  const sheet=XLSX.read(await readFile((await result.path())!)).Sheets['B01-DNSN'];
  const rows=XLSX.utils.sheet_to_json<unknown[]>(sheet,{header:1,raw:true});
  expect(rows.some(row=>row[0]==='Mã số thuế'&&row[1]==='0012345678-001')).toBe(true);
  expect(rows.some(row=>row[0]==='Nguyễn An'&&row[1]==='Trần Thị Mẫu'&&row[2]==='Phạm Báo')).toBe(true);
  await page.emulateMedia({media:'print'});
  const print=page.locator('.finance-paper section').first();
  await expect(print.getByText(/Chỉ sử dụng nội bộ theo TT58/)).toBeVisible();
  await expect(print.getByText('Nguyễn An',{exact:true})).toBeVisible();
  await expect(print.getByText(/0012345678-001/)).toBeVisible();
  await expect(print.locator('thead')).toHaveCSS('position','static');
  if(browserName==='chromium'&&process.env.KYSHEET_SIGNED_DRAFT_PDF)
    await page.pdf({path:process.env.KYSHEET_SIGNED_DRAFT_PDF,preferCSSPageSize:true});
  await page.emulateMedia({media:'screen'});
  await panel.getByLabel('Người lập biểu',{exact:true}).fill('Nguyễn An đổi');
  await expect(panel.getByRole('button',{name:'Xuất Excel bản nháp'})).toHaveCount(0);
});

test('TT133 B09 V.5 finds an opening-to-closing asset movement mismatch without deriving missing loans',async({page})=>{
  await page.goto('/');
  await page.getByRole('button',{name:'Kiểm tra BCTC'}).click();
  await page.getByLabel('Chọn chế độ kiểm tra').selectOption('B02+B09');
  const tsv=['Mẫu\tMã\tKỳ\tGiá trị\tCăn cứ','B09-DNN\tV5.A.G\tHiện tại\t111\tNguyên giá cuối năm',
    'B09-DNN\tV5.A.G\tSo sánh\t100\tNguyên giá đầu năm','B09-DNN\tV5.A.G.I\tHiện tại\t15\tTăng năm nay',
    'B09-DNN\tV5.A.G.O\tHiện tại\t5\tGiảm năm nay','B09-DNN\tV11.1.I\tHiện tại\t20\tVay tăng'].join('\n');
  await page.getByLabel('Tệp báo cáo TT133 TSV').setInputFiles({name:'biendong.tsv',mimeType:'text/tab-separated-values',buffer:Buffer.from(tsv)});
  await page.getByRole('checkbox',{name:/Hai báo cáo cùng doanh nghiệp/}).check();
  await page.getByRole('button',{name:'Kiểm tra số học'}).click();
  const issue=page.getByRole('listitem').filter({hasText:/B09 V5.A.G cuối năm = đầu năm \+ tăng − giảm.*Lệch 1 VND/});
  await issue.getByText('Chi tiết phép kiểm tra',{exact:true}).click();
  await expect(issue.getByText(/biendong.tsv.*Tăng năm nay/)).toBeVisible();
  await expect(page.getByText(/NOT_VERIFIABLE.*B09 V11.1 cuối năm = đầu năm \+ tăng − giảm/)).toBeVisible();
});

test('TT99 B09 keeps biological gross balances apart from provisions and checks gross other-income rows internally',async({page})=>{
  await page.goto('/');
  await page.getByRole('button',{name:'Kiểm tra BCTC'}).click();
  await page.getByLabel('Chọn chế độ kiểm tra').selectOption('TT99');
  await page.getByLabel('Mẫu TT99 kiểm tra').selectOption('set-notes');
  const tsv=['Mẫu\tMã\tKỳ\tGiá trị\tCăn cứ','B01-DN\t151\tHiện tại\t120\tGiá gốc trên B01',
    'B01-DN\t153\tHiện tại\t-9\tDự phòng B01','B09-DN\tV12.1.AS\tHiện tại\t119\tGiá gốc trên B09',
    'B02-DN\t31\tHiện tại\t20\tThu nhập khác trình bày thuần',
    'B09-DN\tVII7.1\tHiện tại\t40\tThu nhượng bán','B09-DN\tVII7.2\tHiện tại\t0\tKhông phát sinh',
    'B09-DN\tVII7.3\tHiện tại\t0\tKhông phát sinh','B09-DN\tVII7.4\tHiện tại\t0\tKhông phát sinh',
    'B09-DN\tVII7.5\tHiện tại\t1\tTài trợ','B09-DN\tVII7.6\tHiện tại\t0\tKhông phát sinh',
    'B09-DN\tVII7.T\tHiện tại\t42\tTổng thu nhập khác'].join('\n');
  await page.getByLabel('Tệp báo cáo TT99 TSV').setInputFiles({name:'sinh-hoc.tsv',mimeType:'text/tab-separated-values',buffer:Buffer.from(tsv)});
  await page.getByRole('checkbox',{name:/Ba báo cáo cùng doanh nghiệp/}).check();
  await page.getByRole('button',{name:'Kiểm tra số học'}).click();
  await expect(page.getByText(/B09 V12.1.AS = B01.151.*Lệch -1 VND/)).toBeVisible();
  const issue=page.getByRole('listitem').filter({hasText:/VII7.1 \+ VII7.2.*Lệch 1 VND/});
  await issue.getByText('Chi tiết phép kiểm tra',{exact:true}).click();
  await expect(issue.getByText(/sinh-hoc.tsv.*Thu nhượng bán/)).toBeVisible();
  await expect(page.getByText(/B09 VII7.T = B02.31/)).toHaveCount(0);
});

test('TT133 B09 V.2 and V.8 check against B01b without conflating VAT deductible',async({page})=>{
  await page.goto('/');
  await page.getByRole('button',{name:'Kiểm tra BCTC'}).click();
  await page.getByLabel('Chọn chế độ kiểm tra').selectOption('B01b+B02+B09');
  const tsv=['Mẫu\tMã\tKỳ\tGiá trị\tCăn cứ',
    'B01b-DNN\t122\tHiện tại\t-5\tDự phòng ngắn hạn','B01b-DNN\t252\tHiện tại\t-7\tDự phòng dài hạn',
    'B09-DNN\tV2.C\tHiện tại\t11\tDự phòng B09',
    'B01b-DNN\t151\tHiện tại\t200\tThuế GTGT được khấu trừ','B01b-DNN\t152\tHiện tại\t30\tNgắn hạn',
    'B01b-DNN\t260\tHiện tại\t20\tDài hạn','B09-DNN\tV8.P\tHiện tại\t40\tChi phí trả trước'].join('\n');
  await page.getByLabel('Tệp báo cáo TT133 TSV').setInputFiles({name:'b09-tt133.tsv',mimeType:'text/tab-separated-values',buffer:Buffer.from(tsv)});
  await page.getByRole('checkbox',{name:/Ba báo cáo cùng doanh nghiệp/}).check();
  await page.getByRole('button',{name:'Kiểm tra số học'}).click();
  const issue=page.getByRole('listitem').filter({hasText:/B09\.V2\.C = − B01b-DNN\.122 − B01b-DNN\.252.*Lệch -1 VND/});
  await issue.getByText('Chi tiết phép kiểm tra',{exact:true}).click();
  await expect(issue.getByText(/b09-tt133.tsv.*Dự phòng dài hạn/)).toBeVisible();
  await expect(page.getByText(/NOT_VERIFIABLE.*B09\.V8\.P \+ B09\.V8\.R/)).toBeVisible();
});

test('TT99 B09 V.15 and V.27 reconcile maturity and signed equity against B01',async({page})=>{
  await page.goto('/');
  await page.getByRole('button',{name:'Kiểm tra BCTC'}).click();
  await page.getByLabel('Chọn chế độ kiểm tra').selectOption('TT99');
  await page.getByLabel('Mẫu TT99 kiểm tra').selectOption('set-notes');
  const tsv=['Mẫu\tMã\tKỳ\tGiá trị\tCăn cứ','B01-DN\t165\tHiện tại\t90\tTài sản đúng mã B01',
    'B01-DN\t160\tHiện tại\t100\tTổng nhóm lớn hơn','B09-DN\tV15.S\tHiện tại\t89\tTài sản ngắn hạn khác',
    'B01-DN\t415\tHiện tại\t-8\tCổ phiếu mua lại','B09-DN\tV27A.C8\tHiện tại\t8\tSai dấu B09'].join('\n');
  await page.getByLabel('Tệp báo cáo TT99 TSV').setInputFiles({name:'b09-tt99.tsv',mimeType:'text/tab-separated-values',buffer:Buffer.from(tsv)});
  await page.getByRole('checkbox',{name:/Ba báo cáo cùng doanh nghiệp/}).check();
  await page.getByRole('button',{name:'Kiểm tra số học'}).click();
  await expect(page.getByText(/B09\.V15\.S = B01-DN\.165.*Lệch -1 VND/)).toBeVisible();
  await expect(page.getByText(/B09\.V27A\.C8 = B01-DN\.415.*Lệch 16 VND/)).toBeVisible();
});

test('TT99 B09 narrative is reviewed locally, prints from the draft snapshot and invalidates it on edit',async({page,browserName})=>{
  await page.goto('/');
  await page.getByRole('button',{name:'Lập BCTC',exact:true}).click();
  await page.getByLabel('Thông tư lập bản nháp').selectOption('TT99');
  await page.getByLabel('Tên doanh nghiệp').fill('Công ty thử thuyết minh');
  await page.getByLabel('Địa chỉ doanh nghiệp').fill('Địa chỉ mẫu');
  await page.getByLabel('Bắt đầu kỳ').fill('2026-01-01');
  await page.getByLabel('Kết thúc kỳ').fill('2026-12-31');
  await page.getByRole('checkbox',{name:/Thêm trích B09-DN V.1/}).check();
  await page.getByLabel('Tệp chỉ tiêu nguồn TSV').setInputFiles({name:'tt99-thuyet-minh.tsv',
    mimeType:'text/tab-separated-values',buffer:Buffer.from('Mẫu\tMã\tKỳ\tGiá trị\tCăn cứ\nB09-DN\tV15.S\tHiện tại\t100\tSổ mẫu')});
  await page.getByRole('checkbox',{name:/Doanh nghiệp thuộc phạm vi TT99/}).check();
  await page.getByText(/Nội dung thuyết minh B09 ·/).click();
  await page.getByRole('combobox',{name:'Mục B09',exact:true}).selectOption('I.1');
  await page.getByLabel('Nội dung diễn giải').fill('Công ty trách nhiệm hữu hạn hai thành viên.');
  await page.getByLabel('Căn cứ thuyết minh').fill('Điều lệ công ty, trang 3.');
  await page.getByRole('button',{name:'Lập và kiểm tra bản nháp'}).click();
  await expect(page.getByRole('region',{name:'Kết quả kiểm tra'}).getByText(/I.1 · Hiện tại · REVIEW_REQUIRED.*Hình thức sở hữu vốn/)).toBeVisible();
  await expect(page.getByRole('region',{name:'Kết quả kiểm tra'}).getByText(/III.2 · Hiện tại · NOT_VERIFIABLE.*Tuyên bố tuân thủ/)).toBeVisible();
  if(browserName==='chromium'&&process.env.KYSHEET_B09_PDF)
    await page.pdf({path:process.env.KYSHEET_B09_PDF,preferCSSPageSize:true});
  await page.emulateMedia({media:'print'});
  await expect(page.locator('.finance-paper').getByText('Công ty trách nhiệm hữu hạn hai thành viên.',{exact:true})).toBeVisible();
  await page.emulateMedia({media:'screen'});
  await expect(page.getByRole('button',{name:'Xuất Excel bản nháp'})).toBeVisible();
  await page.getByLabel('Nội dung diễn giải').fill('Thay đổi nội dung.');
  await expect(page.getByRole('button',{name:'Xuất Excel bản nháp'})).toHaveCount(0);
});
