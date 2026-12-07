import assert from 'node:assert/strict';
import test from 'node:test';
import * as XLSX from 'xlsx';
import { checkTT58Snapshot } from '../src/accounting/snapshot.ts';
import { readTT58Tsv } from '../src/accounting/tt58-tsv.ts';
import { exportCheckWorkbook } from '../src/accounting/tt58-excel.ts';

test('internal audit workbook preserves formula issues, amounts and sources without runnable Excel formulas',async()=>{
  const tsv=['Mẫu\tMã\tKỳ\tGiá trị\tCăn cứ','B02-DNSN\t01\tHiện tại\t9007199254740993.01\t=A1',
    'B02-DNSN\t02\tHiện tại\t3.01\tSổ nguồn','B02-DNSN\t03\tHiện tại\t9007199254740990.01\tSố đã trình bày'].join('\n');
  const snapshot=await checkTT58Snapshot({metadata:{company:'',address:'',start:'',end:'',unit:'VND'},mode:'validate',data:readTT58Tsv('=nguon.tsv',tsv,'validate')});
  const book=XLSX.read(exportCheckWorkbook(snapshot));
  assert.deepEqual(book.SheetNames,['Kết quả nội bộ','Căn cứ từng phép kiểm']);
  const result=book.Sheets['Kết quả nội bộ'];
  assert.match(result.A1.v,/KHÔNG DÙNG ĐỂ NỘP/);
  const rows=XLSX.utils.sheet_to_json<unknown[]>(result,{header:1});
  assert.equal(rows[3][1],snapshot.fingerprint);
  const row=rows.find(r=>r[1]==='ERROR'&&r[2]==='FORMULA'&&r[4]==='03')!;
  assert.deepEqual(row.slice(6,9),['9007199254740990.01','9007199254740990','0.01']);
  const source=book.Sheets['Căn cứ từng phép kiểm'];
  assert.ok(XLSX.utils.sheet_to_json<unknown[]>(source,{header:1}).some(r=>r[0]===row[0]&&r[3]==='=nguon.tsv'&&String(r[4]).includes('=A1')));
  for(const cell of Object.values(source)) assert.ok(typeof cell!=='object'||cell==null||!('f' in cell));
});
