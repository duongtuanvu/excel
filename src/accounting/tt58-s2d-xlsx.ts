import { utils } from 'xlsx';
import { readSheetRows,readSourceWorkbook } from '../workbook-input.ts';
import { amount,exactTotal,hasValue,missing,moneyText } from './core.ts';
import type { Amount,Period,Term } from './core.ts';
import type { TT58BookSelection } from './tt58-ledger-bridge.ts';
import { checkReportXlsx } from './xlsx-guard.ts';

const norm=(value:unknown)=>typeof value==='string'?value.normalize('NFC').trim().replace(/\s+/g,' ').toLocaleLowerCase('vi'):'';
const blank=(value:unknown)=>value==null||(typeof value==='string'&&!value.trim());
const acceptableUnits=new Set(['vnd','vnđ','đồng','đồng việt nam']);
const necessary=[
  ['tiền mặt tồn đầu kỳ','tổng tiền thu vào trong kỳ','tổng tiền chi ra trong kỳ','tiền mặt tồn cuối kỳ'],
  ['tiền gửi tồn đầu kỳ','tổng tiền gửi vào trong kỳ','tổng tiền rút ra trong kỳ','tiền gửi tồn cuối kỳ'],
] as const;
const endLabels=[necessary[0][3],necessary[1][3]] as const;
const startLabels=[necessary[0][0],necessary[1][0]] as const;
type Summary = {value:Amount;row:number};

/** Only the printed TT58 S2d cash-book summary, not a general ledger/XLSX importer. */
export async function readTT58CashBookXlsx(name:string,bytes:ArrayBuffer,expectedYear?:number):Promise<TT58BookSelection[]> {
  if(!/\.xlsx$/i.test(name)) throw new Error('Sổ S2d cần định dạng .xlsx.');
  await checkReportXlsx(bytes);
  const book=readSourceWorkbook(name,bytes,{preserveVisibility:true});
  if(book.bookType!=='xlsx'||book.SheetNames.length!==1) throw new Error('S2d: cần đúng một sheet tổng hợp tiền, không nhận nhiều sheet hoặc mẫu khác.');
  const sheet=book.SheetNames[0],ws=book.Sheets[sheet];
  if(ws['!rows']?.some(row=>row?.hidden)||ws['!cols']?.some(col=>col?.hidden)||book.Workbook?.Sheets?.[0]?.Hidden)
    throw new Error('S2d: hiện hàng, cột và sheet bị ẩn trước khi đọc.');
  const range=utils.decode_range(ws['!fullref']||ws['!ref']||'A1');
  if(range.s.r!==0||range.s.c!==0||range.e.r>2000||range.e.c!==4)
    throw new Error('S2d: vùng dữ liệu phải bắt đầu A1, có đúng 5 cột (A–E), tối đa 2.001 dòng.');
  const rows=readSheetRows(ws,sheet,range,true);
  const address=(r:number,c:number)=>sheet+'!'+utils.encode_cell({r,c});
  const header=rows.findIndex((row,i)=>i<30&&norm(row[2])==='diễn giải'&&norm(row[3])==='thu/gửi vào'&&norm(row[4])==='chi/rút ra');
  if(header<0) throw new Error('S2d: không thấy cột C Diễn giải, D Thu/Gửi vào, E Chi/Rút ra đúng mẫu.');
  const pre=rows.slice(0,header);
  const version=/\b58\s*\/\s*2026\s*\/\s*tt[-‐‑–—]btc\b/;
  const declaration=pre.flat().map(norm);
  if(!declaration.some(cell=>/^mẫu số\s*:?\s*s2d\s*[-‐‑–—]\s*dnsn$/.test(cell))||
    !declaration.includes('sổ chi tiết tiền')||!declaration.some(cell=>version.test(cell))||
    declaration.some(cell=>/\b\d+\s*\/\s*\d{4}\s*\/\s*tt[-‐‑–—]btc\b/.test(cell)&&!version.test(cell)))
    throw new Error('S2d: cần ghi rõ Mẫu số S2d-DNSN, tên sổ và Thông tư 58/2026/TT-BTC.');
  const units=pre.flatMap(row=>row.flatMap((cell,i)=>{
    const match=/^đơn vị tính\s*:\s*(.*)$/.exec(norm(cell));
    return match?[match[1]||norm(row[i+1])]:[];
  }));
  if(!units.length||units.some(unit=>!acceptableUnits.has(unit))) throw new Error('S2d: cần Đơn vị tính bằng VND, không tự quy đổi.');
  const years=pre.flatMap(row=>row.flatMap((cell,i)=>{
    const match=/^năm\s*:\s*(.*)$/.exec(norm(cell));
    return match?[match[1]||String(row[i+1]??'').trim()]:[];
  }));
  if(years.length!==1||!/^\d{4}$/.test(years[0])||(expectedYear!==undefined&&Number(years[0])!==expectedYear))
    throw new Error('S2d: cần một năm trên sổ, khớp năm kết thúc kỳ khi lập báo cáo.');
  const moneyCell=(raw:unknown,i:number,col:number):Extract<Amount,{units:bigint}>=>{
    const evidence={sourceId:name,location:address(i,col)};
    if(typeof raw!=='string'&&typeof raw!=='number') throw new Error(evidence.location+': giá trị tiền không hợp lệ.');
    let value:Amount;
    try { value=amount({status:'value',text:String(raw).trim(),evidence}); }
    catch(e) { throw new Error(evidence.location+': '+(e instanceof Error?e.message:'Giá trị tiền không hợp lệ.')); }
    if(!hasValue(value)||value.units<0n) throw new Error(evidence.location+': số dư/phát sinh phải là trị số không âm.');
    return value;
  };
  const known=new Set<string>(necessary.flat());
  const summary=new Map<string,Summary>();
  for(let i=header+1;i<rows.length;i++){
    const row=rows[i],label=norm(row[2]);
    if(!known.has(label)) continue;
    if(summary.has(label)||!blank(row[0])||!blank(row[1]))
      throw new Error(address(i,2)+': dòng tổng S2d lặp hoặc kèm mã chứng từ; không tự gộp nhiều quỹ/tài khoản.');
    const isCredit=label===necessary[0][2]||label===necessary[1][2];
    const isDebit=label===necessary[0][1]||label===necessary[1][1];
    const col=isCredit?4:isDebit?3:blank(row[3])?4:3;
    if(blank(row[col])||!blank(row[col===3?4:3]))
      throw new Error(address(i,col)+': cần đúng một số tiền ở cột phù hợp; nhập 0 khi đã kiểm tra không phát sinh.');
    summary.set(label,{value:moneyCell(row[col],i,col),row:i});
  }
  for(const [opening,inflow,outflow,closing] of necessary) {
    const labels=[opening,inflow,outflow,closing];
    const entries=labels.map(label=>summary.get(label));
    if(entries.some(value=>!value)) throw new Error('S2d: thiếu dòng “'+labels[entries.findIndex(value=>!value)]+'”; không lấy ô trống làm 0.');
    if(entries.some((entry,i)=>i>0&&entry!.row<=entries[i-1]!.row))
      throw new Error('S2d: thứ tự dòng số dư và phát sinh không đúng mẫu.');
    const net=exactTotal([{code:opening,sign:1},{code:inflow,sign:1},{code:outflow,sign:-1}],key=>summary.get(key)?.value??missing);
    const printed=summary.get(closing)!.value;
    if(!hasValue(net)||!hasValue(printed)||net.units!==printed.units)
      throw new Error((printed.evidence[0]?.location??sheet)+': cuối kỳ không bằng đầu kỳ + thu/gửi − chi/rút; không tự sửa số.');
  }
  if(summary.get(endLabels[0])!.row>=summary.get(startLabels[1])!.row)
    throw new Error('S2d: nhóm tiền mặt và tiền gửi bị trộn.');
  // A summary-only transcription is supported. Once transaction rows are
  // present for a block, require that they support both published subtotals.
  const usedRows=new Set([...summary.values()].map(entry=>entry.row));
  const details=necessary.map(group=>({
    opening:summary.get(group[0])!.row,inflow:summary.get(group[1])!,outflow:summary.get(group[2])!,
    receipts:[] as ReturnType<typeof moneyCell>[],payments:[] as ReturnType<typeof moneyCell>[],
  }));
  for(let i=header+1;i<rows.length;i++){
    if(usedRows.has(i)) continue;
    const row=rows[i];
    if(i===header+1&&['a','b','c','1','2'].every((token,col)=>String(row[col]??'').trim().toLowerCase()===token)) continue;
    const debit=!blank(row[3]),credit=!blank(row[4]);
    if(!debit&&!credit) continue;
    const block=details.find(group=>i>group.opening&&i<group.inflow.row);
    if(!block||blank(row[0])||blank(row[1])||blank(row[2]))
      throw new Error(address(i,debit?3:4)+': dòng phát sinh có số tiền nhưng thiếu chứng từ/diễn giải hoặc nằm ngoài nhóm S2d.');
    if(debit) block.receipts.push(moneyCell(row[3],i,3));
    if(credit) block.payments.push(moneyCell(row[4],i,4));
  }
  for(const {receipts,payments,inflow,outflow} of details) {
    if(!receipts.length&&!payments.length) continue;
    for(const [cells,record] of [[receipts,inflow],[payments,outflow]] as const) {
      const sum=exactTotal(cells.map((_,i)=>({code:String(i),sign:1})),key=>cells[Number(key)]);
      if(!hasValue(sum)||!hasValue(record.value)||sum.units!==record.value.units)
        throw new Error((record.value.evidence[0]?.location??sheet)+': phát sinh chi tiết không khớp dòng tổng trên sổ.');
    }
  }
  const toSelection=(period:Period,labels:readonly string[]):TT58BookSelection=>{
    const terms:Term[]=labels.map(code=>({code,sign:1}));
    const net=exactTotal(terms,key=>summary.get(key)?.value??missing);
    if(!hasValue(net)||!net.evidence[0]) throw new Error('S2d: thiếu căn cứ cho mã 110.');
    return {code:'110',period,observation:{status:'value',text:moneyText(net.units),
      evidence:net.evidence[0],supporting:net.evidence.slice(1)}};
  };
  return [toSelection('current',endLabels),toSelection('comparison',startLabels)];
}
