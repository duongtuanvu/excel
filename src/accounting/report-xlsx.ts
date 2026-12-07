import { utils } from 'xlsx';
import { readSheetRows,readSourceWorkbook } from '../workbook-input.ts';
import { amount } from './core.ts';
import type { Form,FormData,Observation,Period,ReportData } from './core.ts';
import { matchesPrintedIndicator } from './report-xlsx-label.ts';
import { checkReportXlsx } from './xlsx-guard.ts';

export const XLSX_REPORT_METADATA_SHEETS = ['Kiểm tra','Nguồn số liệu'] as const;
const key=(v:unknown)=>typeof v==='string' ? v.normalize('NFC').trim().replace(/\s+/g,' ').toLocaleLowerCase('vi') : '';
const currencies=new Set(['vnd','vnđ','đồng việt nam']);
const headerKey=(v:unknown)=>key(v).replace(/\s*\(\d{1,2}\)$/,'');
const formColumns = [
  {code:0,label:1,amounts:[2,3],note:-1,official:false},
  {code:1,label:0,amounts:[3,4],note:2,official:true},
] as const;

function rowLayout(row:unknown[],wanted:string[],officialAllowed:boolean){
  return formColumns.find(layout=>(!layout.official||officialAllowed)&&
    ['mã','mã số'].includes(headerKey(row[layout.code])) &&
    ['chỉ tiêu','tên chỉ tiêu','tài sản','nguồn vốn'].includes(headerKey(row[layout.label])) &&
    (layout.note<0||headerKey(row[layout.note])==='thuyết minh') &&
    wanted.every((h,i)=>headerKey(row[layout.amounts[i]])===h));
}
function statedUnits(row:unknown[]):string[] {
  return row.flatMap((raw,i)=>{
    const title=key(raw);
    if(title==='đơn vị tính') return [key(row[i+1])];
    const found=/^đơn vị tính\s*:\s*(.*)$/.exec(title);
    return found?[found[1]||key(row[i+1])]:[];
  });
}
function printedForm(raw:unknown):string|undefined {
  const match=/^mẫu số\s*:?\s*([bf]\s*\d{2}\s*[ab]?\s*[-‐‑–—]\s*[a-z]+)(?=\s*(?:$|[·(]))/.exec(key(raw));
  if(!match) return;
  return match[1].replace(/\s+/g,'').replace(/[‐‑–—]/g,'-')
    .replace(/^([bf]\d{2}[ab]?)-([a-z]+)$/,(_,code:string,suffix:string)=>code[0].toUpperCase()+code.slice(1)+'-'+suffix.toUpperCase());
}
const cashSections=new Set([
  'i. lưu chuyển tiền từ hoạt động kinh doanh',
  'ii. lưu chuyển tiền từ hoạt động đầu tư',
  'iii. lưu chuyển tiền từ hoạt động tài chính',
]);
function printedSection(id:string,label:unknown):boolean {
  const normalized=key(label);
  return id.startsWith('B01')?(normalized==='tài sản'||normalized==='nguồn vốn'):
    id.startsWith('B03')&&cashSections.has(normalized);
}
function cashMethod(raw:unknown):string|undefined {
  return /^(?:\()?\s*(?:theo\s+)?phương pháp (trực tiếp|gián tiếp)(?=\s*(?:$|[()*]))/.exec(key(raw))?.[1];
}
type WorksheetForm = Pick<Form,'id'|'title'|'indicators'>;
const headers = (id:string) => id.startsWith('B09') ? ['cuối năm / năm nay','đầu năm / năm trước']
  : id.startsWith('B01') ? ['số cuối năm','số đầu năm'] : ['năm nay','năm trước'];
export async function readFinancialReportXlsx(name:string,bytes:ArrayBuffer,forms:readonly WorksheetForm[]):Promise<ReportData> {
  if(!/\.xlsx$/i.test(name)) throw new Error('Chỉ đọc .xlsx cho mẫu Kiểm tra BCTC KySheet.');
  await checkReportXlsx(bytes);
  const book=readSourceWorkbook(name,bytes);
  if(book.bookType!=='xlsx') throw new Error('Định dạng bên trong không phải workbook XLSX.');
  const known=new Map(forms.map(form=>[form.id,form]));
  const report:Record<string,FormData>=Object.create(null);
  for(const id of book.SheetNames){
    if(XLSX_REPORT_METADATA_SHEETS.some(x=>x===id)) continue;
    const ws=book.Sheets[id],range=utils.decode_range(ws['!fullref']||ws['!ref']||'A1');
    if(range.s.r!==0||range.s.c!==0||range.e.r>500||range.e.c>8)
      throw new Error('Sheet '+id+': mẫu phải bắt đầu tại A1, tối đa 501 dòng và 9 cột.');
    const grid=readSheetRows(ws,id,range,true);
    const preview=grid.slice(0,30);
    const firstTable=preview.findIndex(row=>forms.some(f=>rowLayout(row,headers(f.id),!f.id.startsWith('B09'))));
    const declared=[...new Set(preview.slice(0,firstTable<0?preview.length:firstTable).flatMap(row=>row.map(printedForm).filter(Boolean)))];
    if(declared.length>1 || (known.has(id)&&declared.length===1&&declared[0]!==id))
      throw new Error('Sheet '+id+': mã mẫu số in trên sheet mâu thuẫn với nhau hoặc với tên sheet.');
    const form=known.get(id)??(declared.length===1&&declared[0]?known.get(declared[0]):undefined);
    if(!form) throw new Error('Sheet '+id+': không thuộc bộ biểu mẫu đã chọn.');
    if(Object.hasOwn(report,form.id)) throw new Error('Sheet '+id+': trùng mẫu '+form.id+' với sheet đã nhập.');
    const wanted=headers(form.id);
    const layouts=preview.map(row=>rowLayout(row,wanted,!form.id.startsWith('B09')));
    const header=layouts.findIndex(Boolean), layout=layouts[header];
    if(!layout) throw new Error('Sheet '+id+': cần các cột Mã, Chỉ tiêu và đúng hai cột kỳ theo mẫu KySheet hoặc bố cục biểu mẫu có cột Thuyết minh.');
    const preamble=grid.slice(0,header);
    if(form.id.startsWith('B03')) {
      const methods=[...new Set(preamble.flatMap(row=>row.map(cashMethod).filter(Boolean)))];
      const selected=/\((trực tiếp|gián tiếp)\)/.exec(key(form.title))?.[1];
      if(methods.length>1||(methods.length===1&&selected&&methods[0]!==selected))
        throw new Error('Sheet '+id+': phương pháp lưu chuyển tiền in trên tệp không khớp phương pháp đã chọn.');
    }
    const units=preamble.flatMap(statedUnits);
    if(!units.length||units.some(unit=>!currencies.has(unit)))
      throw new Error('Sheet '+id+': phải ghi rõ Đơn vị tính | VND trước tiêu đề.');
    const seen=new Set<string>();
    const indicators=new Map(form.indicators.map(d=>[d.code,d]));
    const current:Record<string,Observation>=Object.create(null),comparison:Record<string,Observation>=Object.create(null);
    const periods:readonly [Period,Record<string,Observation>][]=[['current',current],['comparison',comparison]];
    for(let i=header+1;i<grid.length;i++){
      const row=grid[i];
      if(row.every(c=>c==null||c==='')) continue;
      if(layout.official&&printedSection(form.id,row[layout.label])){
        if(row.every((value,column)=>column===layout.label||value==null||value==='')) continue;
        const cell=utils.encode_cell({r:i,c:row.findIndex((value,column)=>column!==layout.label&&value!=null&&value!=='')});
        throw new Error(id+'!'+cell+': dòng tiêu đề nhóm có dữ liệu ngoài nhãn, không tự bỏ qua.');
      }
      // Only a matching numbered legend immediately below the known printed header.
      if(layout.official && i===header+1 && [1,2,3,4,5].every((v,c)=>String(row[c]??'').trim()===String(v))
        && row.slice(5).every(c=>c==null||c==='')) continue;
      const cell=(c:number)=>id+'!'+utils.encode_cell({r:i,c});
      const rawCode=row[layout.code];
      const displayed=layout.official&&typeof rawCode==='number'&&Number.isSafeInteger(rawCode)
        ? ws['!data']?.[i]?.[layout.code]?.w : undefined;
      const code=typeof rawCode==='string'?rawCode.trim() : typeof displayed==='string'&&/^\d+$/.test(displayed)&&Number(displayed)===rawCode?displayed:'';
      if(!indicators.has(code)||seen.has(code)) throw new Error(cell(layout.code)+': mã chỉ tiêu không hợp lệ hoặc bị trùng, giữ số 0 ở đầu mã.');
      const definition=indicators.get(code)!;
      if(layout.official?!matchesPrintedIndicator(row[layout.label],definition):key(row[layout.label])!==key(definition.label))
        throw new Error(cell(layout.label)+': tên chỉ tiêu hoặc công thức in kèm không khớp mẫu KySheet.');
      const limit=Math.max(...layout.amounts)+1;
      if(row.slice(limit).some(c=>c!=null&&c!=='')) throw new Error(cell(limit)+': không hỗ trợ cột dữ liệu ngoài mẫu.');
      seen.add(code);
      for(const [j,[,out]] of periods.entries()){
        const col=layout.amounts[j],raw=row[col],evidence={sourceId:name,location:cell(col)};
        if(raw==null||raw===''){out[code]={status:'missing'};continue;}
        if(definition.currentOnly&&j===1) throw new Error(cell(col)+': mã '+code+' chỉ nhận phát sinh ở cột kỳ hiện tại.');
        if(typeof raw!=='string'&&typeof raw!=='number') throw new Error(cell(col)+': cần số, không nhận ngày giờ hoặc dữ liệu logic.');
        const value=String(raw).trim();
        if(value==='KPH'||value==='KAD') out[code]={status:value==='KPH'?'no-activity':'not-applicable',evidence};
        else {
          const signed=/^\(([^()+-]+)\)$/.exec(value);
          const observation={status:'value',text:signed?'-'+signed[1]:value,evidence} as const;
          try{amount(observation);}catch(e){throw new Error(cell(col)+': '+(e instanceof Error?e.message:'Số không hợp lệ.'));}
          out[code]=observation;
        }
      }
    }
    report[form.id]={current,comparison};
  }
  if(!Object.keys(report).length) throw new Error('Không tìm thấy sheet BCTC khớp bộ mẫu đã chọn.');
  return report;
}
