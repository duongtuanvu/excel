import assert from 'node:assert/strict';
import test from 'node:test';
import * as XLSX from 'xlsx';
import { readTT99File } from '../src/tt99-import.ts';
import { mapAccountingSources } from '../src/tt99-mapping.ts';
import { emptyTT99Project, evaluateTT99Project, parseTT99Project, serializeTT99Project } from '../src/tt99-project.ts';
import { exportTT99Workbook } from '../src/tt99-output.ts';

test('a thousand untagged sales and two supplier payments reconcile across four exported statements', async () => {
  const p = emptyTT99Project();
  Object.assign(p, {start:'2026-01-01', end:'2026-12-31', name:'Công ty mẫu', address:'Hà Nội'});
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet([
    ['Số hiệu tài khoản','Tên tài khoản','Dư Nợ đầu kỳ','Dư Có đầu kỳ','Phát sinh Nợ','Phát sinh Có','Dư Nợ cuối kỳ','Dư Có cuối kỳ'],
    ['1111','Tiền mặt',5000,0,1000000,5000,1000000,0], ['331','Công nợ',0,5000,5000,0,0,0],
    ['5111','Doanh thu',0,0,1000000,1000000,0,0], ['911','Kết chuyển',0,0,1000000,1000000,0,0],
    ['4212','LNST',0,0,0,1000000,0,1000000],
  ]), 'Cân đối tài khoản');
  XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet([
    ['Ngày hạch toán','Số chứng từ','Diễn giải','TK Nợ','TK Có','Số tiền'],
    ...Array.from({length:1000}, (_,i) => ['05/03/2026','PT' + i,'Bán hàng hóa','1111','5111',1000]),
    ['06/03/2026','PC01','Thanh toán công nợ','331','1111',3000],
    ['07/03/2026','PC02','Thanh toán công nợ','331','1111',2000],
    ['31/12/2026','KC01','Kết chuyển doanh thu','5111','911',1000000],
    ['31/12/2026','KC02','Kết chuyển lợi nhuận','911','4212',1000000],
  ]), 'Phát sinh theo cặp');
  Object.assign(p, readTT99File('So-MISA.xlsx', XLSX.write(book,{type:'array',bookType:'xlsx'}),p));
  const mapping = mapAccountingSources(p);
  assert.equal(mapping.journal.length, 1004);
  assert.ok(mapping.automatic >= 2000);
  const cashGroup = mapping.groups.find(g => g.form === 'B03')!;
  assert.equal(cashGroup.count, 2);
  p.mappingDecisions = Object.create(null);
  for (const group of mapping.groups) {
    const decision = group.form === 'B03' ? {code:'02',sign:-1 as const}
      : group.label.includes('331') ? {code:'311',basis:'credit' as const} : {code:'111',basis:'debit' as const};
    p.mappingDecisions![group.key] = {...decision,evidence:'Đối chiếu sổ chi tiết, hợp đồng và chứng từ trong nhóm'};
  }
  p.lines.push({form:'B03',code:'60',period:'prior',amount:'5000',source:'Số dư BCTC đầu năm so sánh'});
  const preliminary = evaluateTT99Project(p);
  for (const form of ['B01','B02','B03'] as const) {
    for (const row of preliminary.forms[form]) for (const period of ['current','prior'] as const) {
      if (!row.total && row[period] === null && !(form === 'B03' && row.code === '60' && period === 'current')) {
        p.lines.push({form,code:row.code,period,amount:'0',source:'Biên bản đối chiếu các chỉ tiêu không phát sinh'});
      }
    }
  }
  for (const note of preliminary.notes) {
    p.notes[note.id] = 'Đã đối chiếu chính sách và số liệu trong hồ sơ mẫu của doanh nghiệp.';
    p.notesCompletion[note.id] = true;
  }
  const restored = parseTT99Project(serializeTT99Project(p));
  assert.equal(restored.journal[0].description, 'Bán hàng hóa');
  assert.equal(restored.journal[0].b02, undefined);
  assert.deepEqual(evaluateTT99Project(restored).issues, []);
  const review = XLSX.read(await exportTT99Workbook(restored,'review'),{type:'array'});
  assert.deepEqual(review.SheetNames, ['B01-DN','B02-DN','B03-DN','B09-DN']);
  for(const name of review.SheetNames) assert.match(String(review.Sheets[name].A8.v),/BẢN NHÁP.*không dùng để nộp/);
  assert.deepEqual(review.Workbook?.Names?.filter(n=>n.Name==='_xlnm.Print_Titles').map(n=>n.Ref),
    ["'B01-DN'!$8:$9","'B02-DN'!$8:$9","'B03-DN'!$8:$9","'B09-DN'!$8:$8"]);
  const cell = (form: string, code: string) => XLSX.utils.sheet_to_json<unknown[]>(review.Sheets[form],{header:1}).find(r => r[1] === code)?.[3];
  assert.equal(cell('B01-DN','280'), 1000000);
  assert.equal(cell('B02-DN','60'), 1000000);
  assert.equal(cell('B03-DN','02'), -5000);
  assert.equal(cell('B03-DN','70'), 1000000);
  delete restored.mappingDecisions![cashGroup.key];
  await assert.rejects(exportTT99Workbook(restored,'review'), /Chưa thể xuất BCTC.*B03/);
  const draft = XLSX.read(await exportTT99Workbook(restored, 'draft'), {type:'array'});
  const exceptions = XLSX.utils.sheet_to_json<unknown[]>(draft.Sheets['Duyệt ngoại lệ'], {header:1});
  assert.equal(exceptions.filter(row => row[0] === 'B03' && row[3] === 'Chờ duyệt').length, 2);
});
