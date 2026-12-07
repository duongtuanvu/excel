import F01DraftTable from './F01DraftTable';
import { createPortal } from 'react-dom';
import { hasValue, moneyText } from './core';
import type { TT58Snapshot } from './snapshot';
import { draftSnapshotForms } from './snapshot';
import { REGIMES } from './regimes';

const date = (value: string) => value.split('-').reverse().join('/');
export default function TT58DraftPrint({snapshot}: {snapshot: TT58Snapshot}) {
  const {metadata} = snapshot.payload;
  const managementOnly=snapshot.obligation?.status==='INTERNAL_ONLY';
  const signature=<div className="finance-signatures">
    {([['Người lập biểu',metadata.preparer],['Kế toán trưởng / phụ trách kế toán',metadata.chiefAccountant],
      ['Người đại diện theo pháp luật',metadata.legalRepresentative]] as const).map(([label,name])=>
      <div key={label}><strong>{label}</strong><p>{name?.trim()||'__________________'}</p></div>)}
  </div>;
  return createPortal(<div className="finance-paper">
    {draftSnapshotForms(snapshot).map(form=><section key={form.id}>
      <header><strong>BẢN NHÁP · KHÔNG DÙNG ĐỂ NỘP</strong><p>{form.id} · Thông tư {REGIMES[snapshot.payload.regime].document}</p>
        <h1>{form.title}</h1>
        {managementOnly&&<p>Chỉ sử dụng nội bộ theo TT58.</p>}
        <p>Đơn vị báo cáo: {metadata.company}<br/>Địa chỉ: {metadata.address}<br/>{metadata.taxId?.trim()&&<>Mã số thuế: {metadata.taxId}<br/></>}
          Kỳ kế toán: {date(metadata.start)} – {date(metadata.end)} · Đơn vị: VND</p>
      </header>
      <table><thead><tr><th>Mã</th><th>Chỉ tiêu</th><th>{form.id.startsWith('B09')?'Cuối năm / Năm nay':form.id.startsWith('B01')?'Số cuối năm':'Năm nay'}</th><th>{form.id.startsWith('B09')?'Đầu năm / Năm trước':form.id.startsWith('B01')?'Số đầu năm':'Năm trước'}</th></tr></thead>
        <tbody>{form.indicators.map(def=><tr key={def.code}><td>{def.code}</td><td>{def.label}</td>
          {snapshot.calculation.rows.filter(r=>r.form===form.id&&r.code===def.code).map(r=><td key={r.period}>
            {hasValue(r.value) ? <span className="finance-print-money"
              style={{fontSize:Math.min(9,180/moneyText(r.value.units).length)+'pt'}}>{moneyText(r.value.units)}</span>
              : r.value.status==='not-applicable' ? 'Không áp dụng' : ''}
          </td>)}
        </tr>)}</tbody>
      </table>
      {signature}
    </section>)}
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
      {snapshot.calculation.issues.filter(i=>i.status!=='PASS').map((i,index)=><p key={index}>
        {i.form} {i.code} · {i.period === 'current' ? 'Hiện tại' : 'So sánh'} · {i.status}: {i.message} {i.difference != null && 'Lệch '+i.difference+' VND.'}
      </p>)}
    </section>
  </div>, document.body);
}
