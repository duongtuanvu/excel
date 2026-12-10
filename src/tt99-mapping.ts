import { activeForms, balanceBasis, balanceRules, cashOutflowCodes, regimeOf, statementDefinitions } from './bctc-regimes.ts';
import { otherTrialRule, otherProfitRule, tt133CashRule } from './bctc-mapping-rules.ts';
import { parseFixed } from './financial-decimal.ts';
import type { FormId, JournalRow, PeriodKey, Receivable, RegimeOptions, TrialRow } from './tt99-types.ts';

type Basis = NonNullable<TrialRow['basis']>;
type Sign = 1 | -1;

export interface MappingDecision {
  code: string;
  sign?: Sign;
  basis?: Basis;
  evidence?: string;
}

export interface MappingGroup extends RegimeOptions {
  key: string;
  form: FormId;
  period?: PeriodKey;
  label: string;
  reason: string;
  count: number;
  resolvedCount: number;
  sources: string[];
  rows: { key: string; source: string }[];
  resolved: boolean;
  choices: string[];
  basis?: Basis;
  sign?: Sign;
  evidenceRequired: boolean;
}

interface Input extends RegimeOptions {
  trial?: TrialRow[];
  journal?: JournalRow[];
  receivables?: Receivable[];
  jointStock?: boolean;
}
type Rule = { code: string; sign?: Sign; basis?: Basis; reason?: string } | {
  choices: string[]; reason: string; sign?: Sign; basis?: Basis;
};
const codes = (values: string) => values ? values.split(' ') : [];
const auto = (code: string, sign: Sign = 1): Rule => ({ code, sign });
const ask = (choices: string, reason: string, sign?: Sign): Rule => ({ choices: codes(choices), reason, sign });
const accountPattern = /^\d{3}[A-Za-z0-9./_-]{0,47}$/;
const money = (a: string) => /^11[123]/.test(a);
const nonzero = (s: string) => !/^[+\-]?0+(?:\.0+)?$/.test(s.trim());
const roots = (a: string, list: string[]) => list.includes(a.slice(0, 3));
const normalize = (s = '') => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/đ/g, 'd').replace(/[^a-z0-9]+/g, ' ').trim();

// Phụ lục IV, mục 2, B01-DN. Only balances with a single presentation are automatic.
const debitB01: Record<string, string> = {
  '121': '121', '133': '162', '1381': '137', '1383': '163', '151': '141',
  '155': '141', '156': '141', '157': '141', '158': '141', '211': '222', '212': '225',
  '213': '228', '217': '241', '221': '261', '222': '262',
};
const creditB01: Record<string, string> = {
  '332': '313', '353': '323', '357': '324', '4112': '412', '4113': '413', '4118': '414',
  '412': '416', '413': '417', '414': '418', '418': '419', '4211': '420a', '4212': '420b',
};
const creditContraB01: Record<string, string> = { '2141':'223', '2142':'226', '2143':'229', '2147':'242', '2291':'122' };
const signedB01 = new Set(codes('412 416 417 420a 420b'));
const lookup = (table: Record<string, string>, a: string) => table[a.slice(0, 4)] ?? table[a.slice(0, 3)];
const termReview = 'Đối chiếu kỳ hạn còn lại tại cả đầu và cuối năm. Nếu số dư thuộc nhiều chỉ tiêu, tách chi tiết nguồn.';
const classifyTerms: Record<string, string> = {
  '128': '112 123 265', '136': '133 213 214', '138':'135 215', '152':'141 273', '153':'141 273', '154':'141 251',
  '242':'161 271', '335':'316 334', '3387':'319 337', '341':'321 339', '352':'322 343',
};

function trialRule(row: TrialRow, leaves: string[], jointStock: boolean): Rule | undefined {
  const a = row.account.trim(), parent = a.slice(0, 3);
  if (row.b01 || a.startsWith('131') || !accountPattern.test(a)) return;
  const debit = nonzero(row.openingDebit) || nonzero(row.closingDebit);
  const credit = nonzero(row.openingCredit) || nonzero(row.closingCredit);
  if (!debit && !credit && !(parent === '331' && (nonzero(row.debit) || nonzero(row.credit)))) return;
  const both = (nonzero(row.openingDebit) && nonzero(row.openingCredit)) || (nonzero(row.closingDebit) && nonzero(row.closingCredit));
  const split = ask('', 'Tách số dư theo đối tượng và kỳ hạn trong sổ nguồn để giữ riêng từng khoản Nợ và Có ở cả hai thời điểm.');
  if (both) return split;
  if (parent === '331') {
    if (debit && credit) return split;
    return { choices: codes(debit ? '132 212' : '311 331'), basis: debit ? 'debit' : 'credit',
      reason: 'Đối chiếu số dư từng nhà cung cấp ở cả hai thời điểm. Chỉ áp dụng chung nếu toàn bộ số dư cùng bên, cùng kỳ hạn và không bù trừ giữa các đối tượng. Tách chi tiết nếu khác nhau.' };
  }
  let basis: Basis = 'debit';
  let code = lookup(debitB01, a);
  if (!code) { basis = 'credit'; code = lookup(creditB01, a); }
  if (!code) { basis = 'minusCredit'; code = lookup(creditContraB01, a); }
  if (a.startsWith('419')) { code = '415'; basis = 'minusDebit'; }
  if (a.startsWith('4111') && !jointStock) { code = '411'; basis = 'credit'; }
  if (code) {
    const unusual = (basis === 'credit' || basis === 'minusCredit') ? debit : credit;
    if (unusual && !signedB01.has(code)) return ask('', 'Số dư ngược bên thông thường. Đối chiếu và tách chi tiết nguồn trước khi đưa lên báo cáo.');
    return { code, basis };
  }
  if (debit && credit) return split;
  basis = credit ? 'credit' : 'debit';
  if (money(a)) return { choices: codes('111 165 274'), basis: 'debit',
    reason: 'Xác nhận quyền sử dụng tiền tại đầu và cuối năm. Tiền sử dụng tự do vào mã 111, tiền bị hạn chế vào mã 165 hoặc 274 theo thời hạn.' };
  if (parent === '333') return { choices: codes(debit ? '163' : '314 333'), basis, reason: 'Đối chiếu riêng từng sắc thuế, khoản nộp thừa và kỳ hạn phải nộp tại hai thời điểm.' };
  if (parent === '334' && !debit) return { code: '315', basis: 'credit' };
  const termCodes = lookup(classifyTerms, a);
  if (termCodes) return { choices: codes(termCodes), basis, reason: parent === '128'
    ? 'Kiểm tra kỳ hạn gốc, kỳ hạn còn lại, quyền sử dụng, khả năng chuyển đổi và rủi ro. Phân loại riêng từng khoản đầu tư ở cả hai thời điểm.' : termReview };
  if (parent === '411') return { choices: (jointStock ? codes('411a 411b 341 412 413 414') : codes('411 412 413 414')), basis: 'credit',
    reason: 'Xác nhận cấu phần vốn góp, thặng dư, quyền chọn và đặc điểm của cổ phiếu. Tách các cấu phần có cách trình bày khác nhau.' };
  return { choices: leaves, basis, reason: 'Đối chiếu nội dung tài khoản chi tiết, bên số dư và kỳ hạn tại đầu và cuối năm để chọn chỉ tiêu.' };
}

// Use an account pair AND an unambiguous business description for facts that accounts alone cannot identify.
const property = /\b(?:bat dong san dau tu|bdsdt|bds dau tu)\b/;
const fixedAsset = /\b(?:tscd|tai san co dinh)\b/;
const assetDisposalPhrase = /\b(?:thanh ly|nhuong ban|ban(?: thanh ly)?) (?:tscd|tai san co dinh|bat dong san dau tu|bdsdt|bds dau tu)\b/;
const assetDisposal = (text: string) => assetDisposalPhrase.test(text.replace(/\b(?:ben|nguoi|don vi|nha cung cap) ban\b/g, 'doi tac'));
const assetPurchase = /\bmua(?: sam)? (?:tscd|tai san co dinh|bat dong san dau tu|bdsdt|bds dau tu)\b/;
const goods = /\b(?:ban hang(?: hoa)?|ban thanh pham|ban san pham|cung cap dich vu|tien hang|mua hang hoa|mua nguyen (?:vat )?lieu|tien nguyen vat lieu)\b/;
const interest = /\b(?:lai (?:tien )?vay|chi phi di vay|lai thue tai chinh)\b/;
const mixed = /\b(?:khong(?! ky han\b)|chua|va|kem|hoac|ca goc lai|mien lai|bu tru|dieu chinh|dao but toan|ghi am|hoan nhap|phan bo lai|hoan tra)\b/;
const capitalProject = /\b(?:xdcb|xay dung co ban|von hoa|cong trinh dau tu)\b/;
const operatingRent = (text: string) => /\bcho thue\b/.test(text) && !/\bthue tai chinh\b/.test(text);
const memoFacts = (text: string) => text.replace(/\b(hoa don|hd|chung tu|phieu thu|phieu chi)(?: so)? (?:[a-z]+\d+|\d+)(?=\b)/g, '$1');
const pnlAccounts = /^[5-8]/;
const staging = codes('611 621 622 623 627');
const b02Labels: Record<string,string> = { '515':'22','641':'25','642':'26','711':'31','811':'32','8211':'51','8212':'52' };
const b02Leaves = codes('01 02 11 21 22 23 24 25 26 31 32 51 52 skip');
const cashIn = '01 06 22 24 26 27 31 33 61 skip';
const cashOut = '02 03 04 05 07 21 22 23 25 32 34 35 36 61 skip';

function reductionTransfer(d: string, c: string) {
  return (d.startsWith('511') && c.startsWith('521')) || (d.startsWith('521') && c.startsWith('511'));
}

function profitRule(d: string, c: string, desc: string, useTransfers: boolean): Rule | undefined {
  if (d.startsWith('911') || c.startsWith('911')) return auto('skip');
  if (!pnlAccounts.test(d) && !pnlAccounts.test(c)) return;
  if (reductionTransfer(d, c)) return useTransfers
    ? ask('02 21 skip', 'Đối chiếu khoản giảm trừ kết chuyển, xác định phần liên quan tới bán bất động sản đầu tư.', d.startsWith('511') ? 1 : -1) : auto('skip');
  const dr = d.slice(0,3), cr = c.slice(0,3);
  const onDebit = pnlAccounts.test(d) && !roots(d, staging);
  const onCredit = pnlAccounts.test(c) && !roots(c, staging);
  if (!onDebit && !onCredit) return auto('skip');
  if (onDebit && onCredit) {
    if (dr === cr && d === c) return auto('skip');
    return ask('', 'Hai vế cùng tác động đến các tài khoản kết quả kinh doanh. Đối chiếu và tách các điều chỉnh theo từng chỉ tiêu nguồn.');
  }
  const a = onDebit ? d : c, other = onDebit ? c : d;
  const parent = a.slice(0,3), revenue = ['511','515','711'].includes(parent);
  const sign: Sign = revenue === onDebit ? -1 : 1;
  if (parent === '521' && useTransfers) return auto('skip');
  if (mixed.test(desc)) return { choices: b02Leaves, sign, reason: 'Đối chiếu bút toán điều chỉnh hoặc diễn giải có nhiều thành phần để xác định chỉ tiêu và dấu.' };
  if (parent === '511' || parent === '521') {
    if (property.test(desc) && assetDisposal(desc) && !assetPurchase.test(desc)) return auto('21', parent === '521' ? (onDebit ? -1 : 1) : sign);
    const ordinary = !property.test(desc) && !fixedAsset.test(desc) && (goods.test(desc) || /^511[123]/.test(a));
    if (ordinary || (property.test(desc) && operatingRent(desc))) return auto(parent === '521' ? '02' : '01', sign);
    return ask(parent === '521' ? '02 21 skip' : '01 21 skip', 'Phân biệt doanh thu bán hàng, dịch vụ với bán hoặc thanh lý bất động sản đầu tư. Kiểm tra thuế gián thu và khoản điều chỉnh nếu có.', sign);
  }
  if (parent === '632') {
    if (other.startsWith('217') || (property.test(desc) && assetDisposal(desc) && !assetPurchase.test(desc))) return auto('21', onDebit ? -1 : 1);
    if (roots(other, codes('154 155 156 157')) || goods.test(desc)) return auto('11', sign);
    return ask('11 21 skip', 'Xác định giá vốn hàng bán hoặc phần chi phí bán, thanh lý bất động sản đầu tư. Phần chi phí của mã 21 mang dấu trừ.', sign);
  }
  if (parent === '635') {
    if (interest.test(desc)) return auto('24', sign);
    if (/\b(?:lo ty gia|lo chenh lech ty gia|chiet khau thanh toan)\b/.test(desc)) return auto('23', sign);
    return ask('23 24 skip', 'Xác định chi phí tài chính thông thường hoặc chi phí đi vay. Khoản ở mã 24 cũng được cộng vào mã 23.', sign);
  }
  const code = lookup(b02Labels, a);
  if (code) return auto(code, sign);
  return { choices: b02Leaves, sign, reason: 'Đối chiếu nội dung kinh tế và chứng từ để xác định ảnh hưởng tới kết quả kinh doanh.' };
}

const directLoanDebits = codes('331 151 152 153 154 155 156 158 211 213 217 241 242 621 623 627 641 642');
export function isDirectLoanPayment(debit: string, credit: string): boolean {
  const c = credit.trim();
  return (c === '341' || c.startsWith('3411')) && roots(debit.trim(), directLoanDebits);
}

function cashRule(d: string, c: string, desc: string, restricted: boolean): Rule | undefined {
  const cashD = money(d), cashC = money(c);
  if (!cashD && !cashC) {
    if (isDirectLoanPayment(d,c)) return ask('02 21 skip', 'Xác nhận ngân hàng chuyển thẳng cho nhà cung cấp. Chọn khoản chi kinh doanh (02) hoặc đầu tư (21) để ghi đồng thời khoản thu vay (33). Loại trừ khi chứng từ xác nhận giao dịch phi tiền tệ.', -1);
    if (d.startsWith('1281') || d.startsWith('1288') || c.startsWith('1281') || c.startsWith('1288')) {
      return ask('01 02 03 04 05 06 07 21 22 23 24 25 26 27 31 32 33 34 35 36 skip',
        'Xác minh khoản đầu tư có đáp ứng định nghĩa tương đương tiền và có dùng trực tiếp để thanh toán. Nếu có, chọn mã và dấu theo chứng từ.');
    }
    if (/\b(?:bu tru|can tru)\b/.test(desc) && (d.startsWith('131') || c.startsWith('131') || d.startsWith('331') || c.startsWith('331'))) {
      return ask('skip', 'Đối chiếu khoản bù trừ theo từng loại hoạt động. Chỉ loại trừ sau khi xác nhận được trình bày thuần hoặc đã lập riêng các luồng tiền có căn cứ.');
    }
    return;
  }
  if (restricted || /\b(?:phong toa|ky quy|han che su dung)\b/.test(desc)) {
    return ask(cashD && cashC ? 'skip' : cashD ? cashIn : cashOut,
      'Xác nhận quyền sử dụng tiền tại ngày chứng từ. Nếu chuyển giữa tiền tự do và khoản bị hạn chế, đối chiếu chi tiết và ghi nhận riêng dòng tiền trước khi loại trừ bút toán chuyển nội bộ.',
      cashD && cashC ? undefined : cashD ? 1 : -1);
  }
  if (cashD && cashC) return auto('skip');
  const sign: Sign = cashD ? 1 : -1, a = cashD ? c : d, parent = a.slice(0,3);
  const unknown = () => ask(cashD ? cashIn : cashOut, 'Đối chiếu mục đích thực thu, thực chi trên chứng từ để xác định dòng tiền.', sign);
  if (mixed.test(desc)) return unknown();
  if (assetDisposal(desc) && assetPurchase.test(desc)) return unknown();
  if (assetDisposal(desc) && roots(a, codes('131 511 711 811 632 331'))) {
    if (!cashD && parent === '331' && !/\bchi phi\b/.test(desc)) return unknown();
    return auto('22', sign);
  }
  if (parent === '131' || parent === '331') {
    if ((cashD && parent === '131') || (!cashD && parent === '331')) {
      if (goods.test(desc) && !fixedAsset.test(desc) && !property.test(desc) && !capitalProject.test(desc) && !/\b(?:thanh ly|nhuong ban)\b/.test(desc)) return auto(cashD ? '01' : '02', sign);
      if (!cashD && assetPurchase.test(desc)) return auto('21', sign);
    }
    return ask(cashD ? cashIn : cashOut, 'Đối chiếu hóa đơn hoặc hợp đồng gốc của công nợ để phân biệt hoạt động kinh doanh, đầu tư và tài chính.', sign);
  }
  if (!cashD && parent === '334') return capitalProject.test(desc) ? ask('03 21 skip', 'Đối chiếu chi phí nhân công với hồ sơ vốn hóa của công trình.', -1) : auto('03', -1);
  if (!cashD && a.startsWith('3334')) return auto('05', -1);
  if (!cashD && roots(a, codes('151 152 153 155 156 158')) && goods.test(desc) && !capitalProject.test(desc) && !fixedAsset.test(desc)) return auto('02', -1);
  if (!cashD && roots(a, codes('211 213 217'))) return auto('21', -1);
  if (!cashD && parent === '635' && interest.test(desc) && !capitalProject.test(desc)) return auto('04', -1);
  if (cashD && parent === '515') {
    if (/\blai tien gui khong ky han\b/.test(desc)) return ask('01 06', 'Lãi tiền gửi không kỳ hạn thuộc luồng tiền kinh doanh. Đối chiếu chính sách phân loại khoản thu với chỉ tiêu 01 hoặc 06.', 1);
    if (/\b(?:lai tien gui co ky han|lai cho vay|lai trai phieu|co tuc|loi nhuan duoc chia)\b/.test(desc)) return auto('27');
  }
  if (cashD && parent === '511' && ((!property.test(desc) && !fixedAsset.test(desc) && (goods.test(desc) || /^511[123]/.test(a))) || operatingRent(desc))) return auto('01');
  if (cashD && a.startsWith('3411')) return auto('33');
  if (!cashD && a.startsWith('3411') && /\b(?:tra (?:no )?goc|tra no vay goc)\b/.test(desc)) return auto('34', -1);
  if (!cashD && a.startsWith('3412') && /\b(?:tra (?:no )?goc|goc thue tai chinh)\b/.test(desc)) return auto('35', -1);
  if (a.startsWith('41111') || (a.startsWith('4111') && /\b(?:von gop|co phieu pho thong)\b/.test(desc) && !/\buu dai\b/.test(desc))) return auto(cashD ? '31' : '32', sign);
  if (!cashD && parent === '332') return auto('36', -1);
  if (!cashD && parent === '419') return auto('32', -1);
  if (parent === '413' && /\b(?:danh gia lai|quy doi)\b/.test(desc)) return auto('61', sign);
  return unknown();
}

// Stable, compact identifiers for local review decisions. Source text can be 32K per cell.
function fingerprint(parts: string[]) {
  const value = JSON.stringify(parts);
  let a = 2166136261, b = 5381;
  for (let i = 0; i < value.length; i++) {
    a = Math.imul(a ^ value.charCodeAt(i), 16777619);
    b = Math.imul(b, 33) ^ value.charCodeAt(i);
  }
  return (a >>> 0).toString(36) + '.' + (b >>> 0).toString(36);
}

const bases: Basis[] = ['debit','credit','minusDebit','minusCredit'];
const b03In = new Set(codes(cashIn)), b03Out = new Set(codes(cashOut));
export function mappingDecisionValid(group: MappingGroup, value?: MappingDecision): value is MappingDecision {
  if (!value || !group.choices.includes(value.code) || !value.evidence?.trim()) return false;
  if (value.code === 'skip') return true;
  if (group.form === 'B01') {
    if (!value.basis || !bases.includes(value.basis)) return false;
    return value.basis === balanceBasis(value.code, group);
  }
  const sign = value.sign ?? group.sign;
  if (sign !== 1 && sign !== -1) return false;
  if (group.form !== 'B03') return true;
  if (regimeOf(group) === 'TT99') return (!group.sign || sign === group.sign) && (sign === 1 ? b03In : b03Out).has(value.code);
  return (!group.sign || sign === group.sign) && (['22','61'].includes(value.code) || (cashOutflowCodes(group).has(value.code) ? sign === -1 : sign === 1));
}

interface Pending {
  key: string;
  label: string;
  source: string;
  display: string;
  identity: string[];
  period?: PeriodKey;
}

export function mapAccountingSources(input: Input, decisions: Record<string, MappingDecision> = {}) {
  const groups = new Map<string, MappingGroup>();
  const issues: string[] = [];
  const identities = new Map<string,number>();
  let automatic = 0;
  const trial = (input.trial ?? []).map(row => ({ ...row }));
  const journal = (input.journal ?? []).map(row => ({ ...row }));
  const jointStock = input.jointStock === true;
  const regime = regimeOf(input);
  const leaves = statementDefinitions('B01', input)
    .filter(row => !row.terms && !balanceRules(input).customers.includes(row.code)).map(row => row.code);

  function decide(form: FormId, rule: Rule, item: Pending): MappingDecision | undefined {
    if ('code' in rule) {
      automatic++;
      return { ...rule, evidence: 'Quy tắc ' + regime + ' · ' + item.label + (rule.code === 'skip' ? ' · loại trừ' : ' → ' + form + ' ' + rule.code) };
    }
    const prefix = (regime === 'TT99' ? 'map1/' : 'map2/' + regime + '/' + (input.balanceLayout ?? 'a') + '/') + form + '/' + (item.period ? item.period + '/' : '');
    const key = prefix + fingerprint([item.key, rule.reason, rule.choices.join(' '), String(rule.sign), String(rule.basis)]);
    const group: MappingGroup = groups.get(key) ?? {
      regime, balanceLayout: input.balanceLayout, includeCashFlow: input.includeCashFlow, key, form, period: item.period, label: item.label, reason: rule.reason, choices: rule.choices,
      sign: rule.sign, basis: rule.basis, count: 0, resolvedCount: 0, resolved: false, sources: [], rows: [], evidenceRequired: true,
    };
    groups.set(key, group);
    const baseKey = key + '/r/' + fingerprint([item.source, ...item.identity]);
    // A repeated source reference in a hand-built file need not identify a unique posting.
    const occurrence = identities.get(baseKey) ?? 0;
    identities.set(baseKey, occurrence + 1);
    const rowKey = occurrence ? baseKey + '/' + occurrence : baseKey;
    group.count++;
    group.sources.push(item.source);
    group.rows.push({ key: rowKey, source: item.display });
    const value = decisions[rowKey] ?? decisions[key];
    if (mappingDecisionValid(group, value)) {
      group.resolvedCount++;
      group.resolved = group.resolvedCount === group.count;
      return { ...value, sign: value.sign ?? group.sign };
    }
    group.resolved = false;
  }

  for (const row of trial) {
    const rule = regime === 'TT99' ? trialRule(row, leaves, jointStock) : otherTrialRule(row, input);
    if (!rule) continue;
    const a = row.account.trim();
    const decision = decide('B01', rule, {
      key: a, label: 'TK ' + a, source: row.source, display: row.source + ' · TK ' + a,
      identity: [row.openingDebit, row.openingCredit, row.debit, row.credit, row.closingDebit, row.closingCredit],
    });
    if (decision) {
      row.b01 = decision.code;
      row.basis = decision.basis;
      row.mappingEvidence = decision.evidence;
    }
  }

  // Use original reduction postings when available and exclude their subsequent transfer.
  // If a file explicitly classifies transfers, keep its convention for the same period.
  const originals = new Set<PeriodKey>(), explicitTransfers = new Set<PeriodKey>();
  const reductionControl = () => ({
    original: 0n, transfer: 0n, firstOriginal: '', firstTransfer: '', taggedOriginal: '', taggedTransfer: '',
  });
  const reductions = {current: reductionControl(), prior: reductionControl()};
  const restrictedAccounts = new Set(trial.filter(r => money(r.account.trim()) && (regime === 'TT99' ? (r.b01 === '165' || r.b01 === '274') : ['182','152','260'].includes(r.b01 ?? ''))).map(r => r.account.trim()));
  const restrictedParents = new Set<string>();
  for (const account of restrictedAccounts) {
    for (let length = 3; length < account.length; length++) restrictedParents.add(account.slice(0,length));
  }
  // A posting at a control account may include a restricted child. A posting on a
  // known sibling does not inherit that child's restrictions.
  function restrictedAccount(account: string) {
    if (!money(account) || !restrictedAccounts.size) return false;
    if (restrictedParents.has(account)) return true;
    for (let length = account.length; length >= 3; length--) {
      if (restrictedAccounts.has(account.slice(0,length))) return true;
    }
    return false;
  }
  for (const row of journal) {
    const d = row.debitAccount.trim(), c = row.creditAccount.trim();
    if (row.period !== 'current' && row.period !== 'prior') continue;
    if (regime !== 'TT99' || d.startsWith('911') || c.startsWith('911') || d.startsWith('521') === c.startsWith('521')) continue;
    let amount: bigint;
    try { amount = parseFixed(row.amount, 6); } catch { continue; } // Source validation reports malformed amounts.
    if (amount <= 0n) continue;
    const control = reductions[row.period];
    const tagged = row.b02 && row.b02 !== 'skip';
    if (reductionTransfer(d, c)) {
      control.transfer += c.startsWith('521') ? amount : -amount;
      control.firstTransfer ||= row.source;
      if (tagged) {
        explicitTransfers.add(row.period);
        control.taggedTransfer ||= row.source;
      }
    } else {
      control.original += d.startsWith('521') ? amount : -amount;
      control.firstOriginal ||= row.source;
      if (tagged) control.taggedOriginal ||= row.source;
      if (row.b02 !== 'skip') originals.add(row.period);
    }
  }
  for (const period of ['current','prior'] as const) {
    const r = reductions[period], label = period === 'current' ? 'năm nay' : 'năm trước';
    if (r.taggedOriginal && r.taggedTransfer) {
      issues.push('B02 ' + label + ' · TK 521 có mã nhập tay ở cả phát sinh gốc và bút toán kết chuyển 511/521. Đối chiếu và sửa nguồn để tránh tính trùng: ' + r.taggedOriginal + ' · ' + r.taggedTransfer + '.');
    }
    if (r.firstOriginal && r.firstTransfer && r.original !== r.transfer) {
      issues.push('B02 ' + label + ' · Tổng giảm trừ phát sinh thuần của TK 521 lệch số kết chuyển sang TK 511. Đối chiếu số tiền và phạm vi sổ: ' + r.firstOriginal + ' · ' + r.firstTransfer + '.');
    }
  }
  for (const row of journal) {
    const d = row.debitAccount.trim(), c = row.creditAccount.trim();
    if (!nonzero(row.amount) || !accountPattern.test(d) || !accountPattern.test(c)) continue;
    const desc = normalize(row.description);
    const item = {
      // Different descriptions can encode different purposes even when account pairs match.
      key: JSON.stringify([d,c,memoFacts(desc)]), period: row.period, label: 'Nợ ' + d + ' / Có ' + c, source: row.source,
      display: [row.source, row.date, row.voucher, row.description, row.amount].filter(Boolean).join(' · '),
      identity: [row.date, row.amount, row.voucher ?? '', row.description ?? ''],
    };
    if (!row.b02) {
      const rule = regime === 'TT99' ? profitRule(d, c, desc, explicitTransfers.has(row.period) || !originals.has(row.period)) : otherProfitRule(row, input);
      const decision = rule && decide('B02', rule, item);
      if (decision) {
        row.b02 = decision.code;
        if (decision.code !== 'skip') row.b02Sign = decision.sign;
        row.b02Evidence = decision.evidence;
      }
    }
    if (!row.b03 && activeForms(input).includes('B03')) {
      const baseRule = cashRule(d, c, desc, restrictedAccount(d) || restrictedAccount(c));
      const rule = regime === 'TT133' ? tt133CashRule(baseRule) : baseRule;
      const decision = rule && decide('B03', rule, item);
      if (decision) {
        row.b03 = decision.code;
        if (decision.code !== 'skip') {
          row.b03Sign = decision.sign;
          if (isDirectLoanPayment(d, c)) row.b03LoanReceipt = true;
        }
        row.cashEvidence = decision.evidence;
      }
    }
  }
  return { trial, journal, groups: [...groups.values()], automatic, issues };
}
