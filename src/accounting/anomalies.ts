import { hasValue,moneyText } from './core.ts';
import type { Amount,Issue,Period } from './core.ts';
import type { Regime } from './regimes.ts';

type ReportRow = {form:string;code:string;period:Period;value:Amount};
const reference={
  document:'Quy tắc phân tích KySheet (không phải kiểm tuân thủ)',
  section:'So biến động tuyệt đối theo tỷ lệ do người dùng chọn',
  url:'https://github.com/duongtuanvu/excel/blob/feature/financial-reporting-engine/docs/accounting/test-strategy.md',
};
export function financialTrendWarnings(regime:Regime,rows:readonly ReportRow[],thresholdPct:number):Issue[] {
  if(!Number.isSafeInteger(thresholdPct)||thresholdPct<1||thresholdPct>1000)
    throw new Error('Ngưỡng cảnh báo phải là số nguyên từ 1% đến 1.000%.');
  const form=regime==='TT58'?'B02-DNSN':regime==='TT133'?'B02-DNN':'B02-DN';
  const kinds=[['01',regime==='TT58'?'Doanh thu và thu nhập thuần':'Doanh thu bán hàng và cung cấp dịch vụ'],
    [regime==='TT58'?'02':'11',regime==='TT58'?'Các khoản chi phí':'Giá vốn hàng bán']] as const;
  const issues:Issue[]=[];
  for(const [code,label] of kinds){
    const current=rows.find(r=>r.form===form&&r.code===code&&r.period==='current')?.value;
    const comparison=rows.find(r=>r.form===form&&r.code===code&&r.period==='comparison')?.value;
    if(!current||!comparison||!hasValue(current)||!hasValue(comparison)||comparison.units<=0n||current.units<0n) continue;
    const diff=current.units-comparison.units, m=diff<0n?-diff:diff;
    if(m*100n<comparison.units*BigInt(thresholdPct)) continue;
    const display=m*1000n/comparison.units;
    const shown=(display/10n).toString()+','+(display%10n).toString();
    const direction=diff<0n?'giảm':'tăng';
    issues.push({id:'ANALYTIC_PERIOD_VARIATION',form,code,period:'current',status:'WARNING',reference,
      evidence:[...current.evidence,...comparison.evidence],
      formula:'|Năm nay − Năm trước| × 100 ≥ Năm trước × '+thresholdPct,
      message:label+' '+direction+' khoảng '+shown+'% so với năm trước (ngưỡng '+thresholdPct+'%). Cần giải thích bằng dữ liệu, không kết luận sai phạm.',
      actual:moneyText(current.units),expected:moneyText(comparison.units),difference:moneyText(diff)});
  }
  return issues;
}
