import type {Form,Indicator,LegalReference} from './core.ts';

export const TT99_B09_CASH_REF:LegalReference={
  document:'99/2025/TT-BTC',section:'Phụ lục IV · B09-DN V.1, Công báo 1577+1578',page:56,
  url:'https://congbao.chinhphu.vn/tai-ve-van-ban-so-99-2025-tt-btc-46529-59652#page=55',
};
export const TT99_B09_TAX_REF:LegalReference={
  document:'99/2025/TT-BTC',section:'Phụ lục IV · B09-DN VII.11, Công báo 1577+1578',page:92,
  url:'https://congbao.chinhphu.vn/tai-ve-van-ban-so-99-2025-tt-btc-46529-59652?format=pdf#page=91',
};
const item=(code:string,label:string,reference:LegalReference,sign?:'non-positive'):Indicator=>({
  code,label,reference,sign,input:'Số đã trình bày tại dòng thuyết minh tương ứng',
});
const total=(code:string,label:string,reference:LegalReference,terms:string[]):Indicator=>({
  code,label,reference,terms:terms.map(code=>({code,sign:1})),
});
const c=TT99_B09_CASH_REF, t=TT99_B09_TAX_REF;
const pretax:LegalReference={...t,page:91,url:t.url.replace('#page=91','#page=90')};

/** Local IDs for numeric excerpts. The form uses dates for V.1 and reporting years for VII.11. */
export const TT99_B09:Form={id:'B09-DN',title:'Thuyết minh BCTC · Trích V.1 và VII.11 (chưa đầy đủ)',indicators:[
  item('V1.1','V.1 · Tiền mặt không bị hạn chế',c),
  item('V1.2','V.1 · Tiền gửi không kỳ hạn không bị hạn chế',c),
  item('V1.3','V.1 · Tiền đang chuyển không bị hạn chế',c),
  item('V1.4','V.1 · Tương đương tiền không bị hạn chế',c),
  total('V1.T','V.1 · Cộng tiền và tương đương tiền không bị hạn chế',c,['V1.1','V1.2','V1.3','V1.4']),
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
]};
