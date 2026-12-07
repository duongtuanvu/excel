import type {Indicator,LegalReference} from './core.ts';

const reference:LegalReference={
  document:'99/2025/TT-BTC',section:'Phụ lục IV · B09-DN V.16d · Công báo 1577+1578',page:72,
  url:'https://congbao.chinhphu.vn/tai-ve-van-ban-so-99-2025-tt-btc-46529-59652?format=pdf#page=71',
};
const schedule=[
  ['1','Từ 1 năm trở xuống'],['2','Trên 1 năm đến 5 năm'],['3','Trên 5 năm'],
  ['R','Nợ thuê tài chính từ các bên liên quan'],['T','Cộng theo báo cáo'],
] as const;
export const TT99_B09_LEASE_SCHEDULE:readonly Indicator[]=schedule.flatMap(([id,name])=>{
  const stem='V16D.'+id;
  const base={reference,sign:'non-negative' as const};
  return [
    {...base,code:stem+'.I',label:'V.16d · '+name+' · Trả tiền lãi thuê',input:'Số thuyết minh của năm nay hoặc năm trước'},
    {...base,code:stem+'.P',label:'V.16d · '+name+' · Trả nợ gốc',input:'Số thuyết minh của năm nay hoặc năm trước'},
    {...base,code:stem+'.A',label:'V.16d · '+name+' · Tổng khoản thanh toán',
      terms:[{code:stem+'.I',sign:1},{code:stem+'.P',sign:1}]},
  ];
});

const overdueReference:LegalReference={
  ...reference,section:'Phụ lục IV · B09-DN V.16đ · Công báo 1577+1578',page:73,
  url:reference.url.replace('#page=71','#page=72'),
};
export const TT99_B09_LEASE_OVERDUE:readonly Indicator[]=(['P','I'] as const).flatMap(kind=>{
  const label=kind==='P'?'gốc':'lãi';
  const stem='V16DD.'+kind;
  const base={reference:overdueReference,sign:'non-negative' as const};
  return [
    {...base,code:stem+'.LOAN',label:'V.16đ · Vay quá hạn chưa trả · '+label,input:'Số dư tại đầu/cuối năm'},
    {...base,code:stem+'.LEASE',label:'V.16đ · Nợ thuê tài chính quá hạn chưa trả · '+label,input:'Số dư tại đầu/cuối năm'},
    {...base,code:stem+'.T',label:'V.16đ · Cộng số quá hạn chưa trả · '+label,
      terms:[{code:stem+'.LOAN',sign:1},{code:stem+'.LEASE',sign:1}]},
  ];
});
