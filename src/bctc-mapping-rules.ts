import { balanceBasis, balanceRules, regimeOf, statementDefinitions } from './bctc-regimes.ts';
import type { JournalRow, RegimeOptions, TrialRow } from './tt99-types.ts';

export type AccountingRule = { code: string; sign?: 1 | -1; basis?: TrialRow['basis']; reason?: string } |
  { choices: string[]; reason: string; sign?: 1 | -1; basis?: TrialRow['basis'] };
const nonzero = (s: string) => !/^[+\-]?0+(?:\.0+)?$/.test(s.trim());
const list = (s: string) => s.split(' ');

// Only unique presentations are automatic. Review maturity, restrictions and
// opposite-side balances using the original detail at both reporting dates.
export function otherTrialRule(row: TrialRow, options: RegimeOptions): AccountingRule | undefined {
  const regime = regimeOf(options), a = row.account.trim(), b = options.balanceLayout === 'b';
  if (row.b01 || (regime === 'TT133' && a.startsWith('131'))) return;
  const dr = nonzero(row.openingDebit) || nonzero(row.closingDebit);
  const cr = nonzero(row.openingCredit) || nonzero(row.closingCredit);
  if (!dr && !cr && !(a.startsWith('331') && (nonzero(row.debit) || nonzero(row.credit)))) return;
  const leaves = statementDefinitions('B01', options).filter(d => !d.terms &&
    (regime === 'TT58' || !balanceRules(options).customers.includes(d.code))).map(d => d.code);
  const ask = (choices = leaves, reason = 'Đối chiếu sổ chi tiết, bản chất số dư và kỳ hạn tại cả đầu và cuối năm. Tách nguồn khi có nhiều cách trình bày.'): AccountingRule =>
    ({ choices, reason, basis: cr && !dr ? 'credit' : 'debit' });
  if ((nonzero(row.openingDebit) && nonzero(row.openingCredit)) || (nonzero(row.closingDebit) && nonzero(row.closingCredit)))
    return ask([], 'Tách số dư Nợ/Có theo từng đối tượng trong sổ nguồn; không bù trừ số dư.');
  if (regime === 'TT58') return ask(leaves, 'TT58 sử dụng sổ chi tiết theo từng nội dung. Đối chiếu sổ gốc và chọn chỉ tiêu; không suy ra chỉ tiêu từ hệ thống tài khoản TT99/TT133.');
  const direct: Record<string,string> = {
    '121':'121', '133':b?'151':'181', '1381':b?'134':'135', '1361':b?'213':'133',
    '151':'141','152':'141','153':'141','154':'141','155':'141','156':'141','157':'141',
    '211':b?'221':'151','2141':b?'222':'152','2142':b?'222':'152','2143':b?'222':'152',
    '217':b?'231':'161','2147':b?'232':'162','228':b?'251':'123',
    '2291':b?'122':'124','2292':b?'252':'124','2294':'142','241':b?'240':'170',
    '334':b?'414':'314','3361':b?'423':'317','353':b?'418':'319','356':b?'427':'320',
    '4111':b?'511':'411','4112':b?'512':'412','4118':b?'513':'413',
    '413':b?'515':'415','418':b?'516':'416','419':b?'514':'414','421':b?'517':'417',
  };
  const code = direct[a.slice(0,4)] ?? direct[a.slice(0,3)];
  if (code) {
    const basis = balanceBasis(code,options), credit = basis === 'credit' || basis === 'minusCredit';
    if ((credit ? dr : cr) && !balanceRules(options).signed.has(code)) return ask([], 'Số dư ngược bên thông thường. Đối chiếu, tách nguồn và phân loại lại trước khi lập B01.');
    return {code,basis};
  }
  if (dr && cr) return ask([], 'Số dư đổi bên giữa đầu và cuối năm. Tách chi tiết theo thời điểm và đối tượng trước khi phân loại.');
  if (/^11[12]/.test(a)) return ask(list(b?'110 152 260':'110 182'), 'Xác nhận quyền sử dụng tiền; khoản bị hạn chế phải được phân loại theo bản chất và kỳ hạn.');
  if (a.startsWith('331')) return ask(list(dr ? (b?'132 212':'132') : (b?'411 421':'311')), 'Đối chiếu từng người bán ở hai thời điểm, không bù trừ giữa đối tượng; tách số dư khác bên hoặc kỳ hạn.');
  if (a.startsWith('333')) return ask(list(dr ? (b?'152 260':'182') : (b?'413':'313')), 'Đối chiếu từng sắc thuế, khoản nộp thừa và khoản còn phải nộp.');
  const terms: Record<string,string> = {
    '128':b?'110 123 253':'110 122', '136':b?'133 214':'134', '138':b?'133 214':'134',
    '141':b?'133 214':'134', '2293':b?'135 215':'136', '242':b?'152 260':'182',
    '335':b?'415 424':'315', '336':b?'415 424':'315', '338':b?'415 424':'315',
    '341':b?'416 425':'316', '352':b?'417 426':'318',
  };
  const choices = terms[a.slice(0,4)] ?? terms[a.slice(0,3)];
  return ask(choices ? list(choices) : leaves);
}

export function otherProfitRule(row: JournalRow, options: RegimeOptions): AccountingRule | undefined {
  const d = row.debitAccount.trim(), c = row.creditAccount.trim(), regime = regimeOf(options);
  const choices = [...statementDefinitions('B02',options).filter(d => !d.terms).map(d => d.code),'skip'];
  if (regime === 'TT58') return {choices, reason:'Đối chiếu sổ doanh thu, chi phí TT58 để xác định khoản doanh thu thuần, chi phí, thuế hoặc khoản loại trừ.', sign:1};
  if (d.startsWith('911') || c.startsWith('911')) return {code:'skip'};
  const onDebit = /^[5-8]/.test(d), onCredit = /^[5-8]/.test(c);
  if (!onDebit && !onCredit) return;
  if (onDebit && onCredit) return {choices,reason:'Đối chiếu bút toán giữa các tài khoản kết quả kinh doanh; tách nguồn khi tác động đến nhiều chỉ tiêu.'};
  const a = onDebit ? d : c, root = a.slice(0,3);
  const sign = (['511','515','711'].includes(root) === onDebit ? -1 : 1) as 1 | -1;
  const description = (row.description ?? '').normalize('NFD').replace(/\p{M}/gu,'').replace(/đ/g,'d').toLowerCase();
  if (root === '511' && onDebit) return {choices:['01','02','skip'],reason:'Phân biệt giảm trừ doanh thu (02, dấu cộng) với điều chỉnh doanh thu (01, dấu trừ); xác minh thuế gián thu và chứng từ gốc.'};
  if (/\b(?:khong|chua|hoac|kem|dieu chinh|hoan nhap|bu tru)\b/.test(description)) return {choices,sign,reason:'Diễn giải có phủ định, điều chỉnh hoặc nhiều thành phần; đối chiếu chứng từ trước khi chọn chỉ tiêu.'};
  if (root === '635') {
    if (/\blai (?:tien )?vay\b/.test(description)) return {code:'23',sign};
    return {choices:['22','23','skip'],sign,reason:'Tách chi phí lãi vay (23) khỏi chi phí tài chính khác (22). Mã 23 được cộng một lần vào mã 22.'};
  }
  // TT133 presents disposal gains/losses net, so 711/811 need evidence.
  if (root === '711' || root === '811') return {choices:['31','32','skip'],sign,
    reason:'Đối chiếu thu nhập/chi phí khác. Lãi hoặc lỗ thanh lý tài sản phải xác định thuần từ hồ sơ thanh lý; tách hoặc bổ sung chỉ tiêu có căn cứ.'};
  const direct: Record<string,string> = {'511':'01','515':'21','632':'11','642':'24','821':'51'};
  if (direct[root]) return {code:direct[root],sign};
  if (root === '611' || root === '631') return {code:'skip'};
  return {choices,sign,reason:'Tài khoản hoặc nghiệp vụ cần đối chiếu với chế độ TT133 trước khi chọn mã báo cáo.'};
}

export function tt133CashRule(rule: AccountingRule | undefined): AccountingRule | undefined {
  if (!rule) return;
  const translated: Record<string,string> = {'25':'23','26':'24','27':'25','35':'34','36':'35'};
  const convert = (code: string) => translated[code] ?? code;
  return 'code' in rule ? {...rule,code:convert(rule.code)} : {...rule,choices:[...new Set(rule.choices.map(convert))]};
}
