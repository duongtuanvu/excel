import type { Form, Indicator, LegalReference, Term } from './core.ts';

const source = 'https://congbao.chinhphu.vn/van-ban/thong-tu-so-99-2025-tt-btc-46529/59652.htm';
const ref = (code:string,page:number): LegalReference => ({
  document:'99/2025/TT-BTC',section:'Phụ lục IV · B02-DN · mã '+code,page,url:source,
});
const item = (code:string,label:string,page:number): Indicator =>
  ({code,label,input:'Số đã trình bày trên B02-DN, không suy từ số tài khoản',reference:ref(code,page)});
const total = (code:string,label:string,expression:string,page:number): Indicator =>
  ({code,label,reference:ref(code,page),terms:expression.split(' ').map((t):Term=>
    ({code:t.replace(/^-/,''),
      sign:t.startsWith('-')?-1:1}))});

/** Standard TT99 annual form, independent of the existing ledger preparation engine. */
export const TT99_B02: Form = {id:'B02-DN', title:'Báo cáo kết quả hoạt động kinh doanh', indicators:[
  item('01','Doanh thu bán hàng và cung cấp dịch vụ',45),
  item('02','Các khoản giảm trừ doanh thu',45),
  total('10','Doanh thu thuần về bán hàng và cung cấp dịch vụ','01 -02',45),
  item('11','Giá vốn hàng bán',45),
  total('20','Lợi nhuận gộp về bán hàng và cung cấp dịch vụ','10 -11',45),
  item('21','Lãi/lỗ của hoạt động bán, thanh lý bất động sản đầu tư',45),
  item('22','Doanh thu hoạt động tài chính',45),
  item('23','Chi phí tài chính',45),
  item('24','Trong đó: Chi phí đi vay',45),
  item('25','Chi phí bán hàng',45),
  item('26','Chi phí quản lý doanh nghiệp',45),
  total('30','Lợi nhuận thuần từ hoạt động kinh doanh','20 21 22 -23 -25 -26',45),
  item('31','Thu nhập khác',46),
  item('32','Chi phí khác',46),
  total('40','Lợi nhuận khác','31 -32',46),
  total('50','Tổng lợi nhuận kế toán trước thuế','30 40',46),
  item('51','Chi phí thuế TNDN hiện hành',46),
  item('52','Chi phí thuế TNDN hoãn lại',46),
  total('60','Lợi nhuận sau thuế thu nhập doanh nghiệp','50 -51 -52',46),
  item('70','Lãi cơ bản trên cổ phiếu (chỉ áp dụng tại công ty cổ phần)',46),
  item('71','Lãi suy giảm trên cổ phiếu (chỉ áp dụng tại công ty cổ phần)',46),
]};
