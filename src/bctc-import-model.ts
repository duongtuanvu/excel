import * as XLSX from 'xlsx';
import { readSourceWorkbook } from './workbook-input.ts';
import { resolveLayout } from './import-model.ts';
import { LIMITS } from './model.ts';
import { appendTT99SourceRow, readTT99Workbook } from './tt99-import.ts';
import { TT99_SHEETS } from './tt99-import-schema.ts';
import type { TT99SourceRole, TT99Sources } from './tt99-import-schema.ts';
import { findMisaLayout, label } from './misa-layout.ts';
import { getPeriod, leafBalances } from './misa-import.ts';
import { convertSchemaCell } from './schema-model.ts';
import { fixedString, parseFixed } from './financial-decimal.ts';
import { activeForms, regimeOf } from './bctc-regimes.ts';
import type { RegimeOptions } from './tt99-types.ts';

export type ImportContext = RegimeOptions & {start:string; end:string};
export type ImportOptions = {
  sheet:string; enabled:boolean; role:TT99SourceRole; headerRow:number; startRow:number; endRow:number;
  columns:Record<string,number>; defaults:Record<string,string>; excludedRows:number[];
  numberFormat:'plain'|'vi'|'en'; dateFormat:'iso'|'dmy'|'mdy'; unit:''|'1'|'1000'|'1000000'; blankZero:boolean;
};
export type ImportCheck = {sources:TT99Sources; nativeRoles:('trial'|'journal')[]; errors:string[]; errorCount:number; warnings:string[]; rows:number};
export type ImportBook = {name:string; book:XLSX.WorkBook; automatic?:{sources:TT99Sources;nativeRoles:('trial'|'journal')[]}; autoError:string; foreignTemplate:boolean};
export const REQUIRED_FIELDS: Record<TT99SourceRole,readonly string[]> = {
  trial:TT99_SHEETS.trial.headers.slice(0,7), journal:TT99_SHEETS.journal.headers.slice(0,5),
  receivables:TT99_SHEETS.receivables.headers, lines:TT99_SHEETS.lines.headers,
};
const moneyFields = new Set(['Dư Nợ đầu kỳ','Dư Có đầu kỳ','Phát sinh Nợ','Phát sinh Có','Dư Nợ cuối kỳ','Dư Có cuối kỳ','Số tiền','Dư Nợ','Dư Có']);
export const DEFAULT_FIELDS = new Set(['Kỳ','Thời hạn','Biểu','Căn cứ']);
const accountPattern = /^\d{3}[A-Za-z0-9./_-]{0,47}$/;
const empty = (v:unknown) => v == null || String(v).trim() === '';
export const cellText = (v:unknown) => v instanceof Date ? (Number.isFinite(v.getTime()) ? v.toISOString().slice(0,10) : 'Ngày không hợp lệ') : String(v ?? '');
const plainAmount = (v:bigint) => fixedString(v,6).replace(/\.?0+$/, '') || '0';

export function sheetBounds(input:ImportBook, sheet:string) {
  const ws = input.book.Sheets[sheet];
  if (!ws?.['!ref']) throw new Error('Sheet chưa có dữ liệu.');
  const range = XLSX.utils.decode_range(ws['!ref']);
  return {firstRow:range.s.r+1,lastRow:range.e.r+1,firstColumn:range.s.c+1,lastColumn:range.e.c+1};
}
function rawCell(input:ImportBook, sheet:string, row:number, column:number) {
  const ws=input.book.Sheets[sheet];
  return ws['!data'] ? ws['!data'][row-1]?.[column-1] : ws[XLSX.utils.encode_cell({r:row-1,c:column-1})];
}
function valueCell(input:ImportBook, sheet:string, row:number, column:number):unknown {
  const cell=rawCell(input,sheet,row,column);
  if (cell?.t === 'e' || ((cell?.f !== undefined || cell?.F !== undefined) && (cell.v == null || cell.t === 'z')))
    throw new Error(sheet+'!'+XLSX.utils.encode_cell({r:row-1,c:column-1})+': lỗi Excel hoặc công thức chưa có kết quả. Tính lại và lưu file nguồn.');
  return cell?.v;
}
export function previewCell(input:ImportBook,sheet:string,row:number,column:number) {
  const cell=rawCell(input,sheet,row,column);
  return cell?.t === 'e' ? '⚠ Lỗi ô / công thức' : cellText(cell?.v);
}
export function sourceHeaders(input:ImportBook,sheet:string,row:number):string[] {
  const bounds=sheetBounds(input,sheet);
  if (!Number.isSafeInteger(row) || row<bounds.firstRow || row>bounds.lastRow) throw new Error('Dòng tiêu đề nằm ngoài sheet.');
  return Array.from({length:bounds.lastColumn-bounds.firstColumn+1},(_,i)=>previewCell(input,sheet,row,i+bounds.firstColumn).trim());
}
export function openImportBook(name:string, bytes:ArrayBuffer, context:ImportContext):ImportBook {
  const input:ImportBook={name,book:readSourceWorkbook(name,bytes),autoError:'',foreignTemplate:false};
  for(const sheet of input.book.SheetNames) {
    const ws=input.book.Sheets[sheet];if(!ws?.['!ref'])continue;
    const read=XLSX.utils.decode_range(ws['!ref']),full=XLSX.utils.decode_range(ws['!fullref']??ws['!ref']);
    if(full.e.r>read.e.r||full.e.c>read.e.c)throw new Error(sheet+': file vượt giới hạn đọc. Hãy chia nhỏ file; không nhập một phần sổ bị cắt.');
    if(read.e.c-read.s.c+1>LIMITS.columns)throw new Error(sheet+': vượt giới hạn 100 cột. Hãy giữ các cột cần dùng trong một file riêng.');
  }
  const guide=input.book.Sheets[input.book.SheetNames.find(n=>label(n)==='huong dan') ?? ''];
  if (guide?.['!ref']) {
    const rows=XLSX.utils.sheet_to_json<unknown[]>(guide,{header:1,range:0,blankrows:false});
    const marker=rows.find(r=>r[0]==='Chế độ dữ liệu');
    input.foreignTemplate=Boolean(marker && (marker[1]!==regimeOf(context) || (marker[1]==='TT133' && marker[2] !== (context.balanceLayout ?? 'a'))));
  }
  try {input.automatic=readTT99Workbook(name,input.book,context);}
  catch(error) {input.autoError=error instanceof Error ? error.message : String(error);}
  return input;
}
const aliases:Record<string,string[]>={
  'Tài khoản':['so hieu tk','so hieu tai khoan','ma tai khoan','tk','so tai khoan'],
  'Tên tài khoản':['ten tk'], 'Ngày':['ngay hach toan','ngay ghi so','ngay thang ghi so'],
  'Tài khoản Nợ':['tk no','ma tk no'], 'Tài khoản Có':['tk co','ma tk co'],
  'Số tiền':['so tien vnd','so tien quy doi','so tien hach toan','thanh tien'],
  'Khách hàng':['ten khach hang','ma khach hang'],
};
export function suggestColumns(input:ImportBook, sheet:string, headerRow:number, role:TT99SourceRole) {
  const headers=sourceHeaders(input,sheet,headerRow).map(label), first=sheetBounds(input,sheet).firstColumn;
  const columns:Record<string,number>={},used=new Set<number>();
  for (const field of TT99_SHEETS[role].headers) {
    const names=[label(field),...(aliases[field]??[])];
    const matching=headers.flatMap((h,i)=>h && names.includes(h) ? [i+first] : []);
    if (matching.length===1 && !used.has(matching[0])) {columns[field]=matching[0];used.add(matching[0]);}
  }
  return columns;
}
export function initialImportOptions(input:ImportBook,sheet:string,context:ImportContext):ImportOptions {
  const bounds=sheetBounds(input,sheet);
  let role:TT99SourceRole=regimeOf(context)==='TT58' ? 'lines' : 'trial',headerRow=bounds.firstRow;
  // Only suggest known layouts. Unrecognized headers require the preparer's selection.
  for(let row=bounds.firstRow;row<=Math.min(bounds.lastRow,bounds.firstRow+99);row++) {
    const found=(Object.keys(TT99_SHEETS) as TT99SourceRole[]).find(key=>REQUIRED_FIELDS[key].every(field=>sourceHeaders(input,sheet,row).map(label).includes(label(field))));
    if(found) {role=found;headerRow=row;break;}
    if(row===Math.min(bounds.lastRow,bounds.firstRow+99)) {
      try {
        const rows=Array.from({length:Math.min(101,bounds.lastRow-bounds.firstRow+1)},(_,i)=>sourceHeaders(input,sheet,i+bounds.firstRow));
        const native=findMisaLayout(rows);
        if(native) {role=native.role;headerRow=bounds.firstRow+native.endHeader;}
      } catch { /* A mixed/ambiguous source remains manual. */ }
    }
  }
  return {sheet,enabled:false,role,headerRow,startRow:Math.min(headerRow+1,bounds.lastRow),endRow:bounds.lastRow,
    columns:suggestColumns(input,sheet,headerRow,role),defaults:{...(role==='journal'?{'Kỳ':'from-date'}:{})},excludedRows:[],
    numberFormat:'plain',dateFormat:'iso',unit:'',blankZero:false};
}

export function normalizeImportMoney(value:unknown, format:ImportOptions['numberFormat'], unit:ImportOptions['unit'], blankZero=false):string {
  if(empty(value)) {if(blankZero) return '0';throw new Error('Ô tiền trống. Nhập số 0 ở nguồn hoặc xác nhận quy ước ô trống bằng 0.');}
  if(!['1','1000','1000000'].includes(unit)) throw new Error('Chọn đơn vị số tiền.');
  let raw=String(value).trim();
  if(typeof value==='string') {
    const pattern=format==='vi' ? /^[+-]?(?:\d+|\d{1,3}(?:\.\d{3})+)(?:,\d+)?$/
      : format==='en' ? /^[+-]?(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?$/ : /^[+-]?\d+(?:\.\d+)?$/;
    if(!pattern.test(raw)) throw new Error('Số tiền không khớp định dạng đã chọn: '+raw.slice(0,60));
    if(format==='vi') raw=raw.replaceAll('.','').replace(',','.');
    if(format==='en') raw=raw.replaceAll(',','');
  }
  return plainAmount(parseFixed(raw,6)*BigInt(unit));
}
function normalizeDate(value:unknown, format:ImportOptions['dateFormat']) {
  let converted:unknown;
  if(value instanceof Date) converted=convertSchemaCell(value,'date');
  else {
    let raw=String(value??'').trim();
    if(format==='mdy' && !/^\d{4}-/.test(raw)) {
      const parts=/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(raw);
      if(parts) raw=parts[3]+'-'+parts[1].padStart(2,'0')+'-'+parts[2].padStart(2,'0');
    }
    converted=convertSchemaCell(raw,/^\d{4}-/.test(raw)||format!=='dmy'?'date':'date-vi');
  }
  if(typeof converted!=='string') throw new Error('Ngày không khớp định dạng đã chọn.');
  return converted.slice(0,10);
}

/** Validate all selected rows before allowing an atomic import. No partial success. */
export function checkMappedImport(input:ImportBook, configs:ImportOptions[], context:ImportContext):ImportCheck {
  const result:ImportCheck={sources:{},nativeRoles:[],errors:[],errorCount:0,warnings:[],rows:0};
  const error=(text:string)=>{result.errorCount++;if(result.errors.length<60)result.errors.push(text);};
  let totalCells=0;
  const selected=configs.filter(c=>c.enabled),seen=new Set<string>();
  if(!selected.length) error('Chọn ít nhất một sheet để nhập.');
  for(const config of selected) {
    try {
      if(!Object.hasOwn(TT99_SHEETS,config.role)) throw new Error('Loại sổ không hợp lệ.');
      if(!['plain','vi','en'].includes(config.numberFormat)||!['iso','dmy','mdy'].includes(config.dateFormat)) throw new Error('Định dạng số/ngày không hợp lệ.');
      const bounds=sheetBounds(input,config.sheet),ws=input.book.Sheets[config.sheet];
      const full=XLSX.utils.decode_range(ws['!fullref']??ws['!ref']!);
      const fullBounds={firstRow:full.s.r+1,firstColumn:full.s.c+1,lastRow:full.e.r+1,lastColumn:full.e.c+1};
      resolveLayout(fullBounds,bounds,{headerRow:config.headerRow,firstColumn:bounds.firstColumn,lastColumn:bounds.lastColumn,lastRow:config.endRow});
      if(!Number.isSafeInteger(config.startRow)||config.startRow<=config.headerRow||config.startRow>config.endRow) throw new Error('Dòng bắt đầu dữ liệu phải sau tiêu đề và không vượt dòng cuối.');
      if(!Number.isSafeInteger(config.endRow)) throw new Error('Dòng cuối không hợp lệ.');
      totalCells+=(config.endRow-config.headerRow+1)*(bounds.lastColumn-bounds.firstColumn+1);
      if(totalCells>LIMITS.cells) throw new Error('Vùng nhập vượt 1 triệu ô.');
      if(seen.has(config.role)) throw new Error('Chọn một sheet cho mỗi loại sổ; hãy gộp các sheet cùng loại trước khi nhập.');
      seen.add(config.role);
      if(regimeOf(context)==='TT58'&&config.role!=='lines') throw new Error('TT58 hiện nhận bảng Chỉ tiêu bổ sung.');
      const validFields=new Set<string>(TT99_SHEETS[config.role].headers),used=new Set<number>();
      for(const [field,column] of Object.entries(config.columns)) {
        if(!validFields.has(field)||!Number.isSafeInteger(column)||column<bounds.firstColumn||column>bounds.lastColumn||used.has(column)) throw new Error('Ghép cột không hợp lệ hoặc dùng một cột nguồn cho nhiều trường.');
        used.add(column);
      }
      for(const field of REQUIRED_FIELDS[config.role]) {
        if(config.columns[field]===undefined && !(DEFAULT_FIELDS.has(field)&&config.defaults[field]?.trim())) throw new Error('Cần ghép cột '+field+'.');
      }
      if(!config.unit) throw new Error('Chọn đơn vị số tiền.');
      if(input.foreignTemplate && (config.role==='lines'||['Mã B01','Mã B02','Mã B03'].some(f=>config.columns[f]!==undefined))) throw new Error('Không dùng mã chỉ tiêu của mẫu thuộc thông tư/mẫu B01 khác. Chỉ nhập sổ gốc hoặc chọn đúng chế độ.');
      if(config.excludedRows.some(row=>!Number.isSafeInteger(row)||row<config.startRow||row>config.endRow)) throw new Error('Dòng bỏ qua nằm ngoài vùng dữ liệu.');
      const excluded=new Set(config.excludedRows);
      Object.assign(result.sources,{[config.role]:[]});
      for(let row=config.startRow;row<=config.endRow;row++) {
        if(excluded.has(row)) continue;
        if(Array.from({length:bounds.lastColumn-bounds.firstColumn+1},(_,i)=>rawCell(input,config.sheet,row,i+bounds.firstColumn)).every(c=>!c || (empty(c.v)&&c.f===undefined&&c.F===undefined&&c.t!=='e'))) continue;
        const ref=input.name+' · '+config.sheet+'!'+row;
        try {
          const read=(field:string,optional=false):string=>{
            const column=config.columns[field];
            let value:unknown=column===undefined ? (DEFAULT_FIELDS.has(field)?config.defaults[field]:'') : valueCell(input,config.sheet,row,column);
            if(field==='Kỳ' && column===undefined && value==='from-date') value=getPeriod(read('Ngày'),context);
            if(moneyFields.has(field)) return normalizeImportMoney(value,config.numberFormat,config.unit,config.blankZero);
            if(field==='Ngày'&&!empty(value)) return normalizeDate(value,config.dateFormat);
            const text=cellText(value).trim();
            if(!optional&&!text) throw new Error('Thiếu '+field+(column===undefined?'':' ('+XLSX.utils.encode_cell({r:row-1,c:column-1})+')')+'.');
            if(text.length>LIMITS.textLength) throw new Error(field+' vượt giới hạn độ dài.');
            return text;
          };
          appendTT99SourceRow(result.sources,config.role,read,ref+' · đơn vị nguồn '+config.unit+' VND');
          result.rows++;
        } catch(e) {error(ref+' — '+(e instanceof Error?e.message:String(e)));}
      }
      if(!result.sources[config.role]?.length) error(config.sheet+': không có dòng hợp lệ để nhập.');
      if(excluded.size) result.warnings.push(config.sheet+': đã bỏ qua '+excluded.size+' dòng theo lựa chọn của bạn.');
    } catch(e) {error(config.sheet+' — '+(e instanceof Error?e.message:String(e)));}
  }
  if(result.sources.journal?.length)result.nativeRoles=['journal'];
  return inspectImportSources(result,context);
}

export function inspectImportSources(result:ImportCheck,context:ImportContext):ImportCheck {
  const fail=(message:string)=>{result.errorCount++;if(result.errors.length<60)result.errors.push(message);};
  const warn=(message:string)=>{if(result.warnings.length<40)result.warnings.push(message);};
  if(!convertSchemaCell(context.start,'date')||!convertSchemaCell(context.end,'date')||context.start>context.end)fail('Kỳ báo cáo chưa hợp lệ. Chọn lại ngày bắt đầu/kết thúc trước khi nhập.');
  if(regimeOf(context)==='TT58'&&(['trial','journal','receivables'] as const).some(role=>result.sources[role]?.length))fail('TT58 hiện nhận bảng Chỉ tiêu bổ sung; chưa hỗ trợ tính trực tiếp từ sổ kế toán.');
  if(result.sources.trial) {
    try {
      for(const row of result.sources.trial) {
        if(!accountPattern.test(row.account)) fail(row.source+' — Tài khoản không hợp lệ: '+row.account);
        for(const field of ['openingDebit','openingCredit','debit','credit','closingDebit','closingCredit'] as const) if(parseFixed(row[field],6)<0n) fail(row.source+' — Số Nợ/Có phải không âm.');
        if(parseFixed(row.openingDebit,6)-parseFixed(row.openingCredit,6)+parseFixed(row.debit,6)-parseFixed(row.credit,6)!==parseFixed(row.closingDebit,6)-parseFixed(row.closingCredit,6)) warn(row.source+' — Diễn biến số dư TK '+row.account+' chưa khớp.');
      }
      if(!result.sources.trial.some(row=>row.b01)) {
        const before=result.sources.trial.length;result.sources.trial=leafBalances(result.sources.trial);
        if(result.sources.trial.length<before) warn('Đã loại '+(before-result.sources.trial.length)+' dòng tài khoản tổng sau khi đối chiếu đủ tài khoản con.');
      } else if(new Set(result.sources.trial.map(r=>r.account)).size!==result.sources.trial.length) fail('Bảng cân đối có tài khoản trùng.');
      for(const [debit,credit,title] of [['openingDebit','openingCredit','đầu kỳ'],['debit','credit','phát sinh'],['closingDebit','closingCredit','cuối kỳ']] as const) {
        const delta=result.sources.trial.reduce((s,r)=>s+parseFixed(r[debit],6)-parseFixed(r[credit],6),0n);
        if(delta) warn('Cân đối '+title+' lệch Nợ − Có: '+plainAmount(delta)+' VND.');
      }
      if(regimeOf(context)==='TT133'&&context.taxSubmission!==false&&result.sources.trial.some(r=>!r.accountName)) warn('Bổ sung tên tài khoản để lập F01-DNN.');
    } catch(e) {fail(e instanceof Error?e.message:String(e));}
  }
  for(const row of result.sources.journal??[]) {
    if(!accountPattern.test(row.debitAccount)||!accountPattern.test(row.creditAccount)||parseFixed(row.amount,6)<0n) fail(row.source+' — Kiểm tra tài khoản Nợ/Có và số tiền không âm.');
    try {if(getPeriod(row.date,context)!==row.period) fail(row.source+' — Ngày và cột Kỳ không khớp.');}catch(e){fail(row.source+' — '+(e instanceof Error?e.message:String(e)));}
  }
  for(const row of result.sources.receivables??[]) if(parseFixed(row.debit,6)<0n||parseFixed(row.credit,6)<0n) fail(row.source+' — Số dư Nợ/Có công nợ phải không âm.');
  for(const row of result.sources.lines??[]) if(!activeForms(context).includes(row.form)) fail(row.source+' — Biểu '+row.form+' không thuộc bộ báo cáo đang chọn.');
  result.rows=Object.values(result.sources).reduce((sum,rows)=>sum+rows.length,0);
  return result;
}
