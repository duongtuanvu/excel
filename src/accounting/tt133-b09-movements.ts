import type {Indicator} from './core.ts';
import {TT133_FIXED_REFERENCE} from './tt133-b09-fixed.ts';
import {TT133_B09_DEBT_REF} from './tt133-b09-liabilities.ts';

const assets=[['A','hữu hình'],['B','vô hình'],['C','thuê tài chính']] as const;
export const TT133_B09_MOVEMENT_GROUPS=[
  ...assets.flatMap(([key,label])=>[
    {code:'V5.'+key+'.G',label:'V.5 · TSCĐ '+label+' · Nguyên giá',reference:TT133_FIXED_REFERENCE},
    {code:'V5.'+key+'.D',label:'V.5 · TSCĐ '+label+' · Hao mòn lũy kế',reference:TT133_FIXED_REFERENCE},
  ]),
  {code:'V11.1',label:'V.11 · Vay ngắn hạn',reference:TT133_B09_DEBT_REF},
  {code:'V11.2',label:'V.11 · Vay dài hạn',reference:TT133_B09_DEBT_REF},
  {code:'V11.3',label:'V.11 · Nợ gốc thuê tài chính',reference:TT133_B09_DEBT_REF},
] as const;
export const TT133_B09_MOVEMENTS:readonly Indicator[]=TT133_B09_MOVEMENT_GROUPS.flatMap(({code,label,reference})=>
  ([['I','Tăng trong năm'],['O','Giảm trong năm']] as const).map(([suffix,title])=>({
    code:code+'.'+suffix,label:label+' · '+title,reference,sign:'non-negative',currentOnly:true,optional:true,
    input:'Trị số dương của riêng cột '+title.toLowerCase()+' kỳ hiện tại, không nhập vào kỳ so sánh',
  })));
