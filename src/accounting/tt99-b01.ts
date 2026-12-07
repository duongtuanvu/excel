import { applicableDefinitions } from '../tt99-forms.ts';
import type { Form, Indicator, Term } from './core.ts';

const url = 'https://congbao.chinhphu.vn/van-ban/thong-tu-so-99-2025-tt-btc-46529/59652.htm';
const spans: readonly [number,string][] = [
  [32,'100 110 111 112 120 121 122 123'],
  [33,'124 125 126 130 131 132 133 134 135 136 137 140 141 142 150 151'],
  [34,'152 153 160 161 162 163 164 165 200 210 211 212 213 214 215 216 220 221'],
  [35,'222 223 224 225 226 227 228 229 230 231 232 233 234 235 236 237 238'],
  [36,'240 241 242 250 251 252 260 261 262 263 264 265 266 270 271 272'],
  [37,'273 274 280 300 310 311 312 313 314 315 316 317 318 319 320 321 322 323 324 325'],
  [38,'330 331 332 333 334 335 336 337 338 339 340 341 342 343 344 400 411 411a 411b 412 413'],
  [39,'414 415 416 417 418 419 420 420a 420b 440'],
];
const pages = new Map(spans.flatMap(([page,codes])=>codes.split(' ').map(code=>[code,page] as const)));
const contra = new Set('122 124 126 136 142 153 216 223 226 229 235 238 242 264 266 415'.split(' '));

/** Reuse the audited form codes and formulas, not the ledger mapping/calculation path. */
function balanceForm(jointStock:boolean): Form {
  return {id:'B01-DN',title:'Báo cáo tình hình tài chính'+(jointStock ? ' (công ty cổ phần)' : ' (không phải công ty cổ phần)'),
    indicators:applicableDefinitions('B01',jointStock).map((def):Indicator => {
      const page = pages.get(def.code);
      if (page == null) throw new Error('Thiếu đối chiếu trang Công báo B01-DN: '+def.code);
      const base = {code:def.code,label:def.label,reference:{
        document:'99/2025/TT-BTC',section:'Phụ lục IV · B01-DN · mã '+def.code,page,url,
      }};
      if (def.terms) return {...base,terms:def.terms.map((raw):Term=>({
        code:raw.replace(/^-/,''),
        sign:raw.startsWith('-') ? -1 : 1,
      }))};
      return {...base,input:'Số đã trình bày trên B01-DN',...(contra.has(def.code) ? {sign:'non-positive' as const} : {})};
    }),
  };
}
export const TT99_B01 = balanceForm(false);
export const TT99_B01_STOCK = balanceForm(true);
