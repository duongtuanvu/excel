import { REPORT_XLSX_MAX } from './xlsx-guard';
import type { Form,ReportData } from './core';
import type { ReportWorkerMessage } from './report-xlsx.worker';

export function readReportXlsxInWorker(file:File,forms:readonly Form[],signal:AbortSignal):Promise<ReportData> {
  if(!file.size||file.size>REPORT_XLSX_MAX) return Promise.reject(new Error('XLSX không rỗng và tối đa 4 MiB.'));
  signal.throwIfAborted();
  const worker=new Worker(new URL('./report-xlsx.worker.ts',import.meta.url),{type:'module'});
  return new Promise((resolve,reject)=>{
    const close=()=>{clearTimeout(timer);signal.removeEventListener('abort',abort);worker.terminate();};
    const fail=(error:unknown)=>{close();reject(error);};
    const abort=()=>fail(signal.reason);
    const timer=setTimeout(()=>fail(new Error('Đọc XLSX quá 25 giây. Dùng tệp nhỏ hơn hoặc mẫu TSV.')),25_000);
    signal.addEventListener('abort',abort,{once:true});
    worker.onmessage=(event:MessageEvent<ReportWorkerMessage>)=>{
      close();
      if(event.data.ok) resolve(event.data.result);
      else reject(new Error(event.data.message));
    };
    worker.onerror=(event)=>{event.preventDefault();fail(new Error('Không khởi tạo được bộ đọc XLSX.'));};
    worker.onmessageerror=()=>fail(new Error('Không nhận được kết quả của bộ đọc XLSX.'));
    try{worker.postMessage({file,forms});}catch(e){fail(e);}
  });
}
