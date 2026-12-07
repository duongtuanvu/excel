import assert from 'node:assert/strict';
import test from 'node:test';
import { hasValue, moneyText } from '../src/accounting/core.ts';
import type { Observation, ReportData } from '../src/accounting/core.ts';
import { buildTT58, validateTT58 } from '../src/accounting/report.ts';
import { periodStartAllowed, tt58Obligation } from '../src/accounting/regimes.ts';

const evidence = { sourceId: 'synthetic-ledger', location: 'sheet!C7' };
const record = (values: Record<string,string>): Record<string, Observation> =>
  Object.fromEntries(Object.entries(values).map(([code,text]) => [code,{status:'value',text,evidence}]));
const company = { start:'2026-07-01', microEnterprise:true, otherLegalRequirement:'none' } as const;
const balance = {110:'9007199254740993.01',120:'22',130:'30',140:'100',150:'1',310:'20',320:'10',410:'9007199254740993.01',420:'-10',430:'133'};
const income = {'01':'1000.000001','02':'1200.01','10':'0'};
const sources: ReportData = {
  'B01-DNSN': { current: record(balance), comparison: record(balance) },
  'B02-DNSN': { current: record(income), comparison: record(income) },
};
const get = (r: ReturnType<typeof buildTT58>, form: string, code: string) =>
  r.rows.find(row => row.form === form && row.code === code && row.period === 'current')!.value;

test('TT58 follows dates of first day of fiscal year and all four statutory book sets', () => {
  assert.equal(periodStartAllowed('TT58','2026-06-30'),false);
  assert.equal(periodStartAllowed('TT58','2026-02-30'),false);
  assert.equal(periodStartAllowed('TT58','2027-02-29'),false);
  assert.equal(periodStartAllowed('TT58','2028-02-29'),true);
  for (const [vat, corporateTax, article, status] of [
    ['turnover','turnover',5,'NOT_REQUIRED'], ['turnover','taxable-income',6,'REQUIRED'],
    ['deduction','turnover',7,'NOT_REQUIRED'], ['deduction','taxable-income',8,'REQUIRED'],
  ] as const) {
    const result = tt58Obligation({...company,vat,corporateTax});
    assert.equal('article' in result && result.article,article);
    assert.equal(result.status,status);
  }
  assert.deepEqual(tt58Obligation({...company,vat:'deduction',corporateTax:'turnover',managementElection:true}),
    {status:'INTERNAL_ONLY',article:8,books:['S2b-DNSN','S2c-DNSN','S2d-DNSN','S3b-DNSN']});
  assert.equal(tt58Obligation({...company,vat:'deduction',corporateTax:'turnover',otherLegalRequirement:'present'}).status,'REVIEW_REQUIRED');
  assert.equal(tt58Obligation({...company,vat:'deduction',corporateTax:'taxable-income',start:'2026-01-01'}).status,'OUT_OF_SCOPE');
});

test('independently calculated Art. 10 golden: balanced large amounts and a loss', () => {
  const result = buildTT58(sources);
  assert.equal(result.rows.length,38);
  for (const [form, code, expected] of [
    ['B01-DNSN','200','9007199254741146.01'], ['B01-DNSN','300','30'],
    ['B01-DNSN','400','9007199254741116.01'], ['B01-DNSN','500','9007199254741146.01'],
    ['B02-DNSN','03','-200.009999'], ['B02-DNSN','20','-200.009999'],
  ]) {
    const row = get(result,form,code);
    assert.equal(hasValue(row) && moneyText(row.units),expected);
    assert.deepEqual(row.evidence,[evidence]);
  }
  assert.equal(result.issues.length,2);
  assert.ok(result.issues.every(x => x.status === 'PASS'));
  assert.deepEqual(buildTT58(sources),result);
});

test('no-activity, missing and not applicable are not interchangeable', () => {
  for (const status of ['missing','no-activity','not-applicable'] as const) {
    const result = buildTT58({'B02-DNSN':{current:{...record(income),'10':{status,evidence}}}});
    const value = get(result,'B02-DNSN','20');
    assert.equal(value.status,status === 'no-activity' ? 'value' : 'missing');
    assert.equal(get(result,'B02-DNSN','10').status,status);
  }
  assert.ok(buildTT58({'B02-DNSN':{current:record({...income,'03':'12', '55':'99'})}}).issues
    .some(x => x.id === 'INPUT_FOR_DERIVED'));
  assert.ok(buildTT58({'B02-DNSN':{current:record({...income,'10':'0.0000001'})}}).issues
    .some(x => x.id === 'INVALID_VALUE'));
});

test('uploaded report checker reports exact discrepancy without recomputing or editing the submitted value', () => {
  const submission: ReportData = {'B02-DNSN':{current:record({...income,'03':'-200.01','20':'-200.01','99':'5'})}};
  const result = validateTT58(submission);
  const item = result.issues.find(x => x.id === 'FORMULA' && x.code === '03' && x.period === 'current')!;
  assert.deepEqual([item.status,item.actual,item.expected,item.difference],['ERROR','-200.01','-200.009999','-0.000001']);
  assert.equal(result.ledgerReconciliation,'NOT_VERIFIABLE');
  assert.ok(result.issues.some(x => x.id === 'UNKNOWN_INDICATOR'));
  assert.ok(result.issues.some(x => x.id === 'BALANCE' && x.status === 'NOT_VERIFIABLE'));
});

test('exact arithmetic invariant across 120 generated signed results', () => {
  for (let i = 0n; i < 120n; i++) {
    const revenue = 9007199254740993n + i;
    const expenses = i % 2n ? revenue + 8n : revenue - 8n;
    const configured = record({'01':String(revenue),'02':String(expenses),'10':'2'});
    const result = buildTT58({'B02-DNSN':{current:configured}});
    const actual = get(result,'B02-DNSN','20');
    assert.equal(hasValue(actual) && moneyText(actual.units), i % 2n ? '-10' : '6');
  }
});

test('TSV import is strict: rejects duplicate codes, foreign form and derived inputs; source not silently dropped', async () => {
  const {readTT58Tsv,tt58Template} = await import('../src/accounting/tt58-tsv.ts');
  const header = 'Mẫu\tMã\tKỳ\tGiá trị\tCăn cứ\n';
  const row = 'B02-DNSN\t01\tHiện tại\t123.01\tSổ chi phí!B99';
  assert.doesNotThrow(() => readTT58Tsv('mau.tsv',tt58Template('compile'),'compile'));
  assert.equal(readTT58Tsv('mau.tsv',header+row,'compile')['B02-DNSN'].current?.['01']?.status,'value');
  assert.throws(()=>readTT58Tsv('mau.tsv',header+row+'\n'+row,'compile'),/dòng 3.*Trùng/);
  assert.throws(()=>readTT58Tsv('mau.tsv',header+row.replace('B02-DNSN','B02-DN'),'compile'),/dòng 2.*Sai/);
  assert.throws(()=>readTT58Tsv('mau.tsv',header+row.replace('\t01\t','\t03\t'),'compile'),/dòng 2.*tổng hợp/);
  assert.throws(()=>readTT58Tsv('mau.tsv',header+row.replace('Sổ chi phí!B99',''),'compile'),/dòng 2.*căn cứ/);
});

test('snapshot marks no final release, detects mutations and Excel draft reopens without precision loss', async () => {
  const XLSX = await import('xlsx');
  const {checkTT58Snapshot,snapshotMatches} = await import('../src/accounting/snapshot.ts');
  const {exportTT58Draft} = await import('../src/accounting/tt58-excel.ts');
  const input = {mode:'compile',metadata:{company:'=1+2',address:'Giả lập',start:'2026-07-01',end:'2027-06-30',unit:'VND'},
    context:{start:'2026-07-01',microEnterprise:true,vat:'deduction',corporateTax:'taxable-income',otherLegalRequirement:'none'},data:sources} as const;
  const snapshot = await checkTT58Snapshot(input);
  assert.equal(snapshot.release,'DRAFT_ONLY');
  assert.ok(Object.isFrozen(snapshot.calculation.rows));
  assert.equal(await snapshotMatches(snapshot,input),true);
  assert.equal(await snapshotMatches(snapshot,{...input,metadata:{...input.metadata,end:'2027-07-01'}}),false);
  const book = XLSX.read(exportTT58Draft(snapshot),{type:'array'});
  const sheet = book.Sheets['B01-DNSN'];
  assert.match(String(sheet.A1.v),/BẢN NHÁP/);
  assert.equal(sheet.B2.v,'=1+2');
  assert.equal(sheet.B2.f,undefined);
  assert.equal(sheet.C9.v,'9007199254740993.01');
  assert.equal(book.Sheets['B02-DNSN'].C11.v,-200.009999);
  assert.equal(book.Sheets['Kiểm tra'].B2.v,snapshot.fingerprint);
});

test('TT58 snapshot builder itself blocks excluded or mismatched statutory cases and labels internal-only drafts',async()=>{
  const {checkTT58Snapshot,snapshotMatches}=await import('../src/accounting/snapshot.ts');
  const XLSX=await import('xlsx');
  const {exportTT58Draft}=await import('../src/accounting/tt58-excel.ts');
  const metadata={company:'Mẫu',address:'Mẫu',start:'2026-07-01',end:'2027-06-30',unit:'VND',
    taxId:'0012345678-001',preparer:'=1+2',chiefAccountant:'Phạm Thị Mẫu',legalRepresentative:'Nguyễn Văn Mẫu'} as const;
  const input={metadata,mode:'compile',data:sources} as const;
  const context={start:metadata.start,microEnterprise:true,vat:'deduction',corporateTax:'turnover',otherLegalRequirement:'none'} as const;
  await assert.rejects(checkTT58Snapshot(input),/Chưa xác nhận căn cứ/);
  await assert.rejects(checkTT58Snapshot({...input,context}),/Chưa xác nhận căn cứ/);
  await assert.rejects(checkTT58Snapshot({...input,context:{...context,managementElection:true,start:'2027-01-01'}}),/cùng kỳ/);
  await assert.rejects(checkTT58Snapshot({...input,metadata:{...metadata,end:'2026-12-31'},context}),/12 tháng/);
  const args={...input,context:{...context,managementElection:true}};
  const snap=await checkTT58Snapshot(args);
  assert.equal(snap.obligation?.status,'INTERNAL_ONLY');
  assert.equal(snap.release,'DRAFT_ONLY');
  assert.equal(await snapshotMatches(snap,{...args,metadata:{...metadata,preparer:'Tên khác'}}),false);
  const wb=XLSX.read(exportTT58Draft(snap),{type:'array'});
  for(const id of ['B01-DNSN','B02-DNSN']){
    const sheet=wb.Sheets[id];
    const entries=Object.values(sheet).filter(cell=>cell&&typeof cell==='object'&&'v' in cell);
    assert.ok(entries.some(cell=>cell.v==='Chỉ sử dụng nội bộ theo TT58'));
    assert.ok(entries.some(cell=>cell.v===metadata.taxId&&cell.t==='s'));
    assert.ok(entries.some(cell=>cell.v===metadata.preparer&&cell.t==='s'&&cell.f==null));
    assert.ok(entries.some(cell=>cell.v===metadata.chiefAccountant));
    assert.ok(entries.some(cell=>cell.v===metadata.legalRepresentative));
  }
});
