import { hasValue,moneyText } from './core';
import type { Amount } from './core';
import { F01_COLUMNS } from './tt133-f01';
import type { F01Draft } from './tt133-f01';

export default function F01DraftTable({draft,limit}:{draft:F01Draft; limit?:number}) {
  const render=(items:readonly Amount[]|undefined)=>F01_COLUMNS.map((column,i)=>{
    const value=items?.[i];
    const text=value&&hasValue(value)?moneyText(value.units):undefined;
    return <td key={column}>{text===undefined?'Chưa có dữ liệu':limit?text:
      <span className="finance-print-money" style={{fontSize:Math.min(9,83/text.length)+'pt'}}>{text}</span>}</td>;
  });
  return <table className="finance-f01-table">{limit && <caption>F01-DNN · Bảng cân đối tài khoản · BẢN NHÁP</caption>}
    <thead><tr><th scope="col">Mã tài khoản</th><th scope="col">Tên tài khoản</th>
      {F01_COLUMNS.map(c=><th scope="col" key={c}>{c}</th>)}</tr></thead>
    <tbody>{draft.rows.slice(0,limit).map(r=><tr key={r.code} tabIndex={limit ? -1 : undefined} id={limit ? 'finance-indicator-F01-DNN-'+r.code : undefined}>
      <th scope="row">{r.code}</th>
      <td>{r.name}{limit && <details><summary>Nguồn</summary><p>{r.source.sourceId} · {r.source.location}</p>
        {!r.included && <p>Dòng chi tiết trình bày; không cộng vào tổng.</p>}</details>}</td>{render(r.entries)}
    </tr>)}
      <tr><th scope="row" colSpan={2}>Tổng cộng</th>{render(draft.computed)}</tr>
    </tbody>
  </table>;
}
