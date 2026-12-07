import type {Indicator,LegalReference,Term} from './core.ts';

const source='https://congbao.chinhphu.vn/tai-ve-van-ban-so-99-2025-tt-btc-46529-59652?format=pdf#page=';
const reference=(section:string,page:number):LegalReference=>({
  document:'99/2025/TT-BTC',section:'Phụ lục IV · B09-DN '+section+' · Công báo 1577+1578',page,url:source+(page-1),
});
const shortage61=reference('V.5',61), shortage62=reference('V.5 (tiếp)',62), prepaid=reference('V.14',71);
const shortage=['Tiền','Hàng tồn kho','TSCĐ','Tài sản khác'];
export const TT99_B09_ASSET_TIES=[
  {code:'V5.T',b01:'137',reference:shortage62},
  {code:'V14.S',b01:'161',reference:prepaid},
  {code:'V14.L',b01:'271',reference:prepaid},
] as const;
const note=(code:string,label:string,reference:LegalReference):Indicator=>({
  code,label,reference,sign:'non-negative',input:'Số tại đầu/cuối năm, giữ nguyên căn cứ nguồn',
});
export const TT99_B09_ASSETS:readonly Indicator[]=[
  ...shortage.map((label,i)=>note('V5.'+(i+1),'V.5 · Giá trị thiếu chờ xử lý · '+label,i<2?shortage61:shortage62)),
  {code:'V5.T',label:'V.5 · Cộng giá trị tài sản thiếu chờ xử lý',reference:shortage62,sign:'non-negative',
    terms:shortage.map((_,i):Term=>({code:'V5.'+(i+1),sign:1}))},
  note('V14.S','V.14 · Chi phí chờ phân bổ ngắn hạn',prepaid),
  note('V14.L','V.14 · Chi phí chờ phân bổ dài hạn',prepaid),
  {code:'V14.T',label:'V.14 · Cộng chi phí chờ phân bổ',reference:prepaid,sign:'non-negative',
    terms:[{code:'V14.S',sign:1},{code:'V14.L',sign:1}]},
];
