import assert from 'node:assert/strict';
import test from 'node:test';
import type { Observation,ReportData } from '../src/accounting/core.ts';
import { hasValue,moneyText } from '../src/accounting/core.ts';
import { buildTT58,validateTT58,buildTT133BaseIncome,validateTT133BaseIncome,buildTT99Draft,validateTT99Statement } from '../src/accounting/report.ts';

// Deterministic boundary and generated values; expected results use independent integer expressions.
const values=[0n,1n,100n,(2n**53n)+1n,10n**18n];
let seed=0x13990899;
for(let i=0;i<48;i++){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  values.push(BigInt(seed)*10000019n+BigInt(i%7));
}
function observe(form:string,values:Record<string,bigint>):ReportData {
  const cells:Record<string,Observation>={};
  for(const [k,amount] of Object.entries(values))
    cells[k]={status:'value',text:amount.toString(),evidence:{sourceId:'oracle-test-fixture',location:form+'-'+k}};
  return {[form]:{current:cells}};
}
const expectRow=(result:ReturnType<typeof buildTT58>,form:string,k:string,v:bigint)=>{
  const row=result.rows.find(r=>r.form===form&&r.code===k&&r.period==='current')!;
  assert.ok(hasValue(row.value),form+' '+k);
  assert.equal(moneyText(row.value.units),v.toString());
};

test('generated TT58 balances preserve assets = funding and detect a one-VND error above Number safe range',()=>{
  for(const [i,b] of values.entries()){
    const cash=b+10n,ar=b%31n,inventory=b*2n,assets=cash+ar+inventory;
    const trade=b%19n,tax=b%11n,liabilities=trade+tax;
    const capital=assets+100n-liabilities,earnings=-100n;
    const rows={'110':cash,'120':ar,'130':inventory,'140':0n,'150':0n,
      '310':trade,'320':tax,'410':capital,'420':earnings,'430':0n};
    const draft=buildTT58(observe('B01-DNSN',rows));
    expectRow(draft,'B01-DNSN','200',assets);
    expectRow(draft,'B01-DNSN','300',liabilities);
    expectRow(draft,'B01-DNSN','400',capital+earnings);
    expectRow(draft,'B01-DNSN','500',assets);
    const bad=validateTT58(observe('B01-DNSN',{...rows,'200':assets,'300':liabilities,'400':capital+earnings,'500':assets+1n}));
    assert.ok(bad.issues.some(x=>x.id==='BALANCE'&&x.period==='current'&&x.difference==='-1'),String(i));
  }
});

test('generated B02 exact profit preserves policy-specific TT133 and TT99 lines and taxes',()=>{
  for(const [i,b] of values.entries()){
    const sales=b+250n,returns=3n,cogs=b/2n+4n,interestIncome=4n,financialCost=18n,interestAlreadyIncluded=5n;
    const discountOther=17n,otherIncome=7n,otherCost=11n,tax=i%2===0?9n:-2n;
    const net=sales-returns;
    const gross=net-cogs;
    const op133=gross+interestIncome-financialCost-discountOther;
    const after133=op133+otherIncome-otherCost-tax;
    const leaf133={'01':sales,'02':returns,'11':cogs,'21':interestIncome,'22':financialCost,'23':interestAlreadyIncluded,'24':discountOther,
      '31':otherIncome,'32':otherCost,'51':tax};
    const t133=buildTT133BaseIncome(observe('B02-DNN',leaf133));
    expectRow(t133,'B02-DNN','60',after133);
    const bad133=validateTT133BaseIncome(observe('B02-DNN',{...leaf133,'50':op133+otherIncome-otherCost,'60':after133+1n}));
    assert.ok(bad133.issues.some(x=>x.id==='FORMULA'&&x.code==='60'&&x.difference==='1'));
    const disposal=-8n,deferred=i%2===0?-5n:6n;
    const op99=gross+disposal+interestIncome-financialCost-discountOther;
    const after99=op99+otherIncome-otherCost-tax-deferred;
    const leaf99={'01':sales,'02':returns,'11':cogs,'21':disposal,'22':interestIncome,'23':financialCost,
      '24':interestAlreadyIncluded,'25':discountOther,'26':0n,'31':otherIncome,'32':otherCost,'51':tax,'52':deferred};
    const t99=buildTT99Draft(observe('B02-DN',leaf99),{companyType:'ordinary',cashMethod:'indirect',eligibleAndGoingConcern:true});
    expectRow(t99,'B02-DN','60',after99);
    const bad99=validateTT99Statement(observe('B02-DN',{...leaf99,'50':op99+otherIncome-otherCost,'60':after99-1n}),'set-indirect');
    assert.ok(bad99.issues.some(x=>x.id==='FORMULA'&&x.code==='60'&&x.difference==='-1'));
  }
});
