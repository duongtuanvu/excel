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

test('F01 draft uses exactly the supplied source columns; known totals round-trip on the common Excel snapshot',async()=>{
  const {checkTT58Snapshot,snapshotMatches}=await import('../src/accounting/snapshot.ts');
  const {exportAccountingDraft}=await import('../src/accounting/tt58-excel.ts');
  const XLSX=await import('xlsx');
  const base={metadata:{company:'Mẫu',address:'Địa chỉ mẫu',start:'2026-01-01',end:'2026-12-31',unit:'VND'},
    mode:'compile',tt133Draft:{balance:'B01a-DNN',eligibleAndGoingConcern:true},data:{}} as const;
  const f01={sourceId:'so-cai.tsv',scopeConfirmed:true,tsv:[header,account1,account2,presentationOnly].join('\n')} as const;
  const snapshot=await checkTT58Snapshot({...base,tt133F01:f01});
  assert.ok(snapshot.f01);
  assert.equal(snapshot.f01.rows.length,3);
  assert.equal(snapshot.f01.rows[2].included,false);
  assert.equal(snapshot.f01.computed?.[2].evidence.length,2);
  assert.equal(snapshot.f01.issues.filter(i=>i.status==='PASS').length,6);
  assert.ok(snapshot.calculation.issues.some(i=>i.id==='F01_LEDGER_SCOPE'&&i.status==='NOT_VERIFIABLE'));
  assert.equal(await snapshotMatches(snapshot,base),false);
  const book=XLSX.read(exportAccountingDraft(snapshot));
  const sheet=book.Sheets['F01-DNN'];
  assert.equal(sheet.A8.v,'111');
  assert.equal(sheet.C8.v,'9007199254740993.01');
  assert.equal(sheet.C11.v,'9007199254740993.01');
  assert.equal(sheet.E11.v,6);
  assert.equal(sheet.E11.f,undefined);
  assert.ok(JSON.stringify(book.Sheets['Nguồn số liệu']).includes('Sổ tiền'));
  await assert.rejects(checkTT58Snapshot({...base,tt133Draft:undefined,tt133F01:f01}),/phạm vi sổ/);
});

test('F01 compile rejects ready-made total or unsourced rows and does not infer a missing closing column',async()=>{
  const {buildTT133F01}=await import('../src/accounting/tt133-f01.ts');
  const build=(...entries:string[])=>buildTT133F01('so-cai.tsv',[header,...entries].join('\n'));
  const injected=build(account1,account2,total);
  assert.equal(injected.computed,undefined);
  assert.ok(injected.issues.some(i=>i.id==='F01_INVALID_SOURCE'&&i.code==='TỔNG'&&i.status==='ERROR'));
  assert.ok(build(account1.replace('Sổ tiền',''),account2).issues.some(i=>i.id==='F01_INVALID_SOURCE'&&i.code==='111'));
  const missing=build(account1.replace('9007199254740997.01',''),account2);
  assert.equal(missing.computed?.[4].status,'missing');
  assert.equal(missing.rows[0].entries[4].status,'missing');
  assert.ok(missing.issues.some(i=>i.id==='F01_INCOMPLETE_DRAFT'&&i.code==='111'));
});
