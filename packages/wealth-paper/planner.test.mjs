import test from 'node:test';
import assert from 'node:assert/strict';
import { planPaperAllocation } from './planner.mjs';
test('allocates available cash without live execution', () => {
  const p = planPaperAllocation({cash:100,holdings:{},targets:{AAA:0.6,BBB:0.4}});
  assert.equal(p.liveExecution,false);
  assert.equal(p.orders.reduce((n,o)=>n+o.amount,0),100);
  assert.equal(p.remainingCash,0);
});
test('rejects invalid weights', () => {
  assert.throws(()=>planPaperAllocation({cash:100,holdings:{},targets:{AAA:2}}));
});
test('does not borrow', () => {
  assert.equal(planPaperAllocation({cash:0,holdings:{AAA:100},targets:{AAA:0.5,BBB:0.5}}).orders.length,0);
});
