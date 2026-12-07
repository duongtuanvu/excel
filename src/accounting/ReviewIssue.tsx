import { useState } from 'react';
import type { Issue } from './core';

function action(issue:Issue) {
  if(issue.status==='NOT_VERIFIABLE') return 'Đối chiếu từng ô còn thiếu với báo cáo hoặc sổ cùng kỳ. Chỉ ghi 0 khi đã xác nhận không có số.';
  if(issue.id==='INVALID_SIGN') return 'Kiểm tra quy ước dấu và trình bày số âm tại căn cứ bên dưới; giữ nguyên số nguồn cho đến khi xác minh.';
  if(issue.difference!=null && issue.status==='ERROR') return 'Mở các ô nguồn dưới đây, xác nhận kỳ và đơn vị trình bày rồi kiểm tra từng vế của công thức.';
  if(issue.status==='WARNING') return 'Đọc sổ và thuyết minh hai kỳ để hiểu nguyên nhân; biến động lớn không tự nó là lỗi.';
  if(issue.status==='REVIEW_REQUIRED') return 'Mở căn cứ và tài liệu đã dùng để xác nhận trước khi lập lại.';
  if(issue.status==='ERROR') return 'Kiểm tra lại cấu trúc mẫu hoặc dòng nguồn nêu trong lỗi, sửa ở dữ liệu đầu vào rồi chạy kiểm tra lại.';
  return null;
}
export function ReviewIssue({issue:i,onSelect}:{issue:Issue;onSelect?:()=>void}) {
  const [evidenceLimit,setEvidenceLimit]=useState(15);
  const hint=action(i);
  const text=i.form+' · '+(i.code||'Bộ mẫu');
  return <li>
    {onSelect?<a href={'#finance-indicator-'+i.form+'-'+i.code} onClick={e=>{e.preventDefault();onSelect();}}>{text}</a>:<strong>{text}</strong>}
    {' · '+(i.period==='current'?'Hiện tại':'So sánh')+' · '+i.status+': '+i.message}
    {i.formula && ' ('+i.formula+')'} {i.difference!=null && 'Lệch '+i.difference+' VND.'}
    {' '}<a href={i.reference.url} target="_blank" rel="noreferrer">{i.reference.section}</a>
    {(i.actual!=null||i.expected!=null||i.evidence.length>0||hint) && <details>
      <summary>Chi tiết phép kiểm tra</summary>
      {i.actual!=null && <p>Số trên báo cáo: {i.actual} VND</p>}
      {i.expected!=null && <p>Số đối chiếu: {i.expected} VND</p>}
      {hint && <p>{hint}</p>}
      {i.evidence.length>0 && <ul aria-label="Ô và tài liệu nguồn">
        {i.evidence.slice(0,evidenceLimit).map((e,index)=><li key={index}>{e.sourceId} · {e.location}</li>)}
      </ul>}
      {i.evidence.length>evidenceLimit && <button className="button" type="button" onClick={()=>setEvidenceLimit(n=>n+15)}>Xem thêm dòng nguồn</button>}
    </details>}
  </li>;
}
