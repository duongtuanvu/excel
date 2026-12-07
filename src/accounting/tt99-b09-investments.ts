import type {Indicator,LegalReference,Term} from './core.ts';

const ref=(part:string,page:number):LegalReference=>({
  document:'99/2025/TT-BTC',section:'Phụ lục IV · B09-DN '+part+' · Công báo 1577+1578',page,
  url:'https://congbao.chinhphu.vn/tai-ve-van-ban-so-99-2025-tt-btc-46529-59652?format=pdf#page='+(page-1),
});
const trading=ref('V.2a',57), htm=ref('V.2b',58), equity=ref('V.2c',59);
const otherShort=ref('V.4a',60),otherLong=ref('V.4b',61),construction=ref('V.8b',64);
const label=(code:string,b01:string,title:string,reference:LegalReference,sign:Term['sign']=1)=>({code,b01,title,reference,sign});
export const TT99_B09_INVESTMENT_TIES=[
  label('V2A.G','121','V.2a · Tổng giá gốc chứng khoán kinh doanh',trading),
  label('V2A.D','122','V.2a · Tổng dự phòng chứng khoán kinh doanh (trị số dương)',trading,-1),
  label('V2B.SG','123','V.2b · Giá gốc nắm giữ đến đáo hạn ngắn hạn (không gồm tương đương tiền)',htm),
  label('V2B.SD','124','V.2b · Dự phòng nắm giữ đến đáo hạn ngắn hạn (trị số dương)',htm,-1),
  label('V2B.LG','265','V.2b · Giá gốc nắm giữ đến đáo hạn dài hạn',htm),
  label('V2B.LD','266','V.2b · Dự phòng nắm giữ đến đáo hạn dài hạn (trị số dương)',htm,-1),
  label('V2C.C','261','V.2c · Giá gốc đầu tư vào công ty con',equity),
  label('V2C.J','262','V.2c · Giá gốc đầu tư vào công ty liên doanh, liên kết',equity),
  label('V2C.BS','125','V.2c · Giá gốc BCC ngắn hạn không đồng kiểm soát, hưởng lợi theo LNST',equity),
  label('V2C.DS','126','V.2c · Dự phòng riêng của BCC ngắn hạn tại mã 125 (trị số dương)',equity,-1),
  label('V2C.OL','263','V.2c · Giá gốc đầu tư góp vốn đơn vị khác thuộc mã 263 (loại BCC ngắn hạn)',equity),
  label('V2C.DL','264','V.2c · Dự phòng các khoản thuộc mã 261–263, không gồm mã 126 và 266 (trị số dương)',equity,-1),
  label('V4.S','135','V.4a · Giá trị ghi sổ phải thu khác ngắn hạn (gồm phần BCC thuộc phạm vi)',otherShort),
  label('V4.L','215','V.4b · Giá trị ghi sổ phải thu khác dài hạn (gồm phần BCC thuộc phạm vi)',otherLong),
  label('V8B.G','252','V.8b · Cộng giá gốc chi phí XDCB dở dang',construction),
] as const;
const note=(code:string,label:string,reference:LegalReference):Indicator=>({
  code,label,reference,sign:'non-negative',input:'Số đầu/cuối năm đã phân loại đúng phạm vi, không dùng giá trị hợp lý hoặc có thể thu hồi thay số ghi sổ',
});
const parts=['Mua sắm','Xây dựng cơ bản','Sửa chữa, bảo dưỡng định kỳ','Nâng cấp, cải tạo TSCĐ'];
export const TT99_B09_INVESTMENT_NOTES:readonly Indicator[]=[
  ...TT99_B09_INVESTMENT_TIES.filter(row=>row.code!=='V8B.G').map(row=>note(row.code,row.title,row.reference)),
  ...parts.map((part,i)=>note('V8B.'+(i+1),'V.8b · Giá gốc · '+part,construction)),
  {code:'V8B.G',label:'V.8b · Cộng giá gốc chi phí XDCB dở dang',reference:construction,sign:'non-negative',
    terms:parts.map((_,i):Term=>({code:'V8B.'+(i+1),sign:1}))},
];
