import { applicableDefinitions, FORM_DEFINITIONS } from './tt99-forms.ts';
import type { Definition } from './tt99-forms.ts';
import type { AccountingRegime, FormId, RegimeOptions } from './tt99-types.ts';

// Annual, separate, going-concern statements. Sources and verified scope: docs/bctc.md.
const row = (code: string, label: string, formula?: string): Definition =>
  formula ? { code, label, terms: formula.split(' ') } : { code, label };

const tt133a: Definition[] = [
  row('110','Tiền và các khoản tương đương tiền'),
  row('120','Đầu tư tài chính','121 122 123 124'),
  row('121','Chứng khoán kinh doanh'), row('122','Đầu tư nắm giữ đến ngày đáo hạn'),
  row('123','Đầu tư góp vốn vào đơn vị khác'), row('124','Dự phòng tổn thất đầu tư tài chính'),
  row('130','Các khoản phải thu','131 132 133 134 135 136'),
  row('131','Phải thu của khách hàng'), row('132','Trả trước cho người bán'),
  row('133','Vốn kinh doanh ở đơn vị trực thuộc'), row('134','Phải thu khác'),
  row('135','Tài sản thiếu chờ xử lý'), row('136','Dự phòng phải thu khó đòi'),
  row('140','Hàng tồn kho','141 142'), row('141','Hàng tồn kho'), row('142','Dự phòng giảm giá hàng tồn kho'),
  row('150','Tài sản cố định','151 152'), row('151','Nguyên giá'), row('152','Giá trị hao mòn lũy kế'),
  row('160','Bất động sản đầu tư','161 162'), row('161','Nguyên giá'), row('162','Giá trị hao mòn lũy kế'),
  row('170','Xây dựng cơ bản dở dang'), row('180','Tài sản khác','181 182'),
  row('181','Thuế GTGT được khấu trừ'), row('182','Tài sản khác'),
  row('200','Tổng cộng tài sản','110 120 130 140 150 160 170 180'),
  row('300','Nợ phải trả','311 312 313 314 315 316 317 318 319 320'),
  row('311','Phải trả người bán'), row('312','Người mua trả tiền trước'),
  row('313','Thuế và các khoản phải nộp Nhà nước'), row('314','Phải trả người lao động'),
  row('315','Phải trả khác'), row('316','Vay và nợ thuê tài chính'), row('317','Phải trả nội bộ về vốn kinh doanh'),
  row('318','Dự phòng phải trả'), row('319','Quỹ khen thưởng, phúc lợi'), row('320','Quỹ phát triển khoa học và công nghệ'),
  row('400','Vốn chủ sở hữu','411 412 413 414 415 416 417'),
  row('411','Vốn góp của chủ sở hữu'), row('412','Thặng dư vốn cổ phần'), row('413','Vốn khác của chủ sở hữu'),
  row('414','Cổ phiếu quỹ'), row('415','Chênh lệch tỷ giá hối đoái'), row('416','Các quỹ thuộc vốn chủ sở hữu'),
  row('417','Lợi nhuận sau thuế chưa phân phối'), row('500','Tổng cộng nguồn vốn','300 400'),
];
const tt133b: Definition[] = [
  row('100','Tài sản ngắn hạn','110 120 130 140 150'), row('110','Tiền và các khoản tương đương tiền'),
  row('120','Đầu tư tài chính ngắn hạn','121 122 123'), row('121','Chứng khoán kinh doanh'),
  row('122','Dự phòng giảm giá chứng khoán kinh doanh'), row('123','Đầu tư nắm giữ đến ngày đáo hạn ngắn hạn'),
  row('130','Các khoản phải thu ngắn hạn','131 132 133 134 135'), row('131','Phải thu ngắn hạn của khách hàng'),
  row('132','Trả trước cho người bán ngắn hạn'), row('133','Phải thu ngắn hạn khác'),
  row('134','Tài sản thiếu chờ xử lý'), row('135','Dự phòng phải thu ngắn hạn khó đòi'),
  row('140','Hàng tồn kho','141 142'), row('141','Hàng tồn kho'), row('142','Dự phòng giảm giá hàng tồn kho'),
  row('150','Tài sản ngắn hạn khác','151 152'), row('151','Thuế GTGT được khấu trừ'), row('152','Tài sản ngắn hạn khác'),
  row('200','Tài sản dài hạn','210 220 230 240 250 260'),
  row('210','Các khoản phải thu dài hạn','211 212 213 214 215'), row('211','Phải thu dài hạn của khách hàng'),
  row('212','Trả trước cho người bán dài hạn'), row('213','Vốn kinh doanh ở đơn vị trực thuộc'),
  row('214','Phải thu dài hạn khác'), row('215','Dự phòng phải thu dài hạn khó đòi'),
  row('220','Tài sản cố định','221 222'), row('221','Nguyên giá'), row('222','Giá trị hao mòn lũy kế'),
  row('230','Bất động sản đầu tư','231 232'), row('231','Nguyên giá'), row('232','Giá trị hao mòn lũy kế'),
  row('240','Xây dựng cơ bản dở dang'), row('250','Đầu tư tài chính dài hạn','251 252 253'),
  row('251','Đầu tư góp vốn vào đơn vị khác'), row('252','Dự phòng tổn thất đầu tư vào đơn vị khác'),
  row('253','Đầu tư nắm giữ đến ngày đáo hạn dài hạn'), row('260','Tài sản dài hạn khác'),
  row('300','Tổng cộng tài sản','100 200'), row('400','Nợ phải trả','410 420'),
  row('410','Nợ ngắn hạn','411 412 413 414 415 416 417 418'), row('411','Phải trả người bán ngắn hạn'),
  row('412','Người mua trả tiền trước ngắn hạn'), row('413','Thuế và các khoản phải nộp Nhà nước'),
  row('414','Phải trả người lao động'), row('415','Phải trả ngắn hạn khác'), row('416','Vay và nợ thuê tài chính ngắn hạn'),
  row('417','Dự phòng phải trả ngắn hạn'), row('418','Quỹ khen thưởng, phúc lợi'),
  row('420','Nợ dài hạn','421 422 423 424 425 426 427'), row('421','Phải trả người bán dài hạn'),
  row('422','Người mua trả tiền trước dài hạn'), row('423','Phải trả nội bộ về vốn kinh doanh'),
  row('424','Phải trả dài hạn khác'), row('425','Vay và nợ thuê tài chính dài hạn'), row('426','Dự phòng phải trả dài hạn'),
  row('427','Quỹ phát triển khoa học và công nghệ'), row('500','Vốn chủ sở hữu','511 512 513 514 515 516 517'),
  row('511','Vốn góp của chủ sở hữu'), row('512','Thặng dư vốn cổ phần'), row('513','Vốn khác của chủ sở hữu'),
  row('514','Cổ phiếu quỹ'), row('515','Chênh lệch tỷ giá hối đoái'), row('516','Các quỹ thuộc vốn chủ sở hữu'),
  row('517','Lợi nhuận sau thuế chưa phân phối'), row('600','Tổng cộng nguồn vốn','400 500'),
];
const tt133Profit: Definition[] = [
  row('01','Doanh thu bán hàng và cung cấp dịch vụ'), row('02','Các khoản giảm trừ doanh thu'),
  row('10','Doanh thu thuần về bán hàng và cung cấp dịch vụ','01 -02'), row('11','Giá vốn hàng bán'),
  row('20','Lợi nhuận gộp về bán hàng và cung cấp dịch vụ','10 -11'), row('21','Doanh thu hoạt động tài chính'),
  row('22','Chi phí tài chính'), row('23','Trong đó: Chi phí lãi vay'), row('24','Chi phí quản lý kinh doanh'),
  row('30','Lợi nhuận thuần từ hoạt động kinh doanh','20 21 -22 -24'), row('31','Thu nhập khác'), row('32','Chi phí khác'),
  row('40','Lợi nhuận khác','31 -32'), row('50','Tổng lợi nhuận kế toán trước thuế','30 40'),
  row('51','Chi phí thuế TNDN'), row('60','Lợi nhuận sau thuế thu nhập doanh nghiệp','50 -51'),
];
const tt133Cash: Definition[] = [
  ...FORM_DEFINITIONS.B03.filter(def => Number(def.code) <= 20).map(def =>
    def.code === '04' ? { ...def, label: 'Tiền lãi vay đã trả' } : def),
  row('21','Tiền chi để mua sắm, xây dựng TSCĐ, BĐSĐT và các tài sản dài hạn khác'),
  row('22','Tiền thu từ thanh lý, nhượng bán TSCĐ, BĐSĐT và các tài sản dài hạn khác'),
  row('23','Tiền chi cho vay, đầu tư góp vốn vào đơn vị khác'),
  row('24','Tiền thu hồi cho vay, đầu tư góp vốn vào đơn vị khác'),
  row('25','Tiền thu lãi cho vay, cổ tức và lợi nhuận được chia'),
  row('30','Lưu chuyển tiền thuần từ hoạt động đầu tư','21 22 23 24 25'),
  row('31','Tiền thu từ phát hành cổ phiếu, nhận vốn góp của chủ sở hữu'),
  row('32','Tiền trả lại vốn góp cho các chủ sở hữu, mua lại cổ phiếu đã phát hành'),
  row('33','Tiền thu từ đi vay'), row('34','Tiền trả nợ gốc vay và nợ thuê tài chính'),
  row('35','Cổ tức, lợi nhuận đã trả cho chủ sở hữu'),
  row('40','Lưu chuyển tiền thuần từ hoạt động tài chính','31 32 33 34 35'),
  row('50','Lưu chuyển tiền thuần trong kỳ','20 30 40'), row('60','Tiền và tương đương tiền đầu kỳ'),
  row('61','Ảnh hưởng của thay đổi tỷ giá hối đoái quy đổi ngoại tệ'),
  row('70','Tiền và tương đương tiền cuối kỳ','50 60 61'),
];
const tt58Balance: Definition[] = [
  row('110','Tiền'), row('120','Các khoản nợ phải thu'), row('130','Hàng tồn kho'), row('140','Tài sản cố định'),
  row('150','Tài sản khác'), row('200','Tổng cộng tài sản','110 120 130 140 150'),
  row('300','Nợ phải trả','310 320'), row('310','Các khoản nợ phải trả'), row('320','Thuế và các khoản phải nộp Nhà nước'),
  row('400','Vốn chủ sở hữu','410 420 430'), row('410','Vốn đầu tư của chủ sở hữu'),
  row('420','Lợi nhuận sau thuế chưa phân phối'), row('430','Các quỹ thuộc vốn chủ sở hữu'),
  row('500','Tổng cộng nguồn vốn','300 400'),
];
const tt58Profit: Definition[] = [
  row('01','Doanh thu và thu nhập thuần'), row('02','Các khoản chi phí'), row('03','Lợi nhuận kế toán trước thuế TNDN','01 -02'),
  row('10','Chi phí thuế TNDN'), row('20','Lợi nhuận sau thuế TNDN','03 -10'),
];

export const REGIMES: Record<AccountingRegime, { title: string; effective: string; reference: string }> = {
  TT99: { title: 'Thông tư 99/2025/TT-BTC', effective: '2026-01-01', reference: 'https://congbao.chinhphu.vn/van-ban/thong-tu-so-99-2025-tt-btc-46529/59649.htm' },
  TT133: { title: 'Thông tư 133/2016/TT-BTC', effective: '2017-01-01', reference: 'https://congbao.chinhphu.vn/van-ban/thong-tu-so-133-2016-tt-btc-21048.htm' },
  TT58: { title: 'Thông tư 58/2026/TT-BTC', effective: '2026-07-01', reference: 'https://congbao.chinhphu.vn/van-ban/thong-tu-so-58-2026-tt-btc-469663.htm' },
};
export function regimeOf(options: RegimeOptions): AccountingRegime {
  const regime = options.regime ?? 'TT99';
  if (!Object.hasOwn(REGIMES, regime)) throw new Error('Chế độ kế toán không hợp lệ.');
  return regime;
}
export const requiresF01 = (options: RegimeOptions) => regimeOf(options) === 'TT133' && options.taxSubmission !== false;
export function activeForms(options: RegimeOptions): FormId[] {
  return regimeOf(options) === 'TT58' || (regimeOf(options) === 'TT133' && !options.includeCashFlow)
    ? ['B01','B02'] : ['B01','B02','B03'];
}
export function formName(form: FormId | 'B09' | 'F01', options: RegimeOptions): string {
  const regime = regimeOf(options);
  return regime === 'TT99' ? form + '-DN' : regime === 'TT58' ? form + '-DNSN'
    : (form === 'B01' ? 'B01' + (options.balanceLayout ?? 'a') : form) + '-DNN';
}
export function statementDefinitions(form: FormId, options: RegimeOptions & { jointStock?: boolean }): Definition[] {
  const regime = regimeOf(options);
  if (!activeForms(options).includes(form)) return [];
  if (regime === 'TT99') return applicableDefinitions(form, options.jointStock === true);
  if (regime === 'TT58') return form === 'B01' ? tt58Balance : tt58Profit;
  if (form === 'B01') return options.balanceLayout === 'b' ? tt133b : tt133a;
  if (form === 'B02') return tt133Profit;
  return tt133Cash;
}
export function cashOutflowCodes(options: RegimeOptions): Set<string> {
  return new Set((regimeOf(options) === 'TT133' ? '02 03 04 05 07 21 23 32 34 35' : '02 03 04 05 07 21 23 25 32 34 35 36').split(' '));
}
export function balanceRules(options: RegimeOptions) {
  const regime = regimeOf(options), b = options.balanceLayout === 'b';
  const codes = (s: string) => new Set(s.split(' ').filter(Boolean));
  if (regime === 'TT58') return {
    assets: '200', funding: '500', cash: '110', contra: codes(''), signed: codes('420'), equityContra: '',
    liabilityStart: 300, customers: ['120','120','310','310'],
  };
  if (regime === 'TT133') return {
    assets: b ? '300' : '200', funding: b ? '600' : '500', cash: '110',
    contra: codes(b ? '122 135 142 215 222 232 252 514' : '124 136 142 152 162 414'),
    signed: codes(b ? '512 515 517' : '412 415 417'), equityContra: b ? '514' : '414',
    liabilityStart: b ? 400 : 300, customers: b ? ['131','211','412','422'] : ['131','131','312','312'],
  };
  return {
    assets: '280', funding: '440', cash: '110',
    contra: codes('122 124 126 136 142 153 216 223 226 229 235 238 242 264 266 415'),
    signed: codes('412 416 417 420a 420b'), equityContra: '415',
    liabilityStart: 300, customers: ['131','211','312','332'],
  };
}
export function balanceBasis(code: string, options: RegimeOptions): 'debit' | 'credit' | 'minusDebit' | 'minusCredit' {
  const rules = balanceRules(options);
  if (rules.contra.has(code)) return code === rules.equityContra ? 'minusDebit' : 'minusCredit';
  return Number(code.slice(0,3)) >= rules.liabilityStart ? 'credit' : 'debit';
}
