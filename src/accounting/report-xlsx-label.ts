import type {Indicator,Term} from './core.ts';

const normalized=(text:unknown)=>typeof text==='string'?text.normalize('NFC').trim().replace(/\s+/g,' ').toLocaleLowerCase('vi'):'';
const formulaChars=/^[\d+\-()]+$/;

function signedTerms(expression:string):Term[]|undefined {
  const text=expression.replace(/[−–]/g,'-').replace(/\s+/g,'');
  if(text.length>170||!formulaChars.test(text)) return;
  let pos=0;
  const result:Term[]=[];
  function sequence(depth:number,sign:1|-1):boolean {
    if(depth>4) return false;
    let next:1|-1=sign;
    for(;;) {
      if(text[pos]==='(') {
        pos++;
        if(!sequence(depth+1,next)||text[pos]!==')') return false;
        pos++;
      } else {
        const code=/^\d{2,3}(?!\d)/.exec(text.slice(pos))?.[0];
        if(!code) return false;
        result.push({code,sign:next});
        pos+=code.length;
      }
      const op=text[pos];
      if(op!=='+'&&op!=='-') return true;
      next=op==='+'?sign:sign===1?-1:1;
      pos++;
    }
  }
  return sequence(0,1)&&pos===text.length?result:undefined;
}

export function matchesPrintedIndicator(raw:unknown,definition:Indicator):boolean {
  // Try the full label first; a numeric prefix is presentation only, never used as a code.
  const original=normalized(raw), base=original.replace(/^\d{1,2}\.\s+/,'');
  const label=normalized(definition.label);
  if(original===label||base===label) return true;
  const suffix=/\s*\((\d{2,3})\s*=\s*([\d+\-−–()\s]+)\)$/.exec(base);
  if(!suffix||suffix[1]!==definition.code||!definition.terms||base.slice(0,suffix.index).trim()!==label) return false;
  const terms=signedTerms(suffix[2]);
  const key=(parts:readonly Term[])=>parts.map(({code,sign})=>sign+':'+code).sort().join('/');
  return !!terms&&key(terms)===key(definition.terms);
}
