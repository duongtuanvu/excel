import { useEffect, useMemo, useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import { UiIcon } from './UiIcons';
import { TT99_SHEETS } from './tt99-import-schema';
import type { TT99SourceRole } from './tt99-import-schema';
import { cellText, checkMappedImport, initialImportOptions, inspectImportSources, previewCell, REQUIRED_FIELDS, sheetBounds, sourceHeaders, suggestColumns } from './bctc-import-model';
import type { ImportBook, ImportCheck, ImportContext, ImportOptions } from './bctc-import-model';
import { applyImportProfile, importProfileStorageKey, makeImportProfile, parseImportProfiles, profileMatches, putImportProfile } from './bctc-import-profiles';
import { regimeOf } from './bctc-regimes';
import './bctc-import.css';

type Props={input:ImportBook;context:ImportContext;accountId:string;company:string;onCancel:()=>void;
  impact:(result:ImportCheck)=>string[];onApply:(result:ImportCheck,notice:string)=>void};
const textError=(error:unknown)=>error instanceof Error?error.message:String(error);
const roles=Object.keys(TT99_SHEETS) as TT99SourceRole[];
const constants:Record<string,readonly [string,string][]>= {
  'Kỳ':[['','Chọn kỳ hoặc ghép cột'],['from-date','Tự xác định theo ngày hạch toán'],['current','Hiện tại / cuối năm'],['prior','So sánh / đầu năm']],
  'Thời hạn':[['','Chọn thời hạn hoặc ghép cột'],['Ngắn hạn','Ngắn hạn'],['Dài hạn','Dài hạn']],
  'Biểu':[['','Chọn biểu hoặc ghép cột'],['B01','B01'],['B02','B02'],['B03','B03']],
};
function loadProfiles(accountId:string) {
  try {return {profiles:parseImportProfiles(localStorage.getItem(importProfileStorageKey(accountId))),warning:''};}
  catch {return {profiles:[],warning:'Không đọc được cấu hình ghép cột đã lưu. Bạn vẫn có thể ghép và nhập file này.'};}
}

export default function BCTCImportWizard({input,context,accountId,company,onCancel,onApply,impact}:Props) {
  const [mode,setMode]=useState<'auto'|'manual'>(input.automatic?'auto':'manual');
  const [configs,setConfigs]=useState(()=>{
    const list=input.book.SheetNames.filter(s=>s.normalize('NFC').toLocaleLowerCase('vi-VN')!=='hướng dẫn'&&input.book.Sheets[s]?.['!ref'])
      .map(sheet=>initialImportOptions(input,sheet,context));
    if(list[0])list[0].enabled=true;
    return list;
  });
  const [active,setActive]=useState(configs[0]?.sheet??'');
  const [previewStart,setPreviewStart]=useState(configs[0]?.headerRow??1);
  const [result,setResult]=useState<ImportCheck|null>(null);
  const [checking,setChecking]=useState(false);
  const [message,setMessage]=useState('');
  const [companyName,setCompanyName]=useState(company);
  const [saved,setSaved]=useState(()=>loadProfiles(accountId));
  const [profileId,setProfileId]=useState('');
  const [saveProfile,setSaveProfile]=useState(false);
  const [profileName,setProfileName]=useState('');
  const [excludedText,setExcludedText]=useState<Record<string,string>>({});
  const [step,setStep]=useState<'setup'|'review'>('setup');
  const applied=useRef(false),panel=useRef<HTMLElement>(null),revision=useRef(0);
  useEffect(()=>{panel.current?.scrollIntoView({block:'start'});panel.current?.focus({preventScroll:true});},[]);
  useEffect(()=>()=>{revision.current++;},[]);
  const config=configs.find(c=>c.sheet===active);
  const bounds=config?sheetBounds(input,config.sheet):null;
  let headers:string[]=[];
  try {if(config)headers=sourceHeaders(input,config.sheet,config.headerRow);}catch { /* Show the editable row coordinates. */ }
  const availableProfiles=saved.profiles.filter(p=>profileMatches(p,companyName,context));
  const impactLines=useMemo(()=>result?impact(result):[],[result,impact]);
  function invalidate() {revision.current++;setResult(null);setMessage('');setStep('setup');}
  function patch(change:Partial<ImportOptions>) {invalidate();setConfigs(items=>items.map(c=>c.sheet===active?{...c,...change}:c));}
  function changeHeader(headerRow:number) {
    if(!config)return;
    let columns:Record<string,number>={};
    try{columns=suggestColumns(input,config.sheet,headerRow,config.role);}catch{/* Invalid coordinates remain visible for correction. */}
    patch({headerRow,startRow:headerRow+1,columns});setPreviewStart(headerRow);
  }
  function changeRole(role:TT99SourceRole) {
    if(!config)return;
    let columns:Record<string,number>={};
    try{columns=suggestColumns(input,config.sheet,config.headerRow,role);}catch{/* Keep invalid row coordinates editable. */}
    patch({role,columns,defaults:role==='journal'?{'Kỳ':'from-date'}:{}});
  }
  async function validate() {
    setChecking(true);setMessage('');const current=++revision.current;
    await new Promise(resolve=>window.setTimeout(resolve,0));
    try {
      let checked:ImportCheck;
      if(mode==='auto'&&input.automatic) checked=inspectImportSources({sources:{...input.automatic.sources},nativeRoles:input.automatic.nativeRoles,
        errors:[],errorCount:0,warnings:[],rows:0},context);
      else checked=checkMappedImport(input,configs,context);
      if(current!==revision.current)return;
      setResult(checked);setStep('review');
    } catch(error) {if(current===revision.current)setMessage(textError(error));}
    finally {setChecking(false);}
  }
  function useProfile() {
    const profile=availableProfiles.find(p=>p.id===profileId);
    if(!config||!profile)return;
    try {patch(applyImportProfile(input,config,profile,companyName,context));setExcludedText(value=>({...value,[active]:''}));setMessage('Đã áp dụng ghép cột. Kiểm tra vùng dòng và chạy kiểm tra lại cho file này.');}
    catch(error){setMessage(textError(error));}
  }
  function deleteProfile() {
    try {
      const latest=parseImportProfiles(localStorage.getItem(importProfileStorageKey(accountId)));
      const next=latest.filter(p=>p.id!==profileId||!profileMatches(p,companyName,context));
      localStorage.setItem(importProfileStorageKey(accountId),JSON.stringify({version:1,profiles:next}));
      setSaved({profiles:next,warning:''});setProfileId('');setMessage('Đã xóa cấu hình được chọn trên thiết bị này.');
    } catch(error) {setMessage('Không xóa được cấu hình: '+textError(error));}
  }
  function finish() {
    if(!result||result.errorCount||!result.rows||applied.current)return;
    let notice='';
    try {
      if(mode==='manual'&&saveProfile) {
        if(!companyName.trim()||!profileName.trim())throw new Error('Điền doanh nghiệp/mã số thuế và tên cấu hình trước khi lưu.');
        let profiles=parseImportProfiles(localStorage.getItem(importProfileStorageKey(accountId)));
        const selected=configs.filter(c=>c.enabled);
        for(const conf of selected) profiles=putImportProfile(profiles,makeImportProfile(input,conf,companyName,
          selected.length>1?profileName.trim()+' · '+TT99_SHEETS[conf.role].name:profileName,context));
        localStorage.setItem(importProfileStorageKey(accountId),JSON.stringify({version:1,profiles}));
        notice=' Đã lưu cấu hình ghép cột trên thiết bị này.';
      }
      applied.current=true;onApply(result,notice);
    } catch(error) {applied.current=false;setMessage(textError(error)+' Có thể bỏ chọn lưu cấu hình để nhập dữ liệu.');}
  }
  const selectedCount=configs.filter(c=>c.enabled).length;
  return <section ref={panel} tabIndex={-1} className="tt-card tt-importer" aria-label="Nhập sổ và ghép cột">
    <div className="tt-import-head"><div><p className="tt-import-kicker">NHẬP SỔ KẾ TOÁN</p><h2>Xem trước và kiểm tra dữ liệu</h2><p>{input.name} · {regimeOf(context)} · {context.start} → {context.end}</p></div>
      <button type="button" className="button" onClick={onCancel} disabled={checking}><UiIcon name="close" size={15}/>Hủy nhập</button></div>
    <p>Hồ sơ nhận dữ liệu: <strong>{company.trim()||'Chưa nhập tên doanh nghiệp'}</strong>.</p>
    <ol className="tt-import-steps"><li className={step==='setup'?'active':''}>1. Chọn nguồn & ghép cột</li><li className={step==='review'?'active':''}>2. Kiểm tra & xem trước</li><li>3. Xác nhận nhập</li></ol>
    {message&&<p role="status" className="tt-import-message">{message}</p>}
    <fieldset disabled={checking}>
    {step==='setup' ? <>
      <div className="tt-import-mode" role="group" aria-label="Cách đọc sổ">
        <button type="button" aria-pressed={mode==='auto'} disabled={!input.automatic} onClick={()=>{invalidate();setMode('auto');}}>Tự nhận diện</button>
        <button type="button" aria-pressed={mode==='manual'} onClick={()=>{invalidate();setMode('manual');}}>Ghép cột thủ công</button>
      </div>
      {mode==='auto'&&input.automatic ? <div className="tt-import-auto"><h3>Đã nhận diện cấu trúc sổ</h3>
        <p>Kiểm tra số dòng và nội dung ở bước tiếp theo trước khi đưa vào hồ sơ.</p>
        <p>Sổ tự nhận diện dùng VND (đồng). Nếu sổ ghi nghìn/triệu đồng hoặc cần chọn lại vùng dữ liệu, chuyển sang ghép cột thủ công.</p>
        <div className="tt-import-counts">{roles.filter(role=>input.automatic!.sources[role]!==undefined).map(role=><div key={role}><strong>{input.automatic!.sources[role]!.length}</strong><span>{TT99_SHEETS[role].name}</span></div>)}</div>
      </div> : <>
        {!input.automatic&&<details className="tt-import-detection"><summary>File cần ghép cột</summary><p>{input.autoError}</p></details>}
        <div className="tt-import-profile">
          <label className="field"><span>Doanh nghiệp / mã số thuế lưu cấu hình</span><input maxLength={180} value={companyName} placeholder="Ví dụ: MST 0101234567 · Công ty A" onChange={e=>{setCompanyName(e.target.value);setProfileId('');}}/></label>
          <label className="field"><span>Cấu hình đã lưu trên thiết bị</span><select value={profileId} onChange={e=>setProfileId(e.target.value)}><option value="">Chọn cấu hình của doanh nghiệp này</option>{availableProfiles.map(p=><option key={p.id} value={p.id}>{p.name} · {TT99_SHEETS[p.role].name}</option>)}</select></label>
          <div className="tt-actions"><button className="button" type="button" disabled={!profileId} onClick={useProfile}>Áp dụng cấu hình</button><button className="button" type="button" disabled={!profileId} onClick={deleteProfile}>Xóa cấu hình</button></div>
          <p>Chọn đúng sheet và dòng tiêu đề trước khi áp dụng. Chỉ lưu quy tắc và tiêu đề cột trong tài khoản hiện tại, không lưu các dòng sổ.</p>
          {saved.warning&&<p>{saved.warning}</p>}
        </div>
        {config&&bounds ? <>
          <p>Chọn từng sheet để ghép cột và đánh dấu nhập. Chỉ các sheet đã chọn được đưa vào hồ sơ. Số tiền nguồn cần quy đổi về VND; chưa hỗ trợ tự quy đổi ngoại tệ.</p>
          <div className="tt-import-settings">
            <label className="field"><span>Sheet nguồn</span><select value={active} onChange={e=>{setActive(e.target.value);setPreviewStart(configs.find(c=>c.sheet===e.target.value)?.headerRow??1);setProfileId('');}}>{configs.map(c=><option key={c.sheet} value={c.sheet}>{c.sheet}{c.enabled?' · Đã chọn':''}</option>)}</select></label>
            <label className="field"><span>Loại sổ</span><select aria-label="Loại sổ" value={config.role} onChange={e=>changeRole(e.target.value as TT99SourceRole)}>{roles.filter(role=>regimeOf(context)!=='TT58'||role==='lines').map(role=><option key={role} value={role}>{TT99_SHEETS[role].name}</option>)}</select></label>
            <label className="tt-check tt-import-enable"><input type="checkbox" checked={config.enabled} onChange={e=>patch({enabled:e.target.checked})}/>Nhập sheet này ({selectedCount} sheet đã chọn)</label>
            <label className="field"><span>Dòng tiêu đề</span><input type="number" min={bounds.firstRow} max={bounds.lastRow} value={config.headerRow} onChange={e=>changeHeader(Number(e.target.value))}/></label>
            <label className="field"><span>Dòng dữ liệu bắt đầu</span><input type="number" min={config.headerRow+1} max={bounds.lastRow} value={config.startRow} onChange={e=>patch({startRow:Number(e.target.value)})}/></label>
            <label className="field"><span>Dòng dữ liệu cuối</span><input type="number" min={config.startRow} max={bounds.lastRow} value={config.endRow} onChange={e=>patch({endRow:Number(e.target.value)})}/></label>
            <label className="field"><span>Định dạng số dạng chữ</span><select value={config.numberFormat} onChange={e=>patch({numberFormat:e.target.value as ImportOptions['numberFormat']})}><option value="plain">Không nhóm nghìn · 1234.56</option><option value="vi">Việt Nam · 1.234,56</option><option value="en">Anh/Mỹ · 1,234.56</option></select></label>
            <label className="field"><span>Đơn vị số tiền</span><select value={config.unit} onChange={e=>patch({unit:e.target.value as ImportOptions['unit']})}><option value="">Chọn theo sổ nguồn</option><option value="1">VND · đồng</option><option value="1000">Nghìn VND · nhân 1.000</option><option value="1000000">Triệu VND · nhân 1.000.000</option></select></label>
            {config.role==='journal'&&<label className="field"><span>Định dạng ngày</span><select aria-label="Định dạng ngày" value={config.dateFormat} onChange={e=>patch({dateFormat:e.target.value as ImportOptions['dateFormat']})}><option value="iso">Ngày Excel / YYYY-MM-DD</option><option value="dmy">DD/MM/YYYY</option><option value="mdy">MM/DD/YYYY</option></select></label>}
            <label className="tt-check tt-import-wide"><input type="checkbox" checked={config.blankZero} onChange={e=>patch({blankZero:e.target.checked})}/>Ô tiền trống có nghĩa là 0 theo quy ước của sổ này</label>
            <label className="field tt-import-wide"><span>Dòng bỏ qua (tổng cộng, ghi chú…)</span><input value={excludedText[active]??config.excludedRows.join(',')} placeholder="Ví dụ: 18,35" onChange={e=>{const value=e.target.value;setExcludedText(text=>({...text,[active]:value}));patch({excludedRows:value.trim()?value.split(',').map(n=>n.trim()?Number(n):NaN):[]});}}/></label>
          </div>
          <div className="tt-import-preview-head"><h3>File gốc · số dòng và cột Excel</h3><label className="field"><span>Xem từ dòng</span><input type="number" min={bounds.firstRow} max={bounds.lastRow} value={previewStart} onChange={e=>setPreviewStart(Number(e.target.value))}/></label></div>
          <div className="tt-scroll tt-import-source"><table className="tt-ledger"><thead><tr><th>Dòng</th>{headers.map((header,i)=><th key={i}>{XLSX.utils.encode_col(bounds.firstColumn+i-1)}<small>{header.slice(0,100)||'(Không có tiêu đề)'}</small></th>)}</tr></thead><tbody>{Array.from({length:Math.min(8,Math.max(0,bounds.lastRow-Math.max(bounds.firstRow,previewStart)+1))},(_,i)=>{
            const row=Math.max(bounds.firstRow,previewStart)+i;
            return <tr key={row} data-header={row===config.headerRow} data-excluded={config.excludedRows.includes(row)}><th>{row}</th>{headers.map((_,c)=><td key={c}>{previewCell(input,active,row,bounds.firstColumn+c).slice(0,180)}</td>)}</tr>;
          })}</tbody></table></div>
          <div className="tt-import-mapping"><h3>Ghép cột cho {TT99_SHEETS[config.role].name}</h3><p>* là trường bắt buộc. Cột chưa ghép sẽ không đưa vào sổ.</p>
            <div className="tt-import-map-grid">{TT99_SHEETS[config.role].headers.map(field=><div key={field} className="tt-import-map-field">
              <label className="field"><span>{field}{REQUIRED_FIELDS[config.role].includes(field)?' *':''}</span><select aria-label={'Cột nguồn · '+field} value={config.columns[field]??''} onChange={e=>{const columns={...config.columns};if(e.target.value)columns[field]=Number(e.target.value);else delete columns[field];patch({columns});}}>
                <option value="">{REQUIRED_FIELDS[config.role].includes(field)?'Chọn cột / giá trị chung':'Không sử dụng'}</option>{headers.map((header,i)=><option key={i} value={bounds.firstColumn+i}>{XLSX.utils.encode_col(bounds.firstColumn+i-1)} · {header.slice(0,130)||'(Không có tiêu đề)'}</option>)}</select></label>
              {config.columns[field]===undefined&&constants[field]&&<label className="field"><span>Giá trị chung · {field}</span><select value={config.defaults[field]??''} onChange={e=>patch({defaults:{...config.defaults,[field]:e.target.value}})}>{constants[field].filter(([value])=>value!=='from-date'||config.role==='journal').map(([value,title])=><option key={value} value={value}>{title}</option>)}</select></label>}
              {field==='Căn cứ'&&config.columns[field]===undefined&&<label className="field"><span>Căn cứ chung cho bảng</span><input maxLength={360} value={config.defaults[field]??''} onChange={e=>patch({defaults:{...config.defaults,[field]:e.target.value}})}/></label>}
            </div>)}</div>
          </div>
        </> : <p>File chưa có sheet dữ liệu để ghép.</p>}
      </>}
    </> : result&&<>
      <div className="tt-import-check-head"><h3>Kết quả kiểm tra</h3><span className={result.errorCount?'tt-import-error':'tt-import-ok'}>{result.errorCount?result.errorCount+' lỗi cần sửa':result.rows+' dòng có thể nhập'}</span></div>
      <p>Đây là kiểm tra dữ liệu đầu vào. Các phép đối chiếu BCTC và việc duyệt phân loại tiếp tục thực hiện sau khi nhập.</p>
      {result.errors.length>0&&<div className="tt-import-errors" role="alert"><strong>Chưa nhập dữ liệu. Sửa các lỗi sau:</strong><ul>{result.errors.map((error,i)=><li key={i}>{error}</li>)}</ul>{result.errorCount>result.errors.length&&<p>Hiển thị {result.errors.length}/{result.errorCount} lỗi.</p>}</div>}
      {result.warnings.length>0&&<div className="tt-import-warnings"><strong>Cảnh báo cần đối chiếu</strong><ul>{result.warnings.map((warning,i)=><li key={i}>{warning}</li>)}</ul></div>}
      {roles.filter(role=>result.sources[role]!==undefined).map(role=>{
        const rows=result.sources[role]! as unknown as Record<string,unknown>[],keys=rows[0]?Object.keys(rows[0]):[];
        return <div key={role} className="tt-import-normalized"><h3>{TT99_SHEETS[role].name} · {rows.length} dòng</h3><p>Xem trước tối đa 5 dòng đã chuẩn hóa. Số tiền tính theo VND (đồng).</p><div className="tt-scroll"><table className="tt-ledger"><thead><tr>{keys.map(key=><th key={key}>{({account:'Tài khoản',accountName:'Tên tài khoản',openingDebit:'Dư Nợ đầu kỳ',openingCredit:'Dư Có đầu kỳ',debit:'Nợ',credit:'Có',closingDebit:'Dư Nợ cuối kỳ',closingCredit:'Dư Có cuối kỳ',date:'Ngày',debitAccount:'TK Nợ',creditAccount:'TK Có',amount:'Số tiền',period:'Kỳ',source:'Nguồn',customer:'Khách hàng',term:'Thời hạn',form:'Biểu',code:'Mã chỉ tiêu'} as Record<string,string>)[key]??key}</th>)}</tr></thead><tbody>{rows.slice(0,5).map((row,i)=><tr key={i}>{keys.map(key=><td key={key}>{cellText(row[key])}</td>)}</tr>)}</tbody></table></div></div>;
      })}
      {result.rows>0&&<div className="tt-import-impact"><h3>Khi xác nhận nhập</h3><ul>{impactLines.map((line,i)=><li key={i}>{line}</li>)}</ul></div>}
      {mode==='manual'&&<div className="tt-import-save"><label className="tt-check"><input type="checkbox" checked={saveProfile} onChange={e=>setSaveProfile(e.target.checked)}/>Lưu cấu hình ghép cột để dùng lại</label>
        {saveProfile&&<div className="tt-import-profile"><label className="field"><span>Doanh nghiệp / mã số thuế</span><input maxLength={180} value={companyName} onChange={e=>setCompanyName(e.target.value)}/></label><label className="field"><span>Tên cấu hình nhập sổ</span><input maxLength={65} value={profileName} placeholder="Ví dụ: Sổ năm từ phần mềm A" onChange={e=>setProfileName(e.target.value)}/></label><p>Lưu cột, định dạng và đơn vị. Dòng cuối/dòng bỏ qua cần chọn lại theo file; không lưu dữ liệu sổ. Tên trùng cùng loại sổ sẽ cập nhật cấu hình cũ.</p></div>}
      </div>}
    </>}
    </fieldset>
    <div className="tt-import-footer"><p>{checking?'Đang kiểm tra các dòng được chọn…':'File được xử lý trên trình duyệt. Hủy nhập giữ nguyên hồ sơ hiện tại.'}</p><div className="tt-actions">
      {step==='review'&&<button type="button" className="button" disabled={checking} onClick={()=>{setStep('setup');setMessage('');}}>Sửa ghép cột</button>}
      {step==='setup'?<button type="button" className="button primary" disabled={checking} onClick={()=>void validate()}>Kiểm tra dữ liệu<UiIcon name="chevronRight" size={15}/></button>
        :<button type="button" className="button primary" disabled={!result||Boolean(result.errorCount)||!result.rows||checking} onClick={finish}><UiIcon name="check" size={15}/>Xác nhận nhập sổ</button>}
    </div></div>
  </section>;
}
