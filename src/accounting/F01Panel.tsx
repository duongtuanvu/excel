import { useRef,useState } from 'react';
import { hasValue,moneyText } from './core';
import { checkTT133F01,F01_COLUMNS,F01_LIMIT,F01_REFERENCE,F01_TEMPLATE } from './tt133-f01';

type Result = ReturnType<typeof checkTT133F01>;
export default function F01Panel({download}:{download:(blob:Blob,name:string)=>void}) {
  const [file,setFile] = useState<File|null>(null);
  const [scope,setScope] = useState(false);
  const [busy,setBusy] = useState(false);
  const [result,setResult] = useState<Result|null>(null);
  const [error,setError] = useState('');
  const [limit,setLimit] = useState(50);
  const seq=useRef(0);
  function reset() { seq.current++;setResult(null);setError('');setLimit(50); }
  async function run() {
    if (!file || busy) return;
    const version=++seq.current;
    setBusy(true);setError('');setResult(null);
    try {
      const tsv=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
      const next=checkTT133F01(file.name,tsv,scope);
      if (seq.current===version) setResult(next);
    } catch (e) { if(seq.current===version) setError(e instanceof Error?e.message:'Không đọc được tệp.'); }
    finally { setBusy(false); }
  }
  const issues=result?.issues.filter(i=>i.status!=='PASS') ?? [];
  return <section aria-label="Kiểm tra bảng cân đối tài khoản F01-DNN">
    <p>Chép sáu cột Nợ/Có của F01-DNN vào mẫu TSV. Ghi 0 hoặc KPH nếu đã xác nhận không phát sinh; ô trống vẫn là thiếu số liệu.</p>
    <fieldset className="finance-inputs" disabled={busy}>
      <label className="field finance-wide">Tệp F01-DNN TSV<input type="file" accept=".tsv,text/tab-separated-values" onChange={e=>{
        reset();setScope(false);const next=e.target.files?.[0]??null;
        if(next&&(!/\.tsv$/i.test(next.name)||next.size>F01_LIMIT)) {
          setError('Chỉ nhận tệp TSV không quá 512 KiB.');setFile(null);e.target.value='';
        } else setFile(next);
      }}/></label>
      <label className="tt-check finance-wide"><input type="checkbox" checked={scope} onChange={e=>{reset();setScope(e.target.checked);}}/>
        Các dòng có cờ Có bao quát đủ phạm vi và không tính trùng tổng hợp với chi tiết</label>
      <div className="tt-actions finance-wide">
        <button className="button" type="button" onClick={()=>download(new Blob(['\uFEFF',F01_TEMPLATE],{type:'text/tab-separated-values;charset=utf-8'}),'KySheet-TT133-F01-DNN.tsv')}>Tải mẫu F01-DNN</button>
        <button className="button primary" type="button" disabled={!file} onClick={()=>void run()}>Kiểm tra F01-DNN</button>
      </div>
    </fieldset>
    <p>Chưa xác nhận phạm vi vẫn kiểm được từng tài khoản nếu đủ số, nhưng không kết luận tổng toàn bảng. <a href={F01_REFERENCE.url} target="_blank" rel="noreferrer">Nguồn mẫu F01-DNN</a>.</p>
    {error && <p role="alert" className="tt-message tt-danger">{error}</p>}
    {busy && <p role="status">Đang kiểm tra F01-DNN…</p>}
    {result && <section aria-label="Kết quả F01-DNN" className="finance-results">
      <h2>Kết quả F01-DNN</h2>
      <p role="status">{result.rows.length} tài khoản · {result.issues.filter(i=>i.status==='PASS').length} đạt · {issues.filter(i=>i.status==='ERROR').length} lỗi · {issues.filter(i=>i.status==='NOT_VERIFIABLE').length} mục chưa xác minh. Chưa đối chiếu sổ gốc.</p>
      {result.computed && <div className="finance-table" tabIndex={0} role="region" aria-label="Tổng F01-DNN">
        <table><caption>Đối chiếu dòng tổng F01-DNN</caption><thead><tr><th scope="col">Dòng</th>
          {F01_COLUMNS.map(c=><th key={c} scope="col">{c}</th>)}</tr></thead>
          <tbody>{[['Ghi trên báo cáo',result.declared?.entries],['Cộng từ tài khoản',result.computed]].map(([name,values])=>
            <tr key={String(name)}><th scope="row">{String(name)}</th>{F01_COLUMNS.map((c,index)=>{
              const cell=Array.isArray(values)?values[index]:undefined;
              return <td key={c}>{cell&&hasValue(cell)?moneyText(cell.units):'Chưa có dữ liệu'}</td>;
            })}</tr>)}</tbody></table>
      </div>}
      <ul>{issues.slice(0,limit).map((x,i)=><li key={i}>
        {x.code || 'F01'} · {x.status}: {x.message} {x.formula && '('+x.formula+')'} {x.difference!=null && 'Lệch '+x.difference+' VND.'}
        {x.evidence.length > 0 && <details><summary>Nguồn</summary>
          {x.evidence.slice(0,20).map((e,j)=><p key={j}>{e.sourceId} · {e.location}</p>)}
          {x.evidence.length>20 && <p>Còn {x.evidence.length-20} dòng nguồn trong TSV.</p>}
        </details>}
      </li>)}</ul>
      {issues.length>limit && <button className="button" type="button" onClick={()=>setLimit(x=>x+50)}>Xem thêm kết quả</button>}
    </section>}
  </section>;
}
