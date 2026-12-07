import { b09Reference,noteRow } from './b09-extra.ts';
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
  noteRow('V11.PREF','V.11 · Căn cứ đối chiếu ngoài bảng: cổ phiếu ưu đãi là nợ đã gộp tại B01',
    b09Reference('133','V.11 · đối chiếu phạm vi với B01a.316 hoặc B01b.416, .425',15),
    'Nhập số thuộc chỉ tiêu B01 từ sổ chi tiết; chỉ ghi 0/KPH nếu đã xác nhận. Không cộng vào bảng V.11.',{sign:'non-negative'}),
  ...rows('V12',TT133_B09_PROVISIONS_REF,['V.12 · Dự phòng bảo hành sản phẩm, hàng hóa',
    'V.12 · Dự phòng bảo hành công trình xây dựng','V.12 · Dự phòng phải trả khác'],'V.12 · Cộng dự phòng phải trả'),
];
