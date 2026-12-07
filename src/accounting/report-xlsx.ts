import { utils } from 'xlsx';
import { readSheetRows,readSourceWorkbook } from '../workbook-input.ts';
import { amount } from './core.ts';
import type { Form,FormData,Observation,Period,ReportData } from './core.ts';
import { checkReportXlsx } from './xlsx-guard.ts';

export const XLSX_REPORT_METADATA_SHEETS = ['Kiểm tra','Nguồn số liệu'] as const;
const key=(v:unknown)=>typeof v==='string' ? v.normalize('NFC').trim().replace(/\s+/g,' ').toLocaleLowerCase('vi') : '';
type WorksheetForm = Pick<Form,'id'|'indicators'>;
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
    const form=known.get(id);
    if(!form) throw new Error('Sheet '+id+': không thuộc bộ biểu mẫu đã chọn.');
    const ws=book.Sheets[id],range=utils.decode_range(ws['!fullref']||ws['!ref']||'A1');
    if(range.s.r!==0||range.s.c!==0||range.e.r>500||range.e.c>8)
      throw new Error('Sheet '+id+': mẫu phải bắt đầu tại A1, tối đa 501 dòng và 9 cột.');
    const grid=readSheetRows(ws,id,range,true);
    const wanted=headers(id);
    const header=grid.slice(0,30).findIndex(row=>['mã','mã số'].includes(key(row[0]))&&
      ['chỉ tiêu','tên chỉ tiêu'].includes(key(row[1])) && wanted.every((h,i)=>key(row[i+2])===h));
    if(header<0) throw new Error('Sheet '+id+': cần các cột Mã, Chỉ tiêu và đúng hai cột kỳ theo mẫu KySheet.');
    if(!grid.slice(0,header).some(row=>key(row[0])==='đơn vị tính'&&key(row[1])==='vnd'))
      throw new Error('Sheet '+id+': phải ghi rõ Đơn vị tính | VND trước tiêu đề.');
    const seen=new Set<string>();
    const indicators=new Map(form.indicators.map(d=>[d.code,d]));
    const current:Record<string,Observation>=Object.create(null),comparison:Record<string,Observation>=Object.create(null);
    const periods:readonly [Period,Record<string,Observation>][]=[['current',current],['comparison',comparison]];
    for(let i=header+1;i<grid.length;i++){
      const row=grid[i];
      if(row.every(c=>c==null||c==='')) continue;
      const cell=(c:number)=>id+'!'+utils.encode_cell({r:i,c});
      const code=typeof row[0]==='string'?row[0].trim():'';
      if(!indicators.has(code)||seen.has(code)) throw new Error(cell(0)+': mã chỉ tiêu không hợp lệ hoặc bị trùng, giữ số 0 ở đầu mã.');
      if(key(row[1])!==key(indicators.get(code)!.label))
        throw new Error(cell(1)+': tên chỉ tiêu không khớp mẫu KySheet.');
      if(row.slice(4).some(c=>c!=null&&c!=='')) throw new Error(cell(4)+': không hỗ trợ cột dữ liệu ngoài mẫu.');
      seen.add(code);
      for(const [j,[,out]] of periods.entries()){
        const raw=row[j+2],evidence={sourceId:name,location:cell(j+2)};
        if(raw==null||raw===''){out[code]={status:'missing'};continue;}
        if(typeof raw!=='string'&&typeof raw!=='number') throw new Error(cell(j+2)+': cần số, không nhận ngày giờ hoặc dữ liệu logic.');
        const value=String(raw).trim();
        if(value==='KPH'||value==='KAD') out[code]={status:value==='KPH'?'no-activity':'not-applicable',evidence};
        else {
          const signed=/^\(([^()+-]+)\)$/.exec(value);
          const observation={status:'value',text:signed?'-'+signed[1]:value,evidence} as const;
          try{amount(observation);}catch(e){throw new Error(cell(j+2)+': '+(e instanceof Error?e.message:'Số không hợp lệ.'));}
          out[code]=observation;
        }
      }
    }
    report[id]={current,comparison};
  }
  if(!Object.keys(report).length) throw new Error('Không tìm thấy sheet BCTC khớp bộ mẫu đã chọn.');
  return report;
}
