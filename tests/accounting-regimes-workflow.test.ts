import assert from 'node:assert/strict';
import test from 'node:test';
import * as XLSX from 'xlsx';
import { checkTT58Snapshot, snapshotMatches } from '../src/accounting/snapshot.ts';
import { exportAccountingDraft } from '../src/accounting/tt58-excel.ts';
import { readTT58Tsv } from '../src/accounting/tt58-tsv.ts';
import { TT99_B02 } from '../src/accounting/tt99-b02.ts';
import { tt133DraftForms, tt99CheckForms } from '../src/accounting/report.ts';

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

test('TT99 cash flow distinguishes the two methods and counts TT99 investing/financing subdivisions', async()=>{
  const {TT99_B03_DIRECT,TT99_B03_INDIRECT} = await import('../src/accounting/tt99-b03.ts');
  const shared:Record<string,string> = {'20':'160','21':'-28','22':'4','23':'-10','24':'2','25':'-12','26':'6','27':'8','30':'-30',
    '31':'10','32':'-5','33':'40','34':'-7','35':'-9','36':'-4','40':'25','50':'155','60':'200','61':'-5','70':'350'};
  const direct:Record<string,string> = {'01':'400','02':'-130','03':'-90','04':'-10','05':'-8','06':'2','07':'-4',...shared};
  const indirect:Record<string,string> = {'01':'140','02':'30','03':'2','04':'-3','05':'-9','06':'10','07':'0','08':'170',
    '09':'-6','10':'-5','11':'20','12':'1','13':'0','14':'-10','15':'-8','16':'2','17':'-4',...shared};
  const check = async (cash:'cash-direct'|'cash-indirect',values:Record<string,string>) => checkTT58Snapshot({
    metadata,mode:'validate',validationRegime:'TT99',tt99Check:cash,data:readTT58Tsv('b03.tsv',
      ['Mẫu\tMã\tKỳ\tGiá trị\tCăn cứ',...Object.entries(values).map(([code,v])=>`B03-DN\t${code}\tHiện tại\t${v}\t`)].join('\n'),
      'validate',cash==='cash-direct' ? [TT99_B03_DIRECT] : [TT99_B03_INDIRECT]),
  });
  for (const [mode,values,count] of [['cash-direct',direct,5],['cash-indirect',indirect,6]] as const) {
    const snapshot = await check(mode,values);
    const current = snapshot.calculation.issues.filter(i=>i.period==='current');
    assert.equal(current.length,count);
    assert.ok(current.every(x=>x.status==='PASS'));
    const bad = await check(mode,{...values,'35':'9','70':'351'});
    assert.ok(bad.calculation.issues.some(i=>i.code==='35'&&i.id==='INVALID_SIGN'));
    assert.ok(bad.calculation.issues.some(i=>i.code==='70'&&i.difference==='1'));
    const {'27':_missing,...partial} = values;
    assert.ok((await check(mode,partial)).calculation.issues.some(i=>i.code==='30'&&i.id==='FORMULA'&&i.status==='NOT_VERIFIABLE'));
  }
  await assert.rejects(check('cash-direct',indirect),/Sai mẫu, mã chỉ tiêu hoặc kỳ/);
});

test('TT99 B01 uses the correct company variant, negative provisions and 280 = 440', async()=>{
  const data = {'B01-DN':{current:Object.fromEntries(Object.entries({
    '280':'500','440':'499','411':'500','411a':'200','411b':'299','124':'10',
    '420':'-30','420a':'-25','420b':'-5',
  }).map(([code,text])=>[code,{status:'value',text,evidence:{sourceId:'mẫu',location:code}}] as const))}};
  const stock = await checkTT58Snapshot({metadata,mode:'validate',validationRegime:'TT99',tt99Check:'balance-stock',data});
  assert.equal(stock.calculation.rows.length,252);
  assert.ok(stock.calculation.issues.some(i=>i.code==='411'&&i.id==='FORMULA'&&i.difference==='1'));
  assert.ok(stock.calculation.issues.some(i=>i.code==='280'&&i.id==='BALANCE'&&i.difference==='1'));
  assert.ok(stock.calculation.issues.some(i=>i.code==='124'&&i.id==='INVALID_SIGN'));
  assert.ok(stock.calculation.issues.some(i=>i.code==='420'&&i.id==='FORMULA'&&i.status==='PASS'));
  const ordinary = await checkTT58Snapshot({metadata,mode:'validate',validationRegime:'TT99',tt99Check:'balance',data});
  assert.equal(ordinary.calculation.rows.length,248);
  assert.ok(ordinary.calculation.issues.some(i=>i.code==='411a'&&i.id==='UNKNOWN_INDICATOR'));
  assert.ok(!ordinary.calculation.issues.some(i=>i.code==='411'&&i.id==='FORMULA'));
});

test('TT133 indirect B03 uses the printed 02 / 09 / 20 formulas, and compares pretax income with B02', async()=>{
  const {TT133_B03_INDIRECT} = await import('../src/accounting/tt133-b03.ts');
  const head = 'Mẫu\tMã\tKỳ\tGiá trị\tCăn cứ';
  const row = (code:string,value:string,form='B03-DNN') => [form,code,'Hiện tại',value,'Sổ mẫu'].join('\t');
  const amounts:Record<string,string> = {'01':'100','03':'21','04':'-6','05':'-3','06':'2','07':'10','08':'0',
    '10':'-8','11':'-10','12':'13','13':'-4','14':'0','15':'-9','16':'-5','17':'1','18':'-3'};
  const reported = await checkTT58Snapshot({metadata,mode:'validate',validationRegime:'TT133',validationForm:'B03-DNN-indirect',
    data:readTT58Tsv('reported.tsv',[head,...Object.entries({...amounts,'02':'24','09':'-25','20':'99'}).map(([k,v])=>row(k,v))].join('\n'),'validate',[TT133_B03_INDIRECT])});
  assert.ok(reported.calculation.issues.some(i=>i.id==='FORMULA'&&i.code==='02'&&i.status==='PASS'));
  assert.ok(reported.calculation.issues.some(i=>i.id==='FORMULA'&&i.code==='09'&&i.status==='PASS'));
  assert.ok(reported.calculation.issues.some(i=>i.id==='FORMULA'&&i.code==='20'&&i.status==='PASS'));
  const forms = tt133DraftForms('B01a-DNN',true,'indirect');
  const income = ['01','02','11','21','22','23','24','31','32','51'].map(k=>row(k,k==='01'?'101':'0','B02-DNN'));
  const draft = await checkTT58Snapshot({metadata,mode:'compile',
    tt133Draft:{balance:'B01a-DNN',eligibleAndGoingConcern:true,includeCash:true,cashMethod:'indirect'},
    data:readTT58Tsv('source.tsv',[head,...Object.entries(amounts).map(([k,v])=>row(k,v)),...income].join('\n'),'compile',forms)});
  assert.ok(draft.calculation.issues.some(i=>i.id==='CASH_PROFIT_RECONCILIATION'&&i.period==='current'&&i.difference==='-1'));
  assert.ok(XLSX.read(exportAccountingDraft(draft)).SheetNames.includes('B03-DNN'));
});

test('TT99 same-set checking reconciles cash and indirect pretax only on corresponding periods',async()=>{
  const {tt99CheckForms} = await import('../src/accounting/report.ts');
  const head='Mẫu\tMã\tKỳ\tGiá trị\tCăn cứ';
  const text=[head,'B01-DN\t110\tHiện tại\t9007199254740993.01\t','B01-DN\t110\tSo sánh\t100\t',
    'B02-DN\t50\tHiện tại\t70\t','B02-DN\t50\tSo sánh\t30\t',
    'B03-DN\t60\tHiện tại\t100\t','B03-DN\t70\tHiện tại\t9007199254740993.00\t',
    'B03-DN\t60\tSo sánh\t999\t','B03-DN\t01\tHiện tại\t69\t','B03-DN\t01\tSo sánh\t30\t'].join('\n');
  const variant='set-indirect' as const;
  const opts={metadata,mode:'validate',validationRegime:'TT99',tt99Check:variant,
    data:readTT58Tsv('same-set.tsv',text,'validate',tt99CheckForms(variant))} as const;
  await assert.rejects(checkTT58Snapshot(opts),/cùng doanh nghiệp/);
  const checked=await checkTT58Snapshot({...opts,comparableStatements:true});
  const cash=checked.calculation.issues.filter(i=>i.id==='TT99_CASH_BALANCE');
  const profit=checked.calculation.issues.filter(i=>i.id==='TT99_CASH_PROFIT');
  assert.deepEqual(cash.map(i=>[i.status,i.difference,i.period]),[['PASS','0','current'],['ERROR','-0.01','current']]);
  assert.deepEqual(profit.map(i=>[i.status,i.difference,i.period]),[['ERROR','-1','current'],['PASS','0','comparison']]);
  assert.ok(checked.calculation.rows.filter(r=>r.form==='B02-DN').every(r=>!['70','71'].includes(r.code)));
  const direct=await checkTT58Snapshot({...opts,tt99Check:'set-direct',comparableStatements:true});
  assert.ok(!direct.calculation.issues.some(i=>i.id==='TT99_CASH_PROFIT'));
});

test('TT99 B09 checks unrestricted cash and signed deferred-tax details against the same-year figures',async()=>{
  const {tt99CheckForms}=await import('../src/accounting/report.ts');
  const rows=(form:string,period:string,values:Record<string,string>)=>Object.entries(values).map(([key,value])=>[form,key,period,value,'Số đã trình bày'].join('\t'));
  const tsv=['Mẫu\tMã\tKỳ\tGiá trị\tCăn cứ',
    ...rows('B01-DN','Hiện tại',{'110':'9007199254740993.01'}),...rows('B01-DN','So sánh',{'110':'15'}),
    ...rows('B02-DN','Hiện tại',{'50':'200','51':'27','52':'-7'}),...rows('B02-DN','So sánh',{'50':'150','51':'18'}),
    ...rows('B09-DN','Hiện tại',{'V1.1':'3','V1.2':'9007199254740989','V1.3':'0.01','V1.4':'1','V1.T':'9007199254740993.00',
      'VII11.P':'200','VII11.C':'26','VII11.D':'-7','VII11.T':'19','VII11.D1':'3','VII11.D2':'2','VII11.D3':'-5',
      'VII11.D4':'-8','VII11.D5':'1','VII11.DT':'-7'}),
    ...rows('B09-DN','So sánh',{'V1.T':'15','VII11.P':'150','VII11.C':'18','VII11.D':'0'}),
  ].join('\n');
  const check='set-notes-stock' as const;
  const base={metadata,mode:'validate',validationRegime:'TT99',tt99Check:check,
    data:readTT58Tsv('tt99-notes.tsv',tsv,'validate',tt99CheckForms(check))} as const;
  await assert.rejects(checkTT58Snapshot(base),/cùng doanh nghiệp/);
  const {calculation,release}=await checkTT58Snapshot({...base,comparableStatements:true});
  assert.equal(release,'DRAFT_ONLY');
  assert.ok(calculation.issues.some(i=>i.id==='TT99_B09_CASH'&&i.period==='current'&&i.difference==='-0.01'));
  assert.ok(calculation.issues.some(i=>i.id==='TT99_B09_CASH'&&i.period==='comparison'&&i.status==='PASS'));
  assert.ok(calculation.issues.some(i=>i.id==='FORMULA'&&i.code==='V1.T'&&i.status==='NOT_VERIFIABLE'&&i.period==='comparison'));
  assert.ok(calculation.issues.some(i=>i.id==='TT99_B09_CURRENT_TAX'&&i.difference==='-1'));
  assert.ok(calculation.issues.some(i=>i.id==='TT99_B09_DEFERRED_TAX'&&i.status==='PASS'&&i.actual==='-7'));
  assert.ok(calculation.issues.some(i=>i.id==='TT99_B09_DEFERRED_TAX'&&i.period==='comparison'&&i.status==='NOT_VERIFIABLE'));
  assert.ok(calculation.issues.some(i=>i.id==='INVALID_SIGN'&&i.code==='VII11.D5'));
  assert.ok(calculation.issues.some(i=>i.id==='TT99_B09_PARTIAL_SCOPE'&&i.status==='NOT_VERIFIABLE'));
  assert.ok(!calculation.issues.some(i=>i.id==='TT99_CASH_BALANCE'));
});

test('TT99 draft indirect cash calculates from its own definition and preserves snapshot consistency',async()=>{
  const {tt99DraftForms} = await import('../src/accounting/report.ts');
  const choice={companyType:'ordinary',cashMethod:'indirect',eligibleAndGoingConcern:true,includeNotes:true} as const;
  const forms=tt99DraftForms(choice);
  const tsv=['Mẫu\tMã\tKỳ\tGiá trị\tCăn cứ'];
  const head=(form:string,k:string,period:string,value:string)=>[form,k,period,value,'Nguồn đã đối chiếu'].join('\t');
  // B03 indirect: 100 + 20 − 11 − 9 = 100 operating cash; −40 investing +20 financing,
  // + 50 opening +1 FX = 131 closing. B01 closing 132, with a deliberate 1 VND mismatch.
  const cash:Record<string,string>={'01':'100','02':'20','09':'-11','15':'-9','21':'-40','33':'20','60':'50','61':'1'};
  for(const leaf of forms.find(f=>f.id==='B03-DN')!.indicators.filter(x=>!x.terms))
    tsv.push(head('B03-DN',leaf.code,'Hiện tại',cash[leaf.code]??'KPH'));
  for(const k of ['01','02','11','21','22','23','24','25','26','31','32','51','52'])
    tsv.push(head('B02-DN',k,'Hiện tại',k==='01'?'100':'KPH'));
  tsv.push(head('B01-DN','111','Hiện tại','130'),head('B01-DN','112','Hiện tại','2'),
    head('B01-DN','111','So sánh','50'),head('B01-DN','112','So sánh','KPH'),
    head('B09-DN','V1.1','Hiện tại','130'),head('B09-DN','V1.2','Hiện tại','KPH'),
    head('B09-DN','V1.3','Hiện tại','KPH'),head('B09-DN','V1.4','Hiện tại','2'));
  const opts={metadata,mode:'compile',tt99Draft:choice,data:readTT58Tsv('chi-tieu.tsv',tsv.join('\n'),'compile',forms)} as const;
  const {calculation,release,...snapshot}=await checkTT58Snapshot(opts);
  assert.equal(release,'DRAFT_ONLY');
  assert.equal(snapshot.payload.regime,'TT99');
  assert.ok(calculation.issues.some(i=>i.id==='TT99_CASH_PROFIT'&&i.period==='current'&&i.status==='PASS'));
  assert.ok(calculation.issues.some(i=>i.id==='TT99_CASH_BALANCE'&&i.code==='70'&&i.difference==='-1'));
  assert.ok(calculation.issues.some(i=>i.id==='TT99_B09_CASH'&&i.period==='current'&&i.status==='PASS'));
  const wb=XLSX.read(exportAccountingDraft({calculation,release,...snapshot}));
  assert.deepEqual(wb.SheetNames,['B01-DN','B02-DN','B03-DN','B09-DN','Kiểm tra','Nguồn số liệu']);
  const cashSheet=XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets['B03-DN'],{header:1});
  assert.equal(cashSheet.find(x=>x[0]==='08')?.[2],120);
  assert.equal(cashSheet.find(x=>x[0]==='20')?.[2],100);
  assert.equal(cashSheet.find(x=>x[0]==='70')?.[2],131);
  assert.ok(!forms.find(f=>f.id==='B02-DN')!.indicators.some(i=>i.code==='70'));
  assert.throws(()=>readTT58Tsv('bad.tsv',[tsv[0],head('B03-DN','08','Hiện tại','120')].join('\n'),'compile',forms),/chỉ tiêu tổng hợp/);
  await assert.rejects(checkTT58Snapshot({...opts,metadata:{...metadata,start:'2025-07-01',end:'2026-06-30'}}),/bắt đầu từ ngày 01\/01\/2026/);
});

test('TT99 and TT133 full independent bundles combine cash, pretax, and notes without sharing codes',async()=>{
  const {tt99CheckForms,tt133FullForms}=await import('../src/accounting/report.ts');
  const hdr='Mẫu\tMã\tKỳ\tGiá trị\tCăn cứ';
  for(const regime of ['TT133','TT99'] as const) {
    const is99=regime==='TT99';
    const suffix=is99?'DN':'DNN';
    const balanceId=is99?'B01-DN':'B01b-DNN';
    const f99='set-indirect-notes' as const,f133='B01b+B02+B03g+B09' as const;
    const forms=is99?tt99CheckForms(f99):tt133FullForms(f133);
    const rows=[
      [balanceId,'110','Hiện tại','80'],[balanceId,'110','So sánh','50'],
      ['B02-'+suffix,'50','Hiện tại','77'],['B02-'+suffix,'51','Hiện tại','4'],
      ['B03-'+suffix,'01','Hiện tại','76'],['B03-'+suffix,'60','Hiện tại','50'],['B03-'+suffix,'70','Hiện tại','81'],
      ['B09-'+suffix,'V1.T','Hiện tại','80'],['B09-'+suffix,is99?'VII11.C':'VI9.T','Hiện tại','3'],
    ].map(x=>[...x,'Căn cứ'].join('\t'));
    const args=is99?{validationRegime:regime,tt99Check:f99}:{validationRegime:regime,validationForm:f133};
    const request={metadata,mode:'validate',...args,data:readTT58Tsv('bo-kiem-tra.tsv',[hdr,...rows].join('\n'),'validate',forms)} as const;
    await assert.rejects(checkTT58Snapshot(request),/cùng doanh nghiệp/);
    const {calculation}=await checkTT58Snapshot({...request,comparableStatements:true});
    const check=(id:string,code:string,status:string,difference:string)=>
      assert.ok(calculation.issues.some(x=>x.id===id&&x.code===code&&x.status===status&&x.difference===difference));
    check(is99?'TT99_CASH_BALANCE':'CASH_BALANCE_RECONCILIATION','70','ERROR','1');
    check(is99?'TT99_CASH_PROFIT':'CASH_PROFIT_RECONCILIATION','01','ERROR','-1');
    check(is99?'TT99_B09_CASH':'B09_CASH_RECONCILIATION','V1.T','PASS','0');
    check(is99?'TT99_B09_CURRENT_TAX':'B09_CURRENT_TAX_RECONCILIATION',is99?'VII11.C':'VI9.T','ERROR','-1');
    assert.ok(calculation.issues.some(x=>x.id.endsWith('PARTIAL_SCOPE')&&x.status==='NOT_VERIFIABLE'));
  }
});

test('TT99 B09 V.7 reconciles distinct gross and reserve totals without including ineligible long-term balances',async()=>{
  const {tt99CheckForms}=await import('../src/accounting/report.ts');
  const form='B09-DN', header='Mẫu\tMã\tKỳ\tGiá trị\tCăn cứ';
  const line=(id:string,key:string,value:string)=>[id,key,'Hiện tại',value,'Sổ chi tiết tồn kho'].join('\t');
  const entries=[
    line('B01-DN','140','100'),line('B01-DN','141','110'),line('B01-DN','142','-10'),
    ...Array.from({length:8},(_,i)=>line(form,'V7.G'+(i+1),i===0?'50':i===5?'60':'0')),
    ...Array.from({length:8},(_,i)=>line(form,'V7.D'+(i+1),i===5?'10':'0')),
  ];
  const run=(revised:string[])=>checkTT58Snapshot({metadata,mode:'validate',validationRegime:'TT99',
    tt99Check:'set-notes',comparableStatements:true,data:readTT58Tsv('inventory.tsv',[header,...revised].join('\n'),'validate',tt99CheckForms('set-notes'))});
  const found=(await run(entries)).calculation.issues.filter(i=>i.id==='TT99_B09_INVENTORY');
  assert.deepEqual(found.map(i=>[i.code,i.actual,i.expected,i.status]),[
    ['141','110','110','PASS'],['142','-10','-10','PASS'],['140','100','100','PASS'],
  ]);
  const partial=(await run(entries.filter(line=>!line.includes('\tV7.G8\t')))).calculation.issues;
  assert.ok(partial.some(i=>i.id==='TT99_B09_INVENTORY'&&i.code==='141'&&i.status==='NOT_VERIFIABLE'));
  const wrong=(await run(entries.map(row=>row.replace('\tV7.D6\tHiện tại\t10\t','\tV7.D6\tHiện tại\t-10\t')))).calculation.issues;
  assert.ok(wrong.some(i=>i.id==='INVALID_SIGN'&&i.code==='V7.D6'));
  assert.ok(wrong.some(i=>i.id==='TT99_B09_INVENTORY'&&i.code==='142'&&i.status==='NOT_VERIFIABLE'));
});

test('TT99 B09 adds only period construction revenue and keeps property-disposal gains or losses separate',async()=>{
  const {buildTT99Draft,validateTT99Statement}=await import('../src/accounting/report.ts');
  const report=(entries:Record<string,string>)=>Object.fromEntries(Object.entries(entries).map(([code,text])=>[code,
    {status:'value',text,evidence:{sourceId:'fixture-tab',location:code}} as const]));
  const values={'VII1.1':'80','VII1.2':'20','VII1.3':'30','VII1.L':'900','VII1.4':'10','VII1.5':'5',
    'VII2.1':'2','VII2.2':'1','VII2.3':'2','VII4.1':'40','VII4.2':'43','VII4.3':'2'};
  const data={'B02-DN':{current:report({'01':'145','02':'5','21':'-5'})},
    'B09-DN':{current:report(values)}};
  const draft=buildTT99Draft(data,{companyType:'ordinary',cashMethod:'direct',eligibleAndGoingConcern:true,includeNotes:true});
  const results=draft.issues.filter(i=>i.id==='TT99_B09_INCOME'&&i.period==='current');
  assert.deepEqual(results.filter(i=>['VII1.T','VII2.T','VII4.T'].includes(i.code)).map(i=>[i.code,i.actual,i.status]),
    [['VII1.T','145','PASS'],['VII2.T','5','PASS'],['VII4.T','-5','PASS']]);
  for(const omitted of ['VII3.T','VII5.T','VII6.T','VII6.1'])
    assert.equal(results.find(i=>i.code===omitted)?.status,'NOT_VERIFIABLE');
  const wrong=validateTT99Statement({...data,'B09-DN':{current:report({...values,'VII1.T':'1045','VII4.T':'-4'})}},'set-notes');
  assert.ok(wrong.issues.some(i=>i.id==='FORMULA'&&i.code==='VII1.T'&&i.difference==='900'));
  assert.ok(wrong.issues.some(i=>i.id==='TT99_B09_INCOME'&&i.code==='VII4.T'&&i.difference==='1'));
});

test('TT99 B09 trade balances compare each maturity/side without applying provisions or netting',async()=>{
  const {validateTT99Statement}=await import('../src/accounting/report.ts');
  const obs=(sourceId:string,entries:Record<string,string>)=>Object.fromEntries(Object.entries(entries).map(([code,text])=>
    [code,{status:'value',text,evidence:{sourceId,location:code}} as const]));
  const result=validateTT99Statement({
    'B01-DN':{current:obs('B01',{'131':'9007199254740993.01','211':'25','311':'45','331':'70'}),comparison:obs('B01 cũ',{'131':'50','311':'20'})},
    'B09-DN':{current:obs('B09',{'V3.S':'9007199254740993.02','V3.L':'25','V17.S':'70','V17.L':'45'}),comparison:obs('B09 cũ',{'V3.S':'50'})},
  },'set-notes');
  const by=(code:string,period='current')=>result.issues.find(i=>i.id==='TT99_B09_TRADE_BALANCE'&&i.code===code&&i.period===period);
  assert.equal(by('V3.S')?.difference,'0.01');
  assert.deepEqual(by('V3.S')?.evidence.map(e=>e.sourceId),['B09','B01']);
  assert.equal(by('V3.L')?.status,'PASS');
  assert.equal(by('V17.S')?.difference,'25');
  assert.equal(by('V17.L')?.difference,'-25');
  assert.equal(by('V3.S','comparison')?.status,'PASS');
  assert.equal(by('V17.S','comparison')?.status,'NOT_VERIFIABLE');
});

test('TT99 B09 V.9–V.11 reconciles gross, signed depreciation and net independently for both dates',async()=>{
  const make=(form:string,period:'Hiện tại'|'So sánh',entries:Record<string,string>)=>
    Object.entries(entries).map(([code,value])=>[form,code,period,value,'Đối chiếu '+code].join('\t'));
  const tsv=['Mẫu\tMã\tKỳ\tGiá trị\tCăn cứ',
    ...make('B01-DN','Hiện tại',{'222':'9007199254740993.01','223':'-12','221':'9007199254740981.01',
      '228':'40','229':'-1','227':'39','225':'10','226':'-3','224':'7'}),
    ...make('B09-DN','Hiện tại',{'V9.G':'9007199254740993.01','V9.D':'12','V9.N':'9007199254740981.01',
      'V10.G':'40','V10.D':'2','V10.N':'39','V11.G':'10','V11.N':'7'}),
    ...make('B01-DN','So sánh',{'222':'15','223':'-6','221':'9'}),
    ...make('B09-DN','So sánh',{'V9.G':'15','V9.D':'-6','V9.N':'9'}),
  ].join('\n');
  const {calculation}=await checkTT58Snapshot({metadata,mode:'validate',validationRegime:'TT99',
    tt99Check:'set-notes',comparableStatements:true,data:readTT58Tsv('b09.tsv',tsv,'validate',tt99CheckForms('set-notes'))});
  const tie=(code:string,period:'current'|'comparison'='current')=>
    calculation.issues.find(i=>i.id==='TT99_B09_FIXED_ASSET'&&i.code===code&&i.period===period);
  assert.equal(tie('222')?.status,'PASS');
  assert.equal(tie('221')?.actual,'9007199254740981.01');
  assert.equal(tie('223')?.expected,'-12');
  assert.equal(tie('229')?.difference,'1');
  assert.equal(tie('226')?.status,'NOT_VERIFIABLE');
  assert.equal(tie('223','comparison')?.status,'NOT_VERIFIABLE');
  assert.ok(calculation.issues.some(i=>i.id==='INVALID_SIGN'&&i.code==='V9.D'&&i.period==='comparison'));
  assert.ok(calculation.issues.some(i=>i.id==='FORMULA'&&i.code==='V10.N'&&i.difference==='1'));
  assert.equal(tie('229')?.evidence.length,2);
});

test('TT99 VII.3 and VII.5 match B02 independently of property disposals and separate financial income',async()=>{
  const {validateTT99Statement}=await import('../src/accounting/report.ts');
  const obs=(sourceId:string,items:Record<string,string>)=>Object.fromEntries(Object.entries(items).map(([code,text])=>
    [code,{status:'value',text,evidence:{sourceId,location:code}} as const]));
  const result=validateTT99Statement({
    'B02-DN':{current:obs('B02',{'11':'171','21':'900','22':'20'}),comparison:obs('B02 năm trước',{'11':'5','22':'1'})},
    'B09-DN':{current:obs('B09',{'VII3.1':'150','VII3.2':'20','VII3.3':'5','VII3.4':'4','VII3.5':'1',
      'VII3.6':'-1','VII3.7':'8','VII3.T':'171','VII4.T':'900',
      'VII5.1':'11','VII5.2':'1','VII5.3':'0','VII5.4':'3','VII5.5':'4','VII5.6':'2','VII5.7':'0','VII5.T':'21'}),
      comparison:obs('B09 năm trước',{'VII3.T':'6'})},
  },'set-notes');
  const link=(code:string,period='current')=>result.issues.find(i=>i.id==='TT99_B09_INCOME'&&i.code===code&&i.period===period);
  assert.equal(link('VII3.T')?.status,'PASS');
  assert.equal(link('VII3.T','comparison')?.difference,'1');
  assert.equal(link('VII5.T')?.difference,'1');
  assert.equal(link('VII5.T','comparison')?.status,'NOT_VERIFIABLE');
  assert.ok(result.issues.some(i=>i.id==='FORMULA'&&i.code==='VII3.T'&&i.period==='current'&&i.status==='PASS'));
  assert.deepEqual(link('VII5.T')?.evidence.map(e=>e.sourceId),['B09','B02']);
});

test('TT99 B09 VII.6 subtracts reductions once and VII.10 sums by nature without equating unlike reports',async()=>{
  const {validateTT99Statement}=await import('../src/accounting/report.ts');
  const obs=(sourceId:string,items:Record<string,string>)=>Object.fromEntries(Object.entries(items).map(([code,text])=>
    [code,{status:'value',text,evidence:{sourceId,location:code}} as const]));
  const result=validateTT99Statement({
    'B02-DN':{current:obs('B02',{'23':'24','24':'21','11':'88','25':'200','26':'400'}),comparison:obs('B02 năm trước',{'23':'7','24':'2'})},
    'B09-DN':{current:obs('B09',{'VII6.1':'20','VII6.2':'0','VII6.3':'4','VII6.4':'0','VII6.5':'1','VII6.6':'2',
      'VII6.7':'0','VII6.8':'0','VII6.9':'3','VII6.T':'24',
      'VII10.1':'20','VII10.2':'13','VII10.3':'7','VII10.4':'4','VII10.5':'3','VII10.T':'48'}),
      comparison:obs('B09 năm trước',{'VII6.9':'-2','VII6.T':'7'})},
  },'set-notes');
  const link=(code:string,period='current')=>result.issues.find(i=>i.id==='TT99_B09_INCOME'&&i.code===code&&i.period===period);
  assert.equal(link('VII6.T')?.status,'PASS');
  assert.equal(link('VII6.1')?.difference,'-1');
  assert.equal(link('VII6.1','comparison')?.status,'NOT_VERIFIABLE');
  assert.equal(link('VII10.T'),undefined);
  assert.ok(result.issues.some(i=>i.id==='FORMULA'&&i.code==='VII6.T'&&i.period==='current'&&i.status==='PASS'));
  assert.ok(result.issues.some(i=>i.id==='INVALID_SIGN'&&i.code==='VII6.9'&&i.period==='comparison'));
  assert.ok(result.issues.some(i=>i.id==='FORMULA'&&i.code==='VII10.T'&&i.difference==='1'));
});

test('TT99 V.25 keeps provision maturities separate; V.26 requires actual tax offset evidence',async()=>{
  const {validateTT99Statement}=await import('../src/accounting/report.ts');
  const obs=(form:string,entries:Record<string,string>)=>Object.fromEntries(Object.entries(entries).map(([code,text])=>
    [code,{status:'value',text,evidence:{sourceId:form,location:code}} as const]));
  const r=validateTT99Statement({
    'B01-DN':{current:obs('B01',{'322':'20','343':'55','272':'890','342':'81'}),comparison:obs('B01 đầu năm',{'342':'8'})},
    'B09-DN':{current:obs('B09',{'V25.S':'21','V25.L':'54','V26.A1':'900','V26.A2':'0','V26.A3':'0',
      'V26.AO':'10','V26.AT':'890','V26.B1':'90','V26.BO':'9'}),
      comparison:obs('B09 đầu năm',{'V26.B1':'8'})},
  },'set-notes');
  const pick=(id:string,code:string,period='current')=>r.issues.find(i=>i.id===id&&i.code===code&&i.period===period);
  assert.equal(pick('TT99_B09_PROVISIONS','V25.S')?.difference,'1');
  assert.equal(pick('TT99_B09_PROVISIONS','V25.L')?.difference,'-1');
  assert.equal(pick('TT99_B09_DEFERRED_BALANCE','V26.AT')?.status,'PASS');
  assert.equal(pick('TT99_B09_TAX_OFFSET','V26.AO')?.difference,'1');
  assert.equal(pick('TT99_B09_DEFERRED_BALANCE','342')?.status,'PASS');
  assert.equal(pick('TT99_B09_DEFERRED_BALANCE','342','comparison')?.status,'NOT_VERIFIABLE');
  assert.deepEqual(pick('TT99_B09_DEFERRED_BALANCE','342')?.evidence.map(e=>e.location),['342','V26.B1','V26.BO']);
});

test('TT99 V.16 checks lease principal and interest within each year and overdue balances within each date',async()=>{
  const {validateTT99Statement}=await import('../src/accounting/report.ts');
  const obs=(items:Record<string,string>)=>Object.fromEntries(Object.entries(items).map(([code,text])=>
    [code,{status:'value',text,evidence:{sourceId:'B09.xlsx',location:code}} as const]));
  const {issues}=validateTT99Statement({'B09-DN':{current:obs({
    'V16D.1.I':'0.01','V16D.1.P':'9007199254740993','V16D.1.A':'9007199254740993.02',
    'V16D.R.I':'3','V16D.R.P':'4','V16D.R.A':'7','V16D.T.I':'6','V16D.T.P':'10','V16D.T.A':'16',
    'V16DD.P.LOAN':'10','V16DD.P.LEASE':'4','V16DD.P.T':'14',
    'V16DD.I.LOAN':'10','V16DD.I.T':'10',
  }),comparison:obs({'V16D.1.I':'1','V16D.1.P':'5','V16D.1.A':'6'})}},'set-notes');
  const pick=(code:string,period='current')=>issues.find(i=>i.id==='FORMULA'&&i.code===code&&i.period===period);
  assert.equal(pick('V16D.1.A')?.difference,'0.01');
  assert.equal(pick('V16D.1.A','comparison')?.status,'PASS');
  assert.equal(pick('V16D.R.A')?.status,'PASS');
  assert.equal(pick('V16D.T.A')?.status,'PASS');
  assert.equal(pick('V16DD.P.T')?.status,'PASS');
  assert.equal(pick('V16DD.I.T')?.status,'NOT_VERIFIABLE');
  assert.equal(issues.filter(i=>i.id==='FORMULA'&&i.code==='V16D.T.A').length,2);
});

test('TT99 B09 accrued and deferred balances compare by maturity without adding contract-risk notes',async()=>{
  const {validateTT99Statement}=await import('../src/accounting/report.ts');
  const obs=(sourceId:string,entries:Record<string,string>)=>Object.fromEntries(Object.entries(entries).map(([code,text])=>
    [code,{status:'value',text,evidence:{sourceId,location:code}} as const]));
  const {issues}=validateTT99Statement({
    'B01-DN':{current:obs('B01',{'316':'500','334':'12','319':'990','337':'80'}),
      comparison:obs('B01 đầu năm',{'316':'200','337':'90'})},
    'B09-DN':{current:obs('B09',{'V20.S':'500','V20.L':'11','V20.T':'511','V22.S':'990','V22.L':'81'}),
      comparison:obs('B09 đầu năm',{'V20.S':'200'})},
  },'set-notes');
  const tie=(code:string,period='current')=>issues.find(i=>i.id==='TT99_B09_ACCRUAL'&&i.code===code&&i.period===period);
  assert.equal(tie('V20.S')?.status,'PASS');
  assert.equal(tie('V20.L')?.difference,'-1');
  assert.equal(tie('V22.S')?.status,'PASS');
  assert.equal(tie('V22.L')?.difference,'1');
  assert.equal(tie('V22.L','comparison')?.status,'NOT_VERIFIABLE');
  assert.ok(issues.some(i=>i.id==='FORMULA'&&i.code==='V20.T'&&i.status==='PASS'));
});

test('TT99 V.5 uses asset amounts, and V.14 keeps prepaid classifications unchanged',async()=>{
  const {validateTT99Statement}=await import('../src/accounting/report.ts');
  const obs=(sourceId:string,entries:Record<string,string>)=>Object.fromEntries(Object.entries(entries).map(([code,text])=>
    [code,{status:'value',text,evidence:{sourceId,location:code}} as const]));
  const {issues}=validateTT99Statement({
    'B01-DN':{current:obs('B01',{'137':'9007199254740994.02','161':'17','271':'400'}),
      comparison:obs('B01 trước',{'161':'9','271':'9'})},
    'B09-DN':{current:obs('B09',{'V5.1':'1','V5.2':'0','V5.3':'9007199254740993.01','V5.4':'0',
      'V5.T':'9007199254740994.01','V14.S':'17','V14.L':'400','V14.T':'417'}),
      comparison:obs('B09 trước',{'V14.S':'9'})},
  },'set-notes');
  const tie=(code:string,period='current')=>issues.find(i=>i.id==='TT99_B09_ASSET_DETAIL'&&i.code===code&&i.period===period);
  assert.equal(tie('V5.T')?.difference,'-0.01');
  assert.equal(tie('V14.S')?.status,'PASS');
  assert.equal(tie('V14.L')?.status,'PASS');
  assert.equal(tie('V14.L','comparison')?.status,'NOT_VERIFIABLE');
  assert.ok(issues.some(i=>i.id==='FORMULA'&&i.code==='V5.T'&&i.status==='PASS'));
});

test('TT99 B09 V.18/V.19a checks liability balances and does not confuse tax expense or cash',async()=>{
  const {validateTT99Statement}=await import('../src/accounting/report.ts');
  const obs=(sourceId:string,entries:Record<string,string>)=>Object.fromEntries(Object.entries(entries).map(([code,text])=>
    [code,{status:'value',text,evidence:{sourceId,location:code}} as const]));
  const {issues}=validateTT99Statement({
    'B01-DN':{current:obs('B01',{'313':'20','314':'91','333':'51','163':'900'}),
      comparison:obs('B01 đầu năm',{'314':'50'})},
    'B02-DN':{current:obs('B02',{'51':'55'})},
    'B09-DN':{current:obs('B09',{'V18.T':'21','V19.S':'90','V19.L':'51','V19.T':'141'})},
  },'set-notes');
  const tie=(code:string,period='current')=>issues.find(i=>i.id==='TT99_B09_TAX_DIVIDEND'&&i.code===code&&i.period===period);
  assert.equal(tie('V18.T')?.difference,'1');
  assert.equal(tie('V19.S')?.difference,'-1');
  assert.equal(tie('V19.L')?.status,'PASS');
  assert.equal(tie('V19.S','comparison')?.status,'NOT_VERIFIABLE');
  assert.ok(issues.some(i=>i.id==='FORMULA'&&i.code==='V19.T'&&i.status==='PASS'));
  assert.ok(!issues.some(i=>i.id==='TT99_B09_TAX_DIVIDEND'&&i.formula?.includes('163')));
});

test('TT99 B09 reconciles investment property, mature livestock and other payables without netting unrelated balances',async()=>{
  const {validateTT99Statement}=await import('../src/accounting/report.ts');
  const obs=(sourceId:string,entries:Record<string,string>)=>Object.fromEntries(Object.entries(entries).map(([code,text])=>
    [code,{status:'value',text,evidence:{sourceId,location:code}} as const]));
  const {issues}=validateTT99Statement({
    'B01-DN':{current:obs('B01',{'234':'120','235':'-21','233':'99','241':'270','242':'-25','240':'245','320':'21','338':'8'}),
      comparison:obs('B01 trước',{'241':'14','338':'8'})},
    'B09-DN':{current:obs('B09',{'V12.2.G':'120','V12.2.D':'20','V12.2.N':'100',
      'V13.R.G':'100','V13.R.D':'25','V13.R.N':'75','V13.H.G':'200','V13.H.L':'30','V13.H.N':'170',
      'V21.S':'20','V21.L':'8','V21.L.1':'3','V21.L.2':'5'}),
      comparison:obs('B09 trước',{'V13.R.G':'10','V13.H.G':'4'})},
  },'set-notes');
  const pick=(id:string,code:string,period='current')=>issues.find(i=>i.id===id&&i.code===code&&i.period===period);
  for(const code of ['240','241','242']) assert.equal(pick('TT99_B09_INVESTMENT_PROPERTY',code)?.status,'PASS');
  assert.equal(pick('TT99_B09_INVESTMENT_PROPERTY','241','comparison')?.status,'NOT_VERIFIABLE');
  assert.deepEqual(pick('TT99_B09_INVESTMENT_PROPERTY','241')?.evidence.map(e=>e.location),['241','V13.R.G','V13.H.G','V13.H.L']);
  assert.equal(pick('TT99_B09_FIXED_ASSET','235')?.difference,'-1');
  assert.equal(pick('TT99_B09_OTHER_PAYABLE','V21.S')?.difference,'-1');
  assert.equal(pick('TT99_B09_OTHER_PAYABLE','V21.L')?.status,'PASS');
  assert.equal(pick('FORMULA','V21.L')?.status,'PASS');
});

test('TT99 V.2 separates recoverable values, maturity classes and BCC reserves; V.4 and V.8 use stated gross figures',async()=>{
  const {validateTT99Statement}=await import('../src/accounting/report.ts');
  const obs=(sourceId:string,entries:Record<string,string>)=>Object.fromEntries(Object.entries(entries).map(([code,text])=>
    [code,{status:'value',text,evidence:{sourceId,location:code}} as const]));
  for(const option of ['set-notes','set-notes-stock'] as const){
    const {issues}=validateTT99Statement({
      'B01-DN':{current:obs('B01',{'124':'-12','125':'13','126':'-2','264':'-19','265':'300','266':'-25','135':'61','215':'70','252':'140'}),
        comparison:obs('B01 trước',{'264':'-3'})},
      'B09-DN':{current:obs('B09',{'V2B.SD':'12','V2B.LG':'300','V2B.LD':'25','V2C.BS':'13','V2C.DS':'2',
        'V2C.DL':'20','V4.S':'60','V4.L':'70','V8B.1':'20','V8B.2':'80','V8B.3':'10','V8B.4':'30','V8B.G':'140'}),
        comparison:obs('B09 trước',{'V2C.DS':'3'})},
    },option);
    const pick=(code:string,period='current')=>issues.find(i=>i.id==='TT99_B09_INVESTMENTS'&&i.code===code&&i.period===period);
    for(const code of ['124','125','126','265','266','215','252']) assert.equal(pick(code)?.status,'PASS');
    assert.equal(pick('264')?.difference,'1');
    assert.equal(pick('264','comparison')?.status,'NOT_VERIFIABLE');
    assert.equal(pick('135')?.difference,'1');
    assert.ok(issues.some(i=>i.id==='FORMULA'&&i.code==='V8B.G'&&i.status==='PASS'));
  }
});

test('TT99 V.12.1 compares biological asset gross amounts; VII.7–VII.8 sum only within B09',async()=>{
  const {validateTT99Statement}=await import('../src/accounting/report.ts');
  const obs=(sourceId:string,entries:Record<string,string>)=>Object.fromEntries(Object.entries(entries).map(([code,text])=>
    [code,{status:'value',text,evidence:{sourceId,location:code}} as const]));
  const {issues}=validateTT99Statement({
    'B01-DN':{current:obs('B01',{'151':'120','152':'150','236':'20','237':'50','232':'45','153':'-7','238':'-4'})},
    'B02-DN':{current:obs('B02',{'31':'20','32':'0'})},
    'B09-DN':{current:obs('B09',{'V12.1.AS':'120','V12.1.AL':'20','V12.1.AT':'140','V12.1.CS':'149',
      'V12.1.CL':'50','V12.1.CT':'199','V12.1.I':'45',
      'VII7.1':'40','VII7.2':'0','VII7.3':'0','VII7.4':'0','VII7.5':'1.01','VII7.6':'0','VII7.T':'41.02',
      'VII8.1':'20','VII8.2':'0','VII8.3':'0','VII8.4':'0','VII8.T':'20'})},
  },'set-notes');
  for(const code of ['V12.1.AS','V12.1.AL','V12.1.CL','V12.1.I'])
    assert.ok(issues.some(i=>i.id==='TT99_B09_ASSET_DETAIL'&&i.code===code&&i.status==='PASS'));
  assert.equal(issues.find(i=>i.id==='TT99_B09_ASSET_DETAIL'&&i.code==='V12.1.CS')?.difference,'-1');
  assert.equal(issues.find(i=>i.id==='FORMULA'&&i.code==='VII7.T'&&i.period==='current')?.difference,'0.01');
  assert.equal(issues.find(i=>i.id==='FORMULA'&&i.code==='VII8.T'&&i.period==='current')?.status,'PASS');
  assert.ok(!issues.some(i=>i.id==='TT99_B09_INCOME'&&/^VII[78]/.test(i.code)));
});

test('TT133 B09 V.2/V.3/V.8: compare gross investments, contra accounts and other assets under both B01 layouts',async()=>{
  const {validateTT133NotesAgainstIncome}=await import('../src/accounting/report.ts');
  const obs=(sourceId:string,entries:Record<string,string>)=>Object.fromEntries(Object.entries(entries).map(([code,text])=>
    [code,{status:'value',text,evidence:{sourceId,location:code}} as const]));
  for(const layout of ['B01a-DNN','B01b-DNN'] as const) {
    const simple=layout==='B01a-DNN';
    const {issues}=validateTT133NotesAgainstIncome({
      [layout]:{current:obs(layout,simple?{'121':'20','122':'103','124':'-8','134':'40','135':'30','181':'500','182':'54'}:
        {'121':'20','123':'100','253':'3','122':'-2','252':'-6','133':'25','214':'15','134':'30','151':'500','152':'20','260':'34'}),
        comparison:obs(layout,simple?{'182':'4'}:{'152':'3','260':'1'})},
      'B09-DNN':{current:obs('B09',{'V2.A':'20','V2.B':'103','V2.C':'8','V2.C1':'2','V2.C2':'6','V3.C':'40',
        'V3.D':'31','V3.E':'50','V8.P':'40','V8.R':'14'}),comparison:obs('B09 trước',{'V8.P':'4'})},
    },layout);
    const get=(code:string,period='current')=>issues.find(i=>i.id==='TT133_B09_OTHER_ASSETS'&&i.code===code&&i.period===period);
    for(const code of ['V2.A','V2.B','V2.C','V3.C','V8']) assert.equal(get(code)?.status,'PASS');
    assert.equal(get('V3.D')?.difference,'1');
    assert.equal(get('V8','comparison')?.status,'NOT_VERIFIABLE');
    assert.equal(get('V2.C1')?.status,simple?undefined:'PASS');
    assert.equal(get('V3.E'),undefined);
  }
});

test('TT99 B09 V.15/V.27/V.30: select leaf assets, preserve contra equity, and check year and rent independently',async()=>{
  const {validateTT99Statement}=await import('../src/accounting/report.ts');
  const obs=(sourceId:string,entries:Record<string,string>)=>Object.fromEntries(Object.entries(entries).map(([code,text])=>
    [code,{status:'value',text,evidence:{sourceId,location:code}} as const]));
  for(const option of ['set-notes','set-notes-stock'] as const){
    const {issues}=validateTT99Statement({
      'B01-DN':{current:obs('B01',{'165':'4','274':'6','160':'48','270':'70','411':'100','412':'5','415':'-11','418':'8','419':'2','420':'-31','400':'73'}),
        comparison:obs('B01 trước',{'411':'70'})},
      'B09-DN':{current:obs('B09',{'V15.S':'4','V15.L':'5','V15.T':'9','V27A.C7':'-21','V27A.C8':'-11','V27A.T':'73',
        'V27B.T':'100','V27C.B':'70','V27C.I':'50','V27C.O':'20','V27C.E':'100','V27C.D':'3',
        'V30A.1':'40','V30A.2':'2','V30A.3':'10','V30A.T':'51'}),comparison:obs('B09 năm trước',{'V27C.E':'60'})}
    },option);
    const get=(id:string,code:string,period='current')=>issues.find(i=>i.id===id&&i.code===code&&i.period===period);
    for(const code of ['V15.S','V27A.C7','V27A.C8','V27A.T','V27B.T']) assert.equal(get('TT99_B09_EQUITY_OTHER',code)?.status,'PASS');
    assert.equal(get('TT99_B09_EQUITY_OTHER','V15.L')?.difference,'-1');
    assert.equal(get('TT99_B09_CAPITAL','V27C.B')?.status,'PASS');
    assert.equal(get('TT99_B09_CAPITAL','V27C.E')?.status,'PASS');
    assert.equal(get('TT99_B09_CAPITAL','V27C.E','comparison'),undefined);
    assert.equal(get('FORMULA','V30A.T')?.difference,'-1');
    assert.equal(get('FORMULA','V27C.E')?.status,'PASS');
  }
});

test('TT99 B09 ties cash borrowing and net operating costs to distinct reports and does not treat noncash debt as cash',async()=>{
  const {validateTT99Statement}=await import('../src/accounting/report.ts');
  const obs=(sourceId:string,entries:Record<string,string>)=>Object.fromEntries(Object.entries(entries).map(([code,text])=>
    [code,{status:'value',text,evidence:{sourceId,location:code}} as const]));
  for(const choice of ['set-direct-notes','set-indirect-notes'] as const){
    const {issues}=validateTT99Statement({
      'B02-DN':{current:obs('B02',{'25':'45','26':'71'})},
      'B03-DN':{current:obs('B03',{'33':'200','34':'-40','35':'-60'})},
      'B09-DN':{current:obs('B09',{'VIII3.T':'200','VIII4.T':'41','VIII2.3':'100','VII9.A.T':'80','VII9.B.T':'50',
        'VII9.C.1':'10','VII9.C.2':'3','VII9.C.3':'1'}),comparison:obs('B09 trước',{'VII9.A.T':'50'})}
    },choice);
    const get=(id:string,code:string,period='current')=>issues.find(i=>i.id===id&&i.code===code&&i.period===period);
    assert.equal(get('TT99_B09_BORROWING_CASH','VIII3.T')?.status,'PASS');
    assert.equal(get('TT99_B09_BORROWING_CASH','VIII4.T')?.difference,'1');
    assert.equal(get('TT99_B09_SELLING_ADMIN','VII9.A.T')?.status,'PASS');
    assert.equal(get('TT99_B09_SELLING_ADMIN','VII9.A.T','comparison')?.status,'NOT_VERIFIABLE');
    assert.ok(!issues.some(i=>i.id==='TT99_B09_BORROWING_CASH' && /\.35/.test(i.formula??'')));
  }
});

test('B09 narratives preserve literal text and source, cannot pass by presence, and invalidate the snapshot on edit',async()=>{
  const {checkTT58Snapshot,snapshotMatches}=await import('../src/accounting/snapshot.ts');
  const {reviewB09Narratives,b09NarrativeDefinitions}=await import('../src/accounting/b09-narrative.ts');
  const {exportAccountingDraft}=await import('../src/accounting/tt58-excel.ts');
  const XLSX=await import('xlsx');
  for(const regime of ['TT99','TT133'] as const) {
    const definitions=b09NarrativeDefinitions(regime);
    assert.equal(new Set(definitions.map(def=>def.id)).size,definitions.length);
    assert.ok(definitions.some(def=>def.id===(regime==='TT99'?'IX.6':'VIII.4')));
    const rows=reviewB09Narratives(regime,{'I.1':{state:'not-applicable',text:'Có lý do',source:'Hồ sơ'},
      'I.4':{state:'disclosed',text:'12 tháng',source:''}});
    assert.equal(rows.find(i=>i.code==='I.1')?.status,'ERROR');
    assert.equal(rows.find(i=>i.code==='I.4')?.status,'NOT_VERIFIABLE');
    assert.throws(()=>reviewB09Narratives(regime,{'SAI':{state:'disclosed',text:'x',source:'y'}}),/không thuộc mẫu/);
  }
  const input={
    mode:'compile' as const,metadata:{company:'Công ty mẫu',address:'Địa chỉ mẫu',unit:'VND' as const,start:'2026-01-01',end:'2026-12-31'},
    tt99Draft:{companyType:'ordinary' as const,cashMethod:'direct' as const,eligibleAndGoingConcern:true as const,includeNotes:true as const},
    data:{},b09Narratives:{'I.1':{state:'disclosed' as const,text:'=2+3\nDữ liệu kiểm thử',source:'Điều lệ · tr. 3'}},
  };
  const snapshot=await checkTT58Snapshot(input);
  const issue=snapshot.calculation.issues.find(i=>i.id==='B09_NARRATIVE_REVIEW'&&i.code==='I.1');
  assert.equal(issue?.status,'REVIEW_REQUIRED');
  assert.equal(issue?.evidence[0]?.location,'Điều lệ · tr. 3');
  assert.equal(await snapshotMatches(snapshot,input),true);
  assert.equal(await snapshotMatches(snapshot,{...input,b09Narratives:{}}),false);
  assert.equal(snapshot.release,'DRAFT_ONLY');
  const sheet=XLSX.read(exportAccountingDraft(snapshot)).Sheets['B09-DN'];
  assert.ok(Object.values(sheet).some(cell=>cell?.t==='s' && cell.v==='=2+3\nDữ liệu kiểm thử' && !cell.f));
  await assert.rejects(()=>checkTT58Snapshot({...input,tt99Draft:{...input.tt99Draft,includeNotes:undefined}}),/có B09/);
});

test('TT99 B09 validates asset rollforwards with exact arithmetic and never treats missing decrease as zero',async()=>{
  const {validateTT99Statement}=await import('../src/accounting/report.ts');
  const obs=(entries:Record<string,string>)=>Object.fromEntries(Object.entries(entries).map(([code,text])=>
    [code,{status:'value',text,evidence:{sourceId:'B09',location:code}} as const]));
  const {issues}=validateTT99Statement({'B09-DN':{
    current:obs({'V9.G':'101.11','V9.G.I':'2.11','V9.G.O':'1','V10.D.I':'2','V11.G.I':'8','V11.G.O':'-3',
      'V13.H.L':'7','V13.H.L.I':'5','V13.H.L.O':'1'}),
    comparison:obs({'V9.G':'100','V10.D':'4','V11.G':'10','V11.G.I':'5','V13.H.L':'2'}),
  }},'set-notes');
  const check=(code:string)=>issues.find(i=>i.id==='TT99_B09_ROLLFORWARD'&&i.code===code);
  assert.equal(check('V9.G')?.status,'PASS');
  assert.equal(check('V10.D')?.status,'NOT_VERIFIABLE');
  assert.equal(check('V11.G')?.status,'NOT_VERIFIABLE');
  assert.equal(check('V13.H.L')?.difference,'1');
  assert.ok(issues.some(i=>i.id==='INVALID_SIGN'&&i.code==='V11.G.O'));
  assert.ok(issues.some(i=>i.id==='INVALID_PERIOD_INPUT'&&i.code==='V11.G.I'));
});

test('TT133 B09 reconciles debt only after recording the preference share correction; tax requires its payment field',async()=>{
  const {validateTT133NotesAgainstIncome}=await import('../src/accounting/report.ts');
  const obs=(entries:Record<string,string>)=>Object.fromEntries(Object.entries(entries).map(([code,text])=>
    [code,{status:'value',text,evidence:{sourceId:'Sổ mẫu',location:code}} as const]));
  const {issues}=validateTT133NotesAgainstIncome({
    'B01b-DNN':{current:obs({'416':'60','425':'40'}),comparison:obs({'416':'30','425':'50'})},
    'B09-DNN':{current:obs({'V11.T':'96','V11.PREF':'4','V10.T':'20','V10.T.I':'3'}),
      comparison:obs({'V11.T':'80','V10.T':'17'})},
  },'B01b-DNN');
  assert.equal(issues.find(i=>i.id==='TT133_B09_LOAN_SCOPE'&&i.period==='current')?.status,'PASS');
  assert.equal(issues.find(i=>i.id==='TT133_B09_LOAN_SCOPE'&&i.period==='comparison')?.status,'NOT_VERIFIABLE');
  assert.equal(issues.find(i=>i.id==='TT133_B09_ROLLFORWARD'&&i.code==='V10.T')?.status,'NOT_VERIFIABLE');
});
