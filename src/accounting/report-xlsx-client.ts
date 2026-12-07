import { REPORT_XLSX_MAX } from './xlsx-guard';
import type { Form,ReportData } from './core';
import type { TT58BookSelection } from './tt58-ledger-bridge';
import type { ReportWorkerInput,ReportWorkerMessage } from './report-xlsx.worker';

function readXlsxInWorker<T>(job:ReportWorkerInput,signal:AbortSignal,select:(reply:Extract<ReportWorkerMessage,{ok:true}>)=>T):Promise<T> {
  const {file}=job;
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
      if(!event.data.ok) { reject(new Error(event.data.message)); return; }
      try {resolve(select(event.data));}catch(e){reject(e);}
    };
    worker.onerror=(event)=>{event.preventDefault();fail(new Error('Không khởi tạo được bộ đọc XLSX.'));};
    worker.onmessageerror=()=>fail(new Error('Không nhận được kết quả của bộ đọc XLSX.'));
    try{worker.postMessage(job);}catch(e){fail(e);}
  });
}

export function readReportXlsxInWorker(file:File,forms:readonly Form[],signal:AbortSignal):Promise<ReportData> {
  return readXlsxInWorker({kind:'report',file,forms},signal,reply=>{
    if(reply.kind!=='report') throw new Error('Kết quả bộ đọc không khớp tệp BCTC.');
    return reply.result;
  });
}
export function readTT58CashBookInWorker(file:File,signal:AbortSignal,year?:number):Promise<TT58BookSelection[]> {
  return readXlsxInWorker({kind:'s2d',file,year},signal,reply=>{
    if(reply.kind!=='s2d') throw new Error('Kết quả bộ đọc không khớp sổ S2d.');
    return reply.result;
  });
}
