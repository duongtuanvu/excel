import { TT133_B09_OTHER_ASSETS } from './tt133-b09-other-assets.ts';
import { TT133_B09_MOVEMENTS } from './tt133-b09-movements.ts';
import { TT133_B09_PROPERTY } from './tt133-b09-property.ts';
import { TT133_B09_TAX_EQUITY } from './tt133-b09-tax-equity.ts';
import { TT133_B09_LIABILITIES } from './tt133-b09-liabilities.ts';
import { TT133_OTHER_BALANCE_NOTES } from './tt133-b09-inventory-cip.ts';
import { TT133_FIXED_NOTES } from './tt133-b09-fixed.ts';
import type { Form, Indicator, LegalReference } from './core.ts';

export const TT133_B09_REFERENCE: LegalReference = {
  document: '133/2016/TT-BTC', section: 'Phụ lục 2 · B09-DNN · VI.7–VI.9', page: 18,
  url: 'https://congbao.chinhphu.vn/tai-ve-van-ban-so-133-2016-tt-btc-21048-15526?format=pdf#page=17',
};
export const TT133_B09_CASH_REFERENCE: LegalReference = {
  document:'133/2016/TT-BTC',section:'Phụ lục 2 · B09-DNN hoạt động liên tục · V.1',page:11,
  url:'https://congbao.chinhphu.vn/tai-ve-van-ban-so-133-2016-tt-btc-21048-15526?format=pdf#page=10',
};
const tradeAsset:LegalReference={document:'133/2016/TT-BTC',section:'Phụ lục 2 · B09-DNN · V.3a–b',page:11,
  url:'https://congbao.chinhphu.vn/tai-ve-van-ban-so-133-2016-tt-btc-21048-15526?format=pdf#page=10'};
const tradeLiability:LegalReference={...tradeAsset,section:'Phụ lục 2 · B09-DNN · V.9a–b',page:14,
  url:tradeAsset.url.replace('#page=10','#page=13')};
export const TT133_B09_TRADE_TIES=[
  {code:'V3.A',label:'V.3a · Phải thu của khách hàng',simple:'131',classified:['131','211'],reference:tradeAsset},
  {code:'V3.B',label:'V.3b · Trả trước cho người bán',simple:'132',classified:['132','212'],reference:tradeAsset},
  {code:'V9.A',label:'V.9a · Phải trả người bán',simple:'311',classified:['411','421'],reference:tradeLiability},
  {code:'V9.B',label:'V.9b · Người mua trả tiền trước',simple:'312',classified:['412','422'],reference:tradeLiability},
] as const;
const salesReference:LegalReference={document:'133/2016/TT-BTC',
  section:'Phụ lục 2 · B09-DNN · VI.1a',page:16,
  url:'https://congbao.chinhphu.vn/tai-ve-van-ban-so-133-2016-tt-btc-21048-15526?format=pdf#page=15'};
const activityReference:LegalReference={...salesReference,section:'Phụ lục 2 · B09-DNN · VI.2–VI.4',page:17,
  url:salesReference.url.replace('#page=15','#page=16')};
export const TT133_B09_FIN_COST_REFERENCE:LegalReference = {
  document:'133/2016/TT-BTC',section:'Phụ lục 2 · B09-DNN VI.5, đối chiếu B02 mã 22 và 23',page:17,
  url:'https://congbao.chinhphu.vn/tai-ve-van-ban-so-133-2016-tt-btc-21048-15526?format=pdf#page=16',
};
export const TT133_B09_MANAGEMENT_COST_REFERENCE:LegalReference = {
  ...TT133_B09_REFERENCE,section:'Phụ lục 2 · B09-DNN VI.6, đối chiếu B02 mã 24',
};
const item = (code:string,label:string,input:string,reference=TT133_B09_REFERENCE,sign?:Indicator['sign']):Indicator => ({code,label,input,reference,sign});
const total = (code:string,label:string,codes:string[],reference=TT133_B09_REFERENCE):Indicator => ({
  code,label,terms:codes.map(code=>({code,sign:1})),reference,
});

// The published tables have no indicator codes. These are stable KySheet import/evidence IDs only.
export const TT133_B09:Form = {
  id:'B09-DNN',title:'Thuyết minh BCTC · Trích mục VI.7–VI.9, VI.1a–VI.6 và V.1/V.3–V.5/V.7/V.9–V.13 (chưa đầy đủ)',
  indicators:[
    item('V1.1','V.1 · Tiền mặt','Sổ chi tiết tiền mặt',TT133_B09_CASH_REFERENCE),
    item('V1.2','V.1 · Tiền gửi ngân hàng không kỳ hạn','Sổ chi tiết tiền gửi không kỳ hạn',TT133_B09_CASH_REFERENCE),
    item('V1.3','V.1 · Tương đương tiền','Sổ chi tiết các khoản đủ điều kiện là tương đương tiền',TT133_B09_CASH_REFERENCE),
    total('V1.T','V.1 · Cộng tiền và tương đương tiền',['V1.1','V1.2','V1.3'],TT133_B09_CASH_REFERENCE),
    ...TT133_B09_TRADE_TIES.map(({code,label,reference})=>item(code,label,'Số dư theo đối tượng, không cộng lại dòng trong đó',reference,'non-negative')),
    ...TT133_FIXED_NOTES,
    ...TT133_B09_MOVEMENTS,
    ...TT133_B09_PROPERTY,
    ...TT133_OTHER_BALANCE_NOTES,
    ...TT133_B09_LIABILITIES,
    ...TT133_B09_TAX_EQUITY,
    ...TT133_B09_OTHER_ASSETS,
    item('VI1.1','VI.1a · Doanh thu bán hàng hóa','Sổ chi tiết doanh thu hàng hóa',salesReference),
    item('VI1.2','VI.1a · Doanh thu bán thành phẩm','Sổ chi tiết doanh thu thành phẩm',salesReference),
    item('VI1.3','VI.1a · Doanh thu cung cấp dịch vụ','Sổ chi tiết doanh thu dịch vụ',salesReference),
    item('VI1.4','VI.1a · Doanh thu khác thuộc doanh thu bán hàng và cung cấp dịch vụ','Chi tiết doanh thu khác của VI.1a, không dùng tổng thu nhập khác',salesReference),
    total('VI1.T','VI.1a · Cộng doanh thu bán hàng và cung cấp dịch vụ',['VI1.1','VI1.2','VI1.3','VI1.4'],salesReference),
    item('VI2.1','VI.2 · Chiết khấu thương mại','Sổ giảm trừ doanh thu',activityReference),
    item('VI2.2','VI.2 · Giảm giá hàng bán','Sổ giảm trừ doanh thu',activityReference),
    item('VI2.3','VI.2 · Hàng bán bị trả lại','Sổ giảm trừ doanh thu',activityReference),
    total('VI2.T','VI.2 · Cộng các khoản giảm trừ doanh thu',['VI2.1','VI2.2','VI2.3'],activityReference),
    item('VI3.1','VI.3 · Giá vốn hàng hóa đã bán','Sổ chi tiết giá vốn Hàng hóa',activityReference),
    item('VI3.2','VI.3 · Giá vốn thành phẩm đã bán','Sổ chi tiết giá vốn Thành phẩm',activityReference),
    item('VI3.3','VI.3 · Giá vốn dịch vụ đã cung cấp','Sổ chi tiết giá vốn Dịch vụ',activityReference),
    item('VI3.4','VI.3 · Giá vốn khác','Sổ chi tiết giá vốn Khác',activityReference),
    item('VI3.5','VI.3 · Chi phí khác được tính vào giá vốn','Sổ chi tiết chi phí tính vào giá vốn',activityReference),
    item('VI3.6','VI.3 · Các khoản ghi giảm giá vốn hàng bán','Ghi đúng giá trị âm theo biểu mẫu, không đổi dấu',activityReference,'non-positive'),
    total('VI3.T','VI.3 · Cộng giá vốn hàng bán',['VI3.1','VI3.2','VI3.3','VI3.4','VI3.5','VI3.6'],activityReference),
    item('VI4.1','VI.4 · Lãi tiền gửi, tiền cho vay','Sổ doanh thu tài chính',activityReference),
    item('VI4.2','VI.4 · Lãi bán các khoản đầu tư tài chính','Sổ doanh thu tài chính',activityReference),
    item('VI4.3','VI.4 · Cổ tức, lợi nhuận được chia','Sổ doanh thu tài chính',activityReference),
    item('VI4.4','VI.4 · Lãi chênh lệch tỷ giá','Sổ doanh thu tài chính',activityReference),
    item('VI4.5','VI.4 · Lãi bán trả chậm, chiết khấu thanh toán','Sổ doanh thu tài chính',activityReference),
    item('VI4.6','VI.4 · Doanh thu hoạt động tài chính khác','Sổ doanh thu tài chính',activityReference),
    total('VI4.T','VI.4 · Cộng doanh thu hoạt động tài chính',['VI4.1','VI4.2','VI4.3','VI4.4','VI4.5','VI4.6'],activityReference),
    item('VI5.1','VI.5 · Lãi tiền vay tính vào chi phí tài chính','Sổ chi tiết lãi vay tính vào chi phí tài chính, không gồm lãi vốn hóa',TT133_B09_FIN_COST_REFERENCE),
    item('VI5.2','VI.5 · Chiết khấu thanh toán, lãi mua trả chậm','Sổ chi phí tài chính',TT133_B09_FIN_COST_REFERENCE),
    item('VI5.3','VI.5 · Lỗ bán các khoản đầu tư tài chính','Sổ chi phí tài chính',TT133_B09_FIN_COST_REFERENCE),
    item('VI5.4','VI.5 · Lỗ chênh lệch tỷ giá','Sổ chi phí tài chính',TT133_B09_FIN_COST_REFERENCE),
    item('VI5.5','VI.5 · Dự phòng chứng khoán kinh doanh và tổn thất đầu tư','Sổ chi phí tài chính',TT133_B09_FIN_COST_REFERENCE),
    item('VI5.6','VI.5 · Chi phí tài chính khác','Sổ chi phí tài chính',TT133_B09_FIN_COST_REFERENCE),
    item('VI5.7','VI.5 · Các khoản ghi giảm chi phí tài chính (trị số dương)','Sổ chi tiết ghi giảm chi phí, không cộng lặp các khoản đã trừ',TT133_B09_FIN_COST_REFERENCE,'non-negative'),
    item('VI6.1','VI.6a · Chi phí quản lý doanh nghiệp phát sinh','Sổ quản lý doanh nghiệp trước các khoản ghi giảm',TT133_B09_MANAGEMENT_COST_REFERENCE),
    item('VI6.2','VI.6b · Chi phí bán hàng phát sinh','Sổ bán hàng trước các khoản ghi giảm',TT133_B09_MANAGEMENT_COST_REFERENCE),
    item('VI6.3','VI.6c · Hoàn nhập dự phòng (trị số dương)','Sổ chi tiết ghi giảm chi phí quản lý kinh doanh',TT133_B09_MANAGEMENT_COST_REFERENCE,'non-negative'),
    item('VI6.4','VI.6c · Các khoản ghi giảm khác (trị số dương)','Sổ chi tiết ghi giảm chi phí quản lý kinh doanh',TT133_B09_MANAGEMENT_COST_REFERENCE,'non-negative'),
    item('VI7.1','VI.7 · Lãi thanh lý, nhượng bán TSCĐ','Sổ chi tiết thu nhập khác · lãi thuần thanh lý TSCĐ'),
    item('VI7.2','VI.7 · Lãi do đánh giá lại tài sản','Sổ chi tiết thu nhập khác · đánh giá lại tài sản'),
    item('VI7.3','VI.7 · Tiền phạt thu được','Sổ chi tiết thu nhập khác · tiền phạt thu được'),
    item('VI7.4','VI.7 · Thuế được giảm, được hoàn','Sổ chi tiết thu nhập khác · thuế được giảm/hoàn'),
    item('VI7.5','VI.7 · Các khoản khác','Sổ chi tiết thu nhập khác · các khoản khác'),
    total('VI7.T','VI.7 · Cộng thu nhập khác',['VI7.1','VI7.2','VI7.3','VI7.4','VI7.5']),
    item('VI8.1','VI.8 · Lỗ thanh lý, nhượng bán TSCĐ','Sổ chi tiết chi phí khác · lỗ thuần thanh lý TSCĐ'),
    item('VI8.2','VI.8 · Lỗ do đánh giá lại tài sản','Sổ chi tiết chi phí khác · đánh giá lại tài sản'),
    item('VI8.3','VI.8 · Các khoản bị phạt','Sổ chi tiết chi phí khác · khoản bị phạt'),
    item('VI8.4','VI.8 · Các khoản khác','Sổ chi tiết chi phí khác · các khoản khác'),
    total('VI8.T','VI.8 · Cộng chi phí khác',['VI8.1','VI8.2','VI8.3','VI8.4']),
    item('VI9.1','VI.9 · Thuế TNDN tính trên thu nhập chịu thuế năm hiện hành','Chi tiết chi phí thuế TNDN của năm'),
    item('VI9.2','VI.9 · Điều chỉnh chi phí thuế TNDN các năm trước vào năm hiện hành','Chi tiết điều chỉnh năm trước, giữ nguyên dấu'),
    total('VI9.T','VI.9 · Tổng chi phí thuế TNDN hiện hành',['VI9.1','VI9.2']),
  ],
};
