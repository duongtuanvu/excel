import assert from 'node:assert/strict';
import test from 'node:test';
import * as XLSX from 'xlsx';
import { readFinancialReportXlsx } from '../src/accounting/report-xlsx.ts';
import { checkReportXlsx,REPORT_XLSX_MAX } from '../src/accounting/xlsx-guard.ts';
import { reportCheckWorkbook } from '../src/accounting/tt58-excel.ts';
import { TT58_FORMS } from '../src/accounting/tt58.ts';
import { tt99CheckForms,tt133DraftForms } from '../src/accounting/report.ts';
import { checkTT58Snapshot } from '../src/accounting/snapshot.ts';

const bytes=(book:XLSX.WorkBook,compression=true)=>XLSX.write(book,{type:'array',bookType:'xlsx',compression}) as ArrayBuffer;
const b02=TT58_FORMS[1];
const compose=(unit='VND',code:string|number='01',label=b02.indicators[0].label)=>{
  const book=XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book,XLSX.utils.aoa_to_sheet([
    ['Mẫu kiểm thử'],['Đơn vị tính',unit],['Mã','Chỉ tiêu','Năm nay','Năm trước'],
    [code,label,'9007199254740993.01',null],
    ['02',b02.indicators[1].label,3.01,'(1.5)'],
    ['03',b02.indicators[2].label,'9007199254740990.01',null],
  ]),b02.id);
  return book;
};

test('XLSX independent report import preserves exact decimal evidence and missing cells before arithmetic',async()=>{
  const data=await readFinancialReportXlsx('bao-cao.xlsx',bytes(compose()),TT58_FORMS);
  assert.deepEqual(data['B02-DNSN']?.current?.['01'],{status:'value',text:'9007199254740993.01',evidence:{sourceId:'bao-cao.xlsx',location:'B02-DNSN!C4'}});
  assert.equal(data['B02-DNSN']?.comparison?.['01']?.status,'missing');
  assert.equal(data['B02-DNSN']?.comparison?.['02']?.status,'value');
  const x=await checkTT58Snapshot({metadata:{company:'',address:'',unit:'VND',start:'',end:''},mode:'validate',data});
  const issue=x.calculation.issues.find(i=>i.form===b02.id&&i.period==='current'&&i.id==='FORMULA'&&i.code==='03');
  assert.equal(issue?.difference,'0.01');
  assert.equal(issue?.actual,'9007199254740990.01');
  assert.ok(issue?.evidence.some(e=>e.location==='B02-DNSN!C4'));
});

test('Excel checking templates round-trip for each regime with empty cells intact',async()=>{
  for(const forms of [TT58_FORMS,tt133DraftForms('B01b-DNN',true,'indirect',true),tt99CheckForms('set-notes-stock')]){
    const data=await readFinancialReportXlsx('kiem-tra.xlsx',reportCheckWorkbook(forms),forms);
    for(const f of forms) assert.ok(data[f.id]);
  }
});

test('XLSX requires explicit unit, exact names and textual codes, and fails closed on formula errors',async()=>{
  await assert.rejects(readFinancialReportXlsx('unit.xlsx',bytes(compose('Nghìn VND')),TT58_FORMS),/Đơn vị tính \| VND/);
  await assert.rejects(readFinancialReportXlsx('code.xlsx',bytes(compose('VND',1)),TT58_FORMS),/A4.*giữ số 0/);
  await assert.rejects(readFinancialReportXlsx('label.xlsx',bytes(compose('VND','01','Sai tên')),TT58_FORMS),/B4.*tên chỉ tiêu/);
  const erroneous=compose();erroneous.Sheets[b02.id].C4={t:'e',v:7,f:'1/0'};
  await assert.rejects(readFinancialReportXlsx('formula.xlsx',bytes(erroneous),TT58_FORMS),/B02-DNSN!C4/);
  await assert.rejects(readFinancialReportXlsx('wrong.xlsx',bytes(compose()),tt99CheckForms('income')),/không thuộc bộ biểu mẫu/);
});

test('XLSX preflight rejects non-workbooks and invalid directory bounds before handing to parser',async()=>{
  await assert.rejects(checkReportXlsx(new ArrayBuffer(REPORT_XLSX_MAX+1)),/4 MiB/);
  await assert.rejects(checkReportXlsx(new ArrayBuffer(50)),/ZIP/);
  const original=bytes(compose(),false);
  await checkReportXlsx(original);
  await assert.rejects(checkReportXlsx(original.slice(0,-1)),/ZIP/);
  const damaged=original.slice(0);
  const view=new DataView(damaged);
  const firstContent=30+view.getUint16(26,true)+view.getUint16(28,true);
  view.setUint8(firstContent,view.getUint8(firstContent)^1);
  await assert.rejects(checkReportXlsx(damaged),/mã kiểm tra nội dung/);
});

test('official column order XLSX uses the actual amount cells, not the Thuyết minh column',async()=>{
  const book=XLSX.utils.book_new();
  const ws=XLSX.utils.aoa_to_sheet([
    ['Báo cáo mẫu'],['Đơn vị tính: VND'],
    ['Chỉ tiêu (1)','Mã số (2)','Thuyết minh (3)','Năm nay (4)','Năm trước (5)'],
    [b02.indicators[0].label,1,'VI.1','9007199254740993.01',null],
    [b02.indicators[1].label,'02','VI.2','3.01','(1.5)'],
  ]);
  ws.B4.z='00';
  XLSX.utils.book_append_sheet(book,ws,b02.id);
  const data=await readFinancialReportXlsx('nam.xlsx',bytes(book),TT58_FORMS);
  assert.deepEqual(data[b02.id]?.current?.['01'],{status:'value',text:'9007199254740993.01',
    evidence:{sourceId:'nam.xlsx',location:'B02-DNSN!D4'}});
  assert.deepEqual(data[b02.id]?.comparison?.['02'],{status:'value',text:'-1.5',evidence:{sourceId:'nam.xlsx',location:'B02-DNSN!E5'}});
  ws.B4.z='General';
  await assert.rejects(readFinancialReportXlsx('bad-code.xlsx',bytes(book),TT58_FORMS),/B4.*giữ số 0/);
  ws.B4.z='00';
  ws.A1.v='Đơn vị tính: Nghìn VND';
  await assert.rejects(readFinancialReportXlsx('mixed-unit.xlsx',bytes(book),TT58_FORMS),/Đơn vị tính.*VND/);
});

test('printed TT99 rows allow a verified formula and reject a visibly wrong formula or a false legend',async()=>{
  const form=tt99CheckForms('income')[0];
  const input=XLSX.utils.book_new();
  const sheet=XLSX.utils.aoa_to_sheet([
    ['Đơn vị tính: Đồng Việt Nam'],['Chỉ tiêu','Mã số','Thuyết minh','Năm nay','Năm trước'],
    [1,2,3,4,5],
    ['1. Doanh thu bán hàng và cung cấp dịch vụ','01',null,'9007199254740993.01',100],
    ['3. Doanh thu thuần về bán hàng và cung cấp dịch vụ (10 = 01 − 02)','10',null,'9007199254740990.01',90],
    ['12. Lợi nhuận thuần từ hoạt động kinh doanh (30 = 20 + 21 + 22 − (23 + 25 + 26))','30',null,'65',60],
  ]);
  XLSX.utils.book_append_sheet(input,sheet,form.id);
  const data=await readFinancialReportXlsx('b02-in.xlsx',bytes(input),[form]);
  assert.equal(data[form.id]?.current?.['01']?.status,'value');
  assert.deepEqual(data[form.id]?.current?.['30']?.evidence,{sourceId:'b02-in.xlsx',location:'B02-DN!D6'});
  sheet.A6.v='12. Lợi nhuận thuần từ hoạt động kinh doanh (30 = 20 + 22 − (23 + 25 + 26))';
  await assert.rejects(readFinancialReportXlsx('in-sai.xlsx',bytes(input),[form]),/A6.*công thức in kèm/);
  sheet.D3.v=45;
  await assert.rejects(readFinancialReportXlsx('legend-sai.xlsx',bytes(input),[form]),/B3.*mã chỉ tiêu/);
});

test('printed form marker can identify a nonstandard sheet name, preserving the original Excel coordinate',async()=>{
  const f=tt99CheckForms('income')[0];
  const cells=[
    ['Đơn vị báo cáo','Doanh nghiệp mô phỏng',null,'Mẫu số B 02 – DN'],
    ['Báo cáo kết quả hoạt động kinh doanh',null,null,'Đơn vị tính:', 'Đồng Việt Nam'],
    ['Chỉ tiêu','Mã số','Thuyết minh','Năm nay','Năm trước'],
    ['1. Doanh thu bán hàng và cung cấp dịch vụ','01',null,101,100],
  ];
  const book=XLSX.utils.book_new();
  const ws=XLSX.utils.aoa_to_sheet(cells);
  XLSX.utils.book_append_sheet(book,ws,'Bao cao năm');
  const read=()=>readFinancialReportXlsx('h15.xlsx',bytes(book),[f]);
  const result=await read();
  assert.deepEqual(result['B02-DN']?.current?.['01']?.evidence,{sourceId:'h15.xlsx',location:'Bao cao năm!D4'});
  XLSX.utils.book_append_sheet(book,XLSX.utils.aoa_to_sheet(cells),'B02-DN');
  await assert.rejects(read(),/trùng mẫu B02-DN/);
  book.SheetNames.pop(); delete book.Sheets['B02-DN'];
  ws.D1.v='Mẫu số B01a-DNN';
  await assert.rejects(read(),/không thuộc bộ biểu mẫu/);
  ws.D1.v='Mẫu số B02-DN';
  ws.B1.v='Mẫu số B01a-DNN';
  await assert.rejects(read(),/mâu thuẫn/);
  ws.B1.v='Doanh nghiệp mô phỏng';
  ws.E2.v='Nghìn VND';
  await assert.rejects(read(),/Đơn vị tính.*VND/);
});

test('printed B03 keeps row coordinates and refuses a mismatched explicit cash flow method',async()=>{
  const direct=tt99CheckForms('cash-direct').find(f=>f.id==='B03-DN')!;
  const book=XLSX.utils.book_new();
  const sheet=XLSX.utils.aoa_to_sheet([
    ['Mẫu số B03-DN'],['(Theo phương pháp trực tiếp) (*)'],['Đơn vị tính: VND'],
    ['Chỉ tiêu','Mã số','Thuyết minh','Năm nay','Năm trước'],
    ['I. Lưu chuyển tiền từ hoạt động kinh doanh'],
    ['1. Tiền thu từ bán hàng, cung cấp dịch vụ và doanh thu khác','01',null,101,100],
    ['II. Lưu chuyển tiền từ hoạt động đầu tư'],
    ['2. Tiền thu từ thanh lý, nhượng bán TSCĐ và các tài sản dài hạn khác','22',null,11,10],
  ]);
  XLSX.utils.book_append_sheet(book,sheet,'LCTT');
  const read=()=>readFinancialReportXlsx('lk.xlsx',bytes(book),[direct]);
  assert.equal((await read())['B03-DN']?.current?.['22']?.evidence?.location,'LCTT!D8');
  sheet.A2.v='(Theo phương pháp gián tiếp)';
  await assert.rejects(read(),/phương pháp lưu chuyển tiền.*không khớp/);
  sheet.A2.v='Phương pháp trực tiếp';
  sheet.D7={t:'n',v:5};
  await assert.rejects(read(),/LCTT!D7.*không tự bỏ qua/);
});
