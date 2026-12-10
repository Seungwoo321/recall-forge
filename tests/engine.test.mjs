import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {norm,validateDeck,newSession,submit,advance,progress,validateState,questions,goal} from "../engine.mjs";
const deck=validateDeck(JSON.parse(readFileSync(new URL("../data/scope.json",import.meta.url),"utf8")));
const cfg={direction:"both",base:1,intensity:200,mode:"total",fold:false};
assert.equal(norm("  a  b "), "a b");
assert.equal(goal(cfg),2);
assert.throws(()=>validateDeck({...deck,concepts:[deck.concepts[0],deck.concepts[0]]}));
let s=newSession(deck,cfg,()=>0.5);
assert.equal(s.queue.length,26);
s=submit(deck,s,"wrong");assert.equal(s.correct,0);assert.throws(()=>submit(deck,s,"wrong"));s=advance(s);
let n=0;while(s.queue.length){const q=questions(deck,cfg).find(q=>q.key===s.queue[0]);s=advance(submit(deck,s,q.answers[0]));assert.ok(++n<100);}
assert.equal(progress(s).earned,52);assert.equal(s.attempts,53);
assert.deepEqual(validateState({version:1,decks:[deck],selected:deck.id,settings:cfg,session:s}).session,s);
let t=newSession(deck,{...cfg,mode:"streak"},()=>0.5);const k=t.queue[0];t=submit(deck,t,questions(deck,cfg).find(q=>q.key===k).answers[0]);assert.equal(t.counts[k],1);t=advance(t);while(t.queue[0]!==k)t=advance(submit(deck,t,"",true));t=submit(deck,t,"wrong");assert.equal(t.counts[k],0);
assert.throws(()=>validateState({version:1,decks:[deck],selected:deck.id,settings:cfg,session:{...s,queue:["fake"]}}));
console.log("Engine assertions passed");
