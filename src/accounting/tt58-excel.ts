import { F01_COLUMNS } from './tt133-f01.ts';
import * as XLSX from 'xlsx';
import { losslessNumericCell } from '../import-number.ts';
import { hasValue, moneyText } from './core.ts';
import type { Form } from './core.ts';
import type { TT58Snapshot } from './snapshot.ts';
import { draftSnapshotForms } from './snapshot.ts';
import { REGIMES } from './regimes.ts';

export function exportAccountingDraft(snapshot: TT58Snapshot): ArrayBuffer {
  const forms = draftSnapshotForms(snapshot);
  const book = XLSX.utils.book_new();
  const m = snapshot.payload.metadata;
  for (const form of forms) {
    const end = form.id.startsWith('B09') ? 'Cuối năm / Năm nay' : form.id.startsWith('B01') ? 'Số cuối năm' : 'Năm nay';
    const prior = form.id.startsWith('B09') ? 'Đầu năm / Năm trước' : form.id.startsWith('B01') ? 'Số đầu năm' : 'Năm trước';
    const rows: (string | number | null)[][] = [
      ['BẢN NHÁP — CHƯA ĐỐI CHIẾU SỔ'], ['Đơn vị',m.company], ['Địa chỉ',m.address],
      [form.id + ' · ' + REGIMES[snapshot.payload.regime].document], [form.title], ['Kỳ',m.start,m.end], ['Đơn vị tính',m.unit],
      ['Mã','Chỉ tiêu',end,prior],
    ];
    for (const def of form.indicators) {
      const values = snapshot.calculation.rows.filter(row => row.form === form.id && row.code === def.code);
      rows.push([def.code,def.label,...values.map(row => hasValue(row.value) ? losslessNumericCell(moneyText(row.value.units)) : null)]);
    }
    const ws = XLSX.utils.aoa_to_sheet(rows);
    ws['!cols'] = [{wch:14},{wch:53},{wch:27},{wch:27}];
    XLSX.utils.book_append_sheet(book,ws,form.id);
  }
  const f01=snapshot.f01;
  if(f01) {
    const cells=(values:readonly import('./core.ts').Amount[]|undefined)=>F01_COLUMNS.map((_,i)=>{
      const value=values?.[i];
      return value&&hasValue(value) ? losslessNumericCell(moneyText(value.units)) : null;
    });
    const rows=[
      ['BẢN NHÁP — KHÔNG DÙNG ĐỂ NỘP'],['Đơn vị',m.company],['Địa chỉ',m.address],
      ['F01-DNN · Bảng cân đối tài khoản'],['Kỳ',m.start,m.end],['Đơn vị tính',m.unit],
      ['Mã tài khoản','Tên tài khoản',...F01_COLUMNS],
      ...f01.rows.map(row=>[row.code,row.name,...cells(row.entries)]),
      ['','Tổng cộng',...cells(f01.computed)],
      ['Người lập biểu','Kế toán trưởng','Người đại diện theo pháp luật'],
    ];
    const sheet=XLSX.utils.aoa_to_sheet(rows);
    sheet['!cols']=[{wch:15},{wch:37},...F01_COLUMNS.map(()=>({wch:25}))];
    XLSX.utils.book_append_sheet(book,sheet,'F01-DNN');
  }
  const audit: (string | null)[][] = [
    ['BẢN NHÁP — Không dùng để nộp'],
    ['Snapshot SHA-256',snapshot.fingerprint], ['Phiên bản quy tắc',snapshot.payload.ruleset],
    ['Đối chiếu sổ','NOT_VERIFIABLE'], ['Thời điểm kiểm tra',snapshot.checkedAt],
    ['Trạng thái','Phép kiểm tra','Mẫu','Mã','Kỳ','Hiện tại','Kỳ vọng','Lệch','Ghi chú','Căn cứ'],
  ];
  for (const x of snapshot.calculation.issues) audit.push([x.status,x.id,x.form,x.code,x.period,x.actual ?? null,
    x.expected ?? null,x.difference ?? null,x.message,x.reference.document + ' · ' + x.reference.section]);
  XLSX.utils.book_append_sheet(book,XLSX.utils.aoa_to_sheet(audit),'Kiểm tra');
  const refs = [['Mẫu','Mã','Kỳ','Trạng thái','Nguồn','Vị trí']];
  for (const row of snapshot.calculation.rows) for (const ref of row.value.evidence) refs.push(
    [row.form,row.code,row.period,row.value.status,ref.sourceId,ref.location],
  );
  for(const row of f01?.rows ?? []) refs.push(['F01-DNN',row.code,'current','Sáu cột Nợ/Có',row.source.sourceId,row.source.location]);
  XLSX.utils.book_append_sheet(book,XLSX.utils.aoa_to_sheet(refs),'Nguồn số liệu');
  return XLSX.write(book,{type:'array',bookType:'xlsx',compression:true}) as ArrayBuffer;
}


export function exportTT58Draft(snapshot:TT58Snapshot): ArrayBuffer {
  if (snapshot.payload.regime !== 'TT58') throw new Error('Không phải bản nháp theo TT58.');
  return exportAccountingDraft(snapshot);
}

export function reportCheckWorkbook(forms:readonly Form[]):ArrayBuffer {
  const wb=XLSX.utils.book_new();
  for(const form of forms) {
    const periods=form.id.startsWith('B01')?['Số cuối năm','Số đầu năm']:form.id.startsWith('B09')
      ? ['Cuối năm / Năm nay','Đầu năm / Năm trước']:['Năm nay','Năm trước'];
    const sheet=XLSX.utils.aoa_to_sheet([
      ['Mẫu kiểm tra BCTC KySheet — Dữ liệu nhập riêng, không phải biểu mẫu nộp'],
      ['Đơn vị tính','VND'],['Mã','Chỉ tiêu',...periods],...form.indicators.map(d=>[d.code,d.label]),
    ]);
    sheet['!cols']=[{wch:14},{wch:62},{wch:22},{wch:22}];
    XLSX.utils.book_append_sheet(wb,sheet,form.id);
  }
  return XLSX.write(wb,{type:'array',bookType:'xlsx',compression:true}) as ArrayBuffer;
}
