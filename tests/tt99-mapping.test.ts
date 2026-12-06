import test from 'node:test';
import assert from 'node:assert/strict';
import { buildStatements } from '../src/tt99-engine.ts';
import { isDirectLoanPayment, mapAccountingSources, mappingDecisionValid } from '../src/tt99-mapping.ts';
import type { JournalRow, TrialRow } from '../src/tt99-types.ts';

function post(debitAccount: string, creditAccount: string, description = '', more: Partial<JournalRow> = {}): JournalRow {
  return { debitAccount, creditAccount, description, date: '2026-01-10', period: 'current', source: 'Nhật ký!2', amount: '20', ...more };
}
function balance(account: string, debit: string, credit: string, more: Partial<TrialRow> = {}): TrialRow {
  return { account, closingDebit: debit, closingCredit: credit, debit, credit, openingDebit: '0', openingCredit: '0', source: 'Cân đối!' + account, ...more };
}
const evidence = 'Đã đối chiếu với chứng từ gốc và bảng phân loại.';

test('classifies balances and depreciation, preserves imported codes and does not classify net customer balances', () => {
  const trial = [balance('2112','400','0'), balance('21412','0','100'), balance('4212','200','0'), balance('131','15','0'),
    balance('1121','500','0'), balance('1281','20','0'), balance('154','30','0'), balance('211','5','0',{ b01:'228', basis:'debit' })];
  const snapshot = structuredClone(trial);
  const result = mapAccountingSources({trial});
  assert.deepEqual(result.trial.map(r => [r.b01, r.basis]), [
    ['222','debit'], ['223','minusCredit'], ['420b','credit'], [undefined,undefined],
    [undefined,undefined], [undefined,undefined], [undefined,undefined], ['228','debit'],
  ]);
  assert.equal(result.automatic, 3);
  assert.deepEqual(trial,snapshot);
  assert.deepEqual(result.groups.map(g => g.choices), [['111','165','274'],['112','123','265'],['141','251']]);
  const g = result.groups[0];
  assert.ok(!mappingDecisionValid(g,{code:'111', basis:'debit'}));
  assert.ok(!mappingDecisionValid(g,{code:'111', basis:'credit', evidence}));
  assert.ok(!mappingDecisionValid(g,{code:'112', basis:'debit', evidence}));
  const reviewed = mapAccountingSources({trial}, {[g.key]: {code:'111', basis:'debit', evidence}});
  assert.equal(reviewed.trial[4].mappingEvidence, evidence);
  assert.equal(reviewed.groups[0].resolved,true);
});

test('supplier balances require counterparty and maturity confirmation and mixed periods cannot be netted', () => {
  const trial = [balance('331','0','90'), balance('331.A','10','0'), balance('331.B','20','3'),
    balance('331.C','20','0',{openingCredit:'15'}), balance('331.D','0','0',{debit:'30',credit:'30'})];
  const result = mapAccountingSources({trial});
  assert.deepEqual(result.groups.map(x=>x.choices), [['311','331'],['132','212'],[],[],['311','331']]);
  for (const g of result.groups) assert.equal(g.resolved, false);
  assert.equal(result.trial.some(r=>r.b01), false);
  assert.match(result.groups[0].reason,/từng nhà cung cấp/);
});

test('reads account pair, side and memo for ordinary sales, tax, investment property disposals, interest and their reversals', () => {
  const journal = [
    post('112','5111','Bán hàng hóa'), post('131','5117','Nhượng bán bất động sản đầu tư'),
    post('632','217','Giá trị còn lại BĐSĐT'), post('112','131','Thu tiền thanh lý TSCĐ'),
    post('811','112','Chi phí thanh lý TSCĐ'), post('635','112','Trả lãi vay'),
    post('112','515','Lãi tiền gửi không kỳ hạn'), post('112','515','Lãi tiền gửi có kỳ hạn'),
    post('112','515','Lãi tiền gửi'), post('334','112','Trả lương'), post('3334','112'),
    post('1111','1121'), post('911','632'), post('156','632'), post('8211','3334'), post('3334','8211'),
  ];
  const result = mapAccountingSources({journal});
  assert.deepEqual(result.journal.map(x=>[x.b02,x.b02Sign,x.b03,x.b03Sign]),[
    ['01',1,'01',1],['21',1,undefined,undefined],['21',-1,undefined,undefined],[undefined,undefined,'22',1],
    ['32',1,'22',-1],['24',1,'04',-1],['22',1,undefined,undefined],['22',1,'27',1],['22',1,undefined,undefined],
    [undefined,undefined,'03',-1],[undefined,undefined,'05',-1],[undefined,undefined,'skip',undefined],
    ['skip',undefined,undefined,undefined],['11',-1,undefined,undefined],['51',1,undefined,undefined],['51',-1,undefined,undefined],
  ]);
  assert.ok(result.groups.some(g=>g.choices.join(' ') === '01 06' && /không kỳ hạn/.test(g.reason)));
});

test('counts reductions once across original, transfer and closing postings, respecting explicit transfer tags per period', () => {
  const rows = [post('521','131','Giảm giá hàng bán do bán hàng hóa'), post('5111','521','Kết chuyển giảm giá'), post('5111','911')];
  const result = mapAccountingSources({journal:rows});
  assert.deepEqual(result.journal.map(r=>r.b02), ['02','skip','skip']);
  const report = buildStatements({start:'2026-01-01',end:'2026-12-31',receivables:[],lines:[],journal:result.journal});
  assert.equal(report.forms.B02.find(x=>x.code==='02')!.current,'20');
  const manual = mapAccountingSources({journal:[rows[0],{...rows[1],b02:'02'}, {...rows[0],period:'prior'}]});
  assert.deepEqual(manual.journal.map(r=>r.b02),['skip','02','02']);
  assert.deepEqual(manual.issues,[]);
  const conflict = mapAccountingSources({journal:[{...rows[0],b02:'02',source:'Gốc!2'}, {...rows[1],b02:'02',source:'KC!9',amount:'10'}]});
  assert.deepEqual(conflict.journal.map(r=>r.b02),['02','02']);
  assert.equal(conflict.issues.length,2);
  assert.match(conflict.issues[0],/tính trùng.*Gốc!2.*KC!9/);
  assert.match(conflict.issues[1],/lệch số kết chuyển/);
  const reversal = mapAccountingSources({journal:[rows[0],{...rows[1],amount:'30'},post('521','5111','Đảo kết chuyển',{amount:'10'})]});
  assert.deepEqual(reversal.issues,[]);
  assert.deepEqual(reversal.journal.map(r=>r.b02),['02','skip','skip']);
});

test('groups by material facts, preserves row overrides and rejects invalid decisions, signs and stale references', () => {
  const journal = [
    post('331','112','Thanh toán công nợ hóa đơn 001',{source:'NK!2',voucher:'UNC01'}),
    post('331','112','Thanh toán công nợ hóa đơn 002',{source:'NK!3',voucher:'UNC02'}),
    post('331','112','Thanh toán hợp đồng máy móc',{source:'NK!4'}),
    post('331','112','Thanh toán công nợ hóa đơn 001',{period:'prior',source:'NK!5'}),
    post('331','112','Thanh toán công nợ hóa đơn 001',{source:'NK!6',b03:'07',b03Sign:-1,cashEvidence:'Hồ sơ cũ'}),
  ];
  const draft = mapAccountingSources({journal});
  const group = draft.groups[0], row = group.rows[1];
  assert.equal(draft.groups.length,3);
  assert.deepEqual(group.sources,['NK!2','NK!3']);
  assert.match(row.source,/UNC02.*hóa đơn 002/);
  assert.equal(group.count, 2);
  const decisions = {
    [group.key]: {code:'02',evidence},
    [row.key]: {code:'21',evidence:'Hợp đồng mua thiết bị'},
  };
  const result = mapAccountingSources({journal}, decisions);
  assert.deepEqual(result.journal.map(r=>r.b03),['02','21',undefined,undefined,'07']);
  assert.equal(result.journal[1].b03Sign,-1);
  assert.equal(result.journal[4].cashEvidence,'Hồ sơ cũ');
  assert.equal(result.groups[0].resolvedCount,2);
  assert.equal(result.groups[0].resolved,true);
  const partial = mapAccountingSources({journal},{...decisions,[row.key]:{code:'02',sign:1,evidence}});
  assert.equal(partial.groups[0].resolvedCount,1);
  assert.equal(partial.groups[0].resolved,false);
  assert.equal(partial.journal[1].b03,undefined);
  const altered = mapAccountingSources({journal:[{...journal[1],amount:'30'}]}, {[row.key]:decisions[row.key]});
  assert.equal(altered.journal[0].b03,undefined);
});

test('direct loan payment requires evidence and yields a financing receipt and one payment for the same source movement', () => {
  const journal = [post('331.NCC','3411.01','Giải ngân trả thẳng cho nhà thầu')];
  const group = mapAccountingSources({journal}).groups[0];
  const result = mapAccountingSources({journal},{[group.key]:{code:'21',sign:-1,evidence}});
  assert.equal(result.journal.length, 1);
  assert.equal(result.journal[0].b03LoanReceipt,true);
  assert.ok(!isDirectLoanPayment('211','3412'));
  assert.ok(!isDirectLoanPayment('112','3411'));
  const report = buildStatements({start:'2026-01-01',end:'2026-12-31',receivables:[],lines:[],journal:result.journal});
  assert.equal(report.forms.B03.find(r=>r.code==='21')!.current,'-20');
  assert.equal(report.forms.B03.find(r=>r.code==='33')!.current,'20');
  assert.equal(mapAccountingSources({journal},{[group.key]:{code:'skip',evidence}}).journal[0].b03LoanReceipt,undefined);
});

test('avoids guessing from mixed or negated descriptions, unidentified bank interest, investment property and supplier settlements', () => {
  const journal = [post('112','511','Khách thanh toán'),post('112','131','Không thanh lý TSCĐ'),post('331','112','Tiền hàng và mua TSCĐ'),
    post('635','112','Phí ngân hàng'),post('331','112','Mua nguyên vật liệu dùng cho XDCB'),post('632','112'),
    post('112','515','Lãi tiền gửi'),post('334','112','Tiền công cho công trình đầu tư')];
  const result = mapAccountingSources({journal});
  assert.ok(result.journal.every(r=>!r.b03));
  assert.equal(result.journal[0].b02,undefined);
  assert.equal(result.journal[3].b02,undefined);
  assert.equal(result.journal[5].b02,undefined);
});

test('a known restriction on funds prompts a cash review for its ledger and parent, while unrelated accounts keep their ordinary mapping', () => {
  const trial = [balance('11211','20','0',{b01:'165',basis:'debit'})];
  const journal = [post('334','11211'),post('334','1121'),post('334','11212'),post('111','11211'),post('156','111','Mua hàng hóa')];
  const result = mapAccountingSources({trial,journal});
  assert.deepEqual(result.journal.map(r=>r.b03),[undefined,undefined,'03',undefined,'02']);
  assert.match(result.groups[0].reason,/quyền sử dụng tiền/);
  const payments = [post('331','11211','Thanh toán công nợ')];
  const previous = mapAccountingSources({journal:payments}).groups[0];
  const reviewed = {[previous.key]:{code:'02',sign:-1 as const,evidence}};
  assert.equal(mapAccountingSources({journal:payments}, reviewed).groups[0].resolved, true);
  const changed = mapAccountingSources({trial,journal:payments}, reviewed);
  assert.equal(changed.groups[0].resolved, false);
  assert.equal(changed.journal[0].b03, undefined);
});

test('recognizes the action on the asset without confusing supplier names or retail use with an asset disposal', () => {
  const result = mapAccountingSources({journal:[
    post('331','112','Thanh toán cho bên bán tiền mua tài sản cố định'),
    post('112','5117','Thu tiền cho thuê bất động sản đầu tư làm điểm bán hàng'),
    post('112','5117','Bán thanh lý BĐSĐT đang cho thuê'),
    post('131','5117','Bán bất động sản đầu tư'),post('811','112','Chi phí thanh lý TSCĐ'),
    post('331','112','Mua TSCĐ sau khi thanh lý TSCĐ'),
    post('331','112','Thanh toán cho bên bán tài sản cố định'),
    post('331','112','Thanh toán công nợ chi phí thanh lý TSCĐ'),
  ]});
  assert.deepEqual(result.journal.map(r=>[r.b02,r.b03]),[
    [undefined,'21'],['01','01'],['21','22'],['21',undefined],['32','22'],[undefined,undefined],[undefined,undefined],[undefined,'22'],
  ]);
});
