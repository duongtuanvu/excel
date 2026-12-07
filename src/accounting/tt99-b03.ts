import type { Form, Indicator, LegalReference } from './core.ts';

const url = 'https://congbao.chinhphu.vn/van-ban/thong-tu-so-99-2025-tt-btc-46529/59652.htm';
const ref = (code:string,page:number,method:'trực tiếp'|'gián tiếp'): LegalReference => ({
  document:'99/2025/TT-BTC',section:'Phụ lục IV · B03-DN '+method+' · mã '+code,
  page,url,
});
type Item = readonly [code:string,label:string,negative?:true];
const direct: readonly Item[] = [
  ['01','Tiền thu từ bán hàng, cung cấp dịch vụ và doanh thu khác'],
  ['02','Tiền chi trả cho người cung cấp hàng hóa và dịch vụ',true],
  ['03','Tiền chi trả cho người lao động',true],
  ['04','Chi phí đi vay đã trả',true],
  ['05','Thuế thu nhập doanh nghiệp đã nộp',true],
  ['06','Tiền thu khác từ hoạt động kinh doanh'],
  ['07','Tiền chi khác cho hoạt động kinh doanh',true],
];
const indirectAdjust: readonly Item[] = [
  ['01','Lợi nhuận trước thuế'], ['02','Khấu hao TSCĐ và BĐSĐT'], ['03','Các khoản dự phòng'],
  ['04','Lãi, lỗ chênh lệch tỷ giá do đánh giá lại khoản mục tiền tệ có gốc ngoại tệ'],
  ['05','Lãi, lỗ từ hoạt động đầu tư, tài chính'], ['06','Chi phí đi vay'], ['07','Các khoản điều chỉnh khác'],
];
const indirectWorkingCapital: readonly Item[] = [
  ['09','Tăng, giảm các khoản phải thu'], ['10','Tăng, giảm hàng tồn kho'],
  ['11','Tăng, giảm các khoản phải trả (không kể lãi vay phải trả, thuế TNDN phải nộp)'],
  ['12','Tăng, giảm chi phí chờ phân bổ'], ['13','Tăng, giảm chứng khoán kinh doanh'],
  ['14','Chi phí đi vay đã trả',true], ['15','Thuế thu nhập doanh nghiệp đã nộp',true],
  ['16','Tiền thu khác từ hoạt động kinh doanh'], ['17','Tiền chi khác cho hoạt động kinh doanh',true],
];
const investing: readonly Item[] = [
  ['21','Tiền chi để mua sắm, xây dựng TSCĐ và các tài sản dài hạn khác',true],
  ['22','Tiền thu từ thanh lý, nhượng bán TSCĐ và các tài sản dài hạn khác'],
  ['23','Tiền chi cho vay, mua các công cụ nợ của đơn vị khác',true],
  ['24','Tiền thu hồi cho vay, bán lại các công cụ nợ của đơn vị khác'],
  ['25','Tiền chi đầu tư góp vốn vào đơn vị khác',true],
  ['26','Tiền thu hồi đầu tư góp vốn vào đơn vị khác'],
  ['27','Tiền thu lãi cho vay, cổ tức và lợi nhuận được chia'],
];
const financing: readonly Item[] = [
  ['31','Tiền thu từ phát hành cổ phiếu, nhận vốn góp của chủ sở hữu'],
  ['32','Tiền trả lại vốn góp cho các chủ sở hữu, mua lại cổ phiếu đã phát hành',true],
  ['33','Tiền thu từ đi vay'], ['34','Tiền trả nợ gốc vay',true],
  ['35','Tiền trả nợ gốc thuê tài chính',true], ['36','Cổ tức, lợi nhuận đã trả cho chủ sở hữu',true],
];

function cashForm(indirect:boolean): Form {
  const method = indirect ? 'gián tiếp' : 'trực tiếp';
  const line = ([code,label,negative]:Item,page:number): Indicator =>
    ({code,label,input:'Số đã trình bày trên B03-DN '+method,reference:ref(code,page,method),
      ...(negative ? {sign:'non-positive' as const} : {})});
  const sum = (code:string,label:string,page:number,children:string): Indicator => ({
    code,label,reference:ref(code,page,method),terms:children.split(' ').map(code=>({code,sign:1})),
  });
  const end = indirect ? 52 : 49;
  return {id:'B03-DN',title:'Báo cáo lưu chuyển tiền tệ ('+method+')',indicators:[
    ...(indirect ? [
      ...indirectAdjust.map(x=>line(x,50)),
      sum('08','Lợi nhuận từ hoạt động kinh doanh trước thay đổi vốn lưu động',50,'01 02 03 04 05 06 07'),
      ...indirectWorkingCapital.map(x=>line(x,x[0] < '12' ? 50 : 51)),
    ] : direct.map(x=>line(x,47))),
    sum('20','Lưu chuyển tiền thuần từ hoạt động kinh doanh',indirect ? 51 : 47,
      indirect ? '08 09 10 11 12 13 14 15 16 17' : '01 02 03 04 05 06 07'),
    ...investing.map(x=>line(x,indirect ? 51 : x[0]==='21' ? 47 : 48)),
    sum('30','Lưu chuyển tiền thuần từ hoạt động đầu tư',indirect ? 51 : 48,'21 22 23 24 25 26 27'),
    ...financing.map(x=>line(x,indirect ? x[0]==='31' ? 51 : 52 : 48)),
    sum('40','Lưu chuyển tiền thuần từ hoạt động tài chính',indirect ? 52 : 48,'31 32 33 34 35 36'),
    sum('50','Lưu chuyển tiền thuần trong kỳ',end,'20 30 40'),
    line(['60','Tiền và tương đương tiền đầu kỳ'],end),
    line(['61','Ảnh hưởng của thay đổi tỷ giá hối đoái quy đổi ngoại tệ'],end),
    sum('70','Tiền và tương đương tiền cuối kỳ',end,'50 60 61'),
  ]};
}
export const TT99_B03_DIRECT = cashForm(false);
export const TT99_B03_INDIRECT = cashForm(true);
