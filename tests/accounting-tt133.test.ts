import assert from 'node:assert/strict';
import test from 'node:test';
import { buildTT133BaseIncome, validateTT133BaseIncome, validateTT133NotesAgainstIncome } from '../src/accounting/report.ts';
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

test('TT133 B01b checks 300 = 600, short/long groups, signed reserves and missing data',async()=>{
  const {validateTT133ClassifiedBalance} = await import('../src/accounting/report.ts');
  // Account-independent report fixture: current assets 142, long-term assets 158,
  // debts 80 (50 short, 30 long), capital 220. Opening column deliberately absent.
  const asset = {'110':'100','121':'25','122':'-5','123':'0','120':'20',
    '131':'25','132':'0','133':'0','134':'0','135':'-3','130':'22',
    '141':'0','142':'0','140':'0','151':'0','152':'0','150':'0','100':'142',
    '211':'10','212':'0','213':'0','214':'0','215':'-2','210':'8',
    '221':'200','222':'-50','220':'150','231':'0','232':'0','230':'0','240':'0',
    '251':'0','252':'0','253':'0','250':'0','260':'0','200':'158','300':'300'};
  const funding = {'411':'50','412':'0','413':'0','414':'0','415':'0','416':'0','417':'0','418':'0','410':'50',
    '421':'0','422':'0','423':'0','424':'0','425':'30','426':'0','427':'0','420':'30','400':'80',
    '511':'220','512':'0','513':'0','514':'0','515':'0','516':'0','517':'0','500':'220','600':'300'};
  const check = (values: Record<string,string>) => validateTT133ClassifiedBalance({'B01b-DNN':{current:input(values)}});
  const good = check({...asset,...funding});
  assert.equal(good.rows.length,130);
  assert.equal(good.issues.filter(i=>i.period==='current').length,17);
  assert.ok(good.issues.filter(i=>i.period==='current').every(i=>i.status==='PASS'));
  assert.ok(good.issues.filter(i=>i.period==='comparison').every(i=>i.status==='NOT_VERIFIABLE'));
  const bad = check({...asset,...funding,'215':'2','600':'299'});
  assert.ok(bad.issues.some(i=>i.code==='215'&&i.id==='INVALID_SIGN'));
  assert.ok(bad.issues.some(i=>i.code==='210'&&i.id==='FORMULA'&&i.difference==='-4'));
  assert.ok(bad.issues.some(i=>i.id==='BALANCE'&&i.formula==='300 = 600'&&i.difference==='1'));
  const missing = check({...asset,...funding,'425':''});
  assert.ok(missing.issues.some(i=>i.code==='420'&&i.id==='FORMULA'&&i.status==='NOT_VERIFIABLE'));
});

test('TT133 B03 direct ties signed operating, investing, financing, and exchange movements',async()=>{
  const {validateTT133DirectCashFlow} = await import('../src/accounting/report.ts');
  const cash = {'01':'620','02':'-300','03':'-90','04':'-9','05':'-10','06':'4','07':'-15','20':'200',
    '21':'-80','22':'-5','23':'-50','24':'20','25':'5','30':'-110',
    '31':'0','32':'0','33':'150','34':'-40','35':'-20','40':'90',
    '50':'180','60':'50','61':'-30','70':'200'};
  const check = (values: Record<string,string>) => validateTT133DirectCashFlow({'B03-DNN':{current:input(values)}});
  const result = check(cash);
  assert.equal(result.issues.filter(x=>x.period==='current' && x.status==='PASS').length,5);
  assert.ok(result.issues.filter(x=>x.period==='current').every(x=>x.status==='PASS'));
  // Disposals can be negative net of cash expenses; outflows cannot be silently inverted.
  const wrong = check({...cash,'34':'40','70':'230','08':'5'});
  assert.ok(wrong.issues.some(x=>x.code==='34'&&x.id==='INVALID_SIGN'));
  assert.ok(wrong.issues.some(x=>x.code==='70'&&x.id==='FORMULA'&&x.difference==='30'));
  assert.ok(wrong.issues.some(x=>x.code==='08'&&x.id==='UNKNOWN_INDICATOR'));
  const {'61':_missing,...partial} = cash;
  assert.ok(check(partial).issues.some(x=>x.code==='70'&&x.id==='FORMULA'&&x.status==='NOT_VERIFIABLE'));
});

test('TT133 cash reconciliation uses opening and closing balance, not the comparison cash-flow year',async()=>{
  const {checkTT58Snapshot} = await import('../src/accounting/snapshot.ts');
  const metadata = {company:'Demo',address:'Demo',start:'2026-01-01',end:'2026-12-31',unit:'VND'} as const;
  const data = {'B01b-DNN':{current:input({'110':'9007199254740993.01'}),comparison:input({'110':'100'})},
    'B03-DNN':{current:input({'60':'100','70':'9007199254740993.00'}),comparison:input({'60':'1','70':'2'})}};
  const base = {metadata,data,mode:'validate',validationRegime:'TT133',validationForm:'B01b+B03'} as const;
  await assert.rejects(checkTT58Snapshot(base),/cùng doanh nghiệp/);
  const result = await checkTT58Snapshot({...base,comparableStatements:true});
  const checks = result.calculation.issues.filter(i=>i.id==='CASH_BALANCE_RECONCILIATION');
  assert.equal(checks.length,2);
  assert.ok(checks.every(i=>i.period==='current'));
  assert.equal(checks.find(i=>i.code==='60')?.status,'PASS');
  assert.equal(checks.find(i=>i.code==='70')?.difference,'-0.01');
  const missing = await checkTT58Snapshot({...base,data:{'B03-DNN':data['B03-DNN']},comparableStatements:true});
  assert.ok(missing.calculation.issues.filter(i=>i.id==='CASH_BALANCE_RECONCILIATION').every(i=>i.status==='NOT_VERIFIABLE'));
  assert.equal(result.release,'DRAFT_ONLY');
});
test('TT133 B09 VI.7–9 preserves exact totals, signed prior-year tax adjustments and evidence across formats',async()=>{
  const {checkTT58Snapshot,draftSnapshotForms,snapshotMatches}=await import('../src/accounting/snapshot.ts');
  const {exportAccountingDraft}=await import('../src/accounting/tt58-excel.ts');
  const XLSX=await import('xlsx');
  const metadata={company:'Mẫu',address:'Địa chỉ mẫu',start:'2026-01-01',end:'2026-12-31',unit:'VND'} as const;
  const notes={'VI7.1':'4','VI7.2':'5','VI7.3':'0','VI7.4':'3','VI7.5':'1',
    'VI8.1':'3','VI8.2':'2','VI8.3':'7','VI8.4':'11','VI9.1':'10','VI9.2':'-30'};
  const opts={metadata,mode:'compile',tt133Draft:{balance:'B01a-DNN',eligibleAndGoingConcern:true,includeNotes:true},
    data:{'B02-DNN':{current:input(leaves)},'B09-DNN':{current:input(notes)}}} as const;
  const built=await checkTT58Snapshot(opts);
  const report=built.calculation;
  assert.ok(draftSnapshotForms(built).some(x=>x.id==='B09-DNN'));
  const wanted={'VI7.T':'13','VI8.T':'23','VI9.T':'-20'};
  for(const [code,value] of Object.entries(wanted)) {
    const row=report.rows.find(r=>r.form==='B09-DNN'&&r.period==='current'&&r.code===code)!;
    assert.equal(hasValue(row.value)&&moneyText(row.value.units),value);
    assert.ok(row.value.evidence.length>0);
  }
  assert.ok(report.issues.some(x=>x.id==='B09_CURRENT_TAX_RECONCILIATION'&&x.status==='PASS'));
  assert.ok(report.issues.some(x=>x.id==='B09_CURRENT_TAX_RECONCILIATION'&&x.period==='comparison'&&x.status==='NOT_VERIFIABLE'));
  assert.ok(report.issues.some(x=>x.id==='B09_PARTIAL_SCOPE'&&x.status==='NOT_VERIFIABLE'));
  assert.equal(await snapshotMatches(built,{...opts,tt133Draft:{balance:'B01a-DNN',eligibleAndGoingConcern:true}}),false);
  const workbook=XLSX.read(exportAccountingDraft(built));
  const cells=XLSX.utils.sheet_to_json(workbook.Sheets['B09-DNN'],{header:1}) as unknown[][];
  assert.deepEqual(cells.find(row=>row[0]==='VI9.T')?.slice(2),[-20]);
  assert.ok(String(cells[0][0]).includes('BẢN NHÁP'));
});

test('TT133 B09 validator never overwrites reported totals and distinguishes a blank from an explicit zero',async()=>{
  const {checkTT58Snapshot}=await import('../src/accounting/snapshot.ts');
  const base={metadata:{company:'',address:'',start:'',end:'',unit:'VND'},mode:'validate',validationRegime:'TT133',
    validationForm:'B02+B09',data:{
      'B02-DNN':{current:input({'51':'-20'}),comparison:input({'51':'0'})},
      'B09-DNN':{current:input({'VI9.1':'10','VI9.2':'-30','VI9.T':'-19.999999'}),
        comparison:input({'VI9.1':'0','VI9.T':'0'})},
    }} as const;
  await assert.rejects(checkTT58Snapshot(base),/cùng doanh nghiệp/);
  const {calculation}=await checkTT58Snapshot({...base,comparableStatements:true});
  assert.ok(calculation.issues.some(x=>x.id==='FORMULA'&&x.code==='VI9.T'&&x.difference==='0.000001'));
  assert.ok(calculation.issues.some(x=>x.id==='B09_CURRENT_TAX_RECONCILIATION'&&x.difference==='0.000001'));
  assert.ok(calculation.issues.some(x=>x.id==='FORMULA'&&x.code==='VI9.T'&&x.period==='comparison'&&x.status==='NOT_VERIFIABLE'));
  const row=calculation.rows.find(r=>r.form==='B09-DNN'&&r.period==='current'&&r.code==='VI9.T')!;
  assert.equal(hasValue(row.value)&&moneyText(row.value.units),'-19.999999');
});

test('TT133 B09 V.1 uses the going-concern template and ties opening and closing cash to the selected balance',async()=>{
  const {checkTT58Snapshot}=await import('../src/accounting/snapshot.ts');
  const {TT133_B09_REFERENCE,TT133_B09_CASH_REFERENCE}=await import('../src/accounting/tt133-b09.ts');
  assert.equal(TT133_B09_REFERENCE.page,18);
  assert.equal(TT133_B09_CASH_REFERENCE.page,11);
  const metadata={company:'Mẫu',address:'Địa chỉ mẫu',start:'2026-01-01',end:'2026-12-31',unit:'VND'} as const;
  const opts={metadata,mode:'validate',validationRegime:'TT133',validationForm:'B01b+B02+B09',data:{
    'B01b-DNN':{current:input({'110':'9007199254740993.01'}),comparison:input({'110':'50'})},
    'B09-DNN':{current:input({'V1.1':'20','V1.2':'9007199254740973.01','V1.3':'0','V1.T':'9007199254740993.00'}),
      comparison:input({'V1.1':'10','V1.2':'40','V1.3':'0','V1.T':'50'})},
  }} as const;
  await assert.rejects(checkTT58Snapshot(opts),/cùng doanh nghiệp/);
  const {calculation}=await checkTT58Snapshot({...opts,comparableStatements:true});
  const cross=calculation.issues.filter(i=>i.id==='B09_CASH_RECONCILIATION');
  assert.deepEqual(cross.map(i=>[i.period,i.difference,i.status]),[['current','-0.01','ERROR'],['comparison','0','PASS']]);
  assert.ok(calculation.issues.some(i=>i.id==='FORMULA'&&i.code==='V1.T'&&i.difference==='-0.01'));
  assert.ok(cross.every(i=>i.formula?.includes('B01b-DNN.110')));
  const draft=await checkTT58Snapshot({metadata,mode:'compile',tt133Draft:{balance:'B01b-DNN',eligibleAndGoingConcern:true,includeNotes:true},
    data:{'B01b-DNN':opts.data['B01b-DNN'],'B09-DNN':{current:input({'V1.1':'20','V1.2':'9007199254740973.01','V1.3':'0'})}}});
  assert.ok(draft.calculation.issues.some(i=>i.id==='B09_CASH_RECONCILIATION'&&i.period==='current'&&i.status==='PASS'));
  assert.ok(draft.calculation.issues.some(i=>i.id==='B09_CASH_RECONCILIATION'&&i.period==='comparison'&&i.status==='NOT_VERIFIABLE'));
});

test('TT133 B09 numeric income notes reconcile gross sales, deductions, net cost and financial income with B02',async()=>{
  const {buildTT133Draft,validateTT133NotesAgainstIncome}=await import('../src/accounting/report.ts');
  const notes={'VI1.1':'800','VI1.2':'100','VI1.3':'90','VI1.4':'10','VI2.1':'10','VI2.2':'9','VI2.3':'11',
    'VI3.1':'300','VI3.2':'100','VI3.3':'80','VI3.4':'10','VI3.5':'10','VI3.6':'-50',
    'VI4.1':'50','VI4.2':'0','VI4.3':'10','VI4.4':'4','VI4.5':'1','VI4.6':'5'};
  const good=buildTT133Draft({'B02-DNN':{current:input(leaves)},'B09-DNN':{current:input(notes)}},'B01a-DNN',false,'direct',true);
  const matched=good.issues.filter(i=>i.id==='B09_INCOME_RECONCILIATION'&&i.period==='current');
  assert.deepEqual(matched.map(i=>[i.code,i.status,i.actual]),
    [['VI1.T','PASS','1000'],['VI2.T','PASS','30'],['VI3.T','PASS','450'],['VI4.T','PASS','70']]);
  const checked=validateTT133NotesAgainstIncome({'B02-DNN':{current:input(leaves)},
    'B09-DNN':{current:input({...notes,'VI3.6':'50','VI3.T':'450','VI4.T':'69'})}});
  assert.ok(checked.issues.some(i=>i.id==='INVALID_SIGN'&&i.code==='VI3.6'&&i.actual==='50'));
  assert.ok(checked.issues.some(i=>i.id==='FORMULA'&&i.code==='VI3.T'&&i.difference==='-100'));
  assert.ok(checked.issues.some(i=>i.id==='B09_INCOME_RECONCILIATION'&&i.code==='VI4.T'&&i.difference==='-1'));
});

test('TT133 B09 financial and management expense checks retain reductions and isolate interest',async()=>{
  const {validateTT133NotesAgainstIncome}=await import('../src/accounting/report.ts');
  const v={'VI5.1':'40','VI5.2':'20','VI5.3':'15','VI5.4':'10','VI5.5':'20','VI5.6':'5','VI5.7':'20',
    'VI6.1':'80','VI6.2':'70','VI6.3':'15','VI6.4':'5'};
  const run=(notes:Record<string,string>)=>validateTT133NotesAgainstIncome({
    'B09-DNN':{current:input(notes)},'B02-DNN':{current:input({'22':'90','23':'39','24':'130'})}});
  const ok=run(v).issues;
  assert.ok(ok.some(i=>i.id==='B09_NET_EXPENSE'&&i.code==='22'&&i.status==='PASS'));
  assert.ok(ok.some(i=>i.id==='B09_NET_EXPENSE'&&i.code==='24'&&i.status==='PASS'));
  assert.ok(ok.some(i=>i.id==='B09_INTEREST_COST'&&i.difference==='1'));
  const bad=run({...v,'VI6.4':'-5'}).issues;
  assert.ok(bad.some(i=>i.id==='INVALID_SIGN'&&i.code==='VI6.4'));
  assert.ok(bad.some(i=>i.id==='B09_NET_EXPENSE'&&i.code==='24'&&i.status==='NOT_VERIFIABLE'));
  assert.ok(bad.some(i=>i.id==='B09_NET_EXPENSE'&&i.code==='22'&&i.status==='PASS'));
});

test('TT133 B09 trade balances use unclassified B01a totals or non-netted B01b maturity sums',()=>{
  const obs=(sourceId:string,entries:Record<string,string>)=>Object.fromEntries(Object.entries(entries).map(([key,text])=>
    [key,{status:'value',text,evidence:{sourceId,location:key}} as const]));
  const notes={current:obs('B09',{'V3.A':'110','V3.B':'12','V9.A':'80','V9.B':'16'}),
    comparison:obs('B09 cũ',{'V3.A':'90','V9.A':'50'})};
  const result=validateTT133NotesAgainstIncome({
    'B01b-DNN':{current:obs('B01b',{'131':'100','211':'10','132':'7','212':'5','411':'60','421':'18','412':'10'}),
      comparison:obs('B01b cũ',{'131':'80','211':'10','411':'25','421':'25'})},
    'B09-DNN':notes,
  },'B01b-DNN').issues;
  const by=(code:string,period='current')=>result.find(i=>i.id==='B09_TRADE_BALANCE'&&i.code===code&&i.period===period);
  assert.equal(by('V3.A')?.status,'PASS');
  assert.equal(by('V3.B')?.status,'PASS');
  assert.equal(by('V9.A')?.difference,'2');
  assert.equal(by('V9.B')?.status,'NOT_VERIFIABLE');
  assert.equal(by('V9.A','comparison')?.status,'PASS');
  assert.deepEqual(by('V9.A')?.evidence.map(e=>e.location),['V9.A','411','421']);
  const simple=validateTT133NotesAgainstIncome({'B01a-DNN':{current:obs('B01a',{'131':'110','132':'12','311':'80','312':'16'})},
    'B09-DNN':notes},'B01a-DNN').issues;
  assert.equal(simple.filter(i=>i.id==='B09_TRADE_BALANCE'&&i.period==='current'&&i.status==='PASS').length,4);
});

test('TT133 B09 V.5 aggregates three asset classes using different B01a and B01b codes',async()=>{
  const {validateTT133NotesAgainstIncome}=await import('../src/accounting/report.ts');
  const obs=(vals:Record<string,string>)=>Object.fromEntries(Object.entries(vals).map(([code,text])=>
    [code,{status:'value',text,evidence:{sourceId:'mẫu kiểm',location:code}} as const]));
  for(const form of ['B01a-DNN','B01b-DNN'] as const){
    const [gross,depr,net]=form==='B01a-DNN'?['151','152','150']:['221','222','220'];
    const input={
      [form]:{current:obs({[gross]:'9007199254740998.01',[depr]:'-5',[net]:'9007199254740993.01'}),
        comparison:obs({[gross]:'10',[depr]:'0',[net]:'10'})},
      'B09-DNN':{current:obs({'V5.A.G':'9007199254740993.01','V5.A.D':'4','V5.A.N':'9007199254740989.01',
        'V5.B.G':'3','V5.B.D':'0','V5.B.N':'3','V5.C.G':'2','V5.C.D':'0','V5.C.N':'1'}),
        comparison:obs({'V5.A.G':'10','V5.A.D':'0','V5.A.N':'10','V5.B.G':'0','V5.B.D':'0','V5.B.N':'0'})},
    };
    const {issues}=validateTT133NotesAgainstIncome(input,form);
    const tie=(code:string,period='current')=>issues.find(i=>i.id==='TT133_B09_FIXED_ASSET'&&i.code===code&&i.period===period);
    assert.equal(tie(gross)?.status,'PASS');
    assert.equal(tie(gross)?.evidence.length,4);
    assert.equal(tie(net)?.status,'PASS');
    assert.equal(tie(depr)?.status,'ERROR');
    assert.equal(tie(depr)?.difference,'-1');
    assert.equal(tie(gross,'comparison')?.status,'NOT_VERIFIABLE');
    assert.ok(issues.some(i=>i.id==='FORMULA'&&i.code==='V5.C.N'&&i.difference==='-1'));
  }
});

test('TT133 B09 V.4 compares gross inventory and V.7 matches the selected work-in-progress code',async()=>{
  const {validateTT133NotesAgainstIncome}=await import('../src/accounting/report.ts');
  const obs=(file:string,vals:Record<string,string>)=>Object.fromEntries(Object.entries(vals).map(([code,text])=>
    [code,{status:'value',text,evidence:{sourceId:file,location:code}} as const]));
  for(const form of ['B01a-DNN','B01b-DNN'] as const){
    const work=form==='B01a-DNN'?'170':'240';
    const {issues}=validateTT133NotesAgainstIncome({
      [form]:{current:obs('B01',{'140':'199','141':'210','142':'-11',[work]:'41'}),
        comparison:obs('B01 đầu năm',{'141':'5',[work]:'8'})},
      'B09-DNN':{current:obs('B09',{'V4.1':'210','V4.2':'0','V4.3':'0','V4.4':'0','V4.5':'0','V4.6':'0','V4.7':'0','V4.T':'210',
        'V7.1':'30','V7.2':'5','V7.3':'5','V7.T':'40'}),
        comparison:obs('B09 đầu năm',{'V7.1':'8','V7.2':'0','V7.3':'0'})},
    },form);
    const tie=(code:string,period='current')=>issues.find(i=>i.id==='TT133_B09_GROSS_BALANCE'&&i.code===code&&i.period===period);
    assert.equal(tie('141')?.status,'PASS');
    assert.equal(tie('141')?.expected,'210');
    assert.equal(tie('140'),undefined);
    assert.equal(tie(work)?.difference,'1');
    assert.deepEqual(tie(work)?.evidence.map(e=>e.sourceId),['B01','B09']);
    assert.equal(tie(work,'comparison')?.status,'NOT_VERIFIABLE');
  }
});

test('TT133 B09 V.11 and V.12 check scope, exact provisions and missing maturity separately',()=>{
  const provisions={'V12.1':'9007199254740993.01','V12.2':'0','V12.3':'2','V12.T':'9007199254740995.01'};
  const notes=input({...provisions,'V11.1':'80','V11.2':'30','V11.3':'40','V11.T':'150'});
  const result=validateTT133NotesAgainstIncome({
    'B01b-DNN':{current:input({'417':'9007199254740993.00','426':'2','416':'100','425':'100'}),
      comparison:input({'417':'2'})},
    'B09-DNN':{current:notes,comparison:input({'V12.T':'2'})},
  },'B01b-DNN');
  const index=(id:string,period='current')=>result.issues.find(i=>i.id===id&&i.period===period);
  assert.equal(index('TT133_B09_PROVISIONS')?.difference,'0.01');
  assert.deepEqual(index('TT133_B09_PROVISIONS')?.evidence.map(e=>e.location),['B02-DNN!V12.T','B02-DNN!417','B02-DNN!426']);
  assert.equal(index('TT133_B09_PROVISIONS','comparison')?.status,'NOT_VERIFIABLE');
  assert.equal(index('TT133_B09_LOAN_SCOPE')?.status,'NOT_VERIFIABLE');
  assert.ok(result.issues.some(i=>i.code==='V11.T'&&i.id==='FORMULA'&&i.status==='PASS'));
  const simple=validateTT133NotesAgainstIncome({
    'B01a-DNN':{current:input({'318':'9007199254740995.01'})},
    'B09-DNN':{current:notes},
  },'B01a-DNN');
  assert.ok(simple.issues.some(i=>i.id==='TT133_B09_PROVISIONS'&&i.status==='PASS'));
});

test('TT133 B09 V.10 and V.13a check balance-sheet tax and equity, preserving signed treasury shares',()=>{
  const notes=input({'V10.T':'60','V13.C1':'70','V13.C2':'10','V13.C3':'5','V13.C4':'-7',
    'V13.C5':'-2','V13.C6':'10','V13.T':'86'});
  for(const form of ['B01a-DNN','B01b-DNN'] as const) {
    const [tax,equity,capital,surplus,other,treasury,fx,funds,earnings]=form==='B01a-DNN'?
      ['313','400','411','412','413','414','415','416','417']:['413','500','511','512','513','514','515','516','517'];
    const result=validateTT133NotesAgainstIncome({[form]:{current:input({
      [tax]:'59',[equity]:'86',[capital]:'70',[surplus]:'10',[other]:'5',[treasury]:'-7',[fx]:'-2',[funds]:'15',[earnings]:'-5',
    }),comparison:input({[funds]:'5'})},'B02-DNN':{current:input({'51':'777'})},
      'B09-DNN':{current:notes,comparison:input({'V13.C6':'5'})}},form);
    const tie=(code:string,period='current')=>result.issues.find(i=>i.id==='TT133_B09_TAX_EQUITY'&&i.code===code&&i.period===period);
    assert.equal(tie('V10.T')?.difference,'1');
    assert.equal(tie('V13.C4')?.status,'PASS');
    assert.equal(tie('V13.C6')?.expected,'10');
    assert.equal(tie('V13.C6','comparison')?.status,'NOT_VERIFIABLE');
    assert.ok(result.issues.some(i=>i.id==='FORMULA'&&i.code==='V13.T'&&i.status==='PASS'));
  }
});

test('TT133 B09 keeps transferred accumulated depreciation separate and reconciles other payables by B01 variant',async()=>{
  const {validateTT133NotesAgainstIncome}=await import('../src/accounting/report.ts');
  const obs=(sourceId:string,entries:Record<string,string>)=>Object.fromEntries(Object.entries(entries).map(([code,text])=>
    [code,{status:'value',text,evidence:{sourceId,location:code}} as const]));
  for(const form of ['B01a-DNN','B01b-DNN'] as const){
    const simple=form==='B01a-DNN';
    const net=simple?'160':'230', depreciation=simple?'162':'232';
    const {issues}=validateTT133NotesAgainstIncome({
      [form]:{current:obs(form,{[net]:'124',[depreciation]:'-20',...(simple?{'315':'8'}:{'415':'3','424':'5'})}),
        comparison:obs(form,simple?{}:{'415':'3'})},
      'B09-DNN':{current:obs('B09',{'V6.R.G':'100','V6.R.D':'20','V6.R.N':'80','V6.H.G':'65','V6.H.D':'15',
        'V6.H.L':'5','V6.H.N':'45','V9.C.1':'2','V9.C.2':'1','V9.C.3':'5','V9.C':'8'}),
        comparison:obs('B09 đầu năm',{'V9.C':'3'})},
    },form);
    const pick=(id:string,code:string,period='current')=>issues.find(i=>i.id===id&&i.code===code&&i.period===period);
    assert.equal(pick('FORMULA','V6.H.N')?.status,'PASS');
    assert.equal(pick('TT133_B09_INVESTMENT_PROPERTY',net)?.difference,'-1');
    assert.equal(pick('TT133_B09_INVESTMENT_PROPERTY',depreciation)?.status,'PASS');
    assert.equal(pick('TT133_B09_OTHER_PAYABLE','V9.C')?.status,'PASS');
    assert.equal(pick('TT133_B09_OTHER_PAYABLE','V9.C','comparison')?.status,'NOT_VERIFIABLE');
  }
});

test('TT133 V.5 and V.11 check only the current year rollforward, with exact difference and cited inputs',async()=>{
  const {validateTT133NotesAgainstIncome}=await import('../src/accounting/report.ts');
  const {readTT58Tsv,tt58Template}=await import('../src/accounting/tt58-tsv.ts');
  const {TT133_B09}=await import('../src/accounting/tt133-b09.ts');
  const obs=(sourceId:string,entries:Record<string,string>)=>Object.fromEntries(Object.entries(entries).map(([code,text])=>
    [code,{status:'value',text,evidence:{sourceId,location:code}} as const]));
  const {issues}=validateTT133NotesAgainstIncome({'B09-DNN':{
    current:obs('B09 năm nay',{'V5.A.G':'9007199254740993.01','V5.A.G.I':'2','V5.A.G.O':'1','V11.1':'45','V11.1.I':'5','V11.1.O':'0',
      'V11.2':'30','V11.2.I':'2'}),
    comparison:obs('B09 đầu năm',{'V5.A.G':'9007199254740992','V5.A.G.I':'99','V11.1':'40','V11.2':'28'}),
  }});
  const ok=(code:string)=>issues.find(i=>i.id==='TT133_B09_ROLLFORWARD'&&i.code===code);
  assert.equal(ok('V5.A.G')?.difference,'0.01');
  assert.deepEqual(ok('V5.A.G')?.evidence.map(e=>e.location),['V5.A.G','V5.A.G','V5.A.G.I','V5.A.G.O']);
  assert.equal(ok('V11.1')?.status,'PASS');
  assert.equal(ok('V11.2')?.status,'NOT_VERIFIABLE');
  assert.equal(ok('V11.3'),undefined);
  assert.ok(issues.some(i=>i.id==='INVALID_PERIOD_INPUT'&&i.code==='V5.A.G.I'&&i.period==='comparison'));
  assert.match(tt58Template('validate',[TT133_B09]),/V5.A.G.I\tHiện tại/);
  assert.doesNotMatch(tt58Template('validate',[TT133_B09]),/V5.A.G.I\tSo sánh/);
  assert.throws(()=>readTT58Tsv('b09.tsv','Mẫu\tMã\tKỳ\tGiá trị\tCăn cứ\nB09-DNN\tV5.A.G.I\tSo sánh\t2\tNguồn','validate',[TT133_B09]),/chỉ nhận phát sinh/);
});
