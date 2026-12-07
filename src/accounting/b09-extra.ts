import type {Indicator,LegalReference,Term} from './core.ts';

export function b09Reference(regime:'99'|'133', section:string, page:number):LegalReference {
  const tt99=regime==='99';
  return {
    document:tt99?'99/2025/TT-BTC':'133/2016/TT-BTC',
    section:(tt99?'Phụ lục IV · B09-DN ':'Phụ lục 2 · B09-DNN ')+section,
    page,
    url:'https://congbao.chinhphu.vn/tai-ve-van-ban-so-'+
      (tt99?'99-2025-tt-btc-46529-59652':'133-2016-tt-btc-21048-15526')+'?format=pdf#page='+(page-1),
  };
}

export const noteRow=(code:string,label:string,reference:LegalReference,input:string,options:{
  sign?:Indicator['sign']; currentOnly?:true
}={}):Indicator=>({code,label,reference,input,optional:true,...options});
export const noteSum=(code:string,label:string,reference:LegalReference,terms:readonly Term[]):Indicator=>
  ({code,label,reference,terms,optional:true});
export const plus=(codes:readonly string[]):Term[]=>codes.map(code=>({code,sign:1}));
export type NoteTie={code:string; reference:LegalReference; balance:readonly Term[]};
