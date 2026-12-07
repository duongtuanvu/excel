import type {Indicator,LegalReference,Term} from './core.ts';

const ref=(section:string,page:number):LegalReference=>({
  document:'99/2025/TT-BTC',section:'Phụ lục IV · B09-DN '+section+' · Công báo 1577+1578',page,
  url:'https://congbao.chinhphu.vn/tai-ve-van-ban-so-99-2025-tt-btc-46529-59652?format=pdf#page='+(page-1),
});
export const TT99_B09_PROVISIONS_REF=ref('V.25',78);
export const TT99_B09_DEFERRED_BALANCE_REF=ref('V.26',79);
const tax=TT99_B09_DEFERRED_BALANCE_REF;
const item=(code:string,label:string,reference:LegalReference):Indicator=>({code,label,reference,
  sign:'non-negative',input:'Số liệu trên thuyết minh đầu/cuối năm; không điền thay số bị thiếu'});
export const TT99_B09_TAX_ASSET:readonly Term[]=[
  {code:'V26.A1',sign:1},{code:'V26.A2',sign:1},{code:'V26.A3',sign:1},{code:'V26.AO',sign:-1},
];
export const TT99_B09_TAX_PAYABLE:readonly Term[]=[{code:'V26.B1',sign:1},{code:'V26.BO',sign:-1}];
export const TT99_B09_LIABILITIES:readonly Indicator[]=[
  item('V25.S','V.25 · Cộng dự phòng phải trả ngắn hạn',TT99_B09_PROVISIONS_REF),
  item('V25.L','V.25 · Cộng dự phòng phải trả dài hạn',TT99_B09_PROVISIONS_REF),
  item('V26.A1','V.26a · Tài sản thuế hoãn lại từ chênh lệch tạm thời được khấu trừ',tax),
  item('V26.A2','V.26a · Tài sản thuế hoãn lại từ lỗ tính thuế chưa sử dụng',tax),
  item('V26.A3','V.26a · Tài sản thuế hoãn lại từ ưu đãi thuế chưa sử dụng',tax),
  item('V26.AO','V.26a · Số bù trừ đã được xác nhận (trị số dương)',tax),
  {...item('V26.AT','V.26a · Tài sản thuế thu nhập hoãn lại sau bù trừ',tax),input:undefined,terms:TT99_B09_TAX_ASSET},
  item('V26.B1','V.26b · Thuế hoãn lại phải trả từ chênh lệch tạm thời chịu thuế',tax),
  item('V26.BO','V.26b · Số bù trừ đã được xác nhận (trị số dương)',tax),
];
