import { b09Reference, noteRow, noteSum, plus } from './b09-extra.ts';
import type { Indicator, Term } from './core.ts';

const investments=b09Reference('133','V.2 · đầu tư tài chính',11);
const receivables=b09Reference('133','V.3c–đ · phải thu khác, tài sản thiếu, nợ xấu',12);
const assets=b09Reference('133','V.8 · tài sản khác',14);
const sources=[
  ['V2.A1','V.2a · Cổ phiếu nắm giữ để kinh doanh',investments,'Sổ chi tiết TK 121'],
  ['V2.A2','V.2a · Trái phiếu nắm giữ để kinh doanh',investments,'Sổ chi tiết TK 121'],
  ['V2.A3','V.2a · Chứng khoán và công cụ kinh doanh khác',investments,'Phần TK 121 ngoài cổ phiếu và trái phiếu'],
  ['V2.B1','V.2b · Tiền gửi có kỳ hạn',investments,'Sổ chi tiết tiền gửi không thuộc tiền và tương đương tiền'],
  ['V2.B2','V.2b · Đầu tư nắm giữ đến đáo hạn khác',investments,'Không gồm khoản tương đương tiền hoặc khoản cho vay nằm ở phải thu khác'],
  ['V2.C1','V.2c · Dự phòng giảm giá chứng khoán kinh doanh (trị số dương)',investments,'Sổ chi tiết TK 2291'],
  ['V2.C2','V.2c · Dự phòng tổn thất đầu tư vào đơn vị khác (trị số dương)',investments,'Sổ chi tiết TK 2292'],
  ['V3.C1','V.3c · Phải thu về cho vay',receivables,'Phải thu khác trước dự phòng, không gồm đầu tư đến đáo hạn'],
  ['V3.C2','V.3c · Tạm ứng',receivables,'Sổ chi tiết tạm ứng còn phải thu'],
  ['V3.C3','V.3c · Phải thu nội bộ khác',receivables,'Không gồm vốn kinh doanh ở đơn vị trực thuộc; sau loại trừ nội bộ nếu áp dụng'],
  ['V3.C4','V.3c · Phải thu khác còn lại',receivables,'Không lặp các cấu phần đã trình bày'],
  ['V3.D1','V.3d · Tiền thiếu chờ xử lý',receivables,'Chi tiết tài sản thiếu chưa rõ nguyên nhân'],
  ['V3.D2','V.3d · Hàng tồn kho thiếu chờ xử lý',receivables,'Chi tiết tài sản thiếu chưa rõ nguyên nhân'],
  ['V3.D3','V.3d · TSCĐ thiếu chờ xử lý',receivables,'Chi tiết tài sản thiếu chưa rõ nguyên nhân'],
  ['V3.D4','V.3d · Tài sản khác thiếu chờ xử lý',receivables,'Chi tiết tài sản thiếu chưa rõ nguyên nhân'],
  ['V3.E','V.3đ · Tổng giá trị nợ xấu (trước dự phòng)',receivables,'Sổ công nợ quá hạn hoặc khó thu hồi; không đồng nhất với dự phòng'],
  ['V8.P','V.8 · Chi phí trả trước',assets,'Số dư Nợ TK 242 đầu/cuối năm'],
  ['V8.R','V.8 · Các khoản phải thu của Nhà nước',assets,'Thuế và khoản khác nộp thừa, không gồm thuế GTGT được khấu trừ'],
] as const;

export const TT133_B09_OTHER_ASSETS:readonly Indicator[]=[
  ...sources.map(([code,label,reference,input])=>noteRow(code,label,reference,input,{sign:'non-negative'})),
  ...([
    ['V2.A','Cộng chứng khoán kinh doanh',investments,['V2.A1','V2.A2','V2.A3']],
    ['V2.B','Cộng đầu tư nắm giữ đến ngày đáo hạn',investments,['V2.B1','V2.B2']],
    ['V2.C','Cộng dự phòng tổn thất đầu tư tài chính (trị số dương)',investments,['V2.C1','V2.C2']],
    ['V3.C','Cộng phải thu khác trước dự phòng',receivables,['V3.C1','V3.C2','V3.C3','V3.C4']],
    ['V3.D','Cộng tài sản thiếu chờ xử lý',receivables,['V3.D1','V3.D2','V3.D3','V3.D4']],
  ] as const).map(([code,label,reference,codes])=>noteSum(code,code.slice(0,2)+' · '+label,reference,plus(codes))),
];

export const TT133_B09_OTHER_ASSET_TIES=[
  {note:'V2.A',simple:plus(['121']),classified:plus(['121']),reference:investments},
  {note:'V2.B',simple:plus(['122']),classified:plus(['123','253']),reference:investments},
  {note:'V2.C',simple:[{code:'124',sign:-1}],classified:[{code:'122',sign:-1},{code:'252',sign:-1}],reference:investments},
  {note:'V2.C1',classified:[{code:'122',sign:-1}],reference:investments},
  {note:'V2.C2',classified:[{code:'252',sign:-1}],reference:investments},
  {note:'V3.C',simple:plus(['134']),classified:plus(['133','214']),reference:receivables},
  {note:'V3.D',simple:plus(['135']),classified:plus(['134']),reference:receivables},
] satisfies {note:string;simple?:readonly Term[];classified:readonly Term[];reference:typeof investments}[];
export const TT133_B09_OTHER_ASSET_TOTAL={simple:'182',classified:['152','260'],reference:assets,terms:plus(['V8.P','V8.R'])};
