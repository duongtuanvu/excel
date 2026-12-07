import type { Form, FormData, Observation, Period } from './core.ts';
import { TT58_FORMS } from './tt58.ts';

const headers = ['Mẫu', 'Mã', 'Kỳ', 'Giá trị', 'Căn cứ'] as const;
export const TT58_TSV_BYTES = 128 * 1024;
const periods: readonly [string, Period][] = [['Hiện tại','current'], ['So sánh','comparison']];

/** Narrow KySheet interchange, not a parser for arbitrary third-party reports. */
export function readTT58Tsv(sourceId: string, text: string, mode: 'compile' | 'validate', forms: readonly Form[] = TT58_FORMS) {
  if (text.length > TT58_TSV_BYTES || new TextEncoder().encode(text).byteLength > TT58_TSV_BYTES)
    throw new Error('Tệp TSV vượt giới hạn 128 KiB.');
  const lines = text.replace(/^\uFEFF/, '').split(/\r\n|\r|\n/);
  if (lines[0] !== headers.join('\t')) throw new Error('Dòng 1: Dùng đúng tiêu đề trong mẫu TSV KySheet.');
  const known = new Map(forms.map(form => [form.id, new Map(form.indicators.map(def => [def.code,def]))]));
  const result: Record<string, FormData> = Object.create(null);
  const seen = new Set<string>();
  for (let i = 1; i < lines.length; i++) {
    if (!lines[i].trim()) continue;
    const location = 'dòng ' + (i + 1);
    const cells = lines[i].split('\t');
    if (cells.length !== headers.length) throw new Error(location + ': Phải có đúng 5 cột tab.');
    const [form, code, label, text, ref] = cells.map(c => c.trim());
    const period = periods.find(([l]) => l === label)?.[1];
    const definition = known.get(form)?.get(code);
    if (!definition || !period) throw new Error(location + ': Sai mẫu, mã chỉ tiêu hoặc kỳ.');
    if(definition.currentOnly&&period==='comparison') throw new Error(location+': Mã '+code+' chỉ nhận phát sinh tại kỳ Hiện tại.');
    if (mode === 'compile' && definition.terms) throw new Error(location + ': Không nhập giá trị cho chỉ tiêu tổng hợp ' + code + '.');
    const key = [form,code,period].join('/');
    if (seen.has(key)) throw new Error(location + ': Trùng chỉ tiêu ' + key + '.');
    seen.add(key);
    const row = (result[form] ??= {});
    const evidence = { sourceId, location: location + (ref ? ' · ' + ref : '') };
    let observation: Observation = { status: 'missing' };
    if (text) {
      if (mode === 'compile' && !ref) throw new Error(location + ': Cần ghi rõ sổ, dòng nguồn hoặc căn cứ xác nhận.');
      observation = text === 'KPH' ? { status: 'no-activity', evidence }
        : text === 'KAD' ? { status: 'not-applicable', evidence }
        : { status: 'value', text, evidence };
    }
    row[period] = { ...row[period], [code]: observation };
  }
  return result;
}

export function tt58Template(mode: 'compile' | 'validate', forms: readonly Form[] = TT58_FORMS): string {
  const lines = [headers.join('\t')];
  for (const form of forms) for (const def of form.indicators) {
    if (mode === 'compile' && def.terms) continue;
    for (const [label,period] of periods) if(!def.currentOnly||period==='current')
      lines.push([form.id,def.code,label,'',''].join('\t'));
  }
  return lines.join('\r\n') + '\r\n';
}
