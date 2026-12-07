import { b09Reference,noteRow,noteSum,plus } from './b09-extra.ts';
import type { Indicator } from './core.ts';

const bonds=b09Reference('99','V.23.1 · trái phiếu thường',76);
const restricted=b09Reference('99','V.31 · tài sản và nghĩa vụ bị giới hạn',85);
const noncash=b09Reference('99','VIII.2 · giao dịch phi tiền tệ',93);
const financing=b09Reference('99','VIII.3–4 · tiền gốc vay thực thu/thực trả',93);
const gov=b09Reference('99','VII.9 · chi phí quản lý và bán hàng',90);
const amountRow=(code:string,label:string,ref:typeof bonds,source:string)=>noteRow(code,label,ref,source,{sign:'non-negative'});
const group=(prefix:string,title:string,labels:readonly string[],ref:typeof bonds,source:string,includeTotal=true):Indicator[]=>[
  ...labels.map((label,i)=>amountRow(prefix+'.'+(i+1),title+' · '+label,ref,source)),
  ...(includeTotal?[noteSum(prefix+'.T',title+' · Cộng',ref,plus(labels.map((_,i)=>prefix+'.'+(i+1))))]:[]),
];

const loanTypes=['Khế ước thông thường','Trái phiếu thường','Trái phiếu chuyển đổi (phần nợ gốc)',
  'Cổ phiếu ưu đãi phân loại là nợ','Mua bán lại trái phiếu Chính phủ và REPO chứng khoán','Hình thức khác'];
export const TT99_B09_LOAN_CASH_TIES=[
  {code:'VIII3.T',target:'33',sign:1,reference:financing},
  {code:'VIII4.T',target:'34',sign:-1,reference:financing},
] as const;
export const TT99_B09_SELLING_ADMIN_REF=gov;
export const TT99_B09_SELLING_ADMIN_NET=[
  ...plus(['VII9.A.T','VII9.B.T']),
  ...['VII9.C.1','VII9.C.2','VII9.C.3'].map(code=>({code,sign:-1 as const})),
];

export const TT99_B09_SUPPLEMENT:readonly Indicator[]=[
  ...group('V23.1.A','V.23.1a · Trái phiếu thường',['Phát hành theo mệnh giá','Phát hành có chiết khấu','Phát hành có phụ trội'],
    bonds,'Số dư đã trình bày của từng nhóm phát hành tại ngày báo cáo'),
  ...group('V31.A','V.31 · Tài sản bị giới hạn',['Tiền và tương đương tiền','Nợ phải thu','Hàng tồn kho','TSCĐ','BĐSĐT','Tài sản khác'],
    restricted,'Chỉ phần thuộc phạm vi thuyết minh V.31, không dùng toàn bộ B01'),
  ...group('V31.L','V.31 · Nghĩa vụ bị giới hạn',['Phải trả người bán','Phải trả nợ vay','Chi phí phải trả','Các khoản phải trả khác'],
    restricted,'Chi tiết thuộc phạm vi V.31 theo thỏa thuận hoặc quy định, không dùng toàn bộ B01'),
  ...group('VII9.A','VII.9a · Chi phí quản lý doanh nghiệp',['Nhóm khoản mục từ 10%','Chi phí quản lý khác'],gov,
    'Tổng các khoản trọng yếu phải có chi tiết theo từng khoản; ghi trước các mục ghi giảm',true),
  ...group('VII9.B','VII.9b · Chi phí bán hàng',['Nhóm khoản mục từ 10%','Chi phí bán hàng khác'],gov,
    'Tổng các khoản trọng yếu phải có chi tiết theo từng khoản; ghi trước các mục ghi giảm',true),
  ...group('VII9.C','VII.9c · Ghi giảm (trị số dương)',['Hoàn nhập bảo hành','Hoàn nhập tái cơ cấu và dự phòng khác','Ghi giảm khác'],gov,
    'Sổ các khoản ghi giảm chi phí bán hàng và quản lý, không trừ lần hai ở chi phí phát sinh'),
  ...group('VIII2','VIII.2 · Giao dịch phi tiền tệ',['Mua tài sản bằng cách nhận nợ/thuê tài chính','Mua doanh nghiệp bằng cổ phiếu',
    'Chuyển nợ thành vốn chủ sở hữu','Giao dịch phi tiền tệ khác'],noncash,'Nguồn nghiệp vụ phi tiền tệ, không gộp vào dòng tiền',false),
  ...group('VIII3','VIII.3 · Tiền vay thực thu',loanTypes,financing,
    'Số thực thu như B03.33, loại giao dịch phi tiền tệ và nợ thuê tài chính'),
  ...group('VIII4','VIII.4 · Thực trả gốc vay (trị số dương)',loanTypes,financing,
    'Số thực trả như B03.34; không gồm lãi, gốc thuê tài chính và thanh toán phi tiền tệ'),
];
