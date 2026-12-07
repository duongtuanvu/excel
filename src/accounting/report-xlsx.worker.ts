import { readFinancialReportXlsx } from './report-xlsx';
import { readTT58CashBookXlsx } from './tt58-s2d-xlsx';
import type { Form,ReportData } from './core';
import type { TT58BookSelection } from './tt58-ledger-bridge';
export type ReportWorkerInput={kind:'report';file:File;forms:readonly Form[]}|{kind:'s2d';file:File;year?:number};
export type ReportWorkerMessage={ok:true;kind:'report';result:ReportData}|
  {ok:true;kind:'s2d';result:TT58BookSelection[]}|{ok:false;message:string};
self.onmessage=async (event:MessageEvent<ReportWorkerInput>)=>{
  const job=event.data;
  try{
    const bytes=await job.file.arrayBuffer();
    const response:ReportWorkerMessage=job.kind==='s2d'
      ? {ok:true,kind:'s2d',result:await readTT58CashBookXlsx(job.file.name,bytes,job.year)}
      : {ok:true,kind:'report',result:await readFinancialReportXlsx(job.file.name,bytes,job.forms)};
    self.postMessage(response);
  }catch(e){
    self.postMessage({ok:false,message:e instanceof Error?e.message:'Không đọc được workbook.'} satisfies ReportWorkerMessage);
  }
};
