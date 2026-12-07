import type {Indicator,LegalReference} from './core.ts';

const reference:LegalReference={
  document:'99/2025/TT-BTC',section:'Phụ lục IV · B09-DN V.12.1 · Công báo 1577+1578',page:68,
  url:'https://congbao.chinhphu.vn/tai-ve-van-ban-so-99-2025-tt-btc-46529-59652?format=pdf#page=67',
};
const groups=[
  ['AS','151','Súc vật lấy sản phẩm một lần ngắn hạn'],['AL','236','Súc vật lấy sản phẩm một lần dài hạn'],
  ['CS','152','Cây trồng theo mùa vụ/lấy sản phẩm một lần ngắn hạn'],['CL','237','Cây trồng theo mùa vụ/lấy sản phẩm một lần dài hạn'],
  ['I','232','Súc vật cho sản phẩm định kỳ chưa trưởng thành'],
] as const;
export const TT99_B09_BIOLOGY_TIES=groups.map(([key,b01])=>({code:'V12.1.'+key,b01,reference}));
export const TT99_B09_BIOLOGY:readonly Indicator[]=[
  ...groups.map(([key,,item]):Indicator=>({code:'V12.1.'+key,label:'V.12.1 · Giá gốc · '+item,reference,sign:'non-negative',
    input:'Chỉ dùng giá gốc đầu/cuối năm theo nhóm, không dùng giá trị có thể thu hồi hoặc số đã trừ dự phòng'})),
  {code:'V12.1.AT',label:'V.12.1 · Cộng giá gốc súc vật lấy sản phẩm một lần',reference,sign:'non-negative',
    terms:[{code:'V12.1.AS',sign:1},{code:'V12.1.AL',sign:1}]},
  {code:'V12.1.CT',label:'V.12.1 · Cộng giá gốc cây trồng theo mùa vụ/lấy sản phẩm một lần',reference,sign:'non-negative',
    terms:[{code:'V12.1.CS',sign:1},{code:'V12.1.CL',sign:1}]},
];
