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
