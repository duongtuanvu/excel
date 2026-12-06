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

const b01aRef = (code: string,page: number): LegalReference => ({
  document:'133/2016/TT-BTC', section:'Phần hướng dẫn BCTC, mục 2.2.1 · mã ' + code, page, url,
});
const b01 = (code: string,label: string,input: string,page: number, sign?: 'non-positive'): Indicator =>
  ({code,label,input,sign,reference:b01aRef(code,page)});
const b01Total = (code: string,label: string,expression: string,page: number): Indicator => ({
  code,label,reference:b01aRef(code,page),terms:expression.split(' ').map(code=>({code,sign:1})),
});

/** Base B01a-DNN for going concerns; source amounts already classified. */
export const TT133_B01A: Form = {
  id:'B01a-DNN',title:'Báo cáo tình hình tài chính',indicators:[
    b01('110','Tiền và các khoản tương đương tiền','Sổ và chi tiết số dư tiền, khoản tương đương tiền đủ điều kiện',13),
    b01Total('120','Đầu tư tài chính','121 122 123 124',13),
    b01('121','Chứng khoán kinh doanh','Số dư TK 121',14),
    b01('122','Đầu tư nắm giữ đến ngày đáo hạn','Sổ chi tiết đầu tư; loại 110 và cho vay ở 134',14),
    b01('123','Đầu tư góp vốn vào đơn vị khác','Sổ chi tiết đầu tư góp vốn',14),
    b01('124','Dự phòng tổn thất đầu tư tài chính','Sổ chi tiết dự phòng tổn thất đầu tư tài chính',14,'non-positive'),
    b01Total('130','Các khoản phải thu','131 132 133 134 135 136',14),
    b01('131','Phải thu của khách hàng','Số dư Nợ theo từng khách hàng trên sổ chi tiết',14),
    b01('132','Trả trước cho người bán','Số dư Nợ theo từng người bán trên sổ chi tiết',15),
    b01('133','Vốn kinh doanh ở đơn vị trực thuộc','Số dư chi tiết vốn kinh doanh giao đơn vị trực thuộc',15),
    b01('134','Phải thu khác','Sổ chi tiết các khoản phải thu khác',15),
    b01('135','Tài sản thiếu chờ xử lý','Sổ chi tiết tài sản thiếu chờ xử lý',15),
    b01('136','Dự phòng phải thu khó đòi','Sổ chi tiết dự phòng phải thu khó đòi',15,'non-positive'),
    b01Total('140','Hàng tồn kho','141 142',16),
    b01('141','Hàng tồn kho','Sổ chi tiết tồn kho',16),
    b01('142','Dự phòng giảm giá hàng tồn kho','Sổ chi tiết dự phòng tồn kho',16,'non-positive'),
    b01Total('150','Tài sản cố định','151 152',16),
    b01('151','Nguyên giá','Sổ chi tiết nguyên giá TSCĐ',16),
    b01('152','Giá trị hao mòn lũy kế','Sổ chi tiết hao mòn TSCĐ',16,'non-positive'),
    b01Total('160','Bất động sản đầu tư','161 162',16),
    b01('161','Nguyên giá','Sổ chi tiết nguyên giá BĐS đầu tư',16),
    b01('162','Giá trị hao mòn lũy kế','Sổ chi tiết hao mòn BĐS đầu tư',17,'non-positive'),
    b01('170','Xây dựng cơ bản dở dang','Sổ chi tiết xây dựng cơ bản dở dang',17),
    b01Total('180','Tài sản khác','181 182',17),
    b01('181','Thuế giá trị gia tăng được khấu trừ','Sổ chi tiết thuế GTGT được khấu trừ',17),
    b01('182','Tài sản khác','Sổ chi tiết tài sản khác',17),
    b01Total('200','Tổng cộng tài sản','110 120 130 140 150 160 170 180',17),
    b01Total('300','Nợ phải trả','311 312 313 314 315 316 317 318 319 320',17),
    b01('311','Phải trả người bán','Sổ chi tiết phải trả theo từng người bán',17),
    b01('312','Người mua trả tiền trước','Sổ chi tiết người mua trả tiền trước',18),
    b01('313','Thuế và các khoản phải nộp Nhà nước','Sổ chi tiết nghĩa vụ nộp Nhà nước',18),
    b01('314','Phải trả người lao động','Sổ chi tiết công nợ người lao động',18),
    b01('315','Phải trả khác','Sổ chi tiết phải trả khác',18),
    b01('316','Vay và nợ thuê tài chính','Sổ chi tiết vay và thuê tài chính',18),
    b01('317','Phải trả nội bộ về vốn kinh doanh','Sổ chi tiết vốn kinh doanh phải trả nội bộ',18),
    b01('318','Dự phòng phải trả','Sổ chi tiết dự phòng phải trả',19),
    b01('319','Quỹ khen thưởng, phúc lợi','Sổ chi tiết quỹ khen thưởng, phúc lợi',19),
    b01('320','Quỹ phát triển khoa học và công nghệ','Sổ chi tiết quỹ phát triển khoa học và công nghệ',19),
    b01Total('400','Vốn chủ sở hữu','411 412 413 414 415 416 417',19),
    b01('411','Vốn góp của chủ sở hữu','Sổ chi tiết vốn góp thực tế',19),
    b01('412','Thặng dư vốn cổ phần','Sổ chi tiết thặng dư vốn cổ phần',20),
    b01('413','Vốn khác của chủ sở hữu','Sổ chi tiết vốn khác của chủ sở hữu',20),
    b01('414','Cổ phiếu quỹ','Sổ chi tiết cổ phiếu quỹ',20,'non-positive'),
    b01('415','Chênh lệch tỷ giá hối đoái','Sổ chi tiết chênh lệch tỷ giá do chuyển đổi BCTC',20),
    b01('416','Các quỹ thuộc vốn chủ sở hữu','Sổ chi tiết các quỹ thuộc vốn chủ sở hữu',20),
    b01('417','Lợi nhuận sau thuế chưa phân phối','Sổ chi tiết lãi hoặc lỗ chưa phân phối',20),
    b01Total('500','Tổng cộng nguồn vốn','300 400',20),
  ],
};
