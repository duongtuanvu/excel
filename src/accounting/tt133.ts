import type { Form, Indicator, LegalReference, Term } from './core.ts';

const url = 'https://congbao.chinhphu.vn/tai-ve-van-ban-so-133-2016-tt-btc-21048-15524?format=pdf';
const reference = (code: string,page: number): LegalReference => ({
  document:'133/2016/TT-BTC', section:'Phần hướng dẫn BCTC, mục 2.3.3 · mã ' + code, page, url,
});
const leaf = (code: string,label: string,input: string,page: number): Indicator =>
  ({code,label,input,reference:reference(code,page)});
const subtotal = (code: string,label: string,expression: string,page: number): Indicator => ({
  code,label,reference:reference(code,page),terms:expression.split(' ').map((t): Term =>
    ({code:t.replace(/^-/,''),
      sign:t.startsWith('-') ? -1 : 1})),
});

/** Base B02-DNN only; external custom account systems/extra indicators need their own evidence. */
export const TT133_B02: Form = {
  id:'B02-DNN',title:'Báo cáo kết quả hoạt động kinh doanh',indicators:[
    leaf('01','Doanh thu bán hàng và cung cấp dịch vụ','Phát sinh Có TK 511, loại thuế gián thu',35),
    leaf('02','Các khoản giảm trừ doanh thu','Phát sinh Nợ TK 511 đối ứng Có 111/112/131; không gồm thuế gián thu',36),
    subtotal('10','Doanh thu thuần về bán hàng và cung cấp dịch vụ','01 -02',36),
    leaf('11','Giá vốn hàng bán','Luỹ kế phát sinh Có 632 đối ứng Nợ 911',36),
    subtotal('20','Lợi nhuận gộp về bán hàng và cung cấp dịch vụ','10 -11',36),
    leaf('21','Doanh thu hoạt động tài chính','Luỹ kế phát sinh Nợ 515 đối ứng Có 911',36),
    leaf('22','Chi phí tài chính','Luỹ kế phát sinh Có 635 đối ứng Nợ 911',37),
    leaf('23','Trong đó: Chi phí lãi vay','Chi tiết chi phí lãi vay TK 635; đã nằm trong mã 22',37),
    leaf('24','Chi phí quản lý kinh doanh','Phát sinh Có 642 đối ứng Nợ 911',37),
    subtotal('30','Lợi nhuận thuần từ hoạt động kinh doanh','20 21 -22 -24',37),
    leaf('31','Thu nhập khác','Nợ 711 đối ứng Có 911, xử lý riêng lãi thanh lý TSCĐ',37),
    leaf('32','Chi phí khác','Có 811 đối ứng Nợ 911, xử lý riêng lỗ thanh lý TSCĐ',38),
    subtotal('40','Lợi nhuận khác','31 -32',38),
    subtotal('50','Tổng lợi nhuận kế toán trước thuế','30 40',38),
    leaf('51','Chi phí thuế thu nhập doanh nghiệp','Có 821/Nợ 911 hoặc Nợ 821/Có 911 ghi âm',38),
    subtotal('60','Lợi nhuận sau thuế thu nhập doanh nghiệp','50 -51',38),
  ],
};
