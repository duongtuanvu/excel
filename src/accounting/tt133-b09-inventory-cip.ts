import type {Indicator,LegalReference,Term} from './core.ts';
const link='https://congbao.chinhphu.vn/tai-ve-van-ban-so-133-2016-tt-btc-21048-15526?format=pdf#page=';
const ref=(section:string,page:number):LegalReference=>({
  document:'133/2016/TT-BTC',section:'Phụ lục 2 · B09-DNN · '+section+' · Công báo 1105+1106',page,url:link+(page-1),
});
const inventory=['Hàng đang đi trên đường','Nguyên liệu, vật liệu','Công cụ, dụng cụ','Chi phí sản xuất kinh doanh dở dang',
  'Thành phẩm','Hàng hóa','Hàng gửi đi bán'];
const work=['Mua sắm','Xây dựng cơ bản','Sửa chữa lớn TSCĐ'];
const descriptors=[
  {prefix:'V4',heading:'V.4',name:'hàng tồn kho trước dự phòng',labels:inventory,reference:ref('V.4',12),simple:'141',classified:'141'},
  {prefix:'V7',heading:'V.7',name:'xây dựng cơ bản dở dang',labels:work,reference:ref('V.7',14),simple:'170',classified:'240'},
] as const;
export const TT133_OTHER_BALANCE_NOTES:readonly Indicator[]=descriptors.flatMap(def=>{
  const codes=def.labels.map((label,i)=>({code:def.prefix+'.'+(i+1),label:def.heading+' · '+label,
    reference:def.reference,sign:'non-negative' as const,input:'Số cuối năm hoặc đầu năm trên thuyết minh'}));
  return [...codes,{code:def.prefix+'.T',label:def.heading+' · Cộng '+def.name,
    sign:'non-negative' as const,reference:def.reference,terms:codes.map((item):Term=>({code:item.code,sign:1}))}];
});
export const TT133_OTHER_BALANCE_TIES=descriptors.map(({prefix,heading,name,reference,simple,classified})=>({
  code:prefix+'.T',heading,name,reference,simple,classified,
}));
