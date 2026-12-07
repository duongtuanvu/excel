import { amount,hasValue,moneyText } from './core.ts';
import type { Form,Issue,ReportData } from './core.ts';
import type { Regime } from './regimes.ts';

export type PriorBalance = {
  data:ReportData;
  currentStart:string;currentEnd:string;priorStart:string;priorEnd:string;
  comparable:true;
  adjustment:'no-known-adjustment'|'restated-or-unknown';
};
function valid(value:string) {
  const d=new Date(value+'T00:00:00Z');
  return /^\d{4}-\d{2}-\d{2}$/.test(value)&&!Number.isNaN(d.getTime())&&d.toISOString().slice(0,10)===value;
}
function lastDay(start:string) {
  const d=new Date(start+'T00:00:00Z');
  d.setUTCFullYear(d.getUTCFullYear()+1);
  d.setUTCDate(d.getUTCDate()-1);
  return d.toISOString().slice(0,10);
}
export function reconcilePriorBalance(regime:Regime,form:Form,current:ReportData,prior:PriorBalance):Issue[] {
  const {currentStart,currentEnd,priorStart,priorEnd}=prior;
  if(prior.comparable!==true) throw new Error('Cần xác nhận hai B01 cùng doanh nghiệp, đơn vị và đúng cùng chế độ/mẫu.');
  if(![currentStart,currentEnd,priorStart,priorEnd].every(valid)||
     lastDay(currentStart)!==currentEnd||lastDay(priorStart)!==priorEnd||
     Date.parse(currentStart+'T00:00:00Z')-Date.parse(priorEnd+'T00:00:00Z')!==86_400_000)
    throw new Error('Chỉ đối chiếu hai kỳ kế toán năm đủ 12 tháng liền kề, không chồng lấn.');
  const referenceByRegime={
    TT99:{document:'99/2025/TT-BTC',page:32,section:'Phụ lục IV · Mục 1 · mẫu B01-DN; đối chiếu số so sánh',
      url:'https://congbao.chinhphu.vn/tai-ve-van-ban-so-99-2025-tt-btc-46529-59652?format=pdf#page=31'},
    TT133:{document:'133/2016/TT-BTC',page:61,section:'Phụ lục 2 · mục 2.5.5 · số đầu năm và giải trình hồi tố',
      url:'https://congbao.chinhphu.vn/tai-ve-van-ban-so-133-2016-tt-btc-21048-15524?format=pdf#page=60'},
    TT58:{document:'58/2026/TT-BTC',page:107,section:'Điều 10.2.2.1.a · cột Số đầu năm và Số cuối năm',
      url:'https://congbao.chinhphu.vn/van-ban/thong-tu-so-58-2026-tt-btc-469663.htm'},
  } as const;
  const reference=referenceByRegime[regime];
  if(!Object.hasOwn(prior.data,form.id)||!prior.data[form.id]?.current)
    throw new Error('Tệp năm trước phải có đúng '+form.id+' và cột Số cuối năm.');
  if(Object.keys(prior.data).some(id=>id!==form.id))
    throw new Error('Chỉ nhập mẫu '+form.id+' của năm trước cho phép này.');
  if(!['no-known-adjustment','restated-or-unknown'].includes(prior.adjustment))
    throw new Error('Cần xác định khả năng có điều chỉnh số so sánh.');
  const issues:Issue[]=[];
  const formula='B01 Số đầu năm của kỳ hiện tại = B01 Số cuối năm kỳ trước';
  for(const {code} of form.indicators) {
    let opening;
    let closing;
    try {
      opening=amount(current[form.id]?.comparison?.[code]);
      closing=amount(prior.data[form.id]?.current?.[code]);
    } catch(e) {
      issues.push({id:'PRIOR_BALANCE',form:form.id,code,period:'comparison',reference,status:'ERROR',
        evidence:[],formula,message:e instanceof Error?e.message:'Có số nguồn không hợp lệ.'});continue;
    }
    if(opening.status==='missing'&&closing.status==='missing') continue;
    const evidence=[...opening.evidence,...closing.evidence];
    const base={id:'PRIOR_BALANCE',form:form.id,code,period:'comparison',reference,evidence,formula} as const;
    if(!hasValue(opening)||!hasValue(closing)) {
      issues.push({...base,status:'NOT_VERIFIABLE',message:'Thiếu một vế số đầu/cuối năm; không tự đưa về 0.'});continue;
    }
    const difference=opening.units-closing.units;
    issues.push({...base,status:difference===0n?'PASS':'REVIEW_REQUIRED',
      message:difference===0n?'Số đầu năm khớp số đã trình bày cuối năm trước.'
        :prior.adjustment==='restated-or-unknown'?'Có chênh lệch; phải đối chiếu bảng giải trình hồi tố hoặc thay đổi trình bày.'
          :'Có chênh lệch chưa giải trình với B01 năm trước; cần đối chiếu nguồn.',
      actual:moneyText(opening.units),expected:moneyText(closing.units),difference:moneyText(difference)});
  }
  if(!issues.length) issues.push({id:'PRIOR_BALANCE_SCOPE',form:form.id,code:'',period:'comparison',reference,formula,
    evidence:[],status:'NOT_VERIFIABLE',message:'Chưa có số đầu hoặc cuối kỳ để đối chiếu.'});
  return issues;
}
