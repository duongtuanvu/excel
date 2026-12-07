import assert from 'node:assert/strict';
import test from 'node:test';
import {readTT58CashBookXlsx} from '../src/accounting/tt58-s2d-xlsx.ts';
import {s2dRows,s2dXlsx} from './fixtures/tt58-s2d-synthetic.ts';

test('TT58 S2d checks both rollforwards and preserves exact opening and closing evidence',async()=>{
  const result=await readTT58CashBookXlsx('s2d.xlsx',s2dXlsx(),2027);
  assert.deepEqual(result.map(({period,code,observation})=>[period,code,observation.status==='value'?observation.text:null]),[
    ['current','110','9007199254741043.02'],['comparison','110','9007199254741013.01'],
  ]);
  const closing=result[0].observation;
  assert.ok(closing.status==='value');
  assert.deepEqual([closing.evidence,...(closing.supporting??[])].map(ref=>ref.location),['Sổ tiền!D13','Sổ tiền!D18']);
});

test('TT58 S2d rejects mismatched, incomplete or conflicting summary rows explicitly',async()=>{
  const cases=[
    {at:12,col:3,value:'9007199254741003.03',error:/D13.*cuối kỳ không bằng/},
    {at:11,col:4,value:null,error:/E12.*đúng một số tiền/},
    {at:14,col:2,value:'Tiền mặt tồn đầu kỳ',error:/C15.*dòng tổng S2d lặp/},
    {at:15,col:4,value:'1',error:/D16.*đúng một số tiền/},
    {at:11,col:4,value:'sai dữ liệu',error:/E12/},
    {at:9,col:3,value:'10.02',error:/D11.*chi tiết không khớp/},
    {at:9,col:0,value:null,error:/D10.*thiếu chứng từ/},
    {at:1,col:1,value:'Thông tư 133/2016/TT-BTC',error:/58\/2026/},
    {at:4,col:0,value:'Đơn vị tính: nghìn đồng',error:/bằng VND/},
  ];
  for(const {at,col,value,error} of cases){
    const rows=s2dRows();rows[at][col]=value;
    await assert.rejects(readTT58CashBookXlsx('wrong.xlsx',s2dXlsx(rows)),error);
  }
  await assert.rejects(readTT58CashBookXlsx('wrong-year.xlsx',s2dXlsx(),2028),/năm kết thúc kỳ/);
  await assert.rejects(readTT58CashBookXlsx('hidden.xlsx',s2dXlsx(s2dRows(),sheet=>{
    sheet['!rows']=Array.from({length:18},(_,i)=>i===11?{hidden:true}:{});
  })),/bị ẩn/);
});
