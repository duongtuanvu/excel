import type { ImportBook, ImportContext, ImportOptions } from './bctc-import-model.ts';
import { sheetBounds, sourceHeaders } from './bctc-import-model.ts';
import { TT99_SHEETS } from './tt99-import-schema.ts';
import { regimeOf } from './bctc-regimes.ts';
import { label } from './misa-layout.ts';

export type ImportProfile = {
  id:string; name:string; company:string; regime:'TT99'|'TT133'|'TT58'; balanceLayout:'a'|'b';
  headers:string[]; firstColumn:number; startOffset:number;
  role:ImportOptions['role']; columns:Record<string,number>; defaults:Record<string,string>;
  numberFormat:ImportOptions['numberFormat']; dateFormat:ImportOptions['dateFormat']; unit:ImportOptions['unit']; blankZero:boolean;
};
export const importProfileStorageKey=(accountId:string)=>'kysheet.bctc.import.v1.'+encodeURIComponent(accountId);
export const companyKey=(text:string)=>text.trim().normalize('NFC').replace(/\s+/g,' ').toLocaleLowerCase('vi-VN');
const safeText=(v:unknown,max=240):v is string=>typeof v==='string'&&v.length<=max&&!/[\u0000-\u001f\u007f]/.test(v);
function validProfile(raw:unknown):raw is ImportProfile {
  if(!raw||typeof raw!=='object'||Array.isArray(raw))return false;
  const p=raw as ImportProfile;
  if(!safeText(p.id)||!safeText(p.name,100)||!p.name.trim()||!safeText(p.company)||!p.company.trim()||!['TT99','TT133','TT58'].includes(p.regime)||!['a','b'].includes(p.balanceLayout))return false;
  if(!Object.hasOwn(TT99_SHEETS,p.role)||!Array.isArray(p.headers)||!p.headers.length||p.headers.length>100||!p.headers.every(h=>safeText(h)))return false;
  if(!Number.isSafeInteger(p.firstColumn)||p.firstColumn<1||p.firstColumn>16384||!Number.isSafeInteger(p.startOffset)||p.startOffset<1||p.startOffset>100000)return false;
  if(!['plain','vi','en'].includes(p.numberFormat)||!['iso','dmy','mdy'].includes(p.dateFormat)||!['1','1000','1000000'].includes(p.unit)||typeof p.blankZero!=='boolean')return false;
  if(!p.columns||typeof p.columns!=='object'||Array.isArray(p.columns)||!p.defaults||typeof p.defaults!=='object'||Array.isArray(p.defaults))return false;
  const fields=new Set<string>(TT99_SHEETS[p.role].headers),used=new Set<number>();
  for(const [field,column] of Object.entries(p.columns)) {
    if(!fields.has(field)||!Number.isSafeInteger(column)||column<p.firstColumn||column>=p.firstColumn+p.headers.length||used.has(column))return false;
    used.add(column);
  }
  for(const [field,value] of Object.entries(p.defaults)) if(!['Kỳ','Thời hạn','Biểu','Căn cứ'].includes(field)||!safeText(value,360))return false;
  return true;
}
export function parseImportProfiles(text:string|null):ImportProfile[] {
  if(!text)return [];
  if(text.length>250000)throw new Error('Cấu hình nhập đã lưu quá lớn.');
  const envelope=JSON.parse(text);
  if(envelope?.version!==1||!Array.isArray(envelope.profiles)||envelope.profiles.length>40||!envelope.profiles.every(validProfile))throw new Error('Cấu hình nhập đã lưu không hợp lệ.');
  return envelope.profiles;
}
export function profileMatches(profile:ImportProfile,company:string,context:ImportContext) {
  return companyKey(profile.company)===companyKey(company)&&profile.regime===regimeOf(context)&&profile.balanceLayout===(context.balanceLayout??'a');
}
export function makeImportProfile(input:ImportBook,config:ImportOptions,company:string,name:string,context:ImportContext):ImportProfile {
  const profile:ImportProfile={id:crypto.randomUUID(),name:name.trim(),company:company.trim(),regime:regimeOf(context),balanceLayout:context.balanceLayout??'a',
    headers:sourceHeaders(input,config.sheet,config.headerRow),firstColumn:sheetBounds(input,config.sheet).firstColumn,startOffset:config.startRow-config.headerRow,
    role:config.role,columns:{...config.columns},defaults:{...config.defaults},numberFormat:config.numberFormat,dateFormat:config.dateFormat,unit:config.unit,blankZero:config.blankZero};
  if(!validProfile(profile))throw new Error('Nhập tên doanh nghiệp/mã số thuế và tên cấu hình hợp lệ.');
  return profile;
}
export function applyImportProfile(input:ImportBook,config:ImportOptions,profile:ImportProfile,company:string,context:ImportContext):ImportOptions {
  if(!validProfile(profile)||!profileMatches(profile,company,context))throw new Error('Cấu hình không thuộc doanh nghiệp, thông tư hoặc mẫu B01 hiện tại.');
  const headers=sourceHeaders(input,config.sheet,config.headerRow).map(label),old=profile.headers.map(label),bounds=sheetBounds(input,config.sheet);
  const identical=headers.length===old.length&&headers.every((h,i)=>h===old[i]);
  const columns:Record<string,number>={};
  for(const [field,column] of Object.entries(profile.columns)) {
    const index=column-profile.firstColumn;
    if(identical) {columns[field]=bounds.firstColumn+index;continue;}
    const name=old[index],matches=headers.flatMap((h,i)=>name&&h===name?[i+bounds.firstColumn]:[]);
    if(!name||matches.length!==1||old.filter(h=>h===name).length!==1)throw new Error('Tiêu đề đã đổi hoặc bị trùng ở trường '+field+'. Chọn đúng dòng tiêu đề hoặc ghép lại cột; chưa áp dụng cấu hình.');
    columns[field]=matches[0];
  }
  // Row limits/exclusions are reviewed per file and never carried into a new year.
  return {...config,enabled:true,role:profile.role,columns,defaults:{...profile.defaults},startRow:config.headerRow+profile.startOffset,
    endRow:bounds.lastRow,excludedRows:[],numberFormat:profile.numberFormat,dateFormat:profile.dateFormat,unit:profile.unit,blankZero:profile.blankZero};
}
export function putImportProfile(profiles:ImportProfile[],profile:ImportProfile) {
  const prior=profiles.find(p=>profileMatches(p,profile.company,{regime:profile.regime,balanceLayout:profile.balanceLayout,start:'',end:''})&&p.name===profile.name&&p.role===profile.role);
  const next=profiles.filter(p=>p.id!==prior?.id);
  if(next.length>=40)throw new Error('Đã lưu 40 cấu hình. Xóa cấu hình không dùng trước khi lưu thêm.');
  return [...next,{...profile,id:prior?.id??profile.id}];
}
