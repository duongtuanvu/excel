import type {Indicator,LegalReference} from './core.ts';

const accrued:LegalReference={
  document:'99/2025/TT-BTC',section:'Phụ lục IV · B09-DN V.20 · Công báo 1577+1578',page:75,
  url:'https://congbao.chinhphu.vn/tai-ve-van-ban-so-99-2025-tt-btc-46529-59652?format=pdf#page=74',
};
const deferred:LegalReference={...accrued,section:accrued.section.replace('V.20','V.22'),page:76,
  url:accrued.url.replace('#page=74','#page=75')};
export const TT99_B09_ACCRUAL_TIES=[
  {code:'V20.S',b01:'316',label:'V.20 · Chi phí phải trả ngắn hạn',reference:accrued},
  {code:'V20.L',b01:'334',label:'V.20 · Chi phí phải trả dài hạn',reference:accrued},
  {code:'V22.S',b01:'319',label:'V.22 · Doanh thu chờ phân bổ ngắn hạn',reference:deferred},
  {code:'V22.L',b01:'337',label:'V.22 · Doanh thu chờ phân bổ dài hạn',reference:deferred},
] as const;
export const TT99_B09_ACCRUALS:readonly Indicator[]=[
  ...TT99_B09_ACCRUAL_TIES.map(({b01,...row})=>({...row,sign:'non-negative' as const,input:'Số thuyết minh đầu/cuối năm theo kỳ hạn đã phân loại'})),
  {code:'V20.T',label:'V.20 · Cộng chi phí phải trả',reference:accrued,sign:'non-negative',
    terms:[{code:'V20.S',sign:1},{code:'V20.L',sign:1}]},
];
