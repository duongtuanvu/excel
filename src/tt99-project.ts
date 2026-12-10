import { formName, regimeOf, requiresF01 } from './bctc-regimes.ts';
import { buildStatements } from './tt99-engine.ts';
import { mapAccountingSources } from './tt99-mapping.ts';
import type { MappingDecision } from './tt99-mapping.ts';
import type { FormId, InputLine, JournalRow, Receivable, StatementsInput, TrialRow } from './tt99-types.ts';
import { buildNotes, noteIds } from './tt99-notes.ts';

export interface TT99Project extends StatementsInput {
  name: string;
  address: string;
  preparer: string;
  chief: string;
  representative: string;
  approvalDate: string;
  jointStock: boolean;
  trial: TrialRow[];
  journal: JournalRow[];
  mappingDecisions?: Record<string, MappingDecision>;
  notes: Record<string, string>;
  notesCompletion: Record<string, boolean>;
}

export function emptyTT99Project(): TT99Project {
  const year = Math.max(2026, new Date().getFullYear());
  return {
    start: year + '-01-01', end: year + '-12-31', name: '', address: '',
    preparer: '', chief: '', representative: '', approvalDate: '', jointStock: false,
    trial: [], journal: [], receivables: [], lines: [], notes: {}, notesCompletion: {},
  };
}

/** A form code is meaningful only inside its regime/layout. Keep raw books,
 * but require a fresh classification and disclosures after a regime change. */
export function reconfigureProject(project: TT99Project, patch: Partial<TT99Project>): TT99Project {
  const next = {...project,...patch};
  regimeOf(next);
  return {...next, lines: [], mappingDecisions: {}, notes: {}, notesCompletion: {},
    receivables: regimeOf(next) === 'TT58' ? [] : project.receivables,
    trial: project.trial.map(({b01,basis,mappingEvidence,...raw}) => raw),
    journal: project.journal.map(({b02,b03,b02Sign,b03Sign,b02Evidence,cashEvidence,b03LoanReceipt,...raw}) => raw),
  };
}

export function buildMappedStatements(project: TT99Project, mapping = mapAccountingSources(project, project.mappingDecisions)) {
  const pending: Record<FormId, Set<string>> = { B01: new Set(), B02: new Set(), B03: new Set() };
  const issues = [...mapping.issues];
  for (const group of mapping.groups) {
    if (group.resolved) continue;
    for (const source of group.sources) pending[group.form].add(source);
    issues.push(group.form + ' · ' + group.label + ' — ' + group.reason);
  }
  const report = buildStatements({ ...project, trial: mapping.trial, journal: mapping.journal }, pending);
  return { forms: report.forms, issues: [...issues, ...report.issues] };
}

export function evaluateTT99Project(project: TT99Project, report = buildMappedStatements(project),
  notes = buildNotes(report.forms, project.notes, project.notesCompletion,project.receivables, undefined, project)) {
  const issues = [...report.issues];
  if (!project.name.trim()) issues.push('Thiếu tên doanh nghiệp.');
  if (!project.address.trim()) issues.push('Thiếu địa chỉ doanh nghiệp.');
  if (project.approvalDate && (!validDate(project.approvalDate) || project.approvalDate < project.end)) {
    issues.push('Ngày phê duyệt phải hợp lệ và từ ngày kết thúc kỳ trở đi.');
  }
  const pending = notes.filter(note => !note.reviewed);
  if (pending.length) issues.push(formName('B09',project) + ' cần hoàn thiện và xác nhận các mục ' + pending.map(note => note.id).join(', ') + '.');
  if (requiresF01(project)) {
    if (!project.trial.length) issues.push('F01-DNN: cần bảng cân đối tài khoản khi lập bộ báo cáo gửi cơ quan thuế.');
    const missingNames = project.trial.filter(row => !row.accountName?.trim());
    if (missingNames.length) issues.push('F01-DNN: bổ sung tên tài khoản từ sổ nguồn cho ' + missingNames.map(row => row.account).join(', ') + '.');
  }
  return { forms: report.forms, issues: [...new Set(issues)], notes };
}

function validDate(text: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return false;
  const value = new Date(text + 'T00:00:00Z');
  return Number.isFinite(value.getTime()) && value.toISOString().startsWith(text);
}

const fileFormat = 'kysheet-tt99';
export const TT99_PROJECT_MAX_BYTES = 32 * 1024 * 1024;
const fail = (where: string): never => { throw new Error('Hồ sơ BCTC không hợp lệ tại ' + where + '.'); };

function record(value: unknown, where: string): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return fail(where);
  return value as Record<string, unknown>;
}

function readText(value: unknown, where: string, limit: number): string {
  if (typeof value !== 'string' || value.length > limit || /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(value)) return fail(where);
  return value;
}

function enumValue<T extends string>(v: unknown, values: readonly T[], where: string): T {
  if (!values.includes(v as T)) return fail(where);
  return v as T;
}

function period(row: Record<string, unknown>, where: string) {
  return enumValue(row.period, ['current', 'prior'] as const, where + '.period');
}
function source(row: Record<string, unknown>, where: string) {
  return readText(row.source, where + '.source', 34_000);
}
function money(row: Record<string, unknown>, key: string, where: string) {
  return readText(row[key], where + '.' + key, 128);
}
function code(value: unknown, where: string) {
  return readText(value, where, 48);
}
function optionalCode(value: unknown, where: string) {
  return value === undefined ? undefined : code(value, where);
}
function sign(value: unknown, where: string) {
  if (value === undefined || value === 1 || value === -1) return value;
  return fail(where);
}

function readDecisions(raw: unknown): Record<string, MappingDecision> {
  const decisions: Record<string, MappingDecision> = Object.create(null);
  const entries = Object.entries(record(raw, 'phân loại'));
  if (entries.length > 300_000) return fail('số lượng quyết định phân loại');
  for (const [key, value] of entries) {
    readText(key, 'khóa phân loại', 100_000);
    if (!key || ['__proto__', 'constructor', 'prototype'].includes(key)) return fail('khóa phân loại');
    const decision = record(value, 'quyết định phân loại');
    const basis = decision.basis === undefined ? undefined
      : enumValue(decision.basis, ['debit','credit','minusDebit','minusCredit'] as const, 'cách lấy số dư');
    const evidence = decision.evidence === undefined ? undefined : readText(decision.evidence, 'căn cứ duyệt', 32_767);
    decisions[key] = { code: code(decision.code, 'mã đã duyệt'), sign: sign(decision.sign, 'dấu đã duyệt'), basis, evidence };
  }
  return decisions;
}

function readRows<T>(data: Record<string, unknown>, key: string, parse: (row: Record<string, unknown>, where: string) => T): T[] {
  const rows = data[key];
  if (!Array.isArray(rows) || rows.length > 100_000) return fail(key);
  return rows.map((value, i) => {
    const where = key + '[' + (i + 1) + ']';
    return parse(record(value, where), where);
  });
}

export function parseTT99Project(text: string): TT99Project {
  if (text.length > TT99_PROJECT_MAX_BYTES || new TextEncoder().encode(text).byteLength > TT99_PROJECT_MAX_BYTES) {
    throw new Error('Hồ sơ vượt 32 MiB.');
  }
  let raw: unknown;
  try { raw = JSON.parse(text); } catch { return fail('JSON'); }
  const envelope = record(raw, 'định dạng');
  if (envelope.format !== fileFormat || ![1,2,3].includes(envelope.version as number)) return fail('phiên bản');
  const data = record(envelope.project, 'nội dung');
  const project = emptyTT99Project();
  if (envelope.version !== 3 && (envelope.version === 2) !== (data.mappingDecisions !== undefined)) return fail('phiên bản phân loại');
  if (data.mappingDecisions !== undefined) project.mappingDecisions = readDecisions(data.mappingDecisions);
  if (envelope.version !== 3 && ['regime','balanceLayout','includeCashFlow','taxSubmission','incomeTaxMethod'].some(key => data[key] !== undefined)) return fail('chế độ cần phiên bản 3');
  if (envelope.version === 3) {
    project.regime = enumValue(data.regime, ['TT99','TT133','TT58'] as const, 'chế độ kế toán');
    if (data.balanceLayout !== undefined) project.balanceLayout = enumValue(data.balanceLayout,['a','b'] as const,'mẫu B01');
    if (data.incomeTaxMethod !== undefined) project.incomeTaxMethod = enumValue(data.incomeTaxMethod,['income','revenue'] as const,'phương pháp thuế');
    for (const key of ['includeCashFlow','taxSubmission'] as const) if (data[key] !== undefined) {
      if (typeof data[key] !== 'boolean') return fail(key);
      project[key] = data[key];
    }
  }
  for (const key of ['name','address','preparer','chief','representative','start','end','approvalDate'] as const) {
    project[key] = readText(data[key], key, 500);
  }
  if (typeof data.jointStock !== 'boolean') return fail('loại doanh nghiệp');
  project.jointStock = data.jointStock;
  project.lines = readRows<InputLine>(data, 'lines', (r, p) => ({
    form: enumValue(r.form, ['B01','B02','B03'] as const, p), code: code(r.code,p), period: period(r,p),
    amount: money(r,'amount',p), source: source(r,p),
  }));
  project.receivables = readRows<Receivable>(data, 'receivables', (r,p) => ({
    customer: readText(r.customer,p,32_767), term: enumValue(r.term,['short','long'] as const,p), period: period(r,p),
    debit: money(r,'debit',p), credit: money(r,'credit',p), source: source(r,p),
  }));
  project.trial = readRows<TrialRow>(data,'trial',(r,p) => ({
    account: code(r.account,p), ...(r.accountName === undefined ? {} : {accountName:readText(r.accountName,p,32_767)}), openingDebit: money(r,'openingDebit',p), openingCredit: money(r,'openingCredit',p),
    debit: money(r,'debit',p), credit: money(r,'credit',p), closingDebit: money(r,'closingDebit',p), closingCredit: money(r,'closingCredit',p),
    b01: optionalCode(r.b01,p), basis: r.basis === undefined ? undefined : enumValue(r.basis,['debit','credit','minusDebit','minusCredit'] as const,p),
    mappingEvidence: r.mappingEvidence === undefined ? undefined : readText(r.mappingEvidence,p,32_767),
    source: source(r,p),
  }));
  project.journal = readRows<JournalRow>(data,'journal',(r,p) => ({
    period: period(r,p), date: readText(r.date,p,10), debitAccount: code(r.debitAccount,p), creditAccount: code(r.creditAccount,p),
    amount: money(r,'amount',p), b02: optionalCode(r.b02,p), b03: optionalCode(r.b03,p),
    b02Sign: sign(r.b02Sign,p), b03Sign: sign(r.b03Sign,p), source: source(r,p),
    b02Evidence: r.b02Evidence === undefined ? undefined : readText(r.b02Evidence,p,32_767),
    description: r.description === undefined ? undefined : readText(r.description,p,32_767),
    voucher: r.voucher === undefined ? undefined : readText(r.voucher,p,32_767),
    b03LoanReceipt: r.b03LoanReceipt === undefined || r.b03LoanReceipt === true ? r.b03LoanReceipt : fail(p),
    cashEvidence: r.cashEvidence === undefined ? undefined : readText(r.cashEvidence,p,32_767),
  }));
  const notes = record(data.notes, 'thuyết minh');
  const completion = record(data.notesCompletion, 'xác nhận thuyết minh');
  for (const id of Object.keys(notes)) {
    if (!noteIds.includes(id)) return fail('mục thuyết minh ' + id);
    project.notes[id] = readText(notes[id], 'mục ' + id, 200_000);
  }
  for (const [id, reviewed] of Object.entries(completion)) {
    if (!noteIds.includes(id) || typeof reviewed !== 'boolean') return fail('xác nhận mục ' + id);
    project.notesCompletion[id] = reviewed;
  }
  return project;
}

export function serializeTT99Project(project: TT99Project) {
  const modern = ['regime','balanceLayout','includeCashFlow','taxSubmission','incomeTaxMethod'].some(key => project[key as keyof TT99Project] !== undefined);
  const serialized = JSON.stringify({ format: fileFormat, version: modern ? 3 : project.mappingDecisions === undefined ? 1 : 2, project: modern ? {...project,regime:regimeOf(project)} : project });
  // Anything offered for download must be readable again by this same version.
  parseTT99Project(serialized);
  return serialized;
}
