import B09NarrativePanel from './accounting/B09NarrativePanel';
import type { B09Narratives } from './accounting/b09-narrative';
import { TT99_TRADE_BOOK_TEMPLATE,TT99_TRADE_BOOK_LIMIT } from './accounting/tt99-trade-books';
import { useEffect,useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import type { PriorBalance } from './accounting/prior-balance';
import { hasValue, moneyText } from './accounting/core';
import { ReviewIssue } from './accounting/ReviewIssue';
import { TT58_FORMS } from './accounting/tt58';
import { TT133_B02, TT133_B01A } from './accounting/tt133';
import { TT133_B09 } from './accounting/tt133-b09';
import { TT133_B01B } from './accounting/tt133-b01b';
import { tt133DraftForms,tt99CheckForms,isTT99Check,isTT99Bundle,isTT99NotesBundle,tt99DraftForms,isTT133FullCheck,tt133FullForms } from './accounting/report';
import type { TT133DraftBalance, CashMethod133, TT99Check, TT99DraftChoice } from './accounting/report';
import { TT133_B03_DIRECT, TT133_B03_INDIRECT } from './accounting/tt133-b03';
import { REGIMES, tt58Obligation } from './accounting/regimes';
import type { TT58Context } from './accounting/regimes';
import { checkTT58Snapshot, isFullAnnualPeriod } from './accounting/snapshot';
import type { TT58Snapshot, TT58ReportMetadata } from './accounting/snapshot';
import { readTT58Tsv, tt58Template, TT58_TSV_BYTES } from './accounting/tt58-tsv';
import { readReportXlsxInWorker,readTT58CashBookInWorker } from './accounting/report-xlsx-client';
import { REPORT_XLSX_MAX } from './accounting/xlsx-guard';
import { exportAccountingDraft,reportCheckWorkbook,exportCheckWorkbook,tt58CashBookSummaryWorkbook } from './accounting/tt58-excel';
import TT58DraftPrint from './accounting/TT58DraftPrint';
import { readTT58BookDetails,TT58_LEDGER_LIMIT,TT58_LEDGER_TEMPLATE } from './accounting/tt58-ledger-bridge';
import F01DraftTable from './accounting/F01DraftTable';
import { F01_DRAFT_TEMPLATE,F01_LIMIT } from './accounting/tt133-f01';
import F01Panel from './accounting/F01Panel';
import './tt99.css';
import './accounting/panel.css';

function download(blob: Blob, name: string) {
  const href = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = href; a.download = name;
  document.body.append(a); a.click(); a.remove();
  window.setTimeout(() => URL.revokeObjectURL(href),30_000);
}
const panelText = {
  compile: { title: 'Lập BCTC', input: 'Tệp chỉ tiêu nguồn TSV', template: 'Mẫu nhập chỉ tiêu', action: 'Lập và kiểm tra bản nháp' },
  validate: { title: 'Kiểm tra BCTC', input: 'Tệp báo cáo TT58 TSV', template: 'Mẫu chép số từ BCTC', action: 'Kiểm tra số học' },
};
type Mode = keyof typeof panelText;
const obligationText = {
  OUT_OF_SCOPE: 'Nằm ngoài phạm vi TT58 của KySheet.',
  REVIEW_REQUIRED: 'Chưa đủ căn cứ xác định nghĩa vụ lập BCTC hoặc có quy định khác cần kiểm tra.',
  INTERNAL_ONLY: 'Lập BCTC lưu nội bộ theo lựa chọn quản lý; không mặc định phải nộp.',
  NOT_REQUIRED: 'Không bắt buộc lập BCTC để nộp theo trường hợp đã chọn.',
  REQUIRED: 'Thuộc trường hợp lập BCTC năm theo khai báo; bản thử nghiệm này không dùng để nộp.',
};

const tt133Forms = {
  'B01a+B02+B03+B09':tt133FullForms('B01a+B02+B03+B09'), 'B01b+B02+B03+B09':tt133FullForms('B01b+B02+B03+B09'),
  'B01a+B02+B03g+B09':tt133FullForms('B01a+B02+B03g+B09'), 'B01b+B02+B03g+B09':tt133FullForms('B01b+B02+B03g+B09'),
  'B01a-DNN':[TT133_B01A], 'B01b-DNN':[TT133_B01B], 'B02-DNN':[TT133_B02], 'B03-DNN':[TT133_B03_DIRECT], 'B03-DNN-indirect':[TT133_B03_INDIRECT],
  'B02+B09':[TT133_B02,TT133_B09], 'B01a+B02+B09':[TT133_B01A,TT133_B02,TT133_B09], 'B01b+B02+B09':[TT133_B01B,TT133_B02,TT133_B09], 'B01a+B03':[TT133_B01A,TT133_B03_DIRECT], 'B01b+B03':[TT133_B01B,TT133_B03_DIRECT],
} as const;
type TT133FormChoice = keyof typeof tt133Forms;
const tt133Choices = Object.keys(tt133Forms) as TT133FormChoice[];
const choiceLabel = (id:TT133FormChoice) => isTT133FullCheck(id) ? id.replace('B03g','B03') + (id.includes('B03g')?' · Gián tiếp':' · Trực tiếp') : id === 'B03-DNN-indirect' ? 'B03-DNN (gián tiếp)' : id === 'B03-DNN' || id.endsWith('+B03') ? id+' (B03 trực tiếp)' : id;

export default function AccountingPanel({mode}: {mode: Mode}) {
  const t = panelText[mode];
  const [meta, setMeta] = useState<TT58ReportMetadata>({company:'',address:'',start:'',end:'',unit:'VND'});
  const [qualification, setQualification] = useState<TT58Context['microEnterprise']>(null);
  const [vat, setVat] = useState<TT58Context['vat']>(null);
  const [corporateTax, setCorporateTax] = useState<TT58Context['corporateTax']>(null);
  const [law, setLaw] = useState<TT58Context['otherLegalRequirement']>('unknown');
  const [election, setElection] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [bookFile,setBookFile] = useState<File|null>(null);
  const [trendOn,setTrendOn] = useState(false);
  const [trendThreshold,setTrendThreshold] = useState('50');
  const [trendComparable,setTrendComparable] = useState(false);
  const [priorFile,setPriorFile] = useState<File|null>(null);
  const [priorAgree,setPriorAgree] = useState(false);
  const [priorDates,setPriorDates] = useState({currentStart:'',currentEnd:'',priorStart:'',priorEnd:''});
  const [priorAdjustment,setPriorAdjustment] = useState<PriorBalance['adjustment']>('restated-or-unknown');
  const [f01File,setF01File] = useState<File|null>(null);
  const [f01Scope,setF01Scope] = useState(false);
  const [f01Limit,setF01Limit] = useState(50);
  const [bookScope,setBookScope] = useState(false);
  const [validationRegime, setValidationRegime] = useState<keyof typeof tt133Forms | 'TT58' | 'TT99' | 'F01'>('TT58');
  const [draftRegime, setDraftRegime] = useState<'TT58'|'TT133'|'TT99'>('TT58');
  const [draftBalance, setDraftBalance] = useState<TT133DraftBalance>('B01a-DNN');
  const [includeCash, setIncludeCash] = useState(false);
  const [includeNotes, setIncludeNotes] = useState(false);
  const [cashMethod, setCashMethod] = useState<CashMethod133>('direct');
  const [eligible133, setEligible133] = useState(false);
  const [tt99Type,setTT99Type] = useState<TT99DraftChoice['companyType']>('ordinary');
  const [tt99Eligible,setTT99Eligible] = useState(false);
  const tt99Compile = mode==='compile' && draftRegime==='TT99';
  const tt99Draft:TT99DraftChoice={companyType:tt99Type,eligibleAndGoingConcern:true,cashMethod,includeNotes:includeNotes?true:undefined};
  const [cashCheck99, setCashCheck99] = useState<TT99Check>('income');
  const tt133Compile = mode === 'compile' && draftRegime === 'TT133';
  const f01Validate = mode === 'validate' && validationRegime === 'F01';
  const tt133Validate = mode === 'validate' && validationRegime !== 'TT58' && validationRegime !== 'TT99' && validationRegime !== 'F01';
  const tt99Validate = mode === 'validate' && validationRegime === 'TT99';
  const regime = tt99Validate || tt99Compile ? 'TT99' : tt133Compile || tt133Validate || f01Validate ? 'TT133' : 'TT58';
  const forms = tt99Compile ? tt99DraftForms(tt99Draft) : tt133Compile ? tt133DraftForms(draftBalance,includeCash,cashMethod,includeNotes)
    : tt133Validate ? tt133Forms[validationRegime] : tt99Validate ? tt99CheckForms(cashCheck99) : TT58_FORMS;
  const [narratives,setNarratives]=useState<{TT99:B09Narratives;TT133:B09Narratives}>({TT99:{},TT133:{}});
  const noteRegime=regime!=='TT58' && forms.some(form=>form.id==='B09-DN'||form.id==='B09-DNN')?regime:null;
  const analyzeTrend=mode==='validate'&&!f01Validate&&forms.some(form=>form.id.startsWith('B02'));
  const thresholdValid=/^[0-9]{1,4}$/.test(trendThreshold) && +trendThreshold>=1 && +trendThreshold<=1000;
  const priorForm=mode==='validate'&&!f01Validate?forms.find(form=>form.id.startsWith('B01')):undefined;
  const canCheckTrade = (tt99Validate || tt133Validate) && !!priorForm;
  const paired = tt133Validate && (validationRegime === 'B01a+B03' || validationRegime === 'B01b+B03');
  const pairedNotes = tt133Validate && validationRegime.endsWith('+B09');
  const grouped133Notes = pairedNotes && validationRegime!=='B02+B09';
  const allReports=tt133Validate&&isTT133FullCheck(validationRegime)||tt99Validate&&forms.length===4;
  const grouped99 = tt99Validate && isTT99Bundle(cashCheck99);
  const grouped99Notes = grouped99 && isTT99NotesBundle(cashCheck99);
  const [comparable, setComparable] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [snapshot, setSnapshot] = useState<TT58Snapshot | null>(null);
  const [selectedForm, setSelectedForm] = useState(TT58_FORMS[0].id);
  const [checksOnly, setChecksOnly] = useState(true);
  const [issueTarget,setIssueTarget] = useState<string|null>(null);
  useEffect(()=>{
    if(!issueTarget) return;
    const target=document.getElementById(issueTarget);
    if(target){target.focus({preventScroll:true});target.scrollIntoView({block:'center',inline:'nearest'});}
    setIssueTarget(null);
  },[issueTarget,selectedForm,f01Limit]);
  const selectIssue = (form:string,code:string) => {
    if(form==='F01-DNN' && snapshot?.f01) {
      const index=snapshot.f01.rows.findIndex(row=>row.code===code);
      if(index<0) return;
      setF01Limit(limit=>Math.max(limit,index+1));
    } else if(!forms.find(f=>f.id===form)?.indicators.some(item=>item.code===code)) return;
    setSelectedForm(form);
    setIssueTarget('finance-indicator-'+form+'-'+code);
  };
  const now = useRef(0);
  const xlsxRead=useRef<AbortController|null>(null);
  useEffect(()=>()=>{now.current++;xlsxRead.current?.abort();},[]);
  const context: TT58Context = {start:meta.start,microEnterprise:qualification,vat,corporateTax,managementElection:election,otherLegalRequirement:law};
  const eligibility = regime === 'TT58' && meta.start ? tt58Obligation(context) : null;
  function reset() { now.current++; setSnapshot(null); setError(''); setF01Limit(50); setIssueTarget(null); }
  function changeMeta(event: ChangeEvent<HTMLInputElement>, field: Exclude<keyof TT58ReportMetadata,'unit'>) {
    reset(); setBookScope(false); setF01Scope(false);
    if(field==='company'||field==='taxId'||field==='start'||field==='end') setNarratives({TT99:{},TT133:{}});
    setMeta(p => ({...p,[field]:event.target.value}));
  }
  function changeFile(event: ChangeEvent<HTMLInputElement>) {
    reset(); setNarratives({TT99:{},TT133:{}}); setComparable(false); setBookScope(false); setPriorAgree(false); setTrendComparable(false); const incoming = event.target.files?.[0] ?? null;
    const isXlsx = mode==='validate' && !!incoming && /\.xlsx$/i.test(incoming.name);
    if (incoming && (isXlsx ? incoming.size>REPORT_XLSX_MAX : !/\.tsv$/i.test(incoming.name) || incoming.size>TT58_TSV_BYTES)) {
      setFile(null); event.target.value = ''; setError(mode==='validate'?'Nhận TSV tối đa 128 KiB hoặc XLSX tối đa 4 MiB có sheet khớp mã biểu mẫu.':'Chỉ nhận tệp .tsv tối đa 128 KiB theo mẫu KySheet.');
    } else setFile(incoming);
  }
  const canBuildFromBooks = mode==='compile' && regime==='TT58' && !!bookFile && bookScope;
  async function run() {
    if ((!file && !canBuildFromBooks) || busy) return;
    const sequence = ++now.current;
    setSnapshot(null); setError(''); setBusy(true);
    try {
      if (mode === 'compile') {
        if (!meta.company.trim() || !meta.address.trim() || !meta.start || !meta.end || meta.start > meta.end)
          throw new Error('Nhập đủ tên, địa chỉ và kỳ báo cáo hợp lệ.');
        if (tt133Compile && !eligible133) throw new Error('Cần xác nhận doanh nghiệp thuộc phạm vi TT133 và hoạt động liên tục.');
        if (tt99Compile && !tt99Eligible) throw new Error('Cần xác nhận doanh nghiệp thuộc phạm vi TT99 và hoạt động liên tục.');
        if (regime==='TT58' && (!eligibility || !['INTERNAL_ONLY','REQUIRED'].includes(eligibility.status)))
          throw new Error('Chưa xác định trường hợp lập BCTC TT58 phù hợp.');
        if (!isFullAnnualPeriod(draftRegime,meta.start,meta.end))
          throw new Error('Bản thử nghiệm chỉ hỗ trợ kỳ kế toán năm đủ 12 tháng.');
      }
      const xlsx=file && mode==='validate' && /\.xlsx$/i.test(file.name);
      const cashXlsx=regime==='TT58' && bookFile && /\.xlsx$/i.test(bookFile.name);
      const controller=xlsx||cashXlsx?new AbortController():null;
      if(controller) xlsxRead.current=controller;
      const data = file
        ? xlsx&&controller?await readReportXlsxInWorker(file,forms,controller.signal)
          :readTT58Tsv(file.name,new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer()),mode,forms)
        : {};
      const bookDetails = regime==='TT58' && bookFile
        ? cashXlsx&&controller
          ? await readTT58CashBookInWorker(bookFile,controller.signal,
            mode==='compile' ? Number(meta.end.slice(0,4)) : undefined)
          : readTT58BookDetails(bookFile.name,new TextDecoder('utf-8',{fatal:true}).decode(await bookFile.arrayBuffer()))
        : undefined;
      xlsxRead.current=null;
      if (tt133Compile && f01File && !f01Scope) throw new Error('Cần xác nhận phạm vi sổ F01-DNN.');
      const tt133F01 = tt133Compile && f01File
        ? {sourceId:f01File.name,tsv:new TextDecoder('utf-8',{fatal:true}).decode(await f01File.arrayBuffer()),
          scopeConfirmed:true as const} : undefined;
      if(priorFile && (!priorForm || !priorAgree)) throw new Error('Cần xác nhận phạm vi đối chiếu B01 năm trước.');
      const priorBalance:PriorBalance|undefined=priorFile && priorForm ? {
        ...priorDates,comparable:true,adjustment:priorAdjustment,
        data:readTT58Tsv('Năm trước: '+priorFile.name,new TextDecoder('utf-8',{fatal:true}).decode(await priorFile.arrayBuffer()),'validate',[priorForm]),
      } : undefined;
      const completed = await checkTT58Snapshot({metadata:meta,context:mode === 'compile' && regime==='TT58' ? context : undefined,mode,data,tt133F01,priorBalance,b09Narratives:noteRegime?narratives[noteRegime]:undefined,
        tradeBooks:canCheckTrade && bookFile && bookScope ? {sourceId:bookFile.name,
          tsv:new TextDecoder('utf-8',{fatal:true}).decode(await bookFile.arrayBuffer()),scopeConfirmed:true} : undefined,
        analytics:analyzeTrend && trendOn && trendComparable ? {thresholdPct:Number(trendThreshold),comparableYears:true} : undefined,
        tt99Draft:tt99Compile && tt99Eligible ? tt99Draft : undefined,
        tt58BookDetails:bookDetails,tt58ScopeConfirmed:bookDetails&&bookScope ? true:undefined,
        tt133Draft:tt133Compile && eligible133 ? {balance:draftBalance,eligibleAndGoingConcern:true,includeCash:includeCash ? true : undefined,cashMethod:includeCash ? cashMethod : undefined,includeNotes:includeNotes ? true : undefined} : undefined,
        tt99Check:tt99Validate ? cashCheck99 : undefined,
        validationRegime:tt133Validate ? 'TT133' : tt99Validate ? 'TT99' : undefined,
        validationForm:tt133Validate && validationRegime !== 'B02-DNN' ? validationRegime : undefined,comparableStatements:(paired || pairedNotes || grouped99) && comparable ? true : undefined});
      if (sequence === now.current) setSnapshot(completed);
    } catch (e) { if (sequence === now.current) setError(e instanceof Error ? e.message : 'Không đọc được tệp.'); }
    finally { xlsxRead.current=null; setBusy(false); }
  }
  function excel() {
    if (!snapshot || busy) return;
    try { download(new Blob([exportAccountingDraft(snapshot)],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}),'KySheet-'+snapshot.payload.regime+'-BAN-NHAP.xlsx'); }
    catch { setError('Không tạo được tệp Excel bản nháp.'); }
  }

  return <main className="tt99 finance-beta" aria-label={t.title}>
    <header className="tt-head"><div><p className="tt-kicker">Thử nghiệm · {REGIMES[regime].document}</p><h1>{t.title}</h1>
      <p>{mode === 'compile'
        ? tt99Compile ? 'Lập B01/B02/B03 trực tiếp hoặc gián tiếp và tùy chọn phần B09 từ chỉ tiêu có căn cứ. Luồng nhập MISA có sẵn vẫn nằm trong BCTC TT99.'
          : tt133Compile ? 'Lập một mẫu B01, B02-DNN và tùy chọn B03 theo phương pháp đã chọn từ chỉ tiêu có căn cứ. Có thể thêm F01-DNN và trích các mục tiền, công nợ, tài sản cố định, doanh thu, giá vốn và thuế của B09-DNN. Bộ báo cáo năm cần B09-DNN đầy đủ; khi gửi cơ quan thuế cần thêm F01-DNN. Chưa nhập sổ tự động.'
          : 'Lập B01-DNSN và B02-DNSN từ chỉ tiêu đã tổng hợp có căn cứ, chưa nhập sổ tự động.'
        : f01Validate ? 'Kiểm tra Bảng cân đối tài khoản F01-DNN theo TT133, không thay dữ liệu nguồn.' : (tt99Validate ? (allReports ? 'Đối chiếu B01/B02/B03 và phần B09 đã hỗ trợ. Chưa kiểm toàn bộ thuyết minh.' : grouped99Notes ? 'Kiểm số học và đối chiếu một phần B09-DN với B01 và B02. Với V.1–V.5/V.7–V.8/V.9–V.12/V.13–V.14/V.16đ/V.17–V.22/V.25–V.26: Hiện tại là cuối năm, So sánh là đầu năm; dự phòng V.7 và hao mòn và tổn thất trong các bảng tài sản nhập trị số dương; với lịch thuê V.16d và mục VII: năm nay và năm trước.' : grouped99 ? 'Kiểm số học từng mẫu và đối chiếu tiền, lợi nhuận trước thuế giữa các báo cáo khi áp dụng.' : cashCheck99==='income' ? 'Kiểm tra số học B02-DN theo TT99; chưa xác minh lãi trên cổ phiếu hoặc đối chiếu tài khoản.' : forms[0].id === 'B01-DN' ? 'Kiểm tra số học B01-DN mẫu doanh nghiệp hoạt động liên tục và đối chiếu tổng tài sản với tổng nguồn vốn.' : 'Kiểm tra số học B03-DN theo phương pháp đã chọn. Chưa đối chiếu B01/B02 hoặc sổ tiền.')
          : tt133Validate ? (allReports ? 'Đối chiếu B01, B02, B03 và phần B09 đã hỗ trợ. F01-DNN kiểm trong chế độ riêng.' : pairedNotes ? (grouped133Notes ? 'Kiểm trích B09-DNN và đối chiếu tiền, công nợ và tài sản cố định với B01, doanh thu, giá vốn và thuế với B02. Phần V dùng số cuối năm/đầu năm; hao mòn V.5 nhập theo trị số dương; phần VI dùng năm nay/năm trước.' : 'Kiểm trích B09-DNN và đối chiếu doanh thu, giá vốn và thuế với B02-DNN. Chưa bao phủ toàn bộ B09.') : paired ? 'Kiểm tra số học và đối chiếu tiền đầu/cuối kỳ giữa B01 và B03 trực tiếp. Chưa kiểm tra đủ bộ TT133.'
            : 'Chỉ kiểm tra số học '+forms[0].id+' mẫu mặc định. Chưa kiểm tra đủ bộ TT133.')
          : 'Kiểm tra độc lập mã chỉ tiêu và số học B01-DNSN/B02-DNSN.') + ' Nhận TSV hoặc Excel theo mẫu KySheet, và bố cục Excel có cột Thuyết minh nếu tên sheet hoặc mã Mẫu số in trên sheet và các chỉ tiêu khớp biểu mẫu. Chưa xác minh định dạng riêng của MISA hoặc FAST.'}</p>
      <p>Không gửi dữ liệu ra ngoài. Chỉ đối chiếu các phần có sổ hỗ trợ đã nạp. Không xuất XML HTKK hoặc báo cáo chính thức.</p>
    </div></header>
    {error && <p role="alert" className="tt-message tt-danger">{error}</p>}
    <fieldset disabled={busy} className="finance-inputs">
      {mode === 'compile' && <>
        <label className="field">Thông tư lập bản nháp<select value={draftRegime} onChange={e=>{
          const next = e.target.value === 'TT99' ? 'TT99' : e.target.value === 'TT133' ? 'TT133' : 'TT58';
          reset(); setFile(null); setEligible133(false); setTT99Eligible(false); setBookFile(null);setBookScope(false); setIncludeCash(false); setIncludeNotes(false);setF01File(null);setF01Scope(false); setCashMethod('direct'); setDraftRegime(next);
          setSelectedForm(next === 'TT99' ? 'B01-DN' : next === 'TT133' ? draftBalance : TT58_FORMS[0].id);
        }}><option value="TT58">TT58/2026/TT-BTC</option><option value="TT133">TT133/2016/TT-BTC</option><option value="TT99">TT99/2025/TT-BTC</option></select></label>
        {tt99Compile && <>
          <label className="field">Loại hình TT99<select value={tt99Type} onChange={e=>{
            reset();setFile(null);setTT99Type(e.target.value==='stock'?'stock':'ordinary');setSelectedForm('B01-DN');
          }}><option value="ordinary">Không phải công ty cổ phần</option><option value="stock">Công ty cổ phần</option></select></label>
          <label className="field">Phương pháp lập B03-DN<select value={cashMethod} onChange={e=>{
            reset();setFile(null);setCashMethod(e.target.value==='indirect'?'indirect':'direct');setSelectedForm('B01-DN');
          }}><option value="direct">Trực tiếp</option><option value="indirect">Gián tiếp</option></select></label>
          <label className="tt-check finance-wide"><input type="checkbox" checked={tt99Eligible} onChange={e=>{reset();setTT99Eligible(e.target.checked);}}/>
            Doanh nghiệp thuộc phạm vi TT99, báo cáo năm riêng và hoạt động liên tục</label>
          <label className="tt-check finance-wide"><input type="checkbox" checked={includeNotes} onChange={e=>{
            reset();setFile(null);setIncludeNotes(e.target.checked);setSelectedForm('B01-DN');
          }}/> Thêm trích B09-DN V.1–V.5/V.7–V.8/V.9–V.12/V.13–V.14/V.16đ/V.17–V.22/V.25–V.26 và các mục số liệu VII (chưa đầy đủ)</label>
          <p className="finance-wide">Bộ báo cáo năm cần thuyết minh B09-DN đầy đủ; bản này chỉ là nháp.</p>
          {includeNotes && <p className="finance-wide">B09 V.1–V.5/V.7–V.8/V.9–V.12/V.13–V.14/V.16đ/V.17–V.22/V.25–V.26: Hiện tại = cuối năm, So sánh = đầu năm; dự phòng V.7 và hao mòn và tổn thất trong các bảng tài sản nhập trị số dương; lịch thuê V.16d và mục VII dùng năm nay và năm trước.</p>}
        </>}
        {tt133Compile && <>
          <label className="field">Mẫu tình hình tài chính<select value={draftBalance} onChange={e=>{
            const next = e.target.value === 'B01b-DNN' ? 'B01b-DNN' : 'B01a-DNN';
            reset(); setFile(null); setDraftBalance(next); setSelectedForm(next);
          }}><option value="B01a-DNN">B01a-DNN</option><option value="B01b-DNN">B01b-DNN</option></select></label>
          <label className="tt-check finance-wide"><input type="checkbox" checked={eligible133} onChange={e=>{reset(); setEligible133(e.target.checked);}}/>
          Doanh nghiệp thuộc phạm vi TT133 và hoạt động liên tục</label>
          <label className="tt-check finance-wide"><input type="checkbox" checked={includeCash} onChange={e=>{
            reset(); setFile(null); setIncludeCash(e.target.checked); setSelectedForm(draftBalance);
          }}/> {cashMethod==='direct' ? 'Thêm B03-DNN theo phương pháp trực tiếp' : 'Thêm B03-DNN theo phương pháp gián tiếp'}</label>
          <label className="tt-check finance-wide"><input type="checkbox" checked={includeNotes} onChange={e=>{
            reset(); setFile(null); setIncludeNotes(e.target.checked); setSelectedForm(draftBalance);
          }}/> Thêm trích các mục B09-DNN đã hỗ trợ (chưa đầy đủ)</label>
          {includeCash && <label className="field">Phương pháp lập B03-DNN<select value={cashMethod} onChange={e=>{
            reset(); setFile(null); setCashMethod(e.target.value==='indirect'?'indirect':'direct'); setSelectedForm(draftBalance);
          }}><option value="direct">Trực tiếp</option><option value="indirect">Gián tiếp</option></select></label>}
        </>}
        <label className="field">Tên doanh nghiệp<input maxLength={180} value={meta.company} onChange={e=>changeMeta(e,'company')}/></label>
        <label className="field">Địa chỉ doanh nghiệp<input maxLength={350} value={meta.address} onChange={e=>changeMeta(e,'address')}/></label>
        <details className="finance-wide">
          <summary>Mã số thuế và người ký (tùy chọn cho bản nháp)</summary>
          <div className="finance-inputs">
            {([['taxId','Mã số thuế',32],['preparer','Người lập biểu',120],['chiefAccountant','Kế toán trưởng hoặc phụ trách kế toán',120],
              ['legalRepresentative','Người đại diện theo pháp luật',120]] as const).map(([field,label,maxLength])=>
              <label key={field} className="field">{label}<input maxLength={maxLength} value={meta[field]??''} onChange={e=>changeMeta(e,field)}/></label>)}
          </div>
        </details>
        <label className="field">Bắt đầu kỳ<input type="date" min={REGIMES[draftRegime].from} value={meta.start} onChange={e=>changeMeta(e,'start')}/></label>
        <label className="field">Kết thúc kỳ<input type="date" min={meta.start || REGIMES[draftRegime].from} value={meta.end} onChange={e=>changeMeta(e,'end')}/></label>
        {regime==='TT58' && <>
        <label className="field">Doanh nghiệp siêu nhỏ<select value={qualification === null ? '' : String(qualification)} onChange={e=>{reset();setQualification(e.target.value === '' ? null : e.target.value === 'true');}}>
          <option value="">Chưa xác định</option><option value="true">Đã xác định</option><option value="false">Không phải</option>
        </select></label>
        <label className="field">Thuế GTGT<select value={vat ?? ''} onChange={e=>{reset();setVat((e.target.value || null) as TT58Context['vat']);}}>
          <option value="">Chọn phương pháp</option><option value="turnover">Tỷ lệ trên doanh thu</option><option value="deduction">Khấu trừ</option>
        </select></label>
        <label className="field">Thuế TNDN<select value={corporateTax ?? ''} onChange={e=>{reset();setCorporateTax((e.target.value || null) as TT58Context['corporateTax']);}}>
          <option value="">Chọn phương pháp</option><option value="turnover">Tỷ lệ trên doanh thu</option><option value="taxable-income">Trên thu nhập tính thuế</option>
        </select></label>
        <label className="field">Quy định khác về lập/nộp BCTC<select value={law} onChange={e=>{reset();setLaw(e.target.value as TT58Context['otherLegalRequirement']);}}>
          <option value="unknown">Chưa rà soát</option><option value="none">Đã rà soát, không có</option><option value="present">Có quy định khác</option>
        </select></label>
        {corporateTax === 'turnover' && <label className="tt-check"><input type="checkbox" checked={election} onChange={e=>{reset();setElection(e.target.checked);}}/> Chọn sổ Điều 6/8 để lập báo cáo quản trị nội bộ</label>}
        {eligibility && <p className="finance-wide">{obligationText[eligibility.status]} {eligibility.books.length > 0 && 'Sổ: ' + eligibility.books.join(', ') + '.'}</p>}
        </>}
      </>}
      {mode === 'validate' && <label className="field">Chọn chế độ kiểm tra<select value={validationRegime} onChange={e=>{
        const next = tt133Choices.find(choice=>choice===e.target.value) ?? (e.target.value === 'TT99' ? 'TT99' : e.target.value === 'F01' ? 'F01' : 'TT58');
        reset(); setValidationRegime(next);setFile(null);setTrendComparable(false);setTrendOn(false);setPriorFile(null);setPriorAgree(false);setBookFile(null);setBookScope(false);setComparable(false);setCashCheck99('income');
        setSelectedForm(next === 'F01' ? 'F01-DNN' : next === 'TT58' ? TT58_FORMS[0].id : next === 'TT99' ? tt99CheckForms('income')[0].id : tt133Forms[next][0].id);
      }}><option value="TT58">TT58 · B01/B02-DNSN</option><option value="TT99">TT99 · B01/B02/B03/B09-DN</option><option value="F01">TT133 · F01-DNN</option>{tt133Choices.map(id=><option key={id} value={id}>TT133 · {choiceLabel(id)}</option>)}</select></label>}
      {tt99Validate && <label className="field">Mẫu TT99 kiểm tra<select value={cashCheck99} onChange={e=>{
        const check = isTT99Check(e.target.value) ? e.target.value : 'income';
        reset(); setFile(null); setPriorFile(null);setPriorAgree(false);setTrendComparable(false);setTrendOn(false);setBookFile(null);setBookScope(false);setCashCheck99(check); setComparable(false); setSelectedForm(tt99CheckForms(check)[0].id);
      }}><option value="income">B02-DN</option><option value="balance">B01-DN · Không phải công ty cổ phần</option>
        <option value="balance-stock">B01-DN · Công ty cổ phần</option><option value="cash-direct">B03-DN · Trực tiếp</option>
        <option value="cash-indirect">B03-DN · Gián tiếp</option>
        <optgroup label="Đối chiếu cùng bộ B01/B02/B03">
          <option value="set-direct">Trực tiếp · Không phải công ty cổ phần</option><option value="set-indirect">Gián tiếp · Không phải công ty cổ phần</option>
          <option value="set-direct-stock">Trực tiếp · Công ty cổ phần</option><option value="set-indirect-stock">Gián tiếp · Công ty cổ phần</option>
        </optgroup>
        <optgroup label="Đối chiếu cùng bộ B01/B02/B09">
          <option value="set-notes">Trích B09 · Không phải công ty cổ phần</option><option value="set-notes-stock">Trích B09 · Công ty cổ phần</option>
        </optgroup>
        <optgroup label="Đối chiếu B01/B02/B03 và trích B09">
          <option value="set-direct-notes">Trực tiếp và trích B09 · Không phải công ty cổ phần</option>
          <option value="set-indirect-notes">Gián tiếp và trích B09 · Không phải công ty cổ phần</option>
          <option value="set-direct-notes-stock">Trực tiếp và trích B09 · Công ty cổ phần</option>
          <option value="set-indirect-notes-stock">Gián tiếp và trích B09 · Công ty cổ phần</option>
        </optgroup></select></label>}
      {!f01Validate && <>
      {(paired || pairedNotes || grouped99) && <label className="tt-check finance-wide"><input type="checkbox" checked={comparable} onChange={e=>{reset();setComparable(e.target.checked);}}/>
        {allReports ? 'Bốn báo cáo cùng doanh nghiệp, cùng kỳ và cùng đơn vị trình bày' : grouped99 || grouped133Notes ? 'Ba báo cáo cùng doanh nghiệp, cùng kỳ và cùng đơn vị trình bày' : 'Hai báo cáo cùng doanh nghiệp, cùng kỳ và cùng đơn vị trình bày'}</label>}
      <label className="field finance-wide">{tt133Validate ? 'Tệp báo cáo TT133 TSV' : tt99Validate ? 'Tệp báo cáo TT99 TSV' : t.input}{mode==='validate' && ' / Excel'}<input key={mode === 'compile' ? draftRegime+'-'+draftBalance+'-'+includeCash+'-'+cashMethod+'-'+includeNotes+'-'+tt99Type : validationRegime+'-'+cashCheck99} accept={mode==='validate'?'.tsv,.xlsx':'.tsv,text/tab-separated-values'} type="file" onChange={changeFile}/></label>
      {noteRegime && <B09NarrativePanel key={noteRegime} regime={noteRegime} entries={narratives[noteRegime]} onChange={(id,entry)=>{
        reset();
        setNarratives(previous=>{
          const next={...previous[noteRegime]};
          if(entry) next[id]=entry; else delete next[id];
          return {...previous,[noteRegime]:next};
        });
      }}/>}
      <p className="finance-wide">Dùng dấu chấm thập phân, không nhóm nghìn. Ô trống là thiếu dữ liệu; KPH là đã xác nhận không phát sinh; KAD là chưa tính do không áp dụng, cần kiểm tra căn cứ.</p>
      {analyzeTrend && <details className="finance-wide">
        <summary>Cảnh báo biến động doanh thu và chi phí (tùy chọn)</summary>
        <p>Đây là cảnh báo phân tích, không phải lỗi tuân thủ. Không tính phần trăm khi số năm trước bằng 0 hoặc không đủ dữ liệu.</p>
        <label className="tt-check"><input type="checkbox" checked={trendOn} onChange={e=>{reset();setTrendOn(e.target.checked);}}/> Bật cảnh báo biến động</label>
        {trendOn && <>
          <label className="field">Ngưỡng biến động (%)<input type="number" min={1} max={1000} step={1} value={trendThreshold} onChange={e=>{reset();setTrendThreshold(e.target.value);}}/></label>
          <label className="tt-check"><input type="checkbox" checked={trendComparable} onChange={e=>{reset();setTrendComparable(e.target.checked);}}/> Hai năm cùng đơn vị trình bày và số liệu có thể so sánh</label>
        </>}
      </details>}
      {priorForm && <details className="finance-wide" key={validationRegime+'-'+cashCheck99}>
        <summary>Đối chiếu B01 với báo cáo năm trước (tùy chọn)</summary>
        <p>So số đầu năm trong tệp chính với số cuối năm trong B01 năm trước, đúng cùng mẫu và hai kỳ liền nhau. Chênh lệch cần giải trình, không tự sửa số.</p>
        <button className="button" type="button" onClick={()=>download(new Blob(['\uFEFF'+tt58Template('validate',[priorForm])],{type:'text/tab-separated-values;charset=utf-8'}),'KySheet-B01-nam-truoc.tsv')}>Tải mẫu B01 năm trước</button>
        <label className="field">Tệp B01 năm trước TSV<input type="file" accept=".tsv,text/tab-separated-values" onChange={e=>{
          reset();setPriorAgree(false);
          const next=e.target.files?.[0]??null;
          if(next&&(!/\.tsv$/i.test(next.name)||next.size>TT58_TSV_BYTES)){
            setPriorFile(null);e.target.value='';setError('B01 năm trước: chỉ nhận TSV tối đa 128 KiB.');
          } else setPriorFile(next);
        }}/></label>
        {priorFile && <div className="finance-inputs">
          {([['priorStart','Bắt đầu năm trước'],['priorEnd','Kết thúc năm trước'],['currentStart','Bắt đầu năm hiện tại'],['currentEnd','Kết thúc năm hiện tại']] as const).map(([key,label])=>
            <label key={key} className="field">{label}<input type="date" value={priorDates[key]} onChange={e=>{
              reset();setPriorAgree(false);setPriorDates({...priorDates,[key]:e.target.value});
            }}/></label>)}
          <label className="field finance-wide">Điều chỉnh số so sánh<select value={priorAdjustment} onChange={e=>{
            reset();setPriorAdjustment(e.target.value==='no-known-adjustment'?'no-known-adjustment':'restated-or-unknown');
          }}><option value="restated-or-unknown">Có điều chỉnh hoặc chưa xác định</option><option value="no-known-adjustment">Không biết có điều chỉnh nào</option></select></label>
          <label className="tt-check finance-wide"><input type="checkbox" checked={priorAgree} onChange={e=>{reset();setPriorAgree(e.target.checked);}}/>
            Hai B01 cùng doanh nghiệp, mẫu, chế độ kế toán và đơn vị trình bày</label>
        </div>}
      </details>}
      {tt133Compile && <details className="finance-wide">
        <summary>Thêm bảng cân đối tài khoản F01-DNN (tùy chọn)</summary>
        <p>Nhập sáu cột Nợ/Có từ Sổ Cái và nguồn kỳ trước. Không nhập dòng Tổng; KySheet tự cộng các dòng đã chọn và giữ nguyên các ô nguồn.</p>
        <button className="button" type="button" onClick={()=>download(new Blob(['\uFEFF',F01_DRAFT_TEMPLATE],{type:'text/tab-separated-values;charset=utf-8'}),'KySheet-TT133-F01-nguon.tsv')}>Tải mẫu nguồn lập F01-DNN</button>
        <label className="field">Tệp nguồn lập F01-DNN<input type="file" accept=".tsv,text/tab-separated-values" onChange={e=>{
          reset();setF01Scope(false);
          const next=e.target.files?.[0]??null;
          if(next&&(!/\.tsv$/i.test(next.name)||next.size>F01_LIMIT)){
            setF01File(null);e.target.value='';setError('F01: chỉ nhận TSV tối đa 512 KiB.');
          } else setF01File(next);
        }}/></label>
        {f01File && <label className="tt-check"><input type="checkbox" checked={f01Scope} onChange={e=>{reset();setF01Scope(e.target.checked);}}/>
          Sổ F01 đúng doanh nghiệp, kỳ và đơn vị; các dòng cộng tổng đủ phạm vi và không trùng</label>}
      </details>}
      {canCheckTrade && <details className="finance-wide" key={'trade-'+validationRegime+'-'+cashCheck99}>
        <summary>Đối chiếu sổ chi tiết 131/331/352 {regime} (tùy chọn)</summary>
        <p>Dùng số dư sổ đã chốt, một dòng mỗi đối tượng, tài khoản, bên số dư, kỳ hạn và thời điểm. Với TK 352, chỉ nhập số dư Có theo mã nghĩa vụ và kỳ hạn. Không nhập dòng tổng, số phát sinh hay số đã bù trừ hai bên. B01a-DNN cần đủ hai kỳ hạn cho mỗi bên (ghi KPH hoặc 0 có căn cứ nếu không có số dư). Chưa đọc trực tiếp file MISA/FAST.</p>
        <button className="button" type="button" onClick={()=>download(new Blob(['\uFEFF'+TT99_TRADE_BOOK_TEMPLATE],{type:'text/tab-separated-values;charset=utf-8'}),'KySheet-'+regime+'-chi-tiet-131-331-352.tsv')}>Tải mẫu sổ chi tiết 131/331/352</button>
        <label className="field">Tệp sổ chi tiết 131/331/352<input type="file" accept=".tsv,text/tab-separated-values" onChange={e=>{
          reset();setBookScope(false);
          const next=e.target.files?.[0]??null;
          if(next&&(!/\.tsv$/i.test(next.name)||next.size>TT99_TRADE_BOOK_LIMIT)){
            setBookFile(null);e.target.value='';setError('Sổ chi tiết 131/331/352: chỉ nhận TSV tối đa 256 KiB.');
          }else setBookFile(next);
        }}/></label>
        {bookFile && <label className="tt-check"><input type="checkbox" checked={bookScope} onChange={e=>{reset();setBookScope(e.target.checked);}}/>
          Sổ 131/331/352 cùng doanh nghiệp, kỳ và đơn vị với B01, đủ đối tượng trong từng nhóm nhập, bên số dư và kỳ hạn đã đối chiếu</label>}
      </details>}
      {regime==='TT58' && <details className="finance-wide">
        <summary>Chi tiết sổ TT58 (tùy chọn)</summary>
        <p>{mode==='compile'?'Tính chỉ tiêu từ số liệu sổ đã phân loại cho B01 và B02. Để trống chỉ tiêu trùng trong tệp tổng hợp.':'Đối chiếu số dư B01 và số phát sinh B02 với sổ chi tiết, không thay số báo cáo.'} B01 dùng Cuối năm/Đầu năm; B02 dùng Năm nay/Năm trước. Nhập giảm trừ doanh thu bằng trị số dương, tách riêng với doanh thu trước giảm trừ. Không nhập cả tổng và chi tiết, số dư thuế nộp thừa hoặc vốn cam kết chưa góp. Với XLSX, chỉ đọc sổ tiền S2d-DNSN theo mẫu TT58, gộp một sheet có đủ tổng tiền mặt và tiền gửi không kỳ hạn. Không hỗ trợ XLSX xuất từ phần mềm khác nếu không đúng mẫu này.</p>
        <button className="button" type="button" onClick={()=>download(new Blob(['\uFEFF',TT58_LEDGER_TEMPLATE],{type:'text/tab-separated-values;charset=utf-8'}),'KySheet-TT58-chi-tiet-so.tsv')}>Tải mẫu chi tiết sổ TT58</button>
        <button className="button" type="button" onClick={()=>{
          try { download(new Blob([tt58CashBookSummaryWorkbook()],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}),'KySheet-TT58-S2d-tong-hop.xlsx'); }
          catch { setError('Không tạo được mẫu tổng hợp sổ S2d.'); }
        }}>Tải mẫu tổng hợp sổ tiền S2d XLSX</button>
        <label className="field">Tệp chi tiết sổ TT58<input type="file" accept=".tsv,.xlsx,text/tab-separated-values" onChange={e=>{
          reset();setBookScope(false);
          const next=e.target.files?.[0]??null;
          const cashXlsx=next&&/\.xlsx$/i.test(next.name);
          if(next&&(cashXlsx?next.size>REPORT_XLSX_MAX:(!/\.tsv$/i.test(next.name)||next.size>TT58_LEDGER_LIMIT))){
            setBookFile(null);e.target.value='';setError('Chi tiết sổ: nhận TSV tối đa 512 KiB hoặc S2d XLSX tối đa 4 MiB.');
          }else setBookFile(next);
        }}/></label>
        {bookFile && <label className="tt-check"><input type="checkbox" checked={bookScope} onChange={e=>{reset();setBookScope(e.target.checked);}}/>
          Đã đối chiếu cùng doanh nghiệp, kỳ, đơn vị và đủ dòng sổ cho nhóm đã chọn</label>}
      </details>}
      <div className="tt-actions finance-wide">
        <button className="button" type="button" onClick={()=>download(new Blob(['\uFEFF'+tt58Template(mode,forms)],{type:'text/tab-separated-values;charset=utf-8'}),'KySheet-'+regime+'-'+mode+'.tsv')}>{t.template}</button>
        {mode==='validate' && <button className="button" type="button" onClick={()=>{
          try { download(new Blob([reportCheckWorkbook(forms)],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}),'KySheet-'+regime+'-kiem-tra.xlsx'); }
          catch { setError('Không tạo được tệp mẫu XLSX.'); }
        }}>Tải mẫu Excel kiểm tra</button>}
        <button className="button primary" type="button" disabled={(!file && !canBuildFromBooks) || (analyzeTrend && trendOn && (!trendComparable || !thresholdValid)) || (!!priorFile && (!priorAgree || Object.values(priorDates).some(date=>!date))) || ((regime==='TT58'||canCheckTrade)&&!!bookFile&&!bookScope) || ((paired || pairedNotes || grouped99) && !comparable) || (tt133Compile && (!eligible133 || (!!f01File && !f01Scope))) || (tt99Compile && !tt99Eligible)} onClick={()=>void run()}>{t.action}</button>
        {snapshot && mode === 'validate' && <button className="button" type="button" onClick={()=>{
          try { download(new Blob([exportCheckWorkbook(snapshot)],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}),
            'KySheet-'+regime+'-KET-QUA-NOI-BO.xlsx'); }
          catch { setError('Không tạo được tệp kết quả nội bộ.'); }
        }}>Tải kết quả kiểm tra nội bộ</button>}
        {snapshot && mode === 'compile' && <>
          <button className="button" type="button" onClick={excel}>Xuất Excel bản nháp</button>
          <button className="button" type="button" onClick={()=>window.print()}>In / lưu PDF bản nháp</button>
        </>}
      </div>
      </>}
    </fieldset>
    {f01Validate && <F01Panel download={download}/>}
    {snapshot && mode === 'compile' && <TT58DraftPrint snapshot={snapshot}/>}
    {busy && <p role="status">Đang kiểm tra tệp…</p>}
    {busy && (file && /\.xlsx$/i.test(file.name) || regime==='TT58' && bookFile && /\.xlsx$/i.test(bookFile.name)) && <button className="button" type="button" onClick={()=>{
      reset();xlsxRead.current?.abort();
    }}>Dừng đọc XLSX</button>}
    {snapshot && <>
      <section aria-label="Kết quả kiểm tra" className="finance-results">
        <h2>Kết quả kiểm tra</h2>
        <p role="status">{snapshot.calculation.issues.filter(i=>i.status==='PASS').length} đạt · {snapshot.calculation.issues.filter(i=>i.status==='ERROR').length} lỗi · {snapshot.calculation.issues.filter(i=>i.status==='WARNING').length} cảnh báo · {snapshot.calculation.issues.filter(i=>i.status==='NOT_VERIFIABLE'||i.status==='REVIEW_REQUIRED').length} mục chưa xác minh. {(snapshot.payload.tt58BookDetails || snapshot.payload.tradeBooks) ? 'Đã xử lý các mã có nguồn chi tiết; chưa đối chiếu toàn bộ sổ.' : 'Đối chiếu sổ: chưa thực hiện.'}</p>
        <label className="tt-check"><input type="checkbox" checked={checksOnly} onChange={e=>setChecksOnly(e.target.checked)}/> Ẩn phép kiểm tra đạt</label>
        <ul>{snapshot.calculation.issues.filter(i=>!checksOnly || i.status!=='PASS').map((i,index)=><ReviewIssue key={index}
          issue={i} onSelect={i.code && (i.form==='F01-DNN' ? snapshot.f01?.rows.some(row=>row.code===i.code)
            : forms.some(form=>form.id===i.form&&form.indicators.some(item=>item.code===i.code)))
            ? ()=>selectIssue(i.form,i.code) : undefined}/>)}</ul>
      </section>
      <nav className="tt-actions" aria-label="Biểu mẫu">{forms.map(f=><button key={f.id} className="button" type="button" aria-pressed={selectedForm===f.id} onClick={()=>setSelectedForm(f.id)}>{f.id}</button>)}
        {snapshot.f01 && <button className="button" type="button" aria-pressed={selectedForm==='F01-DNN'} onClick={()=>setSelectedForm('F01-DNN')}>F01-DNN</button>}
      </nav>
      {selectedForm==='F01-DNN' && snapshot.f01 ? <>
        <div className="finance-table" tabIndex={0} role="region" aria-label="Bảng F01-DNN"><F01DraftTable draft={snapshot.f01} limit={f01Limit}/></div>
        {snapshot.f01.rows.length>f01Limit && <button className="button" type="button" onClick={()=>setF01Limit(x=>x+50)}>Xem thêm tài khoản</button>}
      </> : <div className="finance-table" tabIndex={0} role="region" aria-label={'Bảng '+selectedForm}>
        <table><caption>{forms.find(f=>f.id===selectedForm)?.title} · BẢN NHÁP</caption>
          <thead><tr><th scope="col">Mã</th><th scope="col">Chỉ tiêu</th><th scope="col">{selectedForm.startsWith('B09')?'Cuối năm / Năm nay':selectedForm.toLowerCase().startsWith('b01')?'Số cuối năm':'Năm nay'}</th><th scope="col">{selectedForm.startsWith('B09')?'Đầu năm / Năm trước':selectedForm.toLowerCase().startsWith('b01')?'Số đầu năm':'Năm trước'}</th></tr></thead>
          <tbody>{forms.find(f=>f.id===selectedForm)?.indicators.map(f=><tr key={f.code} tabIndex={-1} id={'finance-indicator-'+selectedForm+'-'+f.code}>
            <th scope="row">{f.code}</th><td>{f.label}</td>{snapshot.calculation.rows.filter(r=>r.form===selectedForm&&r.code===f.code).map(r=><td key={r.period}>
              {hasValue(r.value) ? moneyText(r.value.units) : r.value.status === 'not-applicable' ? 'Không áp dụng' : 'Chưa có dữ liệu'}
              {r.value.evidence.length > 0 && <details><summary>Nguồn</summary>{r.value.evidence.map((x,i)=><p key={i}>{x.sourceId} · {x.location}</p>)}</details>}
            </td>)}
          </tr>)}</tbody>
        </table>
      </div>}
    </>}
  </main>;
}
