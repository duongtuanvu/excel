import { useState } from 'react';
import { b09NarrativeDefinitions, B09_NARRATIVE_LENGTH, B09_NARRATIVE_SOURCE_LENGTH } from './b09-narrative';
import type { B09Narratives, B09Regime, NarrativeEntry } from './b09-narrative';

const empty:NarrativeEntry={state:'disclosed',text:'',source:''};
export default function B09NarrativePanel({regime,entries,onChange}:{
  regime:B09Regime;
  entries:B09Narratives;
  onChange:(id:string,entry:NarrativeEntry|undefined)=>void;
}) {
  const definitions=b09NarrativeDefinitions(regime);
  const [selected,setSelected]=useState(definitions[0].id);
  const current=definitions.find(def=>def.id===selected)??definitions[0];
  const entry=entries[current.id]??empty;
  const sections=[...new Set(definitions.map(def=>def.id.split('.')[0]))];
  const reviewed=definitions.filter(def=>entries[def.id]?.text.trim()&&entries[def.id]?.source.trim()).length;
  return <details className="finance-wide">
    <summary>Nội dung thuyết minh B09 · {reviewed}/{definitions.length} mục có nội dung và căn cứ</summary>
    <p>Nội dung chỉ được xử lý trên thiết bị. KySheet kiểm tra mục còn thiếu, không xác nhận tuân thủ thay kế toán.</p>
    <div className="finance-inputs">
      <div className="field finance-wide"><label htmlFor="b09-narrative-item">Mục B09</label>
        <select id="b09-narrative-item" value={current.id} onChange={e=>setSelected(e.target.value)}>
          {sections.map(section=><optgroup key={section} label={'Mục '+section}>
            {definitions.filter(def=>def.id.split('.')[0]===section).map(def=><option key={def.id} value={def.id}>
              {def.id} · {def.label}{def.required?' (cần nhập)':''}
            </option>)}
          </optgroup>)}
        </select>
      </div>
      <p className="finance-wide">{current.prompt} <a href={current.reference.url} target="_blank" rel="noreferrer">Mẫu Công báo, tr. {current.reference.page}</a></p>
      {!current.required && <div className="field finance-wide"><label htmlFor="b09-narrative-state">Áp dụng cho doanh nghiệp?</label>
        <select id="b09-narrative-state" value={entry.state} onChange={e=>onChange(current.id,{...entry,state:e.target.value==='not-applicable'?'not-applicable':'disclosed'})}>
          <option value="disclosed">Ghi nội dung</option>
          <option value="not-applicable">Không áp dụng (cần lý do và căn cứ)</option>
        </select>
      </div>}
      <label className="field finance-wide">{entry.state==='not-applicable'?'Lý do không áp dụng':'Nội dung diễn giải'}
        <textarea rows={4} maxLength={B09_NARRATIVE_LENGTH} value={entry.text} onChange={e=>onChange(current.id,{...entry,text:e.target.value})}/>
      </label>
      <label className="field finance-wide">Căn cứ thuyết minh
        <input type="text" maxLength={B09_NARRATIVE_SOURCE_LENGTH} value={entry.source}
          placeholder="Ví dụ: sổ chi tiết hoặc văn bản, trang/dòng"
          onChange={e=>onChange(current.id,{...entry,source:e.target.value})}/>
      </label>
      {entries[current.id] && <div className="finance-wide"><button type="button" className="button" onClick={()=>onChange(current.id,undefined)}>Bỏ nội dung mục này</button></div>}
    </div>
  </details>;
}
