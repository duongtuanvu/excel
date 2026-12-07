import type {Indicator,LegalReference,Term} from './core.ts';
const link='https://congbao.chinhphu.vn/tai-ve-van-ban-so-133-2016-tt-btc-21048-15526?format=pdf#page=';
const ref=(section:string,page:number):LegalReference=>({document:'133/2016/TT-BTC',
  section:'Phụ lục 2 · B09-DNN '+section+' · Công báo 1105+1106',page,url:link+(page-1)});
const tax=ref('V.10',14), equity=ref('V.13a',15);
export const TT133_B09_TAX_EQUITY_TIES=[
  {code:'V10.T',simple:['313'],classified:['413'],reference:tax},
  {code:'V13.C1',simple:['411'],classified:['511'],reference:equity},
  {code:'V13.C2',simple:['412'],classified:['512'],reference:equity},
  {code:'V13.C3',simple:['413'],classified:['513'],reference:equity},
  {code:'V13.C4',simple:['414'],classified:['514'],reference:equity},
  {code:'V13.C5',simple:['415'],classified:['515'],reference:equity},
  {code:'V13.C6',simple:['416','417'],classified:['516','517'],reference:equity},
  {code:'V13.T',simple:['400'],classified:['500'],reference:equity},
] as const;
const equityColumns=['Vốn góp của chủ sở hữu','Thặng dư vốn cổ phần','Vốn khác của chủ sở hữu',
  'Cổ phiếu quỹ (giữ dấu âm như B01)','Chênh lệch tỷ giá','Lợi nhuận sau thuế chưa phân phối và các quỹ'];
export const TT133_B09_TAX_EQUITY:readonly Indicator[]=[
  {code:'V10.T',label:'V.10 · Cộng thuế và các khoản phải nộp Nhà nước tại ngày báo cáo',
    reference:tax,sign:'non-negative',input:'Tổng số còn phải nộp tại đầu/cuối năm; không dùng số phát sinh hoặc đã nộp trong kỳ'},
  ...equityColumns.map((label,i):Indicator=>({code:'V13.C'+(i+1),label:'V.13a · '+label,reference:equity,
    ...(i===3?{sign:'non-positive' as const}:{}),input:'Số dư trình bày đầu/cuối năm, giữ dấu nguồn'})),
  {code:'V13.T',label:'V.13a · Cộng vốn chủ sở hữu',reference:equity,
    terms:equityColumns.map((_,i):Term=>({code:'V13.C'+(i+1),sign:1}))},
];
