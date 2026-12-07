import { b09Reference,noteRow } from './b09-extra.ts';
import type {Indicator} from './core.ts';

const movements=[
  ['V9.G','TSCĐ hữu hình · nguyên giá','V.9',64], ['V9.D','TSCĐ hữu hình · hao mòn','V.9',65],
  ['V10.G','TSCĐ vô hình · nguyên giá','V.10',66], ['V10.D','TSCĐ vô hình · hao mòn','V.10',66],
  ['V11.G','TSCĐ thuê tài chính · nguyên giá','V.11',67], ['V11.D','TSCĐ thuê tài chính · hao mòn','V.11',67],
  ['V12.2.G','Súc vật trưởng thành · nguyên giá','V.12.2',69], ['V12.2.D','Súc vật trưởng thành · hao mòn','V.12.2',69],
  ['V13.R.G','BĐSĐT cho thuê · nguyên giá','V.13a',70], ['V13.R.D','BĐSĐT cho thuê · hao mòn','V.13a',70],
  ['V13.R.N','BĐSĐT cho thuê · giá trị còn lại','V.13a',70],
  ['V13.H.G','BĐSĐT chờ tăng giá · nguyên giá','V.13b',70], ['V13.H.L','BĐSĐT chờ tăng giá · tổn thất','V.13b',71],
  ['V13.H.N','BĐSĐT chờ tăng giá · giá trị còn lại','V.13b',71],
] as const;

export const TT99_B09_MOVEMENT_GROUPS=movements.map(([code,label,section,page])=>
  ({code,label,section,reference:b09Reference('99',section,page)}));
export const TT99_B09_MOVEMENTS:readonly Indicator[]=TT99_B09_MOVEMENT_GROUPS.flatMap(({code,label,section,reference})=>[
  noteRow(code+'.I',section+' · '+label+' · Tổng tăng năm nay',reference,
    'Tổng các biến động làm tăng chỉ tiêu trong kỳ theo bảng thuyết minh',{currentOnly:true,sign:'non-negative'}),
  noteRow(code+'.O',section+' · '+label+' · Tổng giảm năm nay (trị số dương)',reference,
    'Tổng trị tuyệt đối các biến động làm giảm chỉ tiêu, gồm giá trị trong ngoặc nếu mẫu trình bày âm',{currentOnly:true,sign:'non-negative'}),
]);
