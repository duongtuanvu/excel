import type {Indicator,LegalReference,Term} from './core.ts';

const ref=(part:string,page:number):LegalReference=>({
  document:'133/2016/TT-BTC',section:'Phụ lục 2 · B09-DNN · '+part+' · Công báo 1105+1106',page,
  url:'https://congbaocdn.chinhphu.vn/CongBaoCP/VanBan/2016/8/21048/15526-1-1332016tt-btc15583pdf#page='+(page-1),
});
const property=ref('V.6',13), payables=ref('V.9c',14);
const t=(code:string,sign:1|-1=1):Term=>({code,sign});
const note=(code:string,label:string,reference:LegalReference):Indicator=>({
  code,label,reference,sign:'non-negative',input:'Số thuyết minh tại đầu/cuối năm theo đúng nhóm (trị số không âm)',
});
const total=(code:string,label:string,reference:LegalReference,terms:Term[]):Indicator=>({
  code,label,reference,sign:'non-negative',terms,
});
export const TT133_B09_PROPERTY:readonly Indicator[]=[
  note('V6.R.G','V.6a · BĐSĐT cho thuê · Nguyên giá',property),
  note('V6.R.D','V.6a · BĐSĐT cho thuê · Hao mòn lũy kế (trị số dương)',property),
  total('V6.R.N','V.6a · BĐSĐT cho thuê · Giá trị còn lại',property,[t('V6.R.G'),t('V6.R.D',-1)]),
  note('V6.H.G','V.6b · BĐSĐT chờ tăng giá · Nguyên giá trước hao mòn chuyển sang và tổn thất',property),
  note('V6.H.D','V.6b · BĐSĐT chờ tăng giá · Hao mòn từ tài sản chuyển sang',property),
  note('V6.H.L','V.6b · BĐSĐT chờ tăng giá · Tổn thất do suy giảm giá trị',property),
  total('V6.H.N','V.6b · BĐSĐT chờ tăng giá · Giá trị còn lại',property,[t('V6.H.G'),t('V6.H.D',-1),t('V6.H.L',-1)]),
  note('V9.C.1','V.9c · Chi phí phải trả',payables),
  note('V9.C.2','V.9c · Phải trả nội bộ khác (không gồm vốn kinh doanh)',payables),
  note('V9.C.3','V.9c · Phải trả, phải nộp khác (tổng nhóm, không nhập lại các dòng con)',payables),
  total('V9.C','V.9c · Tổng phải trả khác, không cộng riêng nợ quá hạn',payables,[t('V9.C.1'),t('V9.C.2'),t('V9.C.3')]),
];
export const TT133_B09_PROPERTY_TIES=[
  {simple:'160',classified:'230',terms:[t('V6.R.N'),t('V6.H.N')],reference:property},
  {simple:'162',classified:'232',terms:[t('V6.R.D',-1)],reference:property},
] as const;
export const TT133_B09_OTHER_PAYABLE={simple:['315'],classified:['415','424'],reference:payables} as const;
