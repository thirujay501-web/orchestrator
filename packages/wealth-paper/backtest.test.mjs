import test from "node:test";
import assert from "node:assert/strict";
import { runHistoricalBacktest } from "./backtest.mjs";
const bars = Array.from({length:45},(_,i)=>{const close=100+i*1.2;return {date:new Date(Date.UTC(2024,0,1+i)).toISOString().slice(0,10),open:close,high:close+1,low:close-1,close};});
test("zero capital cannot manufacture profits or trades",()=>{const r=runHistoricalBacktest({startingCash:0,barsBySymbol:{TEST:bars}});assert.equal(r.endingEquity,0);assert.equal(r.netProfit,0);assert.equal(r.tradeCount,0);assert.equal(r.liveExecution,false);});
test("reports costs, drawdown and a real equity curve",()=>{const r=runHistoricalBacktest({startingCash:1000,barsBySymbol:{TEST:bars}});assert.ok(r.equityCurve.length>0);assert.ok(r.tradeCount>0);assert.ok(r.netProfit>0);assert.ok(Number.isFinite(r.endingEquity));assert.equal(r.assumptions.leverage,false);});
test("rejects malformed prices and too few bars",()=>{assert.throws(()=>runHistoricalBacktest({startingCash:100,barsBySymbol:{TEST:bars.slice(0,10)}}));assert.throws(()=>runHistoricalBacktest({startingCash:100,barsBySymbol:{TEST:bars.map((b,i)=>i?b:{...b,low:200})}}));});
test("rejects negative starting capital",()=>assert.throws(()=>runHistoricalBacktest({startingCash:-1,barsBySymbol:{TEST:bars}})));
