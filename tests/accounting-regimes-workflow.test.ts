import assert from 'node:assert/strict';
import test from 'node:test';
import * as XLSX from 'xlsx';
import { checkTT58Snapshot, snapshotMatches } from '../src/accounting/snapshot.ts';
import { exportAccountingDraft } from '../src/accounting/tt58-excel.ts';
import { readTT58Tsv } from '../src/accounting/tt58-tsv.ts';
import { TT99_B02 } from '../src/accounting/tt99-b02.ts';
import { tt133DraftForms } from '../src/accounting/report.ts';

const metadata = {company:'Doanh nghiệp mô phỏng',address:'Địa chỉ mẫu',start:'2026-01-01',end:'2026-12-31',unit:'VND'} as const;

test('TT133 draft builds a chosen balance form without borrowing TT99 or TT58 rules and keeps exact workbook values',async()=>{
  for (const balance of ['B01a-DNN','B01b-DNN'] as const) {
    const forms = tt133DraftForms(balance);
    const head = 'Mẫu\tMã\tKỳ\tGiá trị\tCăn cứ';
    const values: Record<string,string> = {'110':'9007199254740993.01',[balance==='B01a-DNN' ? '411' : '511']:'9007199254740993.01'};
    const tsv = [head,...forms.flatMap(form=>form.indicators.filter(x=>!x.terms).flatMap(x=>['Hiện tại','So sánh'].map(period=>
      [form.id,x.code,period,form.id===balance ? values[x.code] ?? 'KPH' : x.code==='01' ? '100' : x.code==='11' ? '20' : 'KPH','Sổ mẫu, dòng '+x.code].join('\t'))))].join('\n');
    const input = {metadata,mode:'compile',data:readTT58Tsv('test.tsv',tsv,'compile',forms),tt133Draft:{balance,eligibleAndGoingConcern:true}} as const;
    const snapshot = await checkTT58Snapshot(input);
    assert.equal(snapshot.payload.regime,'TT133');
    assert.equal(snapshot.release,'DRAFT_ONLY');
    assert.ok(snapshot.calculation.issues.every(i=>i.status==='PASS'));
    const wb = XLSX.read(exportAccountingDraft(snapshot));
    assert.deepEqual(wb.SheetNames,[balance,'B02-DNN','Kiểm tra','Nguồn số liệu']);
    const rows = XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[balance],{header:1});
    assert.equal(rows.find(r=>r[0]==='110')?.[2],'9007199254740993.01');
    assert.match(String(rows[0][0]),/BẢN NHÁP/);
    const b02 = XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets['B02-DNN'],{header:1});
    assert.equal(b02.find(r=>r[0]==='60')?.[2],80);
    assert.equal(await snapshotMatches(snapshot,{...input,metadata:{...metadata,company:'Doanh nghiệp khác'}}),false);
    await assert.rejects(checkTT58Snapshot({...input,metadata:{...metadata,end:'2026-03-31'}}),/12 tháng/);
  }
});

test('TT99 independent B02 checks regime-specific operating profit and deferred tax, keeps numbers read-only',async()=>{
  const values: Record<string,string> = {'01':'1000','02':'30','10':'970','11':'450','20':'520','21':'-45','22':'60','23':'55','24':'15','25':'35','26':'65','30':'380','31':'10','32':'30','40':'-20','50':'360','51':'30','52':'-10','60':'340','70':'KAD','71':'KAD'};
  const check = (inputs:Record<string,string>) => checkTT58Snapshot({metadata,mode:'validate',validationRegime:'TT99',
    data:readTT58Tsv('b02.tsv',['Mẫu\tMã\tKỳ\tGiá trị\tCăn cứ',...Object.entries(inputs).map(([k,v])=>'B02-DN\t'+k+'\tHiện tại\t'+v+'\t')].join('\n'),'validate',[TT99_B02])});
  const good = await check(values);
  assert.equal(good.calculation.issues.filter(i=>i.period==='current'&&i.id==='FORMULA'&&i.status==='PASS').length,6);
  const bad = await check({...values,'60':'330'});
  const net = bad.calculation.issues.find(i=>i.code==='60' && i.period==='current' && i.id==='FORMULA');
  assert.equal(net?.difference,'-10');
  assert.equal(net?.actual,'330');
  assert.equal(net?.expected,'340');
  assert.throws(()=>exportAccountingDraft(good),/bản nháp/);
});

test('TT133 optional draft B03 reconciles opening and closing against the selected B01',async()=>{
  const forms = tt133DraftForms('B01b-DNN',true);
  const tsv = ['Mẫu\tMã\tKỳ\tGiá trị\tCăn cứ',
    'B01b-DNN\t110\tSo sánh\t100\tSổ đầu năm','B01b-DNN\t110\tHiện tại\t115\tSổ cuối năm',
    'B03-DNN\t60\tHiện tại\t100\tSổ đầu năm','B03-DNN\t01\tHiện tại\t14\tSổ thu tiền',
    ...['02','03','04','05','06','07','21','22','23','24','25','31','32','33','34','35','61'].map(code=>'B03-DNN\t'+code+'\tHiện tại\tKPH\tSổ tiền')].join('\n');
  const snapshot = await checkTT58Snapshot({metadata,mode:'compile',data:readTT58Tsv('cash.tsv',tsv,'compile',forms),
    tt133Draft:{balance:'B01b-DNN',eligibleAndGoingConcern:true,includeCash:true}});
  const checks = snapshot.calculation.issues.filter(i=>i.id==='CASH_BALANCE_RECONCILIATION');
  assert.equal(checks.find(i=>i.code==='60')?.status,'PASS');
  assert.equal(checks.find(i=>i.code==='70')?.difference,'-1');
  assert.ok(XLSX.read(exportAccountingDraft(snapshot)).SheetNames.includes('B03-DNN'));
});
