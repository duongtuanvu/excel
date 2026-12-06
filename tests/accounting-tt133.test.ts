import assert from 'node:assert/strict';
import test from 'node:test';
import { buildTT133BaseIncome, validateTT133BaseIncome } from '../src/accounting/report.ts';
import { hasValue, moneyText } from '../src/accounting/core.ts';
import type { Observation } from '../src/accounting/core.ts';

const input = (values: Record<string,string>): Record<string,Observation> => Object.fromEntries(
  Object.entries(values).map(([code,text]) => [code,{status:'value',text,evidence:{sourceId:'golden',location:'B02-DNN!'+code}}]),
);
const leaves = {'01':'1000','02':'30','11':'450','21':'70','22':'90','23':'40','24':'130','31':'13','32':'23','51':'-20'};
const totals = {'10':'970','20':'520','30':'370','40':'-10','50':'360','60':'380'};
test('TT133 B02-DNN golden: interest is not subtracted twice and a negative tax expense adds back',()=>{
  const result = buildTT133BaseIncome({'B02-DNN':{current:input(leaves),comparison:input(leaves)}});
  assert.equal(result.rows.length,32);
  assert.deepEqual(result.issues,[]);
  for (const [code,expected] of Object.entries(totals)) {
    const row = result.rows.find(r => r.code===code && r.period==='current')!;
    assert.equal(hasValue(row.value) && moneyText(row.value.units),expected);
  }
});

test('TT133 does not accept TT99 codes or formula for operating profit',()=>{
  const checked = validateTT133BaseIncome({'B02-DNN':{current:input({...leaves,...totals,'30':'420','25':'10','52':'1'})}});
  assert.equal(checked.coverage,'B02-DNN-only');
  assert.equal(checked.ledgerReconciliation,'NOT_VERIFIABLE');
  assert.ok(checked.issues.some(i=>i.id==='UNKNOWN_INDICATOR'&&i.code==='52'));
  assert.ok(checked.issues.some(i=>i.code==='30'&&i.id==='FORMULA'&&i.difference==='50'));
  assert.ok(!checked.issues.some(i=>i.form==='B01-DNSN'));
});

test('TT133 B01a defaults: depreciation and inventory provisions reduce assets, balance ties',async()=>{
  const {buildTT133BaseBalance,validateTT133BaseBalance} = await import('../src/accounting/report.ts');
  const {TT133_B01A} = await import('../src/accounting/tt133.ts');
  const seed: Record<string,string> = Object.fromEntries(TT133_B01A.indicators.filter(d=>!d.terms).map(d=>[d.code,'0']));
  Object.assign(seed,{'110':'150','141':'90','142':'-10','151':'550','152':'-50','311':'130','411':'600'});
  const result = buildTT133BaseBalance({'B01a-DNN':{current:input(seed),comparison:input(seed)}});
  for (const code of ['200','500']) {
    const x = result.rows.find(row=>row.code===code && row.period==='current')!.value;
    assert.equal(hasValue(x) && moneyText(x.units),'730');
  }
  assert.ok(result.issues.every(i=>i.id==='BALANCE'&&i.status==='PASS'));
  const bad = validateTT133BaseBalance({'B01a-DNN':{current:input({...seed,'152':'50', '200':'730','500':'729'})}});
  assert.ok(bad.issues.some(i=>i.code==='152'&&i.id==='INVALID_SIGN'));
  assert.ok(bad.issues.some(i=>i.id==='BALANCE'&&i.difference==='1'));
});
