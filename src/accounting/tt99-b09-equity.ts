import { b09Reference,noteRow,noteSum,plus } from './b09-extra.ts';
import type { Indicator } from './core.ts';

const other=b09Reference('99','V.15 · số dư tài sản khác theo kỳ hạn',71);
const equity=b09Reference('99','V.27a · bảng biến động vốn chủ sở hữu',80);
const shares=b09Reference('99','V.27b · chi tiết vốn góp',80);
const capital=b09Reference('99','V.27c · giao dịch vốn góp và phân phối',81);
const rent=b09Reference('99','V.30a · tiền thuê hoạt động không hủy ngang',83);
const others=[
  {code:'V15.S',label:'V.15a · Tài sản ngắn hạn khác',b01:'165',reference:other},
  {code:'V15.L',label:'V.15b · Tài sản dài hạn khác',b01:'274',reference:other},
] as const;
const equityColumns=[
  ['V27A.C1','Vốn góp của chủ sở hữu',['411']],
  ['V27A.C2','Thặng dư vốn',['412']],
  ['V27A.C3','Quyền chọn chuyển đổi trái phiếu',['413']],
  ['V27A.C4','Vốn khác của chủ sở hữu',['414']],
  ['V27A.C5','Chênh lệch đánh giá lại tài sản',['416']],
  ['V27A.C6','Chênh lệch tỷ giá hối đoái',['417']],
  ['V27A.C7','LNST chưa phân phối và các quỹ',['418','419','420']],
  ['V27A.C8','Các khoản mục vốn chủ sở hữu còn lại (gồm cổ phiếu mua lại, giữ dấu)',['415']],
] as const;

export const TT99_B09_EQUITY_TIES=[
  ...others.map(({code,b01,reference})=>({code,balance:plus([b01]),reference})),
  ...equityColumns.map(([code,,codes])=>({code,balance:plus(codes),reference:equity})),
  {code:'V27A.T',balance:plus(['400']),reference:equity},
  {code:'V27B.T',balance:plus(['411']),reference:shares},
];
export const TT99_B09_CAPITAL_REF=capital;
export const TT99_B09_EQUITY:readonly Indicator[]=[
  ...others.map(({code,label,reference})=>noteRow(code,label,reference,'Chỉ phần tài sản khác của kỳ hạn tương ứng; không gồm các dòng riêng như thuế hay chi phí chờ phân bổ',{sign:'non-negative'})),
  noteSum('V15.T','V.15 · Cộng tài sản khác theo kỳ hạn',other,plus(['V15.S','V15.L'])),
  ...equityColumns.map(([code,label])=>noteRow(code,'V.27a · '+label,equity,'Số dư đầu/cuối năm của cột tương ứng, giữ dấu nguồn')),
  noteSum('V27A.T','V.27a · Cộng số dư vốn chủ sở hữu',equity,plus(equityColumns.map(([code])=>code))),
  noteRow('V27B.P','V.27b · Vốn góp công ty mẹ (nếu có)',shares,'Sổ chi tiết vốn góp theo chủ sở hữu',{sign:'non-negative'}),
  noteRow('V27B.O','V.27b · Vốn góp của các đối tượng khác',shares,'Sổ chi tiết vốn góp theo chủ sở hữu',{sign:'non-negative'}),
  noteSum('V27B.T','V.27b · Cộng chi tiết vốn góp',shares,plus(['V27B.P','V27B.O'])),
  noteRow('V27C.B','V.27c · Vốn góp đầu năm của năm tương ứng',capital,'Sổ chi tiết biến động phần vốn góp',{sign:'non-negative'}),
  noteRow('V27C.I','V.27c · Vốn góp tăng trong năm',capital,'Sổ chi tiết tăng vốn góp',{sign:'non-negative'}),
  noteRow('V27C.O','V.27c · Vốn góp giảm trong năm (trị số dương)',capital,'Sổ chi tiết giảm vốn góp',{sign:'non-negative'}),
  noteSum('V27C.E','V.27c · Vốn góp cuối năm của năm tương ứng',capital,[...plus(['V27C.B','V27C.I']),{code:'V27C.O',sign:-1}]),
  noteRow('V27C.D','V.27c · Cổ tức, lợi nhuận đã chia',capital,'Nghị quyết và sổ chi tiết phân phối, không coi là biến động vốn góp',{sign:'non-negative'}),
  ...['Từ 1 năm trở xuống','Trên 1 năm đến 5 năm','Trên 5 năm'].map((label,i)=>noteRow('V30A.'+(i+1),'V.30a · '+label,rent,'Tiền thuê tối thiểu theo hợp đồng thuê hoạt động không hủy ngang',{sign:'non-negative'})),
  noteSum('V30A.T','V.30a · Tổng tiền thuê tối thiểu trong tương lai',rent,plus(['V30A.1','V30A.2','V30A.3'])),
];
