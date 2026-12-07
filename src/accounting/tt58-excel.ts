import { b09NarrativeDefinitions } from './b09-narrative.ts';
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
  const managementOnly=snapshot.obligation?.status==='INTERNAL_ONLY';
  const extraHeader:string[][]=[
    ...(m.taxId?.trim()?[['Mã số thuế',m.taxId]]:[]),
    ...(managementOnly?[['Chỉ sử dụng nội bộ theo TT58']]:[]),
  ];
  const signerLabels=['Người lập biểu','Kế toán trưởng / phụ trách kế toán','Người đại diện theo pháp luật'];
  const signerValues=[m.preparer??'',m.chiefAccountant??'',m.legalRepresentative??''];
  for (const form of forms) {
    const end = form.id.startsWith('B09') ? 'Cuối năm / Năm nay' : form.id.startsWith('B01') ? 'Số cuối năm' : 'Năm nay';
    const prior = form.id.startsWith('B09') ? 'Đầu năm / Năm trước' : form.id.startsWith('B01') ? 'Số đầu năm' : 'Năm trước';
    const rows: (string | number | null)[][] = [
      ['BẢN NHÁP — CHƯA ĐỐI CHIẾU SỔ'], ['Đơn vị',m.company], ['Địa chỉ',m.address], ...extraHeader,
      [form.id + ' · ' + REGIMES[snapshot.payload.regime].document], [form.title], ['Kỳ',m.start,m.end], ['Đơn vị tính',m.unit],
      ['Mã','Chỉ tiêu',end,prior],
    ];
    for (const def of form.indicators) {
      const values = snapshot.calculation.rows.filter(row => row.form === form.id && row.code === def.code);
      rows.push([def.code,def.label,...values.map(row => hasValue(row.value) ? losslessNumericCell(moneyText(row.value.units)) : null)]);
    }
    if (form.id.startsWith('B09')&&snapshot.payload.regime!=='TT58') {
      rows.push([],['Mục','Nội dung thuyết minh','Trạng thái khai báo','Diễn giải / lý do','Nguồn đối chiếu','Mẫu Công báo']);
      for(const def of b09NarrativeDefinitions(snapshot.payload.regime)){
        const entry=snapshot.payload.b09Narratives?.[def.id];
        rows.push([def.id,def.label,
          entry?.state==='not-applicable'?'Khai báo không áp dụng · cần rà soát':entry?'Đã khai báo · cần rà soát':'Chưa khai báo',
          entry?.text??null,entry?.source??null,def.reference.url]);
      }
    }
    rows.push([],signerLabels,signerValues);
    const ws = XLSX.utils.aoa_to_sheet(rows);
    ws['!cols'] = [{wch:14},{wch:53},{wch:27},{wch:27}];
    if(form.id.startsWith('B09')) ws['!cols'].push({wch:42},{wch:42});
    XLSX.utils.book_append_sheet(book,ws,form.id);
  }
  const f01=snapshot.f01;
  if(f01) {
    const cells=(values:readonly import('./core.ts').Amount[]|undefined)=>F01_COLUMNS.map((_,i)=>{
      const value=values?.[i];
      return value&&hasValue(value) ? losslessNumericCell(moneyText(value.units)) : null;
    });
    const rows=[
      ['BẢN NHÁP — KHÔNG DÙNG ĐỂ NỘP'],['Đơn vị',m.company],['Địa chỉ',m.address], ...extraHeader,
      ['F01-DNN · Bảng cân đối tài khoản'],['Kỳ',m.start,m.end],['Đơn vị tính',m.unit],
      ['Mã tài khoản','Tên tài khoản',...F01_COLUMNS],
      ...f01.rows.map(row=>[row.code,row.name,...cells(row.entries)]),
      ['','Tổng cộng',...cells(f01.computed)],
      signerLabels,signerValues,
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

/** Internal review artifact, never a financial statement or an HTKK payload. */
export function exportCheckWorkbook(snapshot:TT58Snapshot):ArrayBuffer {
  if(snapshot.payload.mode!=='validate') throw new Error('Cần kết quả kiểm BCTC độc lập.');
  const wb=XLSX.utils.book_new();
  const rows:(string|null)[][]=[
    ['KẾT QUẢ KIỂM TRA NỘI BỘ — KHÔNG DÙNG ĐỂ NỘP'],
    ['Thông tư',REGIMES[snapshot.payload.regime].document],['Phiên bản quy tắc',snapshot.payload.ruleset],
    ['SHA-256',snapshot.fingerprint],['Kiểm lúc',snapshot.checkedAt],
    ['Phạm vi','Không kiểm toán, không chứng nhận tuân thủ và chưa đối chiếu sổ toàn diện'],
    ['#','Trạng thái','Mã phép kiểm','Mẫu','Mã chỉ tiêu','Kỳ','Số nguồn','Số đối chiếu','Chênh lệch','Công thức','Kết quả','Căn cứ','Đường dẫn'],
  ];
  const sources:(string|null)[][]=[['#','Mẫu','Mã chỉ tiêu','Tệp nguồn','Vị trí']];
  for(const [i,issue] of snapshot.calculation.issues.entries()){
    const id=String(i+1);
    rows.push([id,issue.status,issue.id,issue.form,issue.code,issue.period,issue.actual??null,issue.expected??null,
      issue.difference??null,issue.formula??null,issue.message,issue.reference.document+' · '+issue.reference.section,issue.reference.url]);
    for(const ev of issue.evidence) sources.push([id,issue.form,issue.code,ev.sourceId,ev.location]);
  }
  const result=XLSX.utils.aoa_to_sheet(rows);
  result['!cols']=[{wch:7},{wch:20},{wch:34},{wch:14},{wch:14},{wch:12},{wch:27},{wch:27},{wch:27},{wch:55},{wch:70},{wch:60},{wch:48}];
  XLSX.utils.book_append_sheet(wb,result,'Kết quả nội bộ');
  const sourceSheet=XLSX.utils.aoa_to_sheet(sources);
  sourceSheet['!cols']=[{wch:7},{wch:18},{wch:14},{wch:35},{wch:65}];
  XLSX.utils.book_append_sheet(wb,sourceSheet,'Căn cứ từng phép kiểm');
  return XLSX.write(wb,{type:'array',bookType:'xlsx',compression:true}) as ArrayBuffer;
}


/** Transcription template for the two S2d summary blocks; not a complete accounting book. */
export function tt58CashBookSummaryWorkbook():ArrayBuffer {
  const rows=[
    ['Mẫu số S2d-DNSN'],['Thông tư 58/2026/TT-BTC'],['SỔ CHI TIẾT TIỀN'],['Năm:'],['Đơn vị tính: VND'],
    ['Số hiệu','Ngày tháng','Diễn giải','Thu/Gửi vào','Chi/Rút ra'],
    [null,null,'Tiền mặt'],
    [null,null,'Tiền mặt tồn đầu kỳ'],[null,null,'Tổng tiền thu vào trong kỳ'],
    [null,null,'Tổng tiền chi ra trong kỳ'],[null,null,'Tiền mặt tồn cuối kỳ'],
    [null,null,'Tiền gửi không kỳ hạn'],
    [null,null,'Tiền gửi tồn đầu kỳ'],[null,null,'Tổng tiền gửi vào trong kỳ'],
    [null,null,'Tổng tiền rút ra trong kỳ'],[null,null,'Tiền gửi tồn cuối kỳ'],
  ];
  const sheet=XLSX.utils.aoa_to_sheet(rows);
  sheet['!cols']=[{wch:14},{wch:14},{wch:44},{wch:22},{wch:22}];
  const book=XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book,sheet,'S2d-DNSN');
  return XLSX.write(book,{type:'array',bookType:'xlsx',compression:true});
}
