import assert from 'node:assert/strict';
import test from 'node:test';
import * as XLSX from 'xlsx';
import { checkMappedImport, initialImportOptions, inspectImportSources, normalizeImportMoney, openImportBook } from '../src/bctc-import-model.ts';
import type { ImportContext, ImportOptions } from '../src/bctc-import-model.ts';
import { applyImportProfile, importProfileStorageKey, makeImportProfile, parseImportProfiles, profileMatches, putImportProfile } from '../src/bctc-import-profiles.ts';

const context:ImportContext={regime:'TT99',start:'2027-01-01',end:'2027-12-31'};
function input(rows:unknown[][],more?:{name:string;rows:unknown[][]}) {
  const book=XLSX.utils.book_new();XLSX.utils.book_append_sheet(book,XLSX.utils.aoa_to_sheet(rows),'Nguồn');
  if(more)XLSX.utils.book_append_sheet(book,XLSX.utils.aoa_to_sheet(more.rows),more.name);
  return openImportBook('sổ.xlsx',XLSX.write(book,{type:'array',bookType:'xlsx'}),context);
}
function journal(book:ReturnType<typeof input>,patch:Partial<ImportOptions>={}):ImportOptions {
  return {...initialImportOptions(book,'Nguồn',context),enabled:true,role:'journal',headerRow:2,startRow:3,endRow:4,
    columns:{'Ngày':1,'Tài khoản Nợ':2,'Tài khoản Có':3,'Số tiền':4},defaults:{'Kỳ':'from-date'},
    unit:'1',dateFormat:'dmy',numberFormat:'vi',...patch};
}
const customRows=[['Sổ tùy chỉnh'],['Booked on','Debit code','Credit code','Paid'],['04/03/2027','111','411','9.007.199.254.740.993,01'],['05/03/2027','112','411','1.234,56']];

test('manual mapping preserves exact decimal amounts, civil dates and physical source rows',()=>{
  const book=input(customRows);assert.equal(book.automatic,undefined);
  const result=checkMappedImport(book,[journal(book)],context);
  assert.equal(result.errorCount,0,result.errors.join('\n'));
  assert.equal(result.rows,2);assert.deepEqual(result.nativeRoles,['journal']);
  assert.equal(result.sources.journal![0].amount,'9007199254740993.01');
  assert.equal(result.sources.journal![0].date,'2027-03-04');
  assert.match(result.sources.journal![0].source,/sổ.xlsx · Nguồn!3/);
});
test('number formats and scaling are explicit and exact; blank zero requires a choice',()=>{
  assert.equal(normalizeImportMoney('1,234.56','en','1000'),'1234560');
  assert.equal(normalizeImportMoney('1.234,56','vi','1'),'1234.56');
  assert.equal(normalizeImportMoney('9007199254740993.01','plain','1'),'9007199254740993.01');
  assert.throws(()=>normalizeImportMoney('1.234,56','plain','1'),/định dạng/);
  assert.throws(()=>normalizeImportMoney('1,5','en','1'),/định dạng/);
  assert.throws(()=>normalizeImportMoney('100','plain',''),/đơn vị/);
  assert.throws(()=>normalizeImportMoney('','plain','1'),/Ô tiền trống/);
  assert.equal(normalizeImportMoney('','plain','1',true),'0');
});
test('date formats do not guess ambiguous slash dates; source period must agree with date',()=>{
  const book=input([['Title'],['D','N','C','M'],['03/04/2027','111','411','100'],['02/31/2027','111','411','10']]);
  const conf=journal(book,{numberFormat:'plain',dateFormat:'mdy',endRow:3});
  assert.equal(checkMappedImport(book,[conf],context).sources.journal![0].date,'2027-03-04');
  assert.equal(checkMappedImport(book,[{...conf,dateFormat:'dmy'}],context).sources.journal![0].date,'2027-04-03');
  assert.ok(checkMappedImport(book,[{...conf,dateFormat:'iso'}],context).errorCount);
  assert.ok(checkMappedImport(book,[{...conf,endRow:4}],context).errorCount);
  assert.ok(checkMappedImport(book,[{...conf,defaults:{'Kỳ':'prior'}}],context).errors.some(e=>e.includes('Kỳ')));
});
test('all rows are validated; malformed rows and duplicate column mappings prevent acceptance',()=>{
  const book=input([['Title'],['D','N','C','M'],['04/03/2027','111','411','100'],['bad-date','111','411','90']]);
  const conf=journal(book,{numberFormat:'plain'}),result=checkMappedImport(book,[conf],context);
  assert.equal(result.errorCount,1);assert.match(result.errors[0],/Nguồn!4/);
  const duplicated={...conf,columns:{...conf.columns,'Tài khoản Có':2}};
  assert.ok(checkMappedImport(book,[duplicated],context).errors.some(e=>e.includes('nhiều trường')));
  assert.ok(checkMappedImport(book,[{...conf,startRow:2}],context).errorCount);
  assert.equal(checkMappedImport(book,[{...conf,excludedRows:[4]}],context).errorCount,0);
});
test('trial import checks parent/child totals, removes control rows and reports imbalances',()=>{
  const book=input([['TK','ON','OC','DN','DC','CN','CC'],['111',100,0,0,0,100,0],['1111',100,0,0,0,100,0],['411',0,100,0,0,0,100]]);
  const conf:ImportOptions={...initialImportOptions(book,'Nguồn',context),enabled:true,role:'trial',headerRow:1,startRow:2,endRow:4,unit:'1',
    columns:Object.fromEntries(['Tài khoản','Dư Nợ đầu kỳ','Dư Có đầu kỳ','Phát sinh Nợ','Phát sinh Có','Dư Nợ cuối kỳ','Dư Có cuối kỳ'].map((name,i)=>[name,i+1]))};
  const result=checkMappedImport(book,[conf],context);
  assert.equal(result.errorCount,0,result.errors.join('\n'));assert.equal(result.rows,2);
  assert.ok(result.warnings.some(w=>w.includes('tài khoản tổng')));
  const bad=input([['TK','ON','OC','DN','DC','CN','CC'],['111',100,0,0,0,100,0],['1111',99,0,0,0,99,0],['411',0,100,0,0,0,100]]);
  assert.ok(checkMappedImport(bad,[conf],context).errors.some(e=>e.includes('không khớp tổng')));
  const imbalance=checkMappedImport(book,[{...conf,startRow:3,endRow:3}],context);
  assert.equal(imbalance.errorCount,0);assert.ok(imbalance.warnings.some(w=>w.includes('lệch')));
});
test('unselected sheets do not enter the import; one sheet is required per ledger role',()=>{
  const book=input(customRows,{name:'Bảng phụ',rows:customRows});
  const first=journal(book),second={...first,sheet:'Bảng phụ',enabled:false};
  assert.equal(checkMappedImport(book,[first,second],context).rows,2);
  assert.ok(checkMappedImport(book,[first,{...second,enabled:true}],context).errors.some(e=>e.includes('mỗi loại sổ')));
  assert.ok(checkMappedImport(book,[{...first,enabled:false}],context).errorCount);
});
test('foreign template codes and unsupported TT58 ledgers cannot be relabelled into another regime',()=>{
  const book=input([['Biểu','Mã chỉ tiêu','Kỳ','Số tiền','Căn cứ'],['B01','111','current','100','Đối chiếu']],{name:'Hướng dẫn',rows:[['Chế độ dữ liệu','TT133','a']]});
  assert.equal(book.foreignTemplate,true);
  const conf={...initialImportOptions(book,'Nguồn',context),enabled:true,unit:'1' as const};
  assert.ok(checkMappedImport(book,[conf],context).errors.some(e=>e.includes('thông tư')));
  const native=input(customRows);
  assert.ok(checkMappedImport(native,[journal(native)],{...context,regime:'TT58'}).errors.some(e=>e.includes('TT58')));
  const parsed=checkMappedImport(native,[journal(native)],context);
  assert.ok(inspectImportSources(parsed,{...context,regime:'TT58'}).errors.some(e=>e.includes('TT58')));
});
test('mapped formula errors block; errors in an explicitly unused column are not silently converted to money',()=>{
  const book=input([['Title'],['D','N','C','M','Unused'],['04/03/2027','111','411','100',''],['05/03/2027','111','411','200','']]);
  const ws=book.book.Sheets.Nguồn;
  ws['!data']![2][4]={t:'e',v:7,w:'#DIV/0!'};
  const conf=journal(book,{numberFormat:'plain'});
  assert.equal(checkMappedImport(book,[conf],context).errorCount,0);
  ws['!data']![3][3]={t:'e',f:'1/0',w:'#DIV/0!'};
  const result=checkMappedImport(book,[conf],context);
  assert.ok(result.errorCount);assert.match(result.errors[0],/D4/);
});
test('customer detail and TT58 supplemental lines use explicit defaults without netting customer balances',()=>{
  const book=input([['Khách riêng','Nợ tiền','Có tiền'],['A','1.000','0'],['B','0','500']]);
  const conf:ImportOptions={...initialImportOptions(book,'Nguồn',context),enabled:true,role:'receivables',headerRow:1,startRow:2,endRow:3,
    unit:'1',numberFormat:'vi',columns:{'Khách hàng':1,'Dư Nợ':2,'Dư Có':3},defaults:{'Kỳ':'current','Thời hạn':'Ngắn hạn'}};
  const result=checkMappedImport(book,[conf],context);
  assert.equal(result.errorCount,0,result.errors.join('\n'));
  assert.deepEqual(result.sources.receivables!.map(r=>[r.customer,r.debit,r.credit,r.term]),[['A','1000','0','short'],['B','0','500','short']]);
  const lines=input([['Mã riêng','Tiền'],['110','1.200'],['410','1.200']]);
  const lineConf:ImportOptions={...initialImportOptions(lines,'Nguồn',context),enabled:true,role:'lines',headerRow:1,startRow:2,endRow:3,
    unit:'1000',numberFormat:'vi',columns:{'Mã chỉ tiêu':1,'Số tiền':2},defaults:{'Biểu':'B01','Kỳ':'current','Căn cứ':'Sổ đã đối chiếu'}};
  const imported=checkMappedImport(lines,[lineConf],{...context,regime:'TT58'});
  assert.equal(imported.errorCount,0,imported.errors.join('\n'));assert.equal(imported.sources.lines![0].amount,'1200000');
  assert.match(imported.sources.lines![0].source,/Sổ đã đối chiếu/);
  assert.ok(checkMappedImport(lines,[{...lineConf,defaults:{...lineConf.defaults,'Biểu':'B03'}}],{...context,regime:'TT58'}).errorCount);
});
test('CSV manual mapping preserves Vietnamese text and reports a malformed monetary row',()=>{
  const csv='Tên kỳ riêng;TK đối ứng nợ;TK đối ứng có;Tiền gốc\n2027-01-02;111;411;1234,56\n2027-01-03;111;411;1,2,3';
  const book=openImportBook('sổ.csv',new TextEncoder().encode(csv).buffer,context);
  const conf:ImportOptions={...initialImportOptions(book,book.book.SheetNames[0],context),enabled:true,role:'journal',
    headerRow:1,startRow:2,endRow:3,columns:{'Ngày':1,'Tài khoản Nợ':2,'Tài khoản Có':3,'Số tiền':4},defaults:{'Kỳ':'from-date'},unit:'1',numberFormat:'vi',dateFormat:'iso'};
  const result=checkMappedImport(book,[conf],context);
  assert.equal(result.errorCount,1,result.errors.join('\n'));assert.equal(result.sources.journal![0].amount,'1234.56');
  assert.match(result.errors[0],/!3/);
});
test('profiles stay scoped to company/regime/account and remap reordered unique headers',()=>{
  const book=input(customRows),conf=journal(book),profile=makeImportProfile(book,conf,'MST 0123','Sổ A',context);
  const serialized=JSON.stringify({version:1,profiles:putImportProfile([],profile)});
  assert.doesNotMatch(serialized,/9007199254740993|9\.007\.199/);
  assert.equal(parseImportProfiles(serialized).length,1);
  assert.notEqual(importProfileStorageKey('a'),importProfileStorageKey('b'));
  assert.equal(profileMatches(profile,'mst 0123',context),true);
  assert.equal(profileMatches(profile,'MST 9999',context),false);
  assert.equal(profileMatches(profile,'MST 0123',{...context,regime:'TT133'}),false);
  const reordered=input([['Title'],['Paid','Credit code','Booked on','Debit code'],['100','411','04/03/2027','111'],['200','411','05/03/2027','111'],['300','411','06/03/2027','111']]);
  const applied=applyImportProfile(reordered,journal(reordered),profile,'MST 0123',context);
  assert.deepEqual(applied.columns,{'Ngày':3,'Tài khoản Nợ':4,'Tài khoản Có':2,'Số tiền':1});
  assert.equal(applied.endRow,5);assert.deepEqual(applied.excludedRows,[]);
  assert.throws(()=>applyImportProfile(reordered,journal(reordered),profile,'Other',context),/doanh nghiệp/);
  const renamed=input([['Title'],['Changed','N','C','M'],['04/03/2027','111','411','100']]);
  assert.throws(()=>applyImportProfile(renamed,journal(renamed),profile,'MST 0123',context),/Tiêu đề/);
});
test('profile decoder rejects corrupt, oversized and prototype-shaped mappings',()=>{
  assert.deepEqual(parseImportProfiles(null),[]);
  assert.throws(()=>parseImportProfiles('{"version":2,"profiles":[]}'),/không hợp lệ/);
  const book=input(customRows),profile=makeImportProfile(book,journal(book),'Company','Profile',context);
  const bad=JSON.parse(JSON.stringify(profile));bad.columns={'__proto__':1,Unknown:2};
  assert.throws(()=>parseImportProfiles(JSON.stringify({version:1,profiles:[bad]})),/không hợp lệ/);
});
