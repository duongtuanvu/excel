import type {Indicator,LegalReference,Term} from './core.ts';

const reference=(section:string):LegalReference=>({
  document:'133/2016/TT-BTC',section:'Phụ lục 2 · B09-DNN '+section+' · Công báo 1105+1106',page:15,
  url:'https://congbao.chinhphu.vn/tai-ve-van-ban-so-133-2016-tt-btc-21048-15526?format=pdf#page=14',
});
export const TT133_B09_DEBT_REF=reference('V.11');
export const TT133_B09_PROVISIONS_REF=reference('V.12');
const rows=(prefix:string,ref:LegalReference,labels:readonly string[],total:string):Indicator[]=>{
  const detail=labels.map((label,i):Indicator=>({code:prefix+'.'+(i+1),label,reference:ref,sign:'non-negative',
    input:'Số dư đầu/cuối năm trên thuyết minh; không cộng các dòng “Trong đó”'}));
  const terms=detail.map(({code}):Term=>({code,sign:1}));
  return [...detail,{code:prefix+'.T',label:total,reference:ref,sign:'non-negative',terms}];
};
export const TT133_B09_LIABILITIES:readonly Indicator[]=[
  ...rows('V11',TT133_B09_DEBT_REF,['V.11 · Vay ngắn hạn','V.11 · Vay dài hạn','V.11 · Các khoản nợ gốc thuê tài chính'],
    'V.11 · Cộng vay và nợ gốc thuê tài chính'),
  ...rows('V12',TT133_B09_PROVISIONS_REF,['V.12 · Dự phòng bảo hành sản phẩm, hàng hóa',
    'V.12 · Dự phòng bảo hành công trình xây dựng','V.12 · Dự phòng phải trả khác'],'V.12 · Cộng dự phòng phải trả'),
];
