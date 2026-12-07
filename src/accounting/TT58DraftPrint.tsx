import { b09NarrativeDefinitions } from './b09-narrative';
import F01DraftTable from './F01DraftTable';
import { createPortal } from 'react-dom';
import { hasValue, moneyText } from './core';
import type { TT58Snapshot } from './snapshot';
import { draftSnapshotForms } from './snapshot';
import { REGIMES } from './regimes';

const date = (value: string) => value.split('-').reverse().join('/');
export default function TT58DraftPrint({snapshot}: {snapshot: TT58Snapshot}) {
  const {metadata} = snapshot.payload;
  const missingLines=snapshot.calculation.issues.filter(i=>i.status==='NOT_VERIFIABLE'&&i.id==='INDICATOR_UNAVAILABLE');
  const missingByForm=[...new Set(missingLines.map(i=>i.form))].map(form=>({
    form,current:missingLines.filter(i=>i.form===form&&i.period==='current').length,
    comparison:missingLines.filter(i=>i.form===form&&i.period==='comparison').length,
  }));
  const managementOnly=snapshot.obligation?.status==='INTERNAL_ONLY';
  const signature=<div className="finance-signatures">
    {([['Người lập biểu',metadata.preparer],['Kế toán trưởng / phụ trách kế toán',metadata.chiefAccountant],
      ['Người đại diện theo pháp luật',metadata.legalRepresentative]] as const).map(([label,name])=>
      <div key={label}><strong>{label}</strong><p>{name?.trim()||'__________________'}</p></div>)}
  </div>;
  return createPortal(<div className="finance-paper">
    {draftSnapshotForms(snapshot).map(form=>{
      const note=form.id.startsWith('B09');
      const display=form.indicators.filter(def=>!note || !def.optional ||
        snapshot.calculation.rows.some(row=>row.form===form.id&&row.code===def.code&&
          (hasValue(row.value)||row.value.status==='not-applicable'&&row.value.evidence.length>0)));
      return <section key={form.id}>
      <header><strong>BẢN NHÁP · KHÔNG DÙNG ĐỂ NỘP</strong><p>{form.id} · Thông tư {REGIMES[snapshot.payload.regime].document}</p>
        <h1>{form.title}</h1>
        {managementOnly&&<p>Chỉ sử dụng nội bộ theo TT58.</p>}
        <p>Đơn vị báo cáo: {metadata.company}<br/>Địa chỉ: {metadata.address}<br/>{metadata.taxId?.trim()&&<>Mã số thuế: {metadata.taxId}<br/></>}
          Kỳ kế toán: {date(metadata.start)} – {date(metadata.end)} · Đơn vị: VND</p>
      </header>
      {note && <p>Các dòng tùy điều kiện chưa có dữ liệu không được in trong bảng. Xem bảng đầy đủ ở bản nháp Excel.</p>}
      <table><thead><tr><th>Mã</th><th>Chỉ tiêu</th><th>{form.id.startsWith('B09')?'Cuối năm / Năm nay':form.id.startsWith('B01')?'Số cuối năm':'Năm nay'}</th><th>{form.id.startsWith('B09')?'Đầu năm / Năm trước':form.id.startsWith('B01')?'Số đầu năm':'Năm trước'}</th></tr></thead>
        <tbody>{display.map(def=><tr key={def.code}><td>{def.code}</td><td>{def.label}</td>
          {snapshot.calculation.rows.filter(r=>r.form===form.id&&r.code===def.code).map(r=><td key={r.period}>
            {hasValue(r.value) ? <span className="finance-print-money"
              style={{fontSize:Math.min(9,180/moneyText(r.value.units).length)+'pt'}}>{moneyText(r.value.units)}</span>
              : r.value.status==='not-applicable' ? 'Không áp dụng' : ''}
          </td>)}
        </tr>)}</tbody>
      </table>
      {form.id.startsWith('B09') && snapshot.payload.regime!=='TT58' && <>
        <h2>Nội dung thuyết minh</h2>
        <p>Diễn giải do đơn vị cung cấp, chưa được xác nhận.</p>
        {b09NarrativeDefinitions(snapshot.payload.regime).map(def=>{
          const entry=snapshot.payload.b09Narratives?.[def.id];
          if(!entry) return null;
          return <div className="finance-narrative-print" key={def.id}>
            <h3>{def.id} · {def.label}{entry.state==='not-applicable'?' (khai báo không áp dụng)':''}</h3>
            <p>{entry.text || 'Thiếu diễn giải'}</p>
            <p>Căn cứ: {entry.source || 'Chưa cung cấp'}</p>
          </div>;
        })}
      </>}
      {signature}
    </section>})}
    {snapshot.f01 && <section>
      <header><strong>BẢN NHÁP · KHÔNG DÙNG ĐỂ NỘP</strong><p>F01-DNN · TT133/2016/TT-BTC</p><h1>Bảng cân đối tài khoản</h1>
        <p>Đơn vị báo cáo: {metadata.company}<br/>Địa chỉ: {metadata.address}<br/>{metadata.taxId?.trim()&&<>Mã số thuế: {metadata.taxId}<br/></>}
          Kỳ kế toán: {date(metadata.start)} – {date(metadata.end)} · Đơn vị: VND</p>
      </header>
      <F01DraftTable draft={snapshot.f01}/>
      {signature}
    </section>}
    <section>
      <h2>Kiểm tra bản nháp</h2>
      <p>Chưa đối chiếu đầy đủ sổ. Snapshot SHA-256: {snapshot.fingerprint}</p>
      {missingByForm.length>0 && <ul aria-label="Tóm tắt chỉ tiêu thiếu">
        {missingByForm.map(row=><li key={row.form}>{row.form}: {row.current} thiếu ở kỳ hiện tại, {row.comparison} thiếu ở kỳ so sánh.</li>)}
      </ul>}
      {missingByForm.length>0 && <p>Xem danh sách mã thiếu đầy đủ trong sheet Kiểm tra của bản nháp Excel.</p>}
      {snapshot.calculation.issues.filter(i=>i.status!=='PASS'&&!(i.status==='NOT_VERIFIABLE'&&i.id==='INDICATOR_UNAVAILABLE')).map((i,index)=><p key={index}>
        {i.form} {i.code} · {i.period === 'current' ? 'Hiện tại' : 'So sánh'} · {i.status}: {i.message} {i.difference != null && 'Lệch '+i.difference+' VND.'}
      </p>)}
    </section>
  </div>, document.body);
}
