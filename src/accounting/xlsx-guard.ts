/** Restrict accounting report workbooks to a small, self-contained OOXML ZIP profile. */
export const REPORT_XLSX_MAX=4*1024*1024;
const MAX_UNPACKED=16*1024*1024, MAX_ENTRY=4*1024*1024, MAX_ITEMS=128;
const EOCD=0x06054b50, CENTRAL=0x02014b50, LOCAL=0x04034b50;
const crcTable=Uint32Array.from({length:256},(_,value)=>{
  let crc=value;
  for(let bit=0;bit<8;bit++) crc=(crc>>>1)^((crc&1)?0xedb88320:0);
  return crc;
});
const invalid=(why:string)=>new Error('XLSX không hỗ trợ hoặc không an toàn: '+why+'.');
export async function checkReportXlsx(bytes:ArrayBuffer) {
  if(bytes.byteLength<22||bytes.byteLength>REPORT_XLSX_MAX) throw invalid('tệp phải nhỏ hơn hoặc bằng 4 MiB');
  const data=new Uint8Array(bytes), v=new DataView(bytes), len=data.length;
  const u16=(at:number)=>v.getUint16(at,true), u32=(at:number)=>v.getUint32(at,true);
  const decoder=new TextDecoder('utf-8',{fatal:true});
  let tail=-1;
  for(let i=len-22;i>=Math.max(0,len-65557);i--) if(u32(i)===EOCD && i+22+u16(i+20)===len){tail=i;break;}
  if(tail<0||u16(tail+4)!==0||u16(tail+6)!==0||u16(tail+8)!==u16(tail+10))
    throw invalid('không phải ZIP Excel một phần');
  const count=u16(tail+10), dir=u32(tail+16), dirLength=u32(tail+12);
  if(count<1||count>MAX_ITEMS||dir+dirLength!==tail) throw invalid('danh mục ZIP ngoài giới hạn');
  const names=new Set<string>();
  const entries:{name:string;start:number;end:number;local:number;method:number;size:number;crc:number}[]=[];
  let p=dir, total=0;
  for(let i=0;i<count;i++){
    if(p+46>tail||u32(p)!==CENTRAL) throw invalid('danh mục ZIP lỗi');
    const flags=u16(p+8), method=u16(p+10), crc=u32(p+16), packed=u32(p+20), size=u32(p+24);
    const nameLen=u16(p+28), extraLen=u16(p+30), commentLen=u16(p+32), local=u32(p+42);
    const next=p+46+nameLen+extraLen+commentLen;
    if(next>tail||!nameLen||nameLen>180||local+30>dir||u16(p+34)!==0||
       (flags&~0x0806)!==0||![0,8].includes(method)||size>MAX_ENTRY||size>MAX_UNPACKED-total)
      throw invalid('mục nén, mã hóa hoặc dung lượng ngoài giới hạn');
    const name=decoder.decode(data.subarray(p+46,p+46+nameLen));
    if(!/^[A-Za-z0-9_\-./[\]]+$/.test(name)||name.split('/').some(x=>!x||x==='.'||x==='..')||
       !/\.(xml|rels|png|jpe?g)$/i.test(name)||names.has(name.toLowerCase()))
      throw invalid('đường dẫn mục dữ liệu không hợp lệ');
    names.add(name.toLowerCase());
    const localName=u16(local+26), start=local+30+localName+u16(local+28), end=start+packed;
    if(u32(local)!==LOCAL||u16(local+6)!==flags||u16(local+8)!==method||u32(local+14)!==crc||
       u32(local+18)!==packed||u32(local+22)!==size||localName!==nameLen||end>dir||
       !data.subarray(local+30,local+30+nameLen).every((b,index)=>b===data[p+46+index])||
       (method===0&&packed!==size))
      throw invalid('thông tin mục ZIP không nhất quán');
    total+=size;entries.push({name,start,end,local,method,size,crc});p=next;
  }
  if(p!==tail||!names.has('[content_types].xml')||!names.has('xl/workbook.xml'))
    throw invalid('thiếu các thành phần workbook bắt buộc');
  entries.sort((a,b)=>a.local-b.local);
  if(entries.some((entry,i)=>entry.local!==(i?entries[i-1].end:0))||entries.at(-1)?.end!==dir)
    throw invalid('các phần dữ liệu bị chồng lấn hoặc dư ngoài danh mục');

  for(const entry of entries) {
    const xml=/\.(xml|rels)$/i.test(entry.name);
    const text=xml?new TextDecoder('utf-8',{fatal:true}):undefined;
    const portions:string[]=[];
    let crc=0xffffffff;
    function inspect(chunk:Uint8Array) {
      for(const byte of chunk) crc=(crc>>>8)^crcTable[(crc^byte)&255];
      const part=text?.decode(chunk,{stream:true});
      if(part) portions.push(part);
    }
    if(entry.method===0) inspect(data.subarray(entry.start,entry.end));
    else {
      let pos=entry.start;
      // Bound each compressed input chunk as well as total actual decompressed output.
      const stream=new ReadableStream<Uint8Array<ArrayBuffer>>({pull(controller){
        if(pos===entry.end){controller.close();return;}
        const next=Math.min(pos+512,entry.end);controller.enqueue(data.slice(pos,next));pos=next;
      }});
      const reader=stream.pipeThrough(new DecompressionStream('deflate-raw')).getReader();
      let actual=0;
      try { for(;;){
        const {value,done}=await reader.read();
        if(done) break;
        actual+=value.byteLength;
        if(actual>entry.size) throw invalid('nội dung giải nén lớn hơn khai báo');
        inspect(value);
      } } finally { await reader.cancel().catch(()=>{}); }
      if(actual!==entry.size) throw invalid('nội dung giải nén không đúng khai báo');
    }
    if(((crc^0xffffffff)>>>0)!==entry.crc) throw invalid('mã kiểm tra nội dung ZIP không khớp');
    if(text) {
      portions.push(text.decode());
      const content=portions.join('');
      if(/<!\s*(?:DOCTYPE|ENTITY)\b/i.test(content) || (/\.rels$/i.test(entry.name) && /\bTargetMode\s*=\s*["']External["']/i.test(content)))
        throw invalid('không nhận thực thể XML hoặc liên kết ngoài');
    }
  }
}
