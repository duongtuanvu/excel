import assert from 'node:assert/strict';
import test from 'node:test';
import { checkTT133F01, F01_TEMPLATE } from '../src/accounting/tt133-f01.ts';
import { hasValue, moneyText } from '../src/accounting/core.ts';
const header=F01_TEMPLATE.split('\n')[0];
const row=(...cells:string[])=>cells.join('\t');
const account1=row('111','Tiền','Có','9007199254740993.01','0','5','1','9007199254740997.01','0','Sổ tiền');
const account2=row('331','Phải trả','Có','0','9007199254740993.01','1','5','0','9007199254740997.01','Sổ công nợ');
const presentationOnly=row('1111','Chi tiết không cộng hai lần','Không','2','0','0','0','2','0','Chi tiết');
const total=row('TỔNG','Tổng cộng','','9007199254740993.01','9007199254740993.01','6','6','9007199254740997.01','9007199254740997.01','F01 nguồn');
const check=(entries:string[],confirmed=true)=>checkTT133F01('f01.tsv',[header,...entries].join('\n'),confirmed);

test('F01 checks roll-forward, six columns and three debit/credit ties with exact values',()=>{
  const r=check([account1,account2,presentationOnly,total]);
  assert.equal(r.issues.length,12);
  assert.ok(r.issues.every(x=>x.status==='PASS'));
  const close=r.computed?.[4];
  assert.equal(close&&hasValue(close)&&moneyText(close.units),'9007199254740997.01');
  assert.equal(r.ledgerReconciliation,'NOT_VERIFIABLE');
  assert.equal(check([account1,account2,total],false).computed,undefined);
});

test('F01 does not hide duplicate, missing column, or net mismatch',()=>{
  const changed=account1.replace('9007199254740997.01','9007199254740997.00');
  const r=check([changed,account2,total]);
  assert.ok(r.issues.some(i=>i.code==='111'&&i.id==='F01_ROLL_FORWARD'&&i.difference==='-0.01'));
  assert.ok(r.issues.some(i=>i.id==='F01_DOUBLE_ENTRY'&&i.difference==='-0.01'));
  assert.ok(r.issues.some(i=>i.id==='F01_COLUMN_TOTAL'&&i.difference==='0.01'));
  const blank=account1.replace('\t5\t1\t','\t\t1\t');
  assert.ok(check([blank,account2,total]).issues.some(i=>i.code==='111'&&i.id==='F01_ROLL_FORWARD'&&i.status==='NOT_VERIFIABLE'));
  const dupe=check([account1,account1,account2,total]);
  assert.equal(dupe.computed,undefined);
  assert.ok(dupe.issues.some(i=>i.id==='F01_DUPLICATE_ROW'));
  assert.equal(F01_TEMPLATE.split('\n')[1].split('\t').length,10);
});
