import assert from 'node:assert/strict';
import test from 'node:test';
import { checkTT58Snapshot,snapshotMatches } from '../src/accounting/snapshot.ts';
import { readTT58Tsv } from '../src/accounting/tt58-tsv.ts';

const tsv=['Mẫu\tMã\tKỳ\tGiá trị\tCăn cứ','B02-DNSN\t01\tHiện tại\t15000000000000000\t',
  'B02-DNSN\t01\tSo sánh\t10000000000000000\t','B02-DNSN\t02\tHiện tại\t15\t','B02-DNSN\t02\tSo sánh\t0\t'].join('\n');
const base={metadata:{company:'',address:'',start:'',end:'',unit:'VND'},mode:'validate',data:readTT58Tsv('test.tsv',tsv,'validate')} as const;

test('trend warnings are opt-in, exact at the threshold, nonblocking, and skip zero denominators',async()=>{
  assert.ok(!(await checkTT58Snapshot(base)).calculation.issues.some(i=>i.status==='WARNING'));
  const args={...base,analytics:{thresholdPct:50,comparableYears:true}} as const;
  const snapshot=await checkTT58Snapshot(args), warnings=snapshot.calculation.issues.filter(i=>i.status==='WARNING');
  assert.equal(warnings.length,1);
  assert.equal(warnings[0].code,'01');
  assert.equal(warnings[0].difference,'5000000000000000');
  assert.equal(warnings[0].evidence.length,2);
  assert.equal(await snapshotMatches(snapshot,base),false);
  assert.ok(!(await checkTT58Snapshot({...args,analytics:{thresholdPct:51,comparableYears:true}})).calculation.issues.some(i=>i.status==='WARNING'));
  await assert.rejects(checkTT58Snapshot({...args,analytics:{thresholdPct:0,comparableYears:true}}),/số nguyên/);
  await assert.rejects(checkTT58Snapshot({...args,analytics:{thresholdPct:50,comparableYears:false as unknown as true}}),/có thể so sánh/);
});
