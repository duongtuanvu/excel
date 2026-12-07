import assert from 'node:assert/strict';
import test from 'node:test';
import { TT58_LEDGER_TEMPLATE,readTT58BookDetails } from '../src/accounting/tt58-ledger-bridge.ts';
import { checkTT58Snapshot } from '../src/accounting/snapshot.ts';
import { readTT58Tsv } from '../src/accounting/tt58-tsv.ts';
import { hasValue,moneyText } from '../src/accounting/core.ts';

const metadata={company:'Doanh nghiệp mẫu',address:'Mẫu',start:'2026-07-01',end:'2027-06-30',unit:'VND'} as const;
const header=TT58_LEDGER_TEMPLATE.split('\n')[0];
const lines=[
  'Cuối năm\tTiền mặt\tQ1\t9007199254740993.01\t\tSổ quỹ',
  'Cuối năm\tTiền gửi không kỳ hạn\tNH1\t50.02\t\tSổ tiền gửi',
  'Cuối năm\tTSCĐ\tA1\t100\t20.05\tSổ TSCĐ',
  'Cuối năm\tTSCĐ\tA2\t40\t40\tSổ TSCĐ',
  'Đầu năm\tTiền mặt\tQ1\t1\t\tSổ quỹ',
  'Đầu năm\tTiền gửi không kỳ hạn\tNH1\t0\t\tĐã kiểm số dư',
];
const read=(rows:string[])=>readTT58BookDetails('books.tsv',[header,...rows].join('\n'));
const external=readTT58Tsv('report.tsv',[
  'Mẫu\tMã\tKỳ\tGiá trị\tCăn cứ','B01-DNSN\t110\tHiện tại\t9007199254741043.02\t',
  'B01-DNSN\t140\tHiện tại\t79.95\t','B01-DNSN\t110\tSo sánh\t1\t'
].join('\n'),'validate');
const common={metadata,tt58BookDetails:read(lines),tt58ScopeConfirmed:true} as const;

test('TT58 code 110 reads supported cash only and code 140 subtracts depreciation, preserving exact source lines',async()=>{
  const draft=await checkTT58Snapshot({...common,mode:'compile',data:{}});
  const current=draft.calculation.rows.filter(r=>r.form==='B01-DNSN'&&r.period==='current');
  const cash=current.find(r=>r.code==='110')!.value;
  const assets=current.find(r=>r.code==='140')!.value;
  assert.equal(hasValue(cash)&&moneyText(cash.units),'9007199254741043.03');
  assert.equal(hasValue(assets)&&moneyText(assets.units),'79.95');
  assert.equal(cash.evidence.length,2);
  assert.equal(assets.evidence.length,2);
  await assert.rejects(checkTT58Snapshot({...common,mode:'compile',data:external}),/cả chỉ tiêu tổng hợp và chi tiết sổ/);
  await assert.rejects(checkTT58Snapshot({...common,tt58ScopeConfirmed:undefined,mode:'compile',data:{}}),/Cần xác nhận/);
});

test('TT58 compares, never replaces reported data, and mistakes are not silently normalized',async()=>{
  const checked=await checkTT58Snapshot({...common,mode:'validate',data:external});
  const issues=checked.calculation.issues.filter(i=>i.id==='TT58_BOOK_RECONCILIATION');
  assert.equal(issues.length,3);
  assert.equal(issues.find(i=>i.code==='110'&&i.period==='current')?.difference,'-0.01');
  assert.ok(issues.some(i=>i.code==='140'&&i.status==='PASS'));
  assert.throws(()=>read([lines[0]]),/nhập đủ nhóm/);
  assert.throws(()=>read([lines[2].replace('20.05','101')]),/đến nguyên giá/);
  assert.throws(()=>read([lines[0],lines[0]]),/Trùng mã dòng/);
  assert.throws(()=>read([lines[1].replace('không kỳ hạn','có kỳ hạn')]),/Cần kỳ, nhóm sổ/);
});

test('TT58 additional B01 books reconcile classified balances exactly across periods without netting',async()=>{
  const books=read([
    'Cuối năm\tNợ phải thu\tCN-3-C1\t40.12\t\tS4a khách hàng cột 3',
    'Cuối năm\tNợ phải thu\tCN-3-C2\t21.01\t\tS4a khách hàng cột 3',
    'Cuối năm\tNợ phải trả\tCN-6-N1\t120.01\t\tS4a nhà cung cấp cột 6',
    'Cuối năm\tHàng tồn kho\tK-L1\t9007199254740993.20\t\tS2c giá trị tồn',
    'Cuối năm\tThuế còn phải nộp\tT-VAT\t7.01\t\tS3b số còn phải nộp',
    'Cuối năm\tThuế còn phải nộp\tT-TNDN\t5.03\t\tSổ chi tiết thuế TNDN',
    'Cuối năm\tVốn đã góp\tV-1\t5000\t\tS4d mục 1',
    'Đầu năm\tVốn đã góp\tV-1\t4750\t\tS4d vốn đầu năm',
  ]);
  const amounts=new Map(books.map(({code,period,observation})=>[code+period,observation.status==='value'?observation.text:'']));
  assert.deepEqual(Object.fromEntries(amounts),{'120current':'61.13','130current':'9007199254740993.2',
    '310current':'120.01','320current':'12.04','410current':'5000','410comparison':'4750'});
  const report=readTT58Tsv('report.tsv',[
    'Mẫu\tMã\tKỳ\tGiá trị\tCăn cứ','B01-DNSN\t120\tHiện tại\t61.12\t','B01-DNSN\t130\tHiện tại\t9007199254740993.2\t',
    'B01-DNSN\t310\tHiện tại\t120.01\t','B01-DNSN\t320\tHiện tại\t12.04\t','B01-DNSN\t410\tSo sánh\t4750\t',
  ].join('\n'),'validate');
  const checked=await checkTT58Snapshot({metadata,mode:'validate',data:report,tt58BookDetails:books,tt58ScopeConfirmed:true});
  const issues=checked.calculation.issues.filter(i=>i.id==='TT58_BOOK_RECONCILIATION');
  assert.equal(issues.length,6);
  assert.ok(issues.some(i=>i.code==='120'&&i.difference==='-0.01'&&i.reference.page===108));
  assert.ok(issues.some(i=>i.code==='320'&&i.status==='PASS'&&i.evidence.length===3&&i.reference.page===109));
  assert.ok(issues.some(i=>i.code==='410'&&i.period==='current'&&i.status==='NOT_VERIFIABLE'));
  assert.ok(issues.some(i=>i.code==='410'&&i.period==='comparison'&&i.status==='PASS'));
  const draft=await checkTT58Snapshot({metadata,mode:'compile',data:{},tt58BookDetails:books,tt58ScopeConfirmed:true});
  const debt=draft.calculation.rows.find(i=>i.code==='300'&&i.period==='current')!.value;
  assert.equal(hasValue(debt)&&moneyText(debt.units),'132.05');
});

test('TT58 book adapter rejects a reused detail or negative balance and accepts the old header',()=>{
  assert.throws(()=>read(['Cuối năm\tNợ phải thu\tS1\t35\t\tS4a',
    'Cuối năm\tNợ phải trả\ts1\t25\t\tS4a']),/Trùng mã dòng/);
  assert.throws(()=>read(['Cuối năm\tThuế còn phải nộp\ts1\t-5\t\tNộp thừa']),/không được âm/);
  assert.throws(()=>read(['Cuối năm\tVốn đã góp\tS5\t\t\tS4d']),/Cần kỳ, nhóm sổ/);
  assert.ok(readTT58BookDetails('legacy.tsv',['Kỳ\tNhóm\tMã dòng sổ\tSố dư tiền hoặc nguyên giá\tHao mòn lũy kế\tCăn cứ',...lines].join('\n')).length>0);
  assert.throws(()=>readTT58BookDetails('blank.tsv',TT58_LEDGER_TEMPLATE),/Chưa có dòng chi tiết/);
});
