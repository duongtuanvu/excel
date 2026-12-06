import type { Form, Indicator, LegalReference, Term } from './core.ts';

const url = 'https://congbao.chinhphu.vn/van-ban/thong-tu-so-58-2026-tt-btc-469663.htm';
export function tt58Ref(section: string, page: number): LegalReference {
  return { document: '58/2026/TT-BTC', section, page, url };
}
const b1 = (sub: string, page: number) => tt58Ref('Điều 10.2.2.1.b' + sub, page);
const b2 = (sub: string, page: number) => tt58Ref('Điều 10.2.2.2.b' + sub, page);
const leaf = (code: string, label: string, input: string, reference: LegalReference): Indicator =>
  ({ code, label, input, reference });
const total = (code: string, label: string, formula: string, reference: LegalReference): Indicator => ({
  code, label, reference, terms: formula.split(' ').map((t): Term => ({
    code: t.replace(/^-/, ''), sign: t.startsWith('-') ? -1 : 1,
  })),
});

/** Annual forms only. Amounts are sourced individually; this is not a ledger import adapter. */
export const TT58_FORMS: readonly Form[] = [
  {
    id: 'B01-DNSN', title: 'Báo cáo tình hình tài chính', indicators: [
      leaf('110', 'Tiền', 'Sổ chi tiết tiền: tiền mặt và tiền gửi không kỳ hạn', b1('1', 108)),
      leaf('120', 'Các khoản nợ phải thu', 'Sổ chi tiết thanh toán công nợ và sổ có liên quan', b1('1', 108)),
      leaf('130', 'Hàng tồn kho', 'Sổ chi tiết vật liệu, dụng cụ, sản phẩm, hàng hóa', b1('1', 108)),
      leaf('140', 'Tài sản cố định', 'Sổ TSCĐ: giá trị còn lại sau hao mòn lũy kế', b1('1', 108)),
      leaf('150', 'Tài sản khác', 'Sổ chi tiết tài sản không thuộc 110–140', b1('1', 108)),
      total('200', 'Tổng cộng tài sản', '110 120 130 140 150', b1('1', 108)),
      total('300', 'Nợ phải trả', '310 320', b1('2', 109)),
      leaf('310', 'Các khoản nợ phải trả', 'Sổ chi tiết thanh toán công nợ', b1('2', 109)),
      leaf('320', 'Thuế và các khoản phải nộp Nhà nước', 'Các sổ thuế, doanh thu/chi phí và công nợ theo phương pháp', b1('2', 109)),
      total('400', 'Vốn chủ sở hữu', '410 420 430', b1('3', 109)),
      leaf('410', 'Vốn đầu tư của chủ sở hữu', 'Sổ theo dõi vốn chủ sở hữu: phần thực góp', b1('3', 109)),
      leaf('420', 'Lợi nhuận sau thuế chưa phân phối', 'Sổ theo dõi vốn chủ sở hữu: lợi nhuận chưa phân phối', b1('3', 109)),
      leaf('430', 'Các quỹ thuộc vốn chủ sở hữu', 'Sổ theo dõi vốn chủ sở hữu: các quỹ', b1('3', 109)),
      total('500', 'Tổng cộng nguồn vốn', '300 400', b1('3', 110)),
    ],
  },
  {
    id: 'B02-DNSN', title: 'Báo cáo kết quả hoạt động kinh doanh', indicators: [
      leaf('01', 'Doanh thu và thu nhập thuần', 'Sổ doanh thu/chi phí hoặc sổ doanh thu bán hàng, sau giảm trừ', b2('1', 110)),
      leaf('02', 'Các khoản chi phí', 'Sổ chi tiết doanh thu, chi phí', b2('2', 111)),
      total('03', 'Lợi nhuận kế toán trước thuế TNDN', '01 -02', b2('3', 111)),
      leaf('10', 'Chi phí thuế TNDN', 'Sổ chi tiết doanh thu, chi phí: thuế TNDN phải nộp', b2('4', 111)),
      total('20', 'Lợi nhuận sau thuế TNDN', '03 -10', b2('5', 111)),
    ],
  },
];
