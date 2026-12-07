import { TT99_B09_MOVEMENTS } from './tt99-b09-movements.ts';
import { TT99_B09_SUPPLEMENT } from './tt99-b09-supplement.ts';
import { TT99_B09_EQUITY } from './tt99-b09-equity.ts';
import { TT99_B09_BIOLOGY } from './tt99-b09-biology.ts';
import { TT99_B09_INVESTMENT_NOTES } from './tt99-b09-investments.ts';
import { TT99_B09_MATURE_LIVESTOCK, TT99_B09_PROPERTY } from './tt99-b09-property.ts';
import { TT99_B09_TAX_DIVIDENDS } from './tt99-b09-tax-dividends.ts';
import { TT99_B09_ASSETS } from './tt99-b09-assets.ts';
import { TT99_B09_ACCRUALS } from './tt99-b09-accruals.ts';
import { TT99_B09_LEASE_SCHEDULE, TT99_B09_LEASE_OVERDUE } from './tt99-b09-lease-schedule.ts';
import { TT99_B09_LIABILITIES } from './tt99-b09-liabilities.ts';
import { TT99_B09_EXPENSE_NOTES } from './tt99-b09-expenses.ts';
import type {Form,Indicator,LegalReference} from './core.ts';

export const TT99_B09_CASH_REF:LegalReference={
  document:'99/2025/TT-BTC',section:'Phụ lục IV · B09-DN V.1, Công báo 1577+1578',page:56,
  url:'https://congbao.chinhphu.vn/tai-ve-van-ban-so-99-2025-tt-btc-46529-59652#page=55',
};
export const TT99_B09_INVENTORY_REF:LegalReference={
  document:'99/2025/TT-BTC',section:'Phụ lục IV · B09-DN V.7, Công báo 1577+1578',page:63,
  url:'https://congbao.chinhphu.vn/tai-ve-van-ban-so-99-2025-tt-btc-46529-59652?format=pdf#page=62',
};
export const TT99_B09_INVENTORY_GROUPS=[
  'Hàng mua đang đi đường','Nguyên liệu, vật liệu','Công cụ, dụng cụ','Chi phí sản xuất kinh doanh dở dang',
  'Sản phẩm','Hàng hóa','Hàng gửi đi bán','Nguyên liệu, vật tư tại kho bảo thuế',
] as const;
export const TT99_B09_TAX_REF:LegalReference={
  document:'99/2025/TT-BTC',section:'Phụ lục IV · B09-DN VII.11, Công báo 1577+1578',page:92,
  url:'https://congbao.chinhphu.vn/tai-ve-van-ban-so-99-2025-tt-btc-46529-59652?format=pdf#page=91',
};
const item=(code:string,label:string,reference:LegalReference,sign?:Indicator['sign']):Indicator=>({
  code,label,reference,sign,input:'Số đã trình bày tại dòng thuyết minh tương ứng',
});
const total=(code:string,label:string,reference:LegalReference,terms:string[]):Indicator=>({
  code,label,reference,terms:terms.map(code=>({code,sign:1})),
});
const c=TT99_B09_CASH_REF, t=TT99_B09_TAX_REF;
const incomeRef=(section:string,page:number):LegalReference=>({
  document:'99/2025/TT-BTC',section:'Phụ lục IV · B09-DN '+section+', Công báo 1577+1578',page,
  url:'https://congbao.chinhphu.vn/tai-ve-van-ban-so-99-2025-tt-btc-46529-59652?format=pdf#page='+(page-1),
});
const goods=incomeRef('VII.1a',86), deduct=incomeRef('VII.2',87), re=incomeRef('VII.4',88);
const cogs=incomeRef('VII.3',87), finance=incomeRef('VII.5',88);
const pretax:LegalReference={...t,page:91,url:t.url.replace('#page=91','#page=90')};

const receivable=incomeRef('V.3 · giá trị ghi sổ',59);
const payable=incomeRef('V.17 · số còn phải trả',73);
export const TT99_B09_TRADE_TIES = [
  {code:'V3.S',indicator:'131',label:'V.3 · Phải thu khách hàng ngắn hạn (giá trị ghi sổ)',reference:receivable},
  {code:'V3.L',indicator:'211',label:'V.3 · Phải thu khách hàng dài hạn (giá trị ghi sổ)',reference:{...receivable,page:60,url:receivable.url.replace('#page=58','#page=59')}},
  {code:'V17.S',indicator:'311',label:'V.17 · Phải trả người bán ngắn hạn',reference:payable},
  {code:'V17.L',indicator:'331',label:'V.17 · Phải trả người bán dài hạn',reference:payable},
] as const;

/** Phụ lục IV, chỉ số dư cột Tổng cộng của V.9–V.12.2; không phải mã của mẫu in. */
export const TT99_B09_FIXED_ASSETS = [
  {prefix:'V9',label:'TSCĐ hữu hình',balance:['222','223','221'],reference:incomeRef('V.9',64)},
  {prefix:'V10',label:'TSCĐ vô hình',balance:['228','229','227'],reference:incomeRef('V.10',66)},
  {prefix:'V11',label:'TSCĐ thuê tài chính',balance:['225','226','224'],reference:incomeRef('V.11',67)},
  TT99_B09_MATURE_LIVESTOCK,
] as const;

/** Local IDs for numeric excerpts. The form uses dates for V.1 and reporting years for VII.11. */
export const TT99_B09:Form={id:'B09-DN',title:'Thuyết minh BCTC · Trích tiền, công nợ, tồn kho, TSCĐ, vay, dự phòng, doanh thu và thuế (chưa đầy đủ)',indicators:[
  item('V1.1','V.1 · Tiền mặt không bị hạn chế',c),
  item('V1.2','V.1 · Tiền gửi không kỳ hạn không bị hạn chế',c),
  item('V1.3','V.1 · Tiền đang chuyển không bị hạn chế',c),
  item('V1.4','V.1 · Tương đương tiền không bị hạn chế',c),
  total('V1.T','V.1 · Cộng tiền và tương đương tiền không bị hạn chế',c,['V1.1','V1.2','V1.3','V1.4']),
  ...TT99_B09_TRADE_TIES.map(({code,label,reference})=>item(code,label,reference,'non-negative')),
  ...TT99_B09_FIXED_ASSETS.flatMap(({prefix,label,reference})=>[
    item(prefix+'.G',prefix+' · '+label+' · Tổng nguyên giá',reference,'non-negative'),
    item(prefix+'.D',prefix+' · '+label+' · Tổng hao mòn lũy kế (trị số dương)',reference,'non-negative'),
    {code:prefix+'.N',label:prefix+' · '+label+' · Tổng giá trị còn lại',reference,sign:'non-negative' as const,
      terms:[{code:prefix+'.G',sign:1 as const},{code:prefix+'.D',sign:-1 as const}]},
  ]),
  item('VII1.1','VII.1a · Doanh thu bán sản phẩm, hàng hóa (không gồm bất động sản đầu tư)',goods),
  item('VII1.2','VII.1a · Doanh thu dịch vụ (không gồm xây dựng)',goods),
  item('VII1.3','VII.1a · Doanh thu dịch vụ xây dựng phát sinh trong kỳ',goods),
  item('VII1.L','VII.1a · Doanh thu xây dựng lũy kế đến cuối kỳ (không cộng)',goods),
  item('VII1.4','VII.1a · Doanh thu trợ cấp, trợ giá',goods),
  item('VII1.5','VII.1a · Doanh thu khác thuộc doanh thu bán hàng và cung cấp dịch vụ',goods),
  total('VII1.T','VII.1a · Cộng doanh thu bán hàng và cung cấp dịch vụ',goods,['VII1.1','VII1.2','VII1.3','VII1.4','VII1.5']),
  item('VII2.1','VII.2 · Chiết khấu thương mại',deduct),
  item('VII2.2','VII.2 · Giảm giá hàng bán',deduct),
  item('VII2.3','VII.2 · Hàng bán bị trả lại',deduct),
  total('VII2.T','VII.2 · Cộng các khoản giảm trừ doanh thu',deduct,['VII2.1','VII2.2','VII2.3']),
  item('VII3.1','VII.3 · Giá vốn của sản phẩm, hàng hóa đã bán (không gồm bán, thanh lý BĐSĐT)',cogs),
  item('VII3.2','VII.3 · Giá vốn dịch vụ đã cung cấp, gồm dịch vụ xây dựng',cogs),
  item('VII3.3','VII.3 · Giá trị hàng tồn kho mất mát trong kỳ',cogs),
  item('VII3.4','VII.3 · Hao hụt tồn kho ngoài định mức',cogs),
  item('VII3.5','VII.3 · Chi phí sản xuất vượt mức bình thường tính trực tiếp vào giá vốn',cogs),
  item('VII3.6','VII.3 · Dự phòng giảm giá tồn kho, tài sản sản sinh học trong giá vốn (giữ dấu số nguồn)',cogs),
  item('VII3.7','VII.3 · Các khoản ghi giảm giá vốn (trị số dương)',cogs,'non-negative'),
  {code:'VII3.T',label:'VII.3 · Cộng giá vốn hàng bán',reference:cogs,
    terms:[...Array.from({length:6},(_,i)=>({code:'VII3.'+(i+1),sign:1 as const})),{code:'VII3.7',sign:-1}]},
  item('VII4.1','VII.4 · Doanh thu bán, thanh lý bất động sản đầu tư',re),
  item('VII4.2','VII.4 · Giá trị còn lại của bất động sản đầu tư (trị số dương)',re,'non-negative'),
  item('VII4.3','VII.4 · Chi phí nhượng bán, thanh lý bất động sản đầu tư (trị số dương)',re,'non-negative'),
  {code:'VII4.T',label:'VII.4 · Lãi/lỗ từ bán, thanh lý bất động sản đầu tư',reference:re,
    terms:[{code:'VII4.1',sign:1},{code:'VII4.2',sign:-1},{code:'VII4.3',sign:-1}]},
  item('VII5.1','VII.5 · Lãi tiền gửi, tiền cho vay',finance),
  item('VII5.2','VII.5 · Lãi do bán, thanh lý các khoản đầu tư tài chính',finance),
  item('VII5.3','VII.5 · Cổ tức, lợi nhuận được chia bằng tiền hoặc tài sản phi tiền tệ',finance),
  item('VII5.4','VII.5 · Lãi chênh lệch tỷ giá',finance),
  item('VII5.5','VII.5 · Lãi bán hàng trả chậm, trả góp',finance),
  item('VII5.6','VII.5 · Chiết khấu thanh toán được hưởng',finance),
  item('VII5.7','VII.5 · Doanh thu hoạt động tài chính khác',finance),
  total('VII5.T','VII.5 · Cộng doanh thu hoạt động tài chính',finance,['VII5.1','VII5.2','VII5.3','VII5.4','VII5.5','VII5.6','VII5.7']),
  ...TT99_B09_EXPENSE_NOTES,
  ...TT99_B09_LIABILITIES,
  ...TT99_B09_ACCRUALS,
  ...TT99_B09_ASSETS,
  ...TT99_B09_BIOLOGY,
  ...TT99_B09_PROPERTY,
  ...TT99_B09_INVESTMENT_NOTES,
  ...TT99_B09_TAX_DIVIDENDS,
  ...TT99_B09_LEASE_SCHEDULE,
  ...TT99_B09_LEASE_OVERDUE,
  ...TT99_B09_EQUITY,
  ...TT99_B09_MOVEMENTS,
  ...TT99_B09_SUPPLEMENT,
  item('VII11.P','VII.11 · Lợi nhuận kế toán trước thuế',pretax),
  item('VII11.C','VII.11 · Chi phí thuế TNDN hiện hành',t),
  item('VII11.D','VII.11 · Chi phí thuế TNDN hoãn lại',t),
  total('VII11.T','VII.11 · Chi phí thuế TNDN (*)',t,['VII11.C','VII11.D']),
  item('VII11.D1','VII.11 · Chi phí thuế hoãn lại: chênh lệch tạm thời phải chịu thuế',t),
  item('VII11.D2','VII.11 · Chi phí thuế hoãn lại: hoàn nhập tài sản thuế hoãn lại',t),
  item('VII11.D3','VII.11 · Thu nhập thuế hoãn lại: chênh lệch tạm thời được khấu trừ',t,'non-positive'),
  item('VII11.D4','VII.11 · Thu nhập thuế hoãn lại: lỗ tính thuế và ưu đãi chưa sử dụng',t,'non-positive'),
  item('VII11.D5','VII.11 · Thu nhập thuế hoãn lại: hoàn nhập thuế hoãn lại phải trả',t,'non-positive'),
  total('VII11.DT','VII.11 · Tổng chi phí thuế TNDN hoãn lại (**)',t,['VII11.D1','VII11.D2','VII11.D3','VII11.D4','VII11.D5']),
  ...TT99_B09_INVENTORY_GROUPS.flatMap((label,i)=>[
    item('V7.G'+(i+1),'V.7 · '+label+' · Giá gốc',TT99_B09_INVENTORY_REF,'non-negative'),
    item('V7.D'+(i+1),'V.7 · '+label+' · Dự phòng (trị số dương)',TT99_B09_INVENTORY_REF,'non-negative'),
  ]),
]};
