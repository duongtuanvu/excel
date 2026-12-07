import { readFinancialReportXlsx } from './report-xlsx';
import type { Form,ReportData } from './core';
export type ReportWorkerInput={file:File;forms:readonly Form[]};
export type ReportWorkerMessage={ok:true;result:ReportData}|{ok:false;message:string};
self.onmessage=async (event:MessageEvent<ReportWorkerInput>)=>{
  const {file,forms}=event.data;
  try{
    const result=await readFinancialReportXlsx(file.name,await file.arrayBuffer(),forms);
    self.postMessage({ok:true,result} satisfies ReportWorkerMessage);
  }catch(e){
    self.postMessage({ok:false,message:e instanceof Error?e.message:'Không đọc được workbook.'} satisfies ReportWorkerMessage);
  }
};
