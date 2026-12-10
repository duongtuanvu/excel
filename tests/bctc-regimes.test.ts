import assert from 'node:assert/strict';
import test from 'node:test';
import * as XLSX from 'xlsx';
import { activeForms, formName, statementDefinitions } from '../src/bctc-regimes.ts';
import { buildStatements } from '../src/tt99-engine.ts';
import { mapAccountingSources, mappingDecisionValid } from '../src/tt99-mapping.ts';
import { emptyTT99Project, evaluateTT99Project, parseTT99Project, reconfigureProject, serializeTT99Project } from '../src/tt99-project.ts';
import type { TT99Project } from '../src/tt99-project.ts';
import { createTT99Template, exportTT99Workbook } from '../src/tt99-output.ts';
import { readTT99File } from '../src/tt99-import.ts';
import { noteDefinitions } from '../src/tt99-notes.ts';
import { noteOutline } from '../src/tt99-note-outline.ts';
import type { FormId, RegimeOptions, TrialRow } from '../src/tt99-types.ts';

function project(options: RegimeOptions): TT99Project {
  return {...emptyTT99Project(),start:'2027-01-01',end:'2027-12-31',name:'Công ty kiểm thử',address:'Hà Nội',taxSubmission:false,...options};
}
function complete(p: TT99Project) {
  const report = evaluateTT99Project(p);
  for (const form of activeForms(p)) for (const row of report.forms[form]) {
    if (row.total) continue;
    for (const period of ['current','prior'] as const) if (row[period] === null) p.lines.push({form,code:row.code,period,amount:'0',source:'Đã đối chiếu không phát sinh trong bộ dữ liệu kiểm thử'});
  }
  for (const note of noteDefinitions(p)) {
    p.notes[note.id] = 'Nội dung đã rà soát với tài liệu kiểm thử; không sử dụng hồ sơ thực tế.';
    p.notesCompletion[note.id] = true;
  }
  return p;
}
const line = (p: TT99Project, form: FormId, code: string, amount: string, period: 'current'|'prior' = 'current') => {
  p.lines.push({form,code,amount,period,source:'Bảng đối chiếu ' + form + '/' + code});
};
const value = (p: TT99Project, form: FormId, code: string) => evaluateTT99Project(p).forms[form].find(row => row.code === code)?.current;
function trial(account: string, amount: string, side: 'debit'|'credit', name = account): TrialRow {
  return {account,accountName:name,openingDebit:side === 'debit' ? amount : '0', openingCredit:side === 'credit' ? amount : '0',
    debit:'0',credit:'0',closingDebit:side === 'debit' ? amount : '0',closingCredit:side === 'credit' ? amount : '0',source:'CĐPS ' + account};
}

test('TT133 uses distinct B01a/B01b totals, liability codes and signed equity', () => {
  for (const balanceLayout of ['a','b'] as const) {
    const p = project({regime:'TT133',balanceLayout});
    line(p,'B01','110','80');
    line(p,'B01',balanceLayout === 'a' ? '411' : '511','100');
    line(p,'B01',balanceLayout === 'a' ? '417' : '517','-20');
    complete(p);
    assert.equal(value(p,'B01',balanceLayout === 'a' ? '200' : '300'),'80');
    assert.equal(value(p,'B01',balanceLayout === 'a' ? '500' : '600'),'80');
    assert.deepEqual(evaluateTT99Project(p).issues,[]);
    assert.equal(formName('B01',p), balanceLayout === 'a' ? 'B01a-DNN' : 'B01b-DNN');
  }
});

test('TT133 profit formula and interest subset do not use TT99 codes or double-count interest', () => {
  const p = project({regime:'TT133'});
  for (const [code,amount] of Object.entries({'01':'1000','02':'50','11':'500','21':'20','24':'100','31':'10','32':'5','51':'60'})) line(p,'B02',code,amount);
  p.journal = [
    {date:'2027-02-01',period:'current',debitAccount:'635',creditAccount:'112',amount:'30',description:'Trả lãi tiền vay',source:'NK!2'},
    {date:'2027-02-01',period:'current',debitAccount:'635',creditAccount:'331',amount:'10',b02:'22',source:'NK!3'},
  ];
  complete(p);
  assert.equal(value(p,'B02','23'),'30');
  assert.equal(value(p,'B02','22'),'40');
  assert.equal(value(p,'B02','30'),'330');
  assert.equal(value(p,'B02','60'),'275');
  assert.deepEqual(evaluateTT99Project(p).issues,[]);
  const manual = project({regime:'TT133'});
  line(manual,'B02','22','20');line(manual,'B02','23','30');complete(manual);
  assert.ok(evaluateTT99Project(manual).issues.some(issue => /23 vượt.*22/.test(issue)));
});

test('TT133 customer detail routes advances to liabilities in both layouts without netting customers', () => {
  for (const balanceLayout of ['a','b'] as const) {
    const p = project({regime:'TT133',balanceLayout});
    p.receivables = [
      {customer:'A',term:'short',period:'current',debit:'100',credit:'0',source:'CN!2'},
      {customer:'B',term:'short',period:'current',debit:'0',credit:'40',source:'CN!3'},
      {customer:'C',term:'long',period:'current',debit:'60',credit:'0',source:'CN!4'},
      {customer:'D',term:'long',period:'current',debit:'0',credit:'20',source:'CN!5'},
    ];
    assert.equal(value(p,'B01','131'), balanceLayout === 'a' ? '160' : '100');
    assert.equal(value(p,'B01',balanceLayout === 'a' ? '312' : '412'),balanceLayout === 'a' ? '60' : '40');
    if (balanceLayout === 'b') assert.equal(value(p,'B01','422'),'20');
  }
});

test('TT133 mapping validates B01b liabilities, contra accounts and decision scope', () => {
  const p = project({regime:'TT133',balanceLayout:'b'});
  p.trial = [trial('331','50','credit'), trial('111','50','debit')];
  const mapping = mapAccountingSources(p);
  const supplier = mapping.groups.find(group => group.label === 'TK 331')!;
  assert.deepEqual(supplier.choices,['411','421']);
  assert.equal(mappingDecisionValid(supplier,{code:'411',basis:'credit',evidence:'Đã đối chiếu từng NCC, nợ ngắn hạn'}),true);
  assert.equal(mappingDecisionValid(supplier,{code:'411',basis:'debit',evidence:'Sai bên'}),false);
  const other = mapAccountingSources({...p,balanceLayout:'a'});
  assert.notEqual(supplier.key,other.groups.find(group => group.label === 'TK 331')!.key);
  const assets = mapAccountingSources({...p,trial:[trial('2111','100','debit'),trial('2141','30','credit')]});
  assert.equal(assets.trial[0].b01,'221');
  assert.equal(assets.trial[1].b01,'222');
  assert.equal(assets.trial[1].basis,'minusCredit');
});

test('TT133 optional cash flow translates investment income, lease principal and dividend codes', () => {
  const p = project({regime:'TT133',includeCashFlow:true});
  p.journal = [
    {date:'2027-01-02',period:'current',debitAccount:'112',creditAccount:'515',amount:'20',description:'Thu lãi cho vay',source:'!2'},
    {date:'2027-01-03',period:'current',debitAccount:'3412',creditAccount:'112',amount:'8',description:'Trả gốc thuê tài chính',source:'!3'},
    {date:'2027-01-04',period:'current',debitAccount:'3388',creditAccount:'112',amount:'5',b03:'35',b03Sign:-1,source:'!4'},
  ];
  assert.equal(value(p,'B03','25'),'20');assert.equal(value(p,'B03','34'),'-8');assert.equal(value(p,'B03','35'),'-5');
  const report = evaluateTT99Project(p);
  assert.equal(report.issues.some(issue => /B03 25 sai dấu/.test(issue)),false);
  assert.equal(report.forms.B03.some(row => row.code === '36'),false);
  assert.equal(mapAccountingSources({...p,includeCashFlow:false,journal:p.journal.map(({b03,b03Sign,...row}) => row)}).groups.some(g => g.form === 'B03'),false);
});

test('TT58 final export has exactly two four-column forms and correct profit, losses and balance', async () => {
  const p = project({regime:'TT58'});
  line(p,'B01','110','75');line(p,'B01','410','100');line(p,'B01','420','-25');
  line(p,'B02','01','100');line(p,'B02','02','120');line(p,'B02','10','5');complete(p);
  const r = evaluateTT99Project(p);
  assert.deepEqual(r.issues,[]);assert.equal(r.notes.length,0);assert.equal(value(p,'B02','20'),'-25');
  const book = XLSX.read(await exportTT99Workbook(p,'final'),{type:'array'});
  assert.deepEqual(book.SheetNames,['B01-DNSN','B02-DNSN']);
  const rows = XLSX.utils.sheet_to_json<unknown[]>(book.Sheets['B02-DNSN'],{header:1});
  assert.deepEqual(rows[8],['Chỉ tiêu','Mã số','Năm nay','Năm trước']);
  assert.equal(rows.find(row => row[1] === '20')?.[2],-25);
  assert.ok(book.Sheets['B01-DNSN'].A3.v.includes('58/2026'));
});

test('TT58 rejects a pre-effective financial year and unsupported forms; missing values stay missing', async () => {
  const p = project({regime:'TT58'});p.start='2026-01-01';p.end='2026-12-31';
  line(p,'B03','01','100');
  const r = evaluateTT99Project(p);
  assert.equal(value(p,'B01','110'),null);
  assert.ok(r.issues.some(issue => issue.includes('01/07/2026')));
  assert.ok(r.issues.some(issue => issue.includes('B03 01')));
  assert.equal(r.issues.some(issue => issue.includes('B09')),false);
  await assert.rejects(exportTT99Workbook(p,'final'),/Chưa thể xuất/);
});

test('F01 requires original trial data and names; exports all six exact amounts and totals', async () => {
  const p = project({regime:'TT133',taxSubmission:true});complete(p);
  assert.ok(evaluateTT99Project(p).issues.some(issue => issue.includes('F01-DNN')));
  p.lines=[];
  p.trial=[trial('111','100000000000000.01','debit','Tiền mặt'),trial('4111','100000000000000.01','credit','Vốn góp')];
  p.trial[0].b01='110';p.trial[0].basis='debit';complete(p);
  assert.deepEqual(evaluateTT99Project(p).issues,[]);
  const book = XLSX.read(await exportTT99Workbook(p,'final'),{type:'array'});
  assert.deepEqual(book.SheetNames,['B01a-DNN','B02-DNN','B09-DNN','F01-DNN']);
  const rows = XLSX.utils.sheet_to_json<unknown[]>(book.Sheets['F01-DNN'],{header:1});
  assert.equal(rows.find(row => row[0] === '111')?.[2],'100000000000000.01');
  assert.equal(rows.find(row => row[1] === 'Tổng cộng')?.[7],'100000000000000.01');
  delete p.trial[0].accountName;
  await assert.rejects(exportTT99Workbook(p,'final'),/tên tài khoản/);
});

test('TT133 disclosures use I–VIII numbering and refuse unedited placeholders', () => {
  const p = complete(project({regime:'TT133'}));
  assert.deepEqual(evaluateTT99Project(p).notes.map(note => note.id),['I','II','III','IV','V','VI','VII','VIII']);
  p.notes.VI=noteOutline('VI',p);p.notesCompletion.VI=true;
  assert.ok(evaluateTT99Project(p).issues.some(issue => /B09-DNN.*VI/.test(issue)));
  assert.equal(noteOutline('IV',p).includes('Tài sản sinh học'),false);
});

test('dossiers preserve regime settings and v1 compatibility; switching regime cannot reuse same-number codes', () => {
  const old = emptyTT99Project();
  assert.equal(parseTT99Project(serializeTT99Project(old)).regime,undefined);
  const p = complete(project({regime:'TT133',balanceLayout:'b',includeCashFlow:true,taxSubmission:false}));
  p.mappingDecisions={'old':{code:'411',basis:'credit',evidence:'Nợ người bán'}};
  p.trial=[{...trial('331','50','credit'),b01:'411',basis:'credit',mappingEvidence:'Nợ NCC'}];
  const roundtrip=parseTT99Project(serializeTT99Project(p));
  assert.equal(roundtrip.regime,'TT133');assert.equal(roundtrip.balanceLayout,'b');assert.equal(roundtrip.includeCashFlow,true);
  const reset=reconfigureProject(roundtrip,{regime:'TT99'});
  assert.equal(reset.trial[0].account,'331');assert.equal(reset.trial[0].b01,undefined);
  assert.deepEqual(reset.lines,[]);assert.deepEqual(reset.notesCompletion,{});assert.deepEqual(reset.mappingDecisions,{});
  const raw=JSON.parse(serializeTT99Project(p));raw.project.regime='TT200';
  assert.throws(()=>parseTT99Project(JSON.stringify(raw)),/chế độ/);
  raw.project.regime='TT133';raw.project.includeCashFlow='false';
  assert.throws(()=>parseTT99Project(JSON.stringify(raw)),/includeCashFlow/);
});

test('templates enumerate only the selected regime and refuse import into a different layout', async () => {
  const options={regime:'TT133' as const,balanceLayout:'b' as const,includeCashFlow:true};
  const bytes=await createTT99Template(options);
  assert.throws(()=>readTT99File('TT133b.xlsx',bytes,{start:'2027-01-01',end:'2027-12-31',regime:'TT99'}),/chế độ.*khác/);
  const parsed=readTT99File('TT133b.xlsx',bytes,{start:'2027-01-01',end:'2027-12-31',...options});
  assert.deepEqual(parsed.trial,[]);
  const micro=XLSX.read(await createTT99Template({regime:'TT58'}),{type:'array'});
  assert.deepEqual(micro.SheetNames,['Hướng dẫn','Chỉ tiêu bổ sung']);
});

test('MISA trial import retains account names for F01 and qualified form names import correctly', () => {
  const book=XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book,XLSX.utils.aoa_to_sheet([
    ['Tài khoản','Tên tài khoản','Dư Nợ đầu kỳ','Dư Có đầu kỳ','Phát sinh Nợ','Phát sinh Có','Dư Nợ cuối kỳ','Dư Có cuối kỳ'],
    ['111','Tiền mặt',100,0,0,0,100,0],['411','Vốn góp',0,100,0,0,0,100],
  ]),'CĐPS');
  XLSX.utils.book_append_sheet(book,XLSX.utils.aoa_to_sheet([
    ['Biểu','Mã chỉ tiêu','Kỳ','Số tiền','Căn cứ'],['B02-DNN',1,'Hiện tại',100,'Doanh thu'],
  ]),'Chỉ tiêu');
  const data=readTT99File('misa.xlsx',XLSX.write(book,{type:'array',bookType:'xlsx'}));
  assert.equal(data.trial![0].accountName,'Tiền mặt');assert.equal(data.lines![0].form,'B02');
});

test('all form formulas reference existing rows, and a runtime unknown regime fails closed', () => {
  for (const options of [{regime:'TT99',jointStock:true},{regime:'TT133',balanceLayout:'a',includeCashFlow:true},{regime:'TT133',balanceLayout:'b'},{regime:'TT58'}] as const) {
    for (const form of activeForms(options)) {
      const defs=statementDefinitions(form,options), codes=new Set(defs.map(d=>d.code));
      assert.equal(codes.size,defs.length);
      for (const def of defs) for (const term of def.terms ?? []) assert.ok(codes.has(term.replace(/^-/,'')),form+'/'+def.code+'/'+term);
    }
  }
  assert.throws(()=>buildStatements({...project({}),regime:'bad' as 'TT99'}),/Chế độ/);
});
