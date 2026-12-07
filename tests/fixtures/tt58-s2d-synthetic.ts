import {utils,write} from 'xlsx';

// Synthetic and independent values. Expect exact closing 9007199254741043.02 and opening 9007199254741013.01.
export function s2dRows():(string|number|null)[][] {
  return [
    ['Đơn vị: Mẫu tổng hợp'],['Mẫu số S2d-DNSN','Kèm theo Thông tư số 58/2026/TT-BTC'],
    ['SỔ CHI TIẾT TIỀN'],['Năm:',2027],['Đơn vị tính: VND'],
    ['Số hiệu','Ngày tháng','Diễn giải','Thu/Gửi vào','Chi/Rút ra'],
    ['A','B','C',1,2],[null,null,'Tiền mặt'],[null,null,'Tiền mặt tồn đầu kỳ','9007199254740993.01'],
    ['PT1','04/01/2027','Thu','10.01'],[null,null,'Tổng tiền thu vào trong kỳ','10.01'],
    [null,null,'Tổng tiền chi ra trong kỳ',null,0],[null,null,'Tiền mặt tồn cuối kỳ','9007199254741003.02'],
    [null,null,'Tiền gửi không kỳ hạn'],[null,null,'Tiền gửi tồn đầu kỳ',20],
    [null,null,'Tổng tiền gửi vào trong kỳ',30],[null,null,'Tổng tiền rút ra trong kỳ',null,10],
    [null,null,'Tiền gửi tồn cuối kỳ',40],
  ];
}
export function s2dXlsx(rows=s2dRows(),edit?:(sheet:ReturnType<typeof utils.aoa_to_sheet>)=>void):ArrayBuffer {
  const sheet=utils.aoa_to_sheet(rows);
  edit?.(sheet);
  const book=utils.book_new();
  utils.book_append_sheet(book,sheet,'Sổ tiền');
  return write(book,{type:'array',bookType:'xlsx',compression:true}) as ArrayBuffer;
}
