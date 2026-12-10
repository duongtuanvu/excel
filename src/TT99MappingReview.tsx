import { useState } from 'react';
import type { FormEvent } from 'react';
import { formName, statementDefinitions } from './bctc-regimes';
import { mappingDecisionValid } from './tt99-mapping';
import type { MappingDecision, MappingGroup } from './tt99-mapping';
import { UiIcon } from './UiIcons';

type Decisions = Record<string, MappingDecision>;
type SaveDecision = (key: string, decision?: MappingDecision) => void;
const number = new Intl.NumberFormat('vi-VN');
const bases = {
  debit: 'Số dư Nợ', credit: 'Số dư Có', minusDebit: 'Âm số dư Nợ', minusCredit: 'Âm số dư Có',
};

function decisionLabel(group: MappingGroup, code: string) {
  if (code === 'skip') return 'Loại khỏi ' + formName(group.form,group);
  const target = statementDefinitions(group.form,{...group,jointStock:true}).find(line => line.code === code);
  return target ? code + ' · ' + target.label : code;
}

function DecisionForm({group, existing, oneRow, onSave, onRemove}: {
  group: MappingGroup;
  existing?: MappingDecision;
  oneRow: boolean;
  onSave: (decision: MappingDecision) => void;
  onRemove: () => void;
}) {
  const [code, setCode] = useState(existing?.code ?? '');
  const [basis, setBasis] = useState<MappingDecision['basis']>(existing?.basis ?? group.basis);
  const fixedDirection = group.form === 'B03' && group.sign !== undefined;
  const [sign, setSign] = useState<MappingDecision['sign']>(fixedDirection ? group.sign : existing?.sign ?? group.sign);
  const [evidence, setEvidence] = useState(existing?.evidence ?? '');
  const needsBasis = group.form === 'B01' && code !== 'skip';
  const needsSign = group.form !== 'B01' && code !== 'skip';
  const candidate: MappingDecision = {code, ...(needsBasis && {basis}), ...(needsSign && {sign}), evidence: evidence.trim()};
  const valid = mappingDecisionValid(group, candidate);
  const complete = code && (!needsBasis || basis) && (!needsSign || sign) && (!group.evidenceRequired || evidence.trim());
  function submit(event: FormEvent) {
    event.preventDefault();
    if (!valid) return;
    onSave(candidate);
  }
  return <form className="tt-decision" onSubmit={submit}>
    <label className="field tt-target"><span>Chỉ tiêu báo cáo</span>
      <select value={code} required onChange={e => setCode(e.target.value)}>
        <option value="">Chọn chỉ tiêu {formName(group.form,group)}</option>
        {group.choices.map(choice => <option key={choice} value={choice}>{decisionLabel(group, choice)}</option>)}
      </select>
    </label>
    {complete && !valid && <p role="status" className="tt-span">{needsBasis ? 'Cách lấy số dư chưa phù hợp với chỉ tiêu đã chọn.' : 'Dấu đã chọn chưa phù hợp với chỉ tiêu báo cáo.'}</p>}
    {needsBasis && <label className="field"><span>Cách lấy số dư</span>
      <select required value={basis ?? ''} onChange={e => setBasis(e.target.value as MappingDecision['basis'])}>
        <option value="">Chọn bên số dư</option>
        {Object.entries(bases).map(([value,label]) => <option value={value} key={value}>{label}</option>)}
      </select></label>}
    {needsSign && <label className="field"><span>{group.form === 'B03' ? 'Chiều dòng tiền' : 'Dấu chỉ tiêu'}</span>
      <select required disabled={fixedDirection} value={sign ?? ''} onChange={e => setSign(e.target.value ? Number(e.target.value) as 1 | -1 : undefined)}>
        <option value="">Chọn dấu</option><option value="1">{group.form === 'B03' ? 'Tiền thu (+)' : 'Cộng (+)'}</option>
        <option value="-1">{group.form === 'B03' ? 'Tiền chi (−)' : 'Trừ (−)'}</option>
      </select></label>}
    <label className="field tt-span"><span>Căn cứ phân loại{group.evidenceRequired ? ' (bắt buộc)' : ' (tùy chọn)'}</span>
      <input maxLength={360} required={group.evidenceRequired} value={evidence} onChange={e => setEvidence(e.target.value)}
        placeholder={group.form === 'B03' ? 'Số chứng từ và mục đích thu, chi' : 'Chứng từ hoặc sổ chi tiết đã đối chiếu'}/>
    </label>
    <div className="tt-actions tt-span">
      <button type="submit" className="button primary" disabled={!valid}><UiIcon name="check" size={14}/>{existing ? 'Lưu điều chỉnh' : oneRow ? 'Duyệt dòng này' : 'Duyệt nhóm'}</button>
      {existing && <button type="button" className="button" onClick={onRemove}><UiIcon name="undo" size={14}/>Hủy duyệt</button>}
    </div>
  </form>;
}

function GroupDetail({group, decisions, onDecision}: {group: MappingGroup; decisions: Decisions; onDecision: SaveDecision}) {
  const [selected, setSelected] = useState<string | null>(null);
  const [limit, setLimit] = useState(8);
  const row = group.rows.find(item => item.key === selected);
  const decisionKey = row?.key ?? group.key;
  const existing = decisions[decisionKey];
  return <div className="tt-group-detail">
    <p>{group.reason}</p>
    <ul className="tt-group-sources">{group.rows.slice(0, limit).map(item => {
      const own = decisions[item.key];
      return <li key={item.key}><div><span>{item.source}</span>
        {own && <small>Đã duyệt riêng · {decisionLabel(group, own.code)}</small>}</div>
        {group.choices.length > 0 && (group.count > 1 || own) &&
          <button type="button" className="button small" aria-pressed={selected === item.key} onClick={() => setSelected(item.key)}>
            {own ? 'Sửa duyệt riêng' : 'Duyệt riêng'}
          </button>}</li>;
    })}</ul>
    {group.rows.length > limit && <button className="button small" type="button" onClick={() => setLimit(limit + 25)}>
      Xem thêm dòng nguồn ({number.format(group.rows.length - limit)})
    </button>}
    {group.choices.length > 0 && <>
      <div className="tt-decision-scope">
        <strong>{row ? 'Phân loại riêng · ' + row.source : 'Phân loại cho ' + number.format(group.count) + ' dòng trong nhóm'}</strong>
        {row && <button type="button" className="button small" onClick={() => setSelected(null)}>Quay lại duyệt nhóm</button>}
      </div>
      {!row && group.count > 1 && <p>Chỉ duyệt chung khi các dòng có cùng bản chất. Chọn “Duyệt riêng” cho dòng có cách xử lý khác.</p>}
      <DecisionForm key={decisionKey + JSON.stringify(existing ?? null)} group={group} existing={existing} oneRow={Boolean(row)}
        onSave={value => onDecision(decisionKey, value)} onRemove={() => onDecision(decisionKey)}/>
    </>}
  </div>;
}

export default function TT99MappingReview({automatic, groups, decisions, onDecision}: {
  automatic: number;
  groups: MappingGroup[];
  decisions: Decisions;
  onDecision: SaveDecision;
}) {
  const [reviewed, setReviewed] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [limit, setLimit] = useState(12);
  const [notice, setNotice] = useState('');
  const done = groups.filter(g => g.resolved).length;
  const visible = groups.filter(g => g.resolved === reviewed);
  function switchFilter(next: boolean) {
    setReviewed(next);setExpanded(null);setLimit(12);setNotice('');
  }
  return <section className="tt-card tt-mapping" aria-labelledby="tt-mapping-title">
    <div className="tt-mapping-head"><h2 id="tt-mapping-title"><UiIcon name="layers" size={18}/>Phân loại sổ kế toán</h2>
      <p><strong>{number.format(automatic)}</strong> lượt phân loại tự động</p></div>
    {groups.length > 0 ? <>
      <div className="tt-review-filters" role="group" aria-label="Lọc nhóm theo trạng thái duyệt">
        <button type="button" aria-pressed={!reviewed} onClick={() => switchFilter(false)}>Chờ duyệt ({number.format(groups.length - done)})</button>
        <button type="button" aria-pressed={reviewed} onClick={() => switchFilter(true)}>Đã duyệt ({number.format(done)})</button>
      </div>
      {notice && <p role="status" className="tt-review-status">{notice}</p>}
      {!visible.length && <p className="tt-review-empty">{reviewed ? 'Chưa có nhóm nào được duyệt.' : 'Đã xử lý tất cả các nhóm cần duyệt.'}</p>}
      {visible.slice(0, limit).map(group => <div className="tt-mapping-group" key={group.key}>
        <button type="button" className="tt-group-toggle" aria-expanded={expanded === group.key} onClick={() => setExpanded(expanded === group.key ? null : group.key)}>
          <UiIcon name={expanded === group.key ? 'chevronDown' : 'chevronRight'} size={16}/>
          <span><b>{formName(group.form,group)}</b> · {group.label}{group.period && (group.period === 'current' ? ' · Năm nay' : ' · Năm trước')}</span><small>{number.format(group.count)} dòng</small>
        </button>
        {expanded === group.key && <GroupDetail group={group} decisions={decisions} onDecision={(key, decision) => {
          onDecision(key, decision);
          setNotice((decision ? 'Đã lưu phân loại' : 'Đã hủy duyệt') + ' · ' + formName(group.form,group) + ' · ' + group.label + '.');
        }}/>}
      </div>)}
      {visible.length > limit && <button className="button small tt-show-more" type="button" onClick={() => setLimit(limit + 25)}>Xem thêm nhóm ({number.format(visible.length - limit)})</button>}
    </> : <p className="tt-review-empty">Không có nhóm nghiệp vụ cần duyệt.</p>}
  </section>;
}
