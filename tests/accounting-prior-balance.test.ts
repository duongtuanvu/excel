import assert from 'node:assert/strict';
import test from 'node:test';
import { checkTT58Snapshot,snapshotMatches } from '../src/accounting/snapshot.ts';
import type { PriorBalance } from '../src/accounting/prior-balance.ts';
import { readTT58Tsv } from '../src/accounting/tt58-tsv.ts';
import { tt99CheckForms } from '../src/accounting/report.ts';

const header='Mẫu\tMã\tKỳ\tGiá trị\tCăn cứ';
const forms=tt99CheckForms('balance-stock');
const current=readTT58Tsv('2027.tsv',[header,
  'B01-DN\t110\tSo sánh\t9007199254740993.01\tSố đầu năm',
  'B01-DN\t111\tSo sánh\t0\tĐã xác nhận không phát sinh',
  'B01-DN\t120\tSo sánh\t2\tMột vế',
  'B01-DN\t110\tHiện tại\t200\tKhông dùng để so',
].join('\n'),'validate',forms);
const previous=readTT58Tsv('2026.tsv',[header,
  'B01-DN\t110\tHiện tại\t9007199254740993.02\tSố cuối năm',
  'B01-DN\t111\tHiện tại\tKPH\tĐã xác nhận không phát sinh',
  'B01-DN\t110\tSo sánh\t100\tKhông dùng để so',
].join('\n'),'validate',forms);
const base={metadata:{company:'',address:'',start:'',end:'',unit:'VND'},mode:'validate',validationRegime:'TT99',tt99Check:'balance-stock',data:current} as const;
const prior:PriorBalance={data:previous,comparable:true,adjustment:'restated-or-unknown',
  priorStart:'2026-04-01',priorEnd:'2027-03-31',currentStart:'2027-04-01',currentEnd:'2028-03-31'};

test('prior B01 compares two adjacent fiscal years by the proper columns, without treating restatements as errors',async()=>{
  const state=await checkTT58Snapshot({...base,priorBalance:prior});
  const result=state.calculation.issues.filter(x=>x.id==='PRIOR_BALANCE');
  assert.equal(result.length,3);
  const diff=result.find(i=>i.code==='110');
  assert.equal(diff?.status,'REVIEW_REQUIRED');
  assert.equal(diff?.difference,'-0.01');
  assert.deepEqual(diff?.evidence.map(x=>x.sourceId),['2027.tsv','2026.tsv']);
  assert.match(diff?.message??'',/hồi tố/);
  assert.equal(result.find(i=>i.code==='111')?.status,'PASS');
  assert.equal(result.find(i=>i.code==='120')?.status,'NOT_VERIFIABLE');
  assert.equal(await snapshotMatches(state,{...base,priorBalance:prior}),true);
  assert.equal(await snapshotMatches(state,base),false);
});

test('prior B01 rejects non-contiguous or different effective regimes and absent comparable scope',async()=>{
  await assert.rejects(checkTT58Snapshot({...base,priorBalance:{...prior,currentStart:'2027-04-02',currentEnd:'2028-04-01'}}),/liền kề/);
  await assert.rejects(checkTT58Snapshot({...base,priorBalance:{...prior,priorStart:'2025-04-01'}}),/trước hiệu lực/);
  await assert.rejects(checkTT58Snapshot({...base,priorBalance:{...prior,comparable:false as unknown as true}}),/Cần xác nhận/);
  await assert.rejects(checkTT58Snapshot({...base,tt99Check:'income',priorBalance:prior}),/chế độ kiểm có B01/);
});
