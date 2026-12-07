import type {Indicator,LegalReference,Term} from './core.ts';

export const TT133_FIXED_REFERENCE:LegalReference={
  document:'133/2016/TT-BTC',section:'Phụ lục 2 · B09-DNN · V.5 · Công báo 1105+1106',page:13,
  url:'https://congbao.chinhphu.vn/tai-ve-van-ban-so-133-2016-tt-btc-21048-15526?format=pdf#page=12',
};
const groups=[
  ['V5.A','TSCĐ hữu hình'],['V5.B','TSCĐ vô hình'],['V5.C','TSCĐ thuê tài chính'],
] as const;
export const TT133_FIXED_NOTES:readonly Indicator[]=groups.flatMap(([key,label])=>{
  const base={reference:TT133_FIXED_REFERENCE,sign:'non-negative' as const};
  return [
    {...base,code:key+'.G',label:'V.5 · '+label+' · Nguyên giá',input:'Số dư nguyên giá trên B09 V.5'},
    {...base,code:key+'.D',label:'V.5 · '+label+' · Hao mòn lũy kế (trị số dương)',input:'Số dư hao mòn trên B09 V.5, theo trị số'},
    {...base,code:key+'.N',label:'V.5 · '+label+' · Giá trị còn lại',terms:[{code:key+'.G',sign:1},{code:key+'.D',sign:-1}]},
  ];
});
export const TT133_FIXED_TIES=[
  {simple:'151',classified:'221',terms:groups.map(([key]):Term=>({code:key+'.G',sign:1}))},
  {simple:'152',classified:'222',terms:groups.map(([key]):Term=>({code:key+'.D',sign:-1}))},
  {simple:'150',classified:'220',terms:groups.map(([key]):Term=>({code:key+'.N',sign:1}))},
] as const;
