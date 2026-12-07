import type { Form, Indicator, LegalReference } from './core.ts';

export const TT133_B09_REFERENCE: LegalReference = {
  document: '133/2016/TT-BTC', section: 'Phụ lục 2 · B09-DNN · VI.7–VI.9', page: 18,
  url: 'https://congbao.chinhphu.vn/tai-ve-van-ban-so-133-2016-tt-btc-21048-15526?format=pdf#page=17',
};
export const TT133_B09_CASH_REFERENCE: LegalReference = {
  document:'133/2016/TT-BTC',section:'Phụ lục 2 · B09-DNN hoạt động liên tục · V.1',page:11,
  url:'https://congbao.chinhphu.vn/tai-ve-van-ban-so-133-2016-tt-btc-21048-15526?format=pdf#page=10',
};
const item = (code:string,label:string,input:string,reference=TT133_B09_REFERENCE):Indicator => ({code,label,input,reference});
const total = (code:string,label:string,codes:string[],reference=TT133_B09_REFERENCE):Indicator => ({
  code,label,terms:codes.map(code=>({code,sign:1})),reference,
});

// The published tables have no indicator codes. These are stable KySheet import/evidence IDs only.
export const TT133_B09:Form = {
  id:'B09-DNN',title:'Thuyết minh BCTC · Trích mục VI.7–VI.9 và V.1 (chưa đầy đủ)',
  indicators:[
    item('V1.1','V.1 · Tiền mặt','Sổ chi tiết tiền mặt',TT133_B09_CASH_REFERENCE),
    item('V1.2','V.1 · Tiền gửi ngân hàng không kỳ hạn','Sổ chi tiết tiền gửi không kỳ hạn',TT133_B09_CASH_REFERENCE),
    item('V1.3','V.1 · Tương đương tiền','Sổ chi tiết các khoản đủ điều kiện là tương đương tiền',TT133_B09_CASH_REFERENCE),
    total('V1.T','V.1 · Cộng tiền và tương đương tiền',['V1.1','V1.2','V1.3'],TT133_B09_CASH_REFERENCE),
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
