import assert from "node:assert/strict";
import {test} from "node:test";
import {DEFAULT_FOCUS_OPTIONS as defaults,validateFocusOptions,beginFocus,focusCurrent,moveFocus,focusPreviousIndex,createFocusClock,eligibleFocusIds,readFocusOptions,writeFocusOptions} from "../focus-study.mjs";
const deck={id:"test",concepts:["a","b","c","d"].map(id=>({id}))};
const record={reviewed:[],current:"c"};
const start=(patch={},resume=false,reviewed=[])=>beginFocus(deck,{...record,reviewed},{...defaults,...patch},{resume,random:()=>0.5});
const move=(run,reviewed=[],direction="next")=>moveFocus(run,deck,reviewed,direction,{random:()=>0.5});
test("manual sequential loop returns to first and increments round; single pass stops",()=>{
 let run=start();
 assert.equal(focusCurrent(run),"a");
 for(const expected of ["b","c","d","a"]){run=move(run);assert.equal(focusCurrent(run),expected)}
 assert.equal(run.round,2);
 run=start({loop:false},true);assert.equal(focusCurrent(run),"c");
 run=move(run);assert.equal(focusCurrent(run),"d");
 run=move(run);assert.equal(run.finished,true);assert.equal(run.reason,"round");
 assert.equal(focusCurrent(run),null);
});
test("random order includes each eligible concept once, avoids immediate repeat at boundaries",()=>{
 for(let trial=0;trial<30;trial++){
  let run=beginFocus(deck,record,{...defaults,order:"random"});
  for(let round=1;round<=5;round++){
   const seen=[];
   for(let i=0;i<deck.concepts.length;i++){seen.push(focusCurrent(run));run=moveFocus(run,deck,[],"next")}
   assert.equal(new Set(seen).size,4);assert.equal(run.round,round+1);
   assert.notEqual(seen.at(-1),focusCurrent(run));
  }
 }
 const resumed=start({order:"random"},true);assert.equal(focusCurrent(resumed),"c");assert.equal(new Set(resumed.order).size,4);
});
test("skip reviewed applies to initial selection, next, previous and later rounds; empty ends",()=>{
 let run=start({skipReviewed:true},false,["b"]);
 assert.deepEqual(run.order,["a","c","d"]);
 assert.equal(focusCurrent(run),"a");
 run=move(run,["a","b"]);assert.equal(focusCurrent(run),"c");
 assert.equal(focusPreviousIndex(run,deck,["a","b"]),-1);
 run=move(run,["a","b","d"]);assert.equal(focusCurrent(run),"c");assert.equal(run.round,2);
 run=move(run,["a","b","c","d"]);assert.equal(run.finished,true);assert.equal(run.reason,"empty");
 assert.equal(start({skipReviewed:true},false,["a","b","c","d"]).finished,true);
 assert.deepEqual(eligibleFocusIds(deck,["a"],defaults),["a","b","c","d"]);
});
test("clock preserves remaining time, reset controls, and emits one expiry",()=>{
 let time=0,next=1,expired=0;const ticks=new Map();
 const clock=createFocusClock({now:()=>time,schedule:fn=>{const id=next++;ticks.set(id,fn);return id},cancel:id=>ticks.delete(id),onExpire:()=>expired++});
 const step=ms=>{time+=ms;for(const fn of [...ticks.values()])fn()};
 clock.reset(5000,true);assert.equal(ticks.size,1);step(1750);assert.equal(clock.snapshot().remaining,3250);
 clock.pause();step(10000);assert.equal(clock.snapshot().remaining,3250);assert.equal(expired,0);assert.equal(ticks.size,0);
 assert.ok(clock.resume());assert.equal(clock.resume(),false);step(3250);assert.equal(expired,1);assert.equal(ticks.size,0);step(10000);assert.equal(expired,1);
 clock.reset(20000,false);assert.equal(clock.snapshot().running,false);assert.equal(clock.snapshot().remaining,20000);
 clock.resume();clock.reset(5000,true);assert.equal(ticks.size,1);clock.stop();assert.equal(ticks.size,0);
});
test("preferences validation and storage failure",()=>{
 const map=new Map(),storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)};
 assert.deepEqual(readFocusOptions(storage),defaults);
 const options={...defaults,order:"random",seconds:300,auto:true};
 assert.ok(writeFocusOptions(options,storage));assert.deepEqual(readFocusOptions(storage),options);
 assert.throws(()=>validateFocusOptions({...defaults,seconds:0}));
 assert.equal(writeFocusOptions({...defaults,seconds:0},storage),false);
 assert.deepEqual(readFocusOptions({getItem(){throw Error("blocked")}}),defaults);
});
