import type {Indicator,LegalReference,Term} from './core.ts';
const section=(name:string,page:number):LegalReference=>({
  document:'99/2025/TT-BTC',section:'Phụ lục IV · B09-DN '+name+' · Công báo 1577+1578',page,
  url:'https://congbao.chinhphu.vn/tai-ve-van-ban-so-99-2025-tt-btc-46529-59652?format=pdf#page='+(page-1),
});
const finance88=section('VII.6',88), finance89=section('VII.6 (tiếp)',89);
const otherIncomeRef=section('VII.7',89), otherCostRef=section('VII.8',89), otherCostTotal=section('VII.8 (tiếp)',90);
const factors90=section('VII.10',90), factors91=section('VII.10 (tiếp)',91);
const finance=[
  'Chi phí đi vay được tính vào chi phí tài chính (không gồm vốn hóa)',
  'Lỗ do bán, thanh lý đầu tư tài chính','Lỗ chênh lệch tỷ giá','Lãi mua hàng trả chậm, trả góp',
  'Chiết khấu thanh toán phải trả','Dự phòng giảm giá chứng khoán kinh doanh và tổn thất đầu tư',
  'Chi phí phát hành trái phiếu, cổ phiếu không thành công','Chi phí tài chính khác',
];
const factors=[
  'Chi phí nguyên liệu, vật liệu','Chi phí nhân công','Chi phí khấu hao tài sản cố định',
  'Chi phí dịch vụ mua ngoài','Chi phí khác bằng tiền',
];
const otherIncome=[
  'Thu từ thanh lý, nhượng bán TSCĐ','Lãi do đánh giá lại tài sản khi góp vốn','Tiền phạt thu được',
  'Thuế được giảm','Khoản hỗ trợ, tài trợ, biếu, tặng ghi vào thu nhập khác','Các khoản khác',
];
const otherCosts=[
  'Giá trị còn lại TSCĐ và chi phí thanh lý, nhượng bán','Lỗ do đánh giá lại tài sản khi góp vốn',
  'Các khoản bị phạt','Chi phí khác',
];
const otherNote=(prefix:string,heading:string,labels:string[],referenceAt:(i:number)=>LegalReference,totalRef:LegalReference):Indicator[]=>[
  ...labels.map((label,i):Indicator=>({
    code:prefix+'.'+(i+1),label:heading+' · '+label,reference:referenceAt(i),
    input:'Giá trị đã trình bày ở thuyết minh, không thay bằng chỉ tiêu lãi/lỗ thanh lý trên B02',
  })),
  {code:prefix+'.T',label:heading+' · Cộng theo thuyết minh',reference:totalRef,
    terms:labels.map((_,i):Term=>({code:prefix+'.'+(i+1),sign:1}))},
];
export const TT99_B09_EXPENSE_NOTES:readonly Indicator[]=[
  ...otherNote('VII7','VII.7 · Thu nhập khác',otherIncome,()=>otherIncomeRef,otherIncomeRef),
  ...otherNote('VII8','VII.8 · Chi phí khác',otherCosts,i=>i<2?otherCostRef:otherCostTotal,otherCostTotal),
  ...finance.map((label,i)=>({code:'VII6.'+(i+1),label:'VII.6 · '+label,reference:i<4?finance88:finance89,
    input:'Số thuyết minh đã phân loại trong chi phí tài chính kỳ báo cáo'})),
  {code:'VII6.9',label:'VII.6 · Các khoản ghi giảm chi phí tài chính (trị số dương)',reference:finance89,
    sign:'non-negative',input:'Trị số dương của khoản ghi giảm được thuyết minh riêng'},
  {code:'VII6.T',label:'VII.6 · Cộng chi phí tài chính',reference:finance89,
    terms:[...finance.map((_,i):Term=>({code:'VII6.'+(i+1),sign:1})),{code:'VII6.9',sign:-1}]},
  ...factors.map((label,i)=>({code:'VII10.'+(i+1),label:'VII.10 · '+label,reference:i<2?factors90:factors91,
    input:'Số thuyết minh theo yếu tố, không ghép từ các tổng chi phí theo chức năng'})),
  {code:'VII10.T',label:'VII.10 · Cộng chi phí sản xuất, kinh doanh theo yếu tố',reference:factors91,
    terms:factors.map((_,i):Term=>({code:'VII10.'+(i+1),sign:1}))},
];
