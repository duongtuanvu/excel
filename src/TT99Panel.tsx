import { activeForms, formName, REGIMES, regimeOf, requiresF01 } from './bctc-regimes';
import { trialFields, trialHeaders, trialTotals } from './bctc-trial';
import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import type { ChangeEvent, FormEvent, KeyboardEvent } from 'react';
import { UiIcon } from './UiIcons';
import { ErrorMessage } from './ErrorText';
import { parseFixed } from './financial-decimal';
import { LIMITS } from './model';
import { openImportBook } from './bctc-import-model';
import type { ImportBook, ImportCheck } from './bctc-import-model';
import BCTCImportWizard from './BCTCImportWizard';
import { buildMappedStatements, reconfigureProject } from './tt99-project';
import { mapAccountingSources } from './tt99-mapping';
import type { MappingDecision } from './tt99-mapping';
import TT99MappingReview from './TT99MappingReview';
import { buildNotes, customerRows } from './tt99-notes';
import { noteBlankCount, noteOutline, noteTextReady } from './tt99-note-outline';
import { noteGuidance } from './tt99-note-guidance';
import { TT99_SHEETS } from './tt99-import-schema';
import {
  createTT99Template, emptyTT99Project, evaluateTT99Project, exportTT99Workbook,
  parseTT99Project, serializeTT99Project, TT99_PROJECT_MAX_BYTES,
} from './tt99-output';
import type { TT99Project } from './tt99-output';
import type { AccountingRegime, FormId, InputLine, PeriodKey, RegimeOptions, StatementRow } from './tt99-types';
import './tt99.css';

const TITLES = {
  B01: 'Báo cáo tình hình tài chính',
  B02: 'Báo cáo kết quả hoạt động kinh doanh',
  B03: 'Báo cáo lưu chuyển tiền tệ',
  F01: 'Bảng cân đối tài khoản',
  B09: 'Bản thuyết minh báo cáo tài chính',
} as const;
const FORM_LABELS = {B01:'Tình hình tài chính', B02:'Kết quả kinh doanh', B03:'Lưu chuyển tiền', B09:'Thuyết minh', F01:'Cân đối tài khoản'} as const;
const NOTE_LABELS: Record<string, string> = {
  I:'Doanh nghiệp', II:'Kỳ kế toán', III:'Chế độ', IV:'Chính sách', V:'Tài chính', VI:'Kết quả KD',
  VII:'Kết quả KD', VIII:'Dòng tiền', IX:'Thông tin khác', X:'Biểu mẫu',
};
const FORM_IDS = ['B01', 'B02', 'B03', 'B09', 'F01'] as const;
const PERIODS: PeriodKey[] = ['current', 'prior'];
const SOURCE_KEYS = ['trial', 'journal', 'receivables', 'lines'] as const;
const WORKBOOK_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const number = new Intl.NumberFormat('vi-VN');
type Section = typeof FORM_IDS[number];
type Review = ReturnType<typeof evaluateTT99Project>;
type LineSelection = { code: string; period: PeriodKey };

function displayAmount(value: string | null) {
  if (value === null) return 'Cần bổ sung';
  const [integer, fraction] = value.split('.');
  return integer.replace(/\B(?=(\d{3})+(?!\d))/g, '.') + (fraction ? ',' + fraction : '');
}

function headings(form: FormId): Record<PeriodKey, string> {
  return form === 'B01' ? { current: 'Số cuối năm', prior: 'Số đầu năm' } : { current: 'Năm nay', prior: 'Năm trước' };
}

function download(content: BlobPart, name: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

function LineDetail({row, form, period, lines, onSave, onRemove}: {
  row: StatementRow;
  form: FormId;
  period: PeriodKey;
  lines: InputLine[];
  onSave: (entry: InputLine) => void;
  onRemove: () => void;
}) {
  const matches = lines.filter(l => l.form === form && l.code === row.code && l.period === period);
  const existing = matches.length === 1 ? matches[0] : undefined;
  const [amount, setAmount] = useState(existing?.amount ?? '');
  const [source, setSource] = useState(existing?.source ?? '');
  const [error, setError] = useState('');
  const [limit, setLimit] = useState(15);
  const sources = row.sources[period];
  const canEnter = !row.total && (row[period] === null || Boolean(existing)) && matches.length <= 1;

  function save(event: FormEvent) {
    event.preventDefault();
    const value = amount.trim().replace(',', '.');
    try {
      if (!/^[+-]?\d+(?:[.]\d{1,6})?$/.test(value)) throw new Error();
      parseFixed(value, 6);
    } catch {
      setError('Nhập số tiền chính xác, tối đa 6 chữ số thập phân và bỏ dấu phân cách hàng nghìn.');
      return;
    }
    if (!source.trim()) { setError('Nhập căn cứ, ví dụ số chứng từ hoặc tên bảng và dòng sổ.'); return; }
    onSave({form, code: row.code, period, amount: value, source: source.trim()});
    setError('');
  }
  return <div className="tt-line-detail">
    <div>
      <h3>{row.total ? 'Các chỉ tiêu cấu thành' : 'Nguồn số liệu'} · {row.code} · {headings(form)[period]}</h3>
      {sources.length ? <>
        <ul>{sources.slice(0, limit).map((s, i) => <li key={i}>{s}</li>)}</ul>
        {sources.length > limit && <button type="button" className="button small" onClick={() => setLimit(limit + 50)}>Xem thêm nguồn ({sources.length - limit})</button>}
      </> : <p>Chưa có dòng nguồn cho số liệu này.</p>}
    </div>
    {canEnter && <form onSubmit={save} className="tt-evidence-form">
      <label className="field"><span>Số tiền (VND)</span><input required type="text" inputMode="decimal" maxLength={40} value={amount} onChange={e => setAmount(e.target.value)}/></label>
      <label className="field"><span>Căn cứ số liệu</span><input required type="text" maxLength={360} value={source} onChange={e => setSource(e.target.value)}/></label>
      <div className="tt-actions"><button type="submit" className="button primary">Ghi chỉ tiêu</button>{existing && <button type="button" className="button" onClick={onRemove}>Bỏ số đã nhập</button>}</div>
      {error && <p role="alert">{error}</p>}
    </form>}
  </div>;
}

function Statement({form, rows, lines, onLines}: {
  form: FormId; rows: StatementRow[]; lines: InputLine[]; onLines: (lines: InputLine[]) => void;
}) {
  const [selection, setSelection] = useState<LineSelection | null>(null);
  const [missingOnly, setMissingOnly] = useState(false);
  const [query, setQuery] = useState('');
  const [zeroPeriod, setZeroPeriod] = useState<PeriodKey>('current');
  const [zeroSource, setZeroSource] = useState('');
  const [zeroOpen, setZeroOpen] = useState(false);
  const labels = headings(form);
  const search = query.toLocaleLowerCase('vi-VN').trim();
  const visible = rows.filter(row =>
    (!missingOnly || row.current === null || row.prior === null) &&
    (!search || (row.code + ' ' + row.label).toLocaleLowerCase('vi-VN').includes(search))
  );
  const sourcedCodes = new Set(lines.filter(l => l.form === form && l.period === zeroPeriod).map(l => l.code));
  const canMarkZero = rows.filter(row => !row.total && row[zeroPeriod] === null &&
    row.sources[zeroPeriod].length === 0 && !sourcedCodes.has(row.code));
  function storeLine(entry: InputLine) {
    const retained = lines.filter(l => !(l.form === form && l.code === entry.code && l.period === entry.period));
    onLines([...retained, entry]);
    setSelection(null);
  }
  function markZero(event: FormEvent) {
    event.preventDefault();
    if (!zeroSource.trim() || !canMarkZero.length) return;
    onLines([...lines, ...canMarkZero.map(row => ({
      form, code: row.code, period: zeroPeriod, amount: '0', source: zeroSource.trim(),
    }))]);
    setZeroOpen(false);setZeroSource('');
  }
  return <>
    <div className="tt-filterbar">
      <input type="search" placeholder="Tìm mã hoặc tên chỉ tiêu" aria-label="Tìm mã hoặc tên chỉ tiêu" value={query} onChange={e => setQuery(e.target.value)}/>
      <label><input type="checkbox" checked={missingOnly} onChange={e => setMissingOnly(e.target.checked)}/> Chỉ hiện chỉ tiêu thiếu số</label>
    </div>
    <div className="tt-scroll" role="region" aria-label={'Số liệu ' + form} tabIndex={0}>
      <table className="tt-ledger"><thead><tr><th scope="col">Mã</th><th scope="col">Chỉ tiêu</th>
        <th scope="col" className="tt-num">{labels.current}</th><th scope="col" className="tt-num">{labels.prior}</th>
      </tr></thead><tbody>{visible.map((row, index) => <Fragment key={row.code}>
        {row.section && row.section !== visible[index - 1]?.section && <tr className="tt-section"><th colSpan={4}>{row.section}</th></tr>}
        <tr className={row.total ? 'tt-total' : undefined} data-code={row.code}>
          <td className="tt-code">{row.code}</td><th scope="row">{row.label}</th>
          {PERIODS.map(period => {
            const selected = selection?.code === row.code && selection.period === period;
            return <td key={period} className="tt-num"><button type="button" className={row[period] === null ? 'tt-missing' : 'tt-amount'}
              aria-label={row.code + ' · ' + labels[period] + ' · ' + displayAmount(row[period])}
              aria-expanded={selected} onClick={() => setSelection(selected ? null : {code: row.code, period})}>{displayAmount(row[period])}</button></td>;
          })}
        </tr>
        {selection?.code === row.code && <tr><td colSpan={4} className="tt-detail-cell">
          <LineDetail key={form + row.code + selection.period} row={row} form={form} period={selection.period}
            lines={lines} onSave={storeLine} onRemove={() => {onLines(lines.filter(l => !(l.form === form && l.code === row.code && l.period === selection.period)));setSelection(null);}}/>
        </td></tr>}
      </Fragment>)}
        {!visible.length && <tr><td colSpan={4}>Không có chỉ tiêu phù hợp.</td></tr>}
      </tbody></table>
    </div>
    <div className="tt-table-foot">
      <p>Chọn một giá trị để xem dòng sổ nguồn hoặc bổ sung số còn thiếu. Đơn vị VND.</p>
      <button className="button" type="button" aria-expanded={zeroOpen} onClick={() => setZeroOpen(!zeroOpen)}>Xác nhận không phát sinh</button>
    </div>
    {zeroOpen && <form className="tt-zero" onSubmit={markZero}>
      <label className="field"><span>Kỳ xác nhận không phát sinh</span><select value={zeroPeriod} onChange={e => setZeroPeriod(e.target.value as PeriodKey)}>{PERIODS.map(p => <option key={p} value={p}>{labels[p]}</option>)}</select></label>
      <p><strong>{canMarkZero.length} chỉ tiêu</strong> sẽ được ghi 0 cho {labels[zeroPeriod].toLocaleLowerCase('vi-VN')}. Kiểm tra các mã trước khi xác nhận.</p>
      {canMarkZero.length > 0 && <p className="tt-codes">{canMarkZero.map(r => r.code).join(', ')}</p>}
      <label className="field"><span>Căn cứ xác nhận không phát sinh</span><input required maxLength={360} value={zeroSource} onChange={e => setZeroSource(e.target.value)}/></label>
      <button className="button" disabled={!canMarkZero.length || !zeroSource.trim()}>Xác nhận {canMarkZero.length} chỉ tiêu bằng 0</button>
    </form>}
  </>;
}

function NoteHelp({id, options}: {id: string; options: RegimeOptions}) {
  const [expanded, setExpanded] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const guide = noteGuidance(id, options);
  if (!guide) return null;
  return <aside className="tt-note-help" aria-label={'Hướng dẫn mục ' + id}>
    <div className="tt-note-help-head"><h4><UiIcon name="info" size={17}/>Hướng dẫn điền</h4>
      <button type="button" className="tt-help-toggle" aria-expanded={mobileOpen} aria-controls={'tt-note-help-more-' + id} onClick={() => setMobileOpen(!mobileOpen)}>
        {mobileOpen ? 'Thu gọn hướng dẫn' : 'Xem hướng dẫn và ví dụ'}<UiIcon name={mobileOpen ? 'chevronDown' : 'chevronRight'} size={14}/></button></div>
    <p id={'tt-note-entry-' + id}><strong>Cần điền:</strong> {guide.placeholder}</p>
    <div id={'tt-note-help-more-' + id} className={'tt-note-help-more' + (mobileOpen ? ' is-open' : '')}>
    <p id={'tt-note-source-' + id}><strong>Lấy thông tin từ:</strong> {guide.source}</p>
    <button className="button small" type="button" aria-expanded={expanded} aria-controls={'tt-note-items-' + id}
      onClick={() => setExpanded(!expanded)}>{expanded ? 'Ẩn hướng dẫn' : 'Hướng dẫn từng nội dung'} ({guide.items.length})</button>
    <ol id={'tt-note-items-' + id} className="tt-note-help-items" hidden={!expanded}>{guide.items.map((entry,index) => <li key={index}>
      <strong>{entry.label}</strong><p>{entry.instruction}</p><p><strong>Nguồn kiểm tra:</strong> {entry.source}</p>
    </li>)}</ol>
    <figure className="tt-note-example"><figcaption>Ví dụ minh họa · thay bằng thông tin thực tế</figcaption><pre>{guide.example}</pre></figure>
    <p><strong>Nếu không phát sinh / không áp dụng:</strong> {guide.notApplicable}</p>
    </div>
  </aside>;
}

function Notes({notes, options, selectedId, onSelect, onText, onReview}: {
  options: RegimeOptions;
  notes: Review['notes'];
  selectedId: string;
  onSelect: (id: string) => void;
  onText: (id: string, value: string) => void;
  onReview: (id: string, checked: boolean) => void;
}) {
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const activeId = notes.some(note => note.id === selectedId) ? selectedId : notes[0]?.id;
  const activeIndex = notes.findIndex(note => note.id === activeId);
  const reviewedCount = notes.filter(note => note.reviewed).length;
  const tt133 = regimeOf(options) === 'TT133';
  function select(index: number, focus = false) {
    const id = notes[index]?.id;
    if (!id) return;
    onSelect(id);
    if (focus) tabRefs.current[id]?.focus({preventScroll:true});
    tabRefs.current[id]?.scrollIntoView({block:'nearest', inline:'nearest'});
  }
  function tabKey(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const next = event.key === 'ArrowRight' ? (index + 1) % notes.length
      : event.key === 'ArrowLeft' ? (index + notes.length - 1) % notes.length
      : event.key === 'Home' ? 0 : event.key === 'End' ? notes.length - 1 : null;
    if (next === null) return;
    event.preventDefault();select(next, true);
  }
  return <div className="tt-notes">
    <div className="tt-notes-overview">
      <div><h3>Hoàn thiện từng mục thuyết minh</h3><p>Chọn một mục, nhập nội dung rồi xác nhận đã rà soát với hồ sơ.</p></div>
      <div className="tt-note-progress"><span><strong>{reviewedCount}/{notes.length}</strong> mục đã rà soát</span>
        <progress value={reviewedCount} max={notes.length} aria-label="Tiến độ rà soát thuyết minh"/></div>
    </div>
    <div className="tt-note-tabs" role="tablist" aria-label="Các mục thuyết minh">{notes.map((note,index) => {
      const status = note.reviewed ? 'Đã rà soát' : note.text.trim() ? 'Đang soạn' : 'Chưa nhập';
      const label = tt133 && note.id === 'VII' ? 'Dòng tiền' : tt133 && note.id === 'VIII' ? 'Thông tin khác' : NOTE_LABELS[note.id];
      return <button key={note.id} ref={element => {tabRefs.current[note.id] = element;}} type="button" role="tab"
        id={'tt-note-tab-' + note.id} aria-label={note.title} aria-selected={note.id === activeId}
        aria-controls={'tt-note-panel-' + note.id} aria-describedby={'tt-note-tab-status-' + note.id}
        tabIndex={note.id === activeId ? 0 : -1} data-state={note.reviewed ? 'reviewed' : note.text.trim() ? 'draft' : 'empty'}
        onClick={() => select(index)} onKeyDown={event => tabKey(event,index)}>
        <span className="tt-note-tab-top"><b>{note.id}</b>{note.reviewed ? <UiIcon name="check" size={14}/> : <span className="tt-note-dot"/>}</span>
        <span className="tt-note-tab-label">{label}</span><span id={'tt-note-tab-status-' + note.id} className="tt-sr-only">{status}</span>
      </button>;
    })}</div>
    {notes.map(note => {
      const blanks = noteBlankCount(note.text);
      const reviewHint = !note.text.trim() ? 'Chèn khung hoặc nhập diễn giải trước khi đánh dấu đã rà soát.'
        : blanks > 0 ? `Còn ${blanks} chỗ ⟦…⟧ cần thay bằng thông tin thực tế trước khi đánh dấu đã rà soát.`
        : 'Đối chiếu diễn giải với hồ sơ rồi đánh dấu đã rà soát. Xác nhận này do người lập thực hiện.';
      return <section key={note.id} className="tt-note" id={'tt-note-panel-' + note.id} role="tabpanel"
        aria-labelledby={'tt-note-tab-' + note.id} tabIndex={0} hidden={note.id !== activeId}>
        <div className="tt-note-heading"><div><h3>{note.title}</h3><p>{note.hint}</p></div>
          <span className={'tt-note-status' + (note.reviewed ? ' is-reviewed' : '')}>{note.reviewed ? 'Đã rà soát' : note.text.trim() ? 'Đang soạn' : 'Chưa nhập'}</span></div>
        <div className="tt-note-workspace">
          <div className="tt-note-compose">
            <div className="tt-note-compose-head"><h4><UiIcon name="edit" size={16}/>Nội dung thuyết minh</h4>
              {!note.text.trim() && <button className="button small" type="button" onClick={() => onText(note.id, noteOutline(note.id,options))}><UiIcon name="text" size={14}/>Chèn khung thuyết minh</button>}</div>
            <p className="tt-note-editor-tip">Đây là nội dung sẽ xuất vào B09. Có thể dán bảng từ Excel để giữ các cột.</p>
            <label className="field"><span className="tt-sr-only">Diễn giải · {note.title}</span><textarea rows={14} maxLength={200_000} value={note.text}
              placeholder={noteGuidance(note.id, options)?.placeholder}
              aria-describedby={`tt-note-entry-${note.id} tt-note-source-${note.id} tt-note-review-${note.id}`}
              onChange={e => onText(note.id, e.target.value)}/></label>
            <div className={'tt-note-review' + (note.reviewed ? ' is-reviewed' : '')}>
              <label className="tt-check"><input type="checkbox" disabled={!noteTextReady(note.text)} checked={note.reviewed}
                aria-describedby={'tt-note-review-' + note.id} onChange={e => onReview(note.id, e.target.checked)}/> Đã rà soát {note.title}</label>
              <p id={'tt-note-review-' + note.id} className="tt-note-review-hint" role="status">{reviewHint}</p>
            </div>
          </div>
          <NoteHelp id={note.id} options={options}/>
        </div>
        {note.rows.length > 0 && <details className="tt-note-evidence"><summary><UiIcon name="table" size={16}/> Số liệu KySheet để đối chiếu <span>{note.rows.length} chỉ tiêu</span><UiIcon name="chevronDown" size={16}/></summary>
          <div className="tt-scroll"><table className="tt-ledger"><caption>Bổ sung bảng chi tiết và giải trình vào ô Nội dung thuyết minh; bảng dưới đây dùng để đối chiếu.</caption><thead><tr>
            <th scope="col">Chỉ tiêu đối chiếu</th>{note.periodLabels.map(label => <th className="tt-num" scope="col" key={label}>{label}</th>)}
          </tr></thead><tbody>{note.rows.map((row, i) => <tr key={i}><th scope="row">{row.label}</th>
            <td className="tt-num">{displayAmount(row.current)}</td><td className="tt-num">{displayAmount(row.prior)}</td></tr>)}</tbody></table></div>
        </details>}
      </section>;
    })}
    <div className="tt-note-footer"><a href={REGIMES[regimeOf(options)].reference} target="_blank" rel="noreferrer"><UiIcon name="file" size={14}/>Mẫu {formName('B09',options)} chính thức</a>
      <div className="tt-note-pagination"><button type="button" className="button" disabled={activeIndex <= 0} onClick={() => select(activeIndex - 1, true)}><UiIcon name="chevronLeft" size={15}/>Mục trước</button>
        <span>{activeIndex + 1}/{notes.length}</span><button type="button" className="button" disabled={activeIndex >= notes.length - 1} onClick={() => select(activeIndex + 1, true)}>Mục tiếp theo<UiIcon name="chevronRight" size={15}/></button></div>
    </div>
  </div>;
}

function TrialBalance({project}: {project: TT99Project}) {
  return <div className="tt-scroll" role="region" aria-label="Bảng cân đối tài khoản" tabIndex={0}>
    <table className="tt-ledger"><thead><tr>{trialHeaders.map(title => <th scope="col" key={title}>{title}</th>)}</tr></thead>
      <tbody>{project.trial.map((row,i) => <tr key={i}><td>{row.account}</td><th scope="row">{row.accountName || 'Cần bổ sung tên tài khoản'}</th>
        {trialFields.map(field => <td className="tt-num" key={field}>{displayAmount(row[field])}</td>)}</tr>)}</tbody>
      <tfoot><tr><th colSpan={2}>Tổng cộng</th>{trialTotals(project.trial).map((value,i) => <td className="tt-num" key={i}>{displayAmount(value)}</td>)}</tr></tfoot>
    </table>
  </div>;
}

function IssueList({issues}: {issues: string[]}) {
  const [limit, setLimit] = useState(12);
  if (!issues.length) return <p className="tt-ready" role="status"><UiIcon name="check" size={16}/> Đã đạt các kiểm tra để xuất báo cáo.</p>;
  return <details className="tt-issues"><summary><UiIcon name="alert" size={16}/> Đối chiếu trước khi xuất · {number.format(issues.length)} mục cần xử lý</summary>
    <ul>{issues.slice(0, limit).map((issue, i) => <li key={i}>{issue}</li>)}</ul>
    {issues.length > limit && <button type="button" className="button small" onClick={() => setLimit(limit + 50)}>Xem thêm mục đối chiếu</button>}
  </details>;
}

export default function TT99Panel({accountId}: {accountId:string}) {
  const [project, setProject] = useState<TT99Project>(emptyTT99Project);
  const [form, setForm] = useState<Section>('B01');
  const [selectedNote, setSelectedNote] = useState('I');
  const [setupOpen, setSetupOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const running = useRef(false);
  const [dirty, setDirty] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [pending, setPending] = useState<{ project: TT99Project; text: string; restored: boolean } | null>(null);
  const [importCandidate, setImportCandidate] = useState<ImportBook | null>(null);
  const [sourceVersion, setSourceVersion] = useState(0);
  const importInput = useRef<HTMLInputElement>(null);
  const openInput = useRef<HTMLInputElement>(null);
  const {regime, balanceLayout, includeCashFlow} = project;
  const selectedRegime = regimeOf(project);
  const formIds: Section[] = [...activeForms(project), ...(selectedRegime === 'TT58' ? [] : ['B09' as const]), ...(requiresF01(project) ? ['F01' as const] : [])];
  const visibleForm = formIds.includes(form) ? form : 'B01';
  const {start, end, jointStock, lines, trial, receivables, journal, mappingDecisions, notes, notesCompletion} = project;
  const mapping = useMemo(() => mapAccountingSources(project, mappingDecisions), [trial, journal, jointStock, mappingDecisions, receivables, regime, balanceLayout, includeCashFlow]);
  const statements = useMemo(() => buildMappedStatements(project, mapping),
    [start, end, jointStock, lines, trial, receivables, journal, mapping, regime, balanceLayout, includeCashFlow]);
  const customerDetail = useMemo(() => customerRows(receivables), [receivables]);
  const noteSections = useMemo(() => buildNotes(statements.forms, notes, notesCompletion, receivables, customerDetail, project),
    [statements, notes, notesCompletion, receivables, customerDetail, regime, balanceLayout, includeCashFlow]);
  const report = useMemo(() => evaluateTT99Project(project, statements, noteSections), [project, statements, noteSections]);
  const periodTag = (project.start || 'chua-chon-ky').replace(/[^0-9-]/g, '');
  const controlsLocked = busy || Boolean(pending) || Boolean(importCandidate);
  const sourceCount = SOURCE_KEYS.reduce((total, key) => total + (project[key]?.length ?? 0), 0);
  const setupEntered = Boolean(project.name.trim() && project.address.trim() && start && end);

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault();event.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  function changeProject(patch: Partial<TT99Project>, resetReviews = true) {
    setProject(p => ({...p, ...patch, ...(resetReviews ? {notesCompletion: {}} : {})}));
    setDirty(true);setNotice('');setError('');
  }
  function changeDecision(key: string, decision?: MappingDecision) {
    const next = {...mappingDecisions};
    if (decision) next[key] = decision;
    else delete next[key];
    changeProject({mappingDecisions: next});
  }
  function load(next: TT99Project, restored: boolean, message: string) {
    setProject(next);setDirty(!restored);setNotice(message);setError('');setPending(null);
    setSourceVersion(v => v + 1);
  }
  async function run(task: () => Promise<void>) {
    if (running.current) return;
    running.current = true;setBusy(true);setError('');setNotice('');
    try { await task(); }
    catch (err) { setError(err instanceof Error ? err.message : String(err)); }
    finally { running.current = false;setBusy(false); }
  }
  function handleFile(e: ChangeEvent<HTMLInputElement>, kind: 'import' | 'open') {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    void run(async () => {
      if (kind === 'open') {
        if (file.size > TT99_PROJECT_MAX_BYTES) throw new Error('Hồ sơ vượt giới hạn 32 MiB.');
        const next = parseTT99Project(await file.text());
        if (dirty) setPending({project: next, restored: true, text: 'Mở ' + file.name + ' sẽ thay hồ sơ đang chỉnh sửa.'});
        else load(next, true, 'Đã mở hồ sơ ' + file.name + '.');
        return;
      }
      if(file.size>LIMITS.fileBytes)throw new Error('File BCTC vượt giới hạn 25 MiB.');
      setImportCandidate(openImportBook(file.name,await file.arrayBuffer(),project));
    });
  }
  function importUpdate(result:ImportCheck) {
      const {sources: imported, nativeRoles} = result;
      const roles = SOURCE_KEYS.filter(key => imported[key] !== undefined);
      const next = {...project, ...imported, notesCompletion: {}};
      const journalPeriods = new Set(nativeRoles.includes('journal') ? imported.journal!.map(row => row.period) : PERIODS);
      const changes: string[] = [];
      for (const key of roles) {
        let count = project[key].length;
        let label: string = TT99_SHEETS[key].name;
        if (key === 'journal' && nativeRoles.includes('journal')) {
          const entries = imported.journal!;
          if (!entries.length) throw new Error('Nhật ký MISA chưa có bút toán để xác định kỳ nhập.');
          const retained = journal.filter(row => !journalPeriods.has(row.period));
          count -= retained.length;
          label += ' ' + [...journalPeriods].map(period => period === 'current' ? 'năm nay' : 'năm trước').join(' và ');
          next.journal = [...retained, ...entries];
        }
        if (count) changes.push(label + ' (' + number.format(count) + ' → ' + number.format(imported[key]!.length) + ' dòng)');
      }
      let cleared = 0;
      if (mappingDecisions && (imported.trial || imported.journal)) {
        // Keep approvals only for the original ledger and period they were reviewed against.
        const keep = new Set<string>();
        for (const group of mapping.groups) {
          const replaced = group.form === 'B01' ? imported.trial !== undefined
            : imported.journal !== undefined && (!group.period || journalPeriods.has(group.period));
          if (replaced) continue;
          keep.add(group.key);
          for (const row of group.rows) keep.add(row.key);
        }
        next.mappingDecisions = Object.fromEntries(Object.entries(mappingDecisions).filter(([key]) => keep.has(key)));
        cleared = Object.keys(mappingDecisions).length - Object.keys(next.mappingDecisions).length;
      }
      return {next,roles,changes,cleared};
  }
  function importImpact(result:ImportCheck) {
    const {roles,changes,cleared}=importUpdate(result);
    return [
      ...roles.map(key=>TT99_SHEETS[key].name+': nhập '+number.format(result.sources[key]!.length)+' dòng.'),
      ...(changes.length?['Thay dữ liệu đang có: '+changes.join(', ')+'.']:[]),
      ...(result.nativeRoles.includes('journal')?['Nhật ký chỉ cập nhật các kỳ có trong file; giữ nguyên kỳ còn lại.']:[]),
      ...(cleared?['Cần duyệt lại '+cleared+' quyết định phân loại của sổ được cập nhật.']:[]),
      'Cần rà soát lại thuyết minh sau khi thay dữ liệu nguồn.',
    ];
  }
  function confirmImport(result:ImportCheck,profileNotice:string) {
    if(!importCandidate||result.errorCount||!result.rows)return;
    const {next,roles}=importUpdate(result);
    const name=importCandidate.name;
    setImportCandidate(null);
    load(next,false,'Đã nhập '+name+' · '+roles.map(k=>TT99_SHEETS[k].name+' ('+result.sources[k]!.length+' dòng)').join(', ')+'.'+profileNotice);
  }
  function changeRegime(patch: Partial<TT99Project>) {
    const next = reconfigureProject(project,patch);
    const hasData = SOURCE_KEYS.some(key => project[key].length) || Object.keys(notes).length > 0;
    if (hasData) setPending({project:next,restored:false,text:'Đổi chế độ hoặc mẫu B01 sẽ giữ sổ gốc, xóa mã phân loại, chỉ tiêu bổ sung và thuyết minh để lập lại đúng bộ biểu. Chi tiết TK 131 được bỏ khi chuyển TT58. Lưu hồ sơ hiện tại trước nếu cần giữ bản cũ.'});
    else load(next,false,'Đã chọn ' + REGIMES[regimeOf(next)].title + '.');
  }
  function changeCashFlow(include: boolean) {
    if (include) { changeProject({includeCashFlow:true}); return; }
    const next = {...project,includeCashFlow:false,notesCompletion:{},
      lines:lines.filter(line => line.form !== 'B03'),
      journal:journal.map(({b03,b03Sign,cashEvidence,b03LoanReceipt,...raw}) => raw),
      mappingDecisions:Object.fromEntries(Object.entries(mappingDecisions ?? {}).filter(([key]) => !key.includes('/B03/')))};
    if (lines.some(line => line.form === 'B03') || journal.some(row => row.b03)) setPending({project:next,restored:false,text:'Bỏ lập B03 sẽ xóa các chỉ tiêu bổ sung và phân loại dòng tiền B03. Các số liệu B01, B02 và sổ gốc được giữ lại.'});
    else load(next,false,'Đã bỏ lập B03-DNN.');
  }
  function saveFile() {
    void run(async () => {
      download(serializeTT99Project(project), 'Ho-so-' + selectedRegime + '-' + periodTag + '.json', 'application/json;charset=utf-8');
      setDirty(false);setNotice('Đã tạo tệp hồ sơ. Dùng Mở hồ sơ để tiếp tục lần sau.');
    });
  }
  function exportFile(mode: 'draft' | 'final') {
    void run(async () => {
      const bytes = await exportTT99Workbook(project, mode);
      download(bytes, 'BCTC-' + selectedRegime + '-' + (mode === 'draft' ? 'NHAP-' : '') + periodTag + '.xlsx', WORKBOOK_MIME);
      setNotice(mode === 'draft' ? 'Đã xuất bản nháp Excel.' : 'Đã xuất bộ báo cáo tài chính.');
    });
  }

  return <main className="tt99" aria-labelledby="tt99-title">
    <header className="tt-head">
      <div><p className="tt-kicker"><span className="tt-product-mark"><UiIcon name="file" size={15}/></span>KHÔNG GIAN BÁO CÁO</p>
        <h1 id="tt99-title">Lập báo cáo tài chính</h1><p>{project.name.trim() || 'Hồ sơ doanh nghiệp mới'}<span className="tt-head-divider">/</span>{REGIMES[selectedRegime].title}</p></div>
      <div className="tt-actions">
        <button className="button" type="button" disabled={controlsLocked} onClick={saveFile}><UiIcon name="save" size={15}/>Lưu hồ sơ</button>
        <button className="button" type="button" disabled={controlsLocked} onClick={() => openInput.current?.click()}><UiIcon name="folder" size={15}/>Mở hồ sơ</button>
        <input type="file" hidden accept=".json,application/json" ref={openInput} aria-label="Tệp hồ sơ BCTC" onChange={e => handleFile(e, 'open')}/>
      </div>
    </header>
    <div className="tt-workflow" aria-label="Các bước lập báo cáo">
      <div data-complete={setupEntered}><span className="tt-workflow-number">01</span><div><strong>Thiết lập hồ sơ</strong><small>{setupEntered ? 'Đã nhập thông tin doanh nghiệp' : 'Doanh nghiệp, thông tư và kỳ báo cáo'}</small></div></div>
      <div data-complete={sourceCount > 0}><span className="tt-workflow-number">02</span><div><strong>Nhập và đối chiếu sổ</strong><small>{sourceCount ? number.format(sourceCount) + ' dòng dữ liệu nguồn' : 'Tải sổ kế toán hoặc dùng mẫu nhập'}</small></div></div>
      <div data-complete={report.issues.length === 0}><span className="tt-workflow-number">03</span><div><strong>Hoàn thiện và xuất</strong><small>{report.issues.length ? number.format(report.issues.length) + ' mục cần xử lý trước khi xuất' : 'Sẵn sàng xuất bộ báo cáo'}</small></div></div>
    </div>
    {error && <div role="alert" className="tt-message tt-danger"><UiIcon name="alert" size={16}/><ErrorMessage text={error}/></div>}
    {notice && <p role="status" className="tt-message"><UiIcon name="check" size={16}/>{notice}</p>}
    {busy && <p role="status" className="tt-message"><span className="spinner"/> Đang xử lý tệp…</p>}
    {pending && <div role="group" aria-label="Xác nhận thay dữ liệu" className="tt-pending">
      <p>{pending.text}</p><div className="tt-actions">
        <button type="button" className="button primary" onClick={() => load(pending.project, pending.restored, pending.restored ? 'Đã mở hồ sơ.' : 'Đã cập nhật dữ liệu nguồn.')}>Xác nhận thay dữ liệu</button>
        <button type="button" className="button" onClick={() => setPending(null)}>Giữ hồ sơ hiện tại</button>
      </div></div>}
    {importCandidate&&<BCTCImportWizard input={importCandidate} context={project} accountId={accountId} company={project.name}
      impact={importImpact} onApply={confirmImport} onCancel={()=>{setImportCandidate(null);setNotice('Đã hủy nhập sổ; dữ liệu hồ sơ được giữ nguyên.');}}/>}
    <button type="button" className="tt-setup-toggle" disabled={controlsLocked} aria-expanded={setupOpen} aria-controls="tt-setup-panel" onClick={() => setSetupOpen(!setupOpen)}>
      <span><UiIcon name="sliders" size={18}/><strong>Thiết lập & nhập sổ</strong></span><UiIcon name={setupOpen ? 'chevronDown' : 'chevronRight'} size={17}/>
    </button>
    <fieldset disabled={controlsLocked} className="tt-layout">
      <aside id="tt-setup-panel" className={'tt-sidebar' + (setupOpen ? ' is-open' : '')}>
        <section className="tt-card tt-settings" aria-labelledby="tt-company">
          <h2 id="tt-company"><span className="tt-step-number">01</span>Doanh nghiệp & kỳ báo cáo</h2>
          <label className="field"><span>Chế độ kế toán</span><select aria-label="Chế độ kế toán" value={selectedRegime} onChange={e => changeRegime({regime:e.target.value as AccountingRegime,balanceLayout:'a',includeCashFlow:false,taxSubmission:true})}>
            {Object.entries(REGIMES).map(([id,meta]) => <option key={id} value={id}>{meta.title}</option>)}
          </select></label>
          {selectedRegime === 'TT133' && <>
            <label className="field"><span>Mẫu báo cáo tình hình tài chính</span><select aria-label="Mẫu báo cáo tình hình tài chính" value={balanceLayout ?? 'a'} onChange={e => changeRegime({balanceLayout:e.target.value as 'a'|'b'})}>
              <option value="a">B01a-DNN · Theo tính thanh khoản</option><option value="b">B01b-DNN · Ngắn hạn / dài hạn</option>
            </select></label>
            <label className="tt-check"><input type="checkbox" checked={Boolean(includeCashFlow)} onChange={e => changeCashFlow(e.target.checked)}/> Lập B03-DNN (tùy chọn)</label>
            <label className="tt-check"><input type="checkbox" checked={project.taxSubmission !== false} onChange={e => changeProject({taxSubmission:e.target.checked})}/> Bộ gửi cơ quan thuế (kèm F01-DNN)</label>
          </>}
          {selectedRegime === 'TT58' && <>
            <p className="tt-help">Áp dụng cho năm tài chính bắt đầu từ 01/07/2026. Bộ biểu gồm B01-DNSN và B02-DNSN.</p>
            <label className="field"><span>Phương pháp thuế TNDN</span><select value={project.incomeTaxMethod ?? 'income'} onChange={e => changeProject({incomeTaxMethod:e.target.value as 'income'|'revenue'})}>
              <option value="income">Theo thu nhập tính thuế</option><option value="revenue">Theo tỷ lệ trên doanh thu</option>
            </select></label>
            {project.incomeTaxMethod === 'revenue' && <p className="tt-help">Trường hợp nộp thuế theo tỷ lệ doanh thu không bắt buộc lập BCTC để nộp, trừ quy định khác. Có thể lập để phục vụ quản lý khi chọn sổ theo Điều 6/8.</p>}
          </>}
          <label className="field"><span>Tên doanh nghiệp</span><input placeholder="Tên đầy đủ theo đăng ký doanh nghiệp" maxLength={180} value={project.name} onChange={e => changeProject({name: e.target.value})}/></label>
          <label className="field"><span>Địa chỉ doanh nghiệp</span><input placeholder="Địa chỉ trụ sở doanh nghiệp" maxLength={350} value={project.address} onChange={e => changeProject({address: e.target.value})}/></label>
          <div className="tt-dates">
            <label className="field"><span>Từ ngày</span><input type="date" aria-label="Ngày bắt đầu năm tài chính" min={REGIMES[selectedRegime].effective} value={project.start} onChange={e => changeProject({start: e.target.value})}/></label>
            <label className="field"><span>Đến ngày</span><input type="date" aria-label="Ngày kết thúc năm tài chính" min={project.start || REGIMES[selectedRegime].effective} value={project.end} onChange={e => changeProject({end: e.target.value})}/></label>
          </div>
          {selectedRegime === 'TT99' && <label className="tt-check"><input type="checkbox" checked={Boolean(project.jointStock)} onChange={e => changeProject({jointStock: e.target.checked})}/> Công ty cổ phần</label>}
          <details className="tt-disclosure"><summary>Thông tin phê duyệt và ký</summary>
            <label className="field"><span>Ngày phê duyệt</span><input type="date" value={project.approvalDate} onChange={e => changeProject({approvalDate: e.target.value})}/></label>
            {([['preparer','Người lập'],['chief','Kế toán trưởng'],['representative','Người đại diện theo pháp luật']] as const).map(([key, label]) =>
              <label className="field" key={key}><span>{label}</span><input maxLength={160} value={project[key]} onChange={e => changeProject({[key]: e.target.value})}/></label>)}
          </details>
        </section>
        <section className="tt-card tt-settings" aria-labelledby="tt-sources">
          <h2 id="tt-sources"><span className="tt-step-number">02</span>Sổ và dữ liệu nguồn</h2>
          <p>{selectedRegime === 'TT58' ? 'Đối chiếu các sổ chi tiết TT58, nhập số liệu có căn cứ qua mẫu Chỉ tiêu bổ sung.' : 'Nhập sổ Excel/CSV từ MISA hoặc phần mềm khác. Chọn kỳ báo cáo trước khi nhập; xem trước, ghép cột và kiểm tra rồi xác nhận đưa vào hồ sơ.'}</p>
          <div className="tt-actions"><button type="button" className="button primary" onClick={() => importInput.current?.click()}><UiIcon name="upload" size={14}/>Nhập sổ</button>
            <button type="button" className="button" onClick={() => void run(async () => download(await createTT99Template(project), 'Mau-nhap-so-' + selectedRegime + '.xlsx', WORKBOOK_MIME))}><UiIcon name="download" size={14}/>Tải mẫu nhập sổ</button></div>
          <input ref={importInput} type="file" hidden accept=".xlsx,.xls,.csv,.tsv" aria-label="Nhập sổ kế toán" onChange={e => handleFile(e, 'import')}/>
          <dl className="tt-inventory">{SOURCE_KEYS.map(key => <div key={key}><dt>{TT99_SHEETS[key].name}</dt><dd>{number.format(project[key]?.length ?? 0)} dòng</dd></div>)}</dl>
          <p className="tt-help">{selectedRegime === 'TT58' ? 'Không tự suy ra mã TT58 từ tài khoản TT99/TT133.' : 'Tải mẫu chuẩn hoặc ghép cột từ sổ riêng. Có thể lưu cấu hình theo doanh nghiệp để nhập các kỳ sau.'}</p>
          <p className="tt-help tt-local-data"><UiIcon name="shield" size={14}/>Dữ liệu xử lý trên trình duyệt. Lưu hồ sơ để tiếp tục lần sau.</p>
        </section>
      </aside>
      <div className="tt-main">
      {(trial.length > 0 || journal.length > 0) && <TT99MappingReview key={selectedRegime + (balanceLayout ?? 'a') + sourceVersion} automatic={mapping.automatic} groups={mapping.groups}
        decisions={mappingDecisions ?? {}} onDecision={changeDecision}/>}
      <section className="tt-card tt-report" aria-label="Bộ báo cáo tài chính">
        <nav className="tt-tabs" aria-label="Chọn biểu báo cáo">{formIds.map(id =>
          <button className={id === visibleForm ? 'active' : ''} type="button" key={id} aria-label={formName(id,project)} aria-pressed={id === visibleForm}
            onClick={() => setForm(id)}><strong>{formName(id,project)}</strong><span>{FORM_LABELS[id]}</span></button>)}</nav>
        <div className="tt-report-head"><div><p className="tt-report-eyebrow">{formName(visibleForm,project)}<span>Đơn vị: VND</span></p><h2>{TITLES[visibleForm]}</h2></div>
          <div className="tt-actions"><button type="button" className="button" onClick={() => exportFile('draft')}>Xuất bản nháp Excel</button>
            <button type="button" className="button primary" disabled={report.issues.length > 0} onClick={() => exportFile('final')}><UiIcon name="download" size={14}/>Xuất BCTC Excel</button></div></div>
        <IssueList issues={report.issues}/>
        {visibleForm === 'F01' ? <TrialBalance project={project}/> : visibleForm === 'B09' ? <Notes notes={report.notes} options={project} selectedId={selectedNote} onSelect={setSelectedNote}
          onText={(id, text) => changeProject({notes: {...project.notes, [id]: text}, notesCompletion: {...project.notesCompletion, [id]: false}}, false)}
          onReview={(id, checked) => changeProject({notesCompletion: {...project.notesCompletion, [id]: checked}}, false)}/>
          : <Statement key={selectedRegime + (balanceLayout ?? 'a') + visibleForm + sourceVersion} form={visibleForm} rows={report.forms[visibleForm]} lines={project.lines} onLines={lines => changeProject({lines})}/>}
      </section>
      </div>
    </fieldset>
  </main>;
}
