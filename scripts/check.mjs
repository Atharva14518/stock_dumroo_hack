import assert from 'node:assert/strict';
import fs from 'node:fs';
import {parse,signal,simulate,symbols} from '../public/engine.mjs';
const rows=parse(fs.readFileSync(new URL('../public/data/prices.csv',import.meta.url),'utf8'));
const split=rows.findIndex(r=>r.Date>='2014');
assert.equal(rows.length,2306);
for(const symbol of symbols){
  for(const [a,b] of [[49,split-1],[split,rows.length-1]]){
    const r=simulate(rows,symbol,a,b);
    assert.equal(r.curve.length,b-a+1);
    assert.equal(r.receipts.at(-1).qty,0);
    assert.ok(Math.abs(r.trades.reduce((sum,t)=>sum+t.pnl,0)-r.ret*10000)<1e-6);
    assert.ok(Math.abs(r.months.reduce((n,m)=>n*(1+m.ret),1)-1-r.ret)<1e-9);
    for(const t of r.trades){
      assert.ok(t.entrySignal<t.entry);
      assert.ok(t.exitSignal<t.exit||t.why==='Scheduled end of test');
      assert.ok(t.qty>=1&&Number.isInteger(t.qty));
    }
    const index=a+50;
    assert.deepEqual(signal(rows,index,symbol),signal(rows.slice(0,index+1),index,symbol));
    const shorter=simulate(rows,symbol,a,index);
    assert.deepEqual(shorter.receipts.slice(0,-1),r.receipts.slice(0,index-a));
  }
}
console.log('Passed checks across four stocks and both evaluation windows.');
