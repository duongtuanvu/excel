import type {Indicator,LegalReference} from './core.ts';
const ref=(section:string):LegalReference=>({
  document:'99/2025/TT-BTC',section:'Phụ lục IV · B09-DN '+section+' · Công báo 1577+1578',page:74,
  url:'https://congbao.chinhphu.vn/tai-ve-van-ban-so-99-2025-tt-btc-46529-59652?format=pdf#page=73',
});
const dividend=ref('V.18'), tax=ref('V.19a');
export const TT99_B09_TAX_DIVIDEND_TIES=[
  {code:'V18.T',b01:'313',label:'V.18 · Phải trả cổ tức, lợi nhuận',reference:dividend},
  {code:'V19.S',b01:'314',label:'V.19a · Thuế và các khoản phải nộp Nhà nước ngắn hạn',reference:tax},
  {code:'V19.L',b01:'333',label:'V.19a · Thuế và các khoản phải nộp Nhà nước dài hạn',reference:tax},
] as const;
export const TT99_B09_TAX_DIVIDENDS:readonly Indicator[]=[
  ...TT99_B09_TAX_DIVIDEND_TIES.map(({code,label,reference}):Indicator=>({code,label,reference,
    sign:'non-negative',input:'Số dư đầu/cuối năm, không phải số phát sinh hoặc số đã chi/nộp'})),
  {code:'V19.T',label:'V.19a · Cộng thuế và các khoản còn phải nộp Nhà nước',reference:tax,sign:'non-negative',
    terms:[{code:'V19.S',sign:1},{code:'V19.L',sign:1}]},
];
