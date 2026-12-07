import { b09Reference } from './b09-extra.ts';
import type {Indicator} from './core.ts';
import {TT133_FIXED_REFERENCE} from './tt133-b09-fixed.ts';
import {TT133_B09_DEBT_REF} from './tt133-b09-liabilities.ts';

const tax=b09Reference('133','V.10 · biến động thuế phải nộp',14);
const assets=[['A','hữu hình'],['B','vô hình'],['C','thuê tài chính']] as const;
export const TT133_B09_MOVEMENT_GROUPS=[
  ...assets.flatMap(([key,label])=>[
    {code:'V5.'+key+'.G',label:'V.5 · TSCĐ '+label+' · Nguyên giá',reference:TT133_FIXED_REFERENCE},
    {code:'V5.'+key+'.D',label:'V.5 · TSCĐ '+label+' · Hao mòn lũy kế',reference:TT133_FIXED_REFERENCE},
  ]),
  {code:'V10.T',label:'V.10 · Thuế và khoản phải nộp Nhà nước',reference:tax},
  {code:'V11.1',label:'V.11 · Vay ngắn hạn',reference:TT133_B09_DEBT_REF},
  {code:'V11.2',label:'V.11 · Vay dài hạn',reference:TT133_B09_DEBT_REF},
  {code:'V11.3',label:'V.11 · Nợ gốc thuê tài chính',reference:TT133_B09_DEBT_REF},
] as const;
export const TT133_B09_MOVEMENTS:readonly Indicator[]=TT133_B09_MOVEMENT_GROUPS.flatMap(({code,label,reference})=>
  ([['I','Tăng trong năm'],['O','Giảm trong năm']] as const).map(([suffix,title])=>({
    code:code+'.'+suffix,label:label+' · '+(code==='V10.T' ? suffix==='I'?'Số phải nộp trong năm':'Số đã thực nộp trong năm' : title),reference,sign:'non-negative',currentOnly:true,optional:true,
    input:code==='V10.T'?'Chỉ nhập khi năm có đủ dữ liệu và không có điều chỉnh/chuyển loại ngoài hai cột phát sinh; không dùng số đã nộp làm số còn phải nộp':'Trị số dương của riêng cột '+title.toLowerCase()+' kỳ hiện tại, không nhập vào kỳ so sánh',
  })));
