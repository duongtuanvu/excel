import type {Indicator,LegalReference,Term} from './core.ts';

const ref=(part:string,page:number):LegalReference=>({
  document:'99/2025/TT-BTC',section:'Phụ lục IV · B09-DN '+part+' · Công báo 1577+1578',page,
  url:'https://congbao.chinhphu.vn/tai-ve-van-ban-so-99-2025-tt-btc-46529-59652?format=pdf#page='+(page-1),
});
export const TT99_B09_MATURE_LIVESTOCK={prefix:'V12.2',label:'Súc vật cho sản phẩm định kỳ đã trưởng thành',
  balance:['234','235','233'],reference:ref('V.12.2',69)} as const;
export const TT99_B09_PROPERTY_REF=ref('V.13a–b',70);
const holding=ref('V.13b (tiếp)',71);
export const TT99_B09_OTHER_PAYABLE_REF=ref('V.21a–b',75);

const term=(code:string,sign:1|-1=1):Term=>({code,sign});
const note=(code:string,label:string,reference:LegalReference):Indicator=>({
  code,label,reference,sign:'non-negative',input:'Tổng theo bảng thuyết minh tại đầu/cuối năm; không dùng số phát sinh',
});
const total=(code:string,label:string,reference:LegalReference,terms:Term[]):Indicator=>({
  code,label,reference,sign:'non-negative',terms,
});
export const TT99_B09_PROPERTY_TIES=[
  {code:'241',terms:[term('V13.R.G'),term('V13.H.G'),term('V13.H.L',-1)]},
  {code:'242',terms:[term('V13.R.D',-1)]},
  {code:'240',terms:[term('V13.R.N'),term('V13.H.N')]},
] as const;

const shortPayables=['Tài sản thừa chờ giải quyết','Kinh phí công đoàn','Bảo hiểm xã hội','Bảo hiểm y tế',
  'Bảo hiểm thất nghiệp','Nhận ký quỹ, ký cược ngắn hạn','Phải trả, phải nộp khác'];
const longPayables=['Nhận ký quỹ, ký cược dài hạn','Phải trả, phải nộp khác'];
const payableNotes=(stem:string,label:string,parts:string[],reference:LegalReference):Indicator[]=>[
  ...parts.map((part,i)=>note(stem+'.'+(i+1),'V.21 · '+label+' · '+part,reference)),
  total(stem,'V.21 · Cộng phải trả khác '+label,reference,parts.map((_,i)=>term(stem+'.'+(i+1)))),
];
export const TT99_B09_OTHER_PAYABLE_TIES=[
  {code:'V21.S',b01:'320',reference:TT99_B09_OTHER_PAYABLE_REF},
  {code:'V21.L',b01:'338',reference:ref('V.21b (tiếp)',76)},
] as const;
export const TT99_B09_PROPERTY:readonly Indicator[]=[
  note('V13.R.G','V.13a · BĐSĐT cho thuê · Nguyên giá',TT99_B09_PROPERTY_REF),
  note('V13.R.D','V.13a · BĐSĐT cho thuê · Hao mòn lũy kế (trị số dương)',TT99_B09_PROPERTY_REF),
  total('V13.R.N','V.13a · BĐSĐT cho thuê · Giá trị còn lại',TT99_B09_PROPERTY_REF,[term('V13.R.G'),term('V13.R.D',-1)]),
  note('V13.H.G','V.13b · BĐSĐT chờ tăng giá · Nguyên giá trước tổn thất',TT99_B09_PROPERTY_REF),
  note('V13.H.L','V.13b · BĐSĐT chờ tăng giá · Tổn thất lũy kế (trị số dương)',holding),
  total('V13.H.N','V.13b · BĐSĐT chờ tăng giá · Giá trị còn lại',holding,[term('V13.H.G'),term('V13.H.L',-1)]),
  ...payableNotes('V21.S','ngắn hạn',shortPayables,TT99_B09_OTHER_PAYABLE_REF),
  ...payableNotes('V21.L','dài hạn',longPayables,TT99_B09_OTHER_PAYABLE_TIES[1].reference),
];
