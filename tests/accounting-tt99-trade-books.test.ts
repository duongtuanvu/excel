import assert from 'node:assert/strict';
import test from 'node:test';
import {compareTT99TradeBooks,TT99_TRADE_BOOK_TEMPLATE} from '../src/accounting/tt99-trade-books.ts';

const row=(acc:string,side:string,term:string,id:string,balance:string,period='Cuối năm') =>
  [period,acc,side,term,id,balance,'Sổ công nợ '+id].join('\t');
const fn=(rows:string[])=>compareTT99TradeBooks({sourceId:'so.tsv',tsv:TT99_TRADE_BOOK_TEMPLATE+rows.join('\n'),scopeConfirmed:true},{
  'B01-DN':{current:{
    '131':{status:'value',text:'9007199254740993.11',evidence:{sourceId:'B01.xlsx',location:'C12'}},
    '312':{status:'value',text:'12',evidence:{sourceId:'B01.xlsx',location:'C20'}},
    '331':{status:'value',text:'0',evidence:{sourceId:'B01.xlsx',location:'C32'}},
  },comparison:{'132':{status:'value',text:'8',evidence:{sourceId:'B01.xlsx',location:'D13'}}}},
});
test('TT99 trade ledger keeps opposing sides, maturity and year independent',()=>{
  const issues=fn([row('131','Nợ','Ngắn hạn','KH1','9007199254740993.01'),row('131','Nợ','Ngắn hạn','KH2','.09'),
    row('131','Có','Ngắn hạn','KH1','12'),row('331','Có','Dài hạn','NCC1','KPH'),
    row('331','Nợ','Ngắn hạn','NCC1','8','Đầu năm'),row('131','Nợ','Dài hạn','KH1','9')]);
  assert.deepEqual(issues.map(i=>[i.code,i.period,i.status,i.difference]),[
    ['131','current','ERROR','0.01'],['312','current','PASS','0'],['331','current','PASS','0'],['132','comparison','PASS','0'],['211','current','NOT_VERIFIABLE',undefined],
  ]);
  assert.deepEqual(issues[0].evidence.map(e=>e.sourceId),['B01.xlsx','so.tsv','so.tsv']);
});
test('trade ledger fails closed for duplicates, unclassified maturity, negative balances and gaps',()=>{
  const a=row('131','Nợ','Ngắn hạn','Kh1','3');
  assert.throws(()=>fn([a,row('131','Nợ','Ngắn hạn','KH1','4')]),/trùng đối tượng/);
  assert.throws(()=>fn([row('131','Nợ','?','KH1','3')]),/kỳ hạn đã phân loại/);
  assert.throws(()=>fn([row('131','Nợ','Ngắn hạn','KH1','-3')]),/không âm/);
  assert.throws(()=>fn([row('131','Nợ','Ngắn hạn','KH1','')]),/cần kỳ/);
});

test('TT133 trade books do not borrow TT99 liability codes or assume the absent maturity is zero',async()=>{
  const {compareTradeBooks}=await import('../src/accounting/tt99-trade-books.ts');
  const current=(code:string,text:string)=>({[code]:{status:'value',text,evidence:{sourceId:'B01',location:code}} as const});
  const base={sourceId:'so.tsv',tsv:TT99_TRADE_BOOK_TEMPLATE+row('331','Có','Ngắn hạn','NCC1','9'),scopeConfirmed:true} as const;
  const b01a={'B01a-DNN':{current:current('311','8')}};
  assert.equal(compareTradeBooks(base,b01a,'B01a-DNN')[0].status,'NOT_VERIFIABLE');
  const complete={...base,tsv:base.tsv+'\n'+row('331','Có','Dài hạn','NCC1','KPH')};
  const a=compareTradeBooks(complete,b01a,'B01a-DNN');
  assert.deepEqual(a.map(x=>[x.code,x.expected,x.difference]),[['311','9','-1']]);
  const b=compareTradeBooks(base,{'B01b-DNN':{current:current('411','9')}},'B01b-DNN');
  assert.deepEqual(b.map(x=>[x.code,x.status]),[['411','PASS']]);
});

test('a displayed B01 balance without any matching source group explicitly remains unverified',async()=>{
  const {compareTradeBooks}=await import('../src/accounting/tt99-trade-books.ts');
  const observation=(text:string,location:string)=>({status:'value',text,evidence:{sourceId:'B01.xlsx',location}} as const);
  for(const form of ['B01-DN','B01a-DNN','B01b-DNN'] as const) {
    const payable=form==='B01b-DNN'?'411':'311';
    const data={[form]:{current:{'131':observation('10','D4'),[payable]:observation('20','D8')},
      comparison:{'131':observation('0','E4')}}};
    const head=TT99_TRADE_BOOK_TEMPLATE+row('131','Nợ','Ngắn hạn','KH1','10');
    const tsv=form==='B01a-DNN'?head+'\n'+row('131','Nợ','Dài hạn','KH1','KPH'):head;
    const issues=compareTradeBooks({sourceId:'so.tsv',tsv,scopeConfirmed:true},data,form);
    assert.equal(issues.find(i=>i.code==='131'&&i.period==='current')?.status,'PASS');
    assert.deepEqual(issues.find(i=>i.code===payable)?.evidence,[{sourceId:'B01.xlsx',location:'D8'}]);
    assert.equal(issues.find(i=>i.code===payable)?.status,'NOT_VERIFIABLE');
    assert.equal(issues.find(i=>i.code==='131'&&i.period==='comparison')?.status,'NOT_VERIFIABLE');
  }
});
