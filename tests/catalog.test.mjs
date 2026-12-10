import assert from "node:assert/strict";
import {test} from "node:test";
import {readFileSync} from "node:fs";
import {validateDeck,validateState,newSession,questions,submit} from "../engine.mjs";
import {loadBuiltinDecks,mergeBuiltinDecks} from "../catalog.mjs";
const read=name=>JSON.parse(readFileSync(new URL("../data/"+name+".json",import.meta.url),"utf8"));
const scope=validateDeck(read("scope")),event=validateDeck(read("event-loop"));
const settings={direction:"both",base:1,intensity:100,mode:"total",fold:false};
const session={...newSession(scope,settings,()=>0.5),draft:"기존 답안"};
const state={version:1,decks:[scope],selected:scope.id,settings,session,mode:"quiz",learning:[{deckId:scope.id,reviewed:[scope.concepts[0].id],current:scope.concepts[0].id}]};
test("event loop deck is valid, distinct aliases and definitions, and material types",()=>{
 assert.equal(event.concepts.length,28);
 assert.equal(event.concepts.flatMap(c=>c.materials).length,33);
 assert.deepEqual(new Set(event.concepts.flatMap(c=>c.materials.map(m=>m.type))),new Set(["diagram","code","table","text"]));
 validateDeck(event,true);
 const s=newSession(event,settings);
 assert.equal(s.queue.length,56);
 const q=questions(event,settings).find(q=>q.key===s.queue[0]);
 assert.equal(submit(event,s,q.answers[0]).correct,1);
});
test("catalog appends only missing IDs and preserves session, reviewed and selection",()=>{
 const merged=mergeBuiltinDecks(state,[scope,event]);
 assert.deepEqual(merged.state.decks.map(d=>d.id),[scope.id,event.id]);
 assert.deepEqual(merged.state.session,session);assert.deepEqual(merged.state.learning,state.learning);
 assert.equal(merged.state.selected,scope.id);assert.equal(merged.state.mode,"quiz");
 assert.deepEqual(validateState(merged.state),merged.state);
 assert.equal(mergeBuiltinDecks(merged.state,[scope,event]).state,merged.state);
 const custom={...event,title:"내가 만든 동일 ID 세트"};
 const existing={...state,decks:[scope,custom]};
 assert.equal(mergeBuiltinDecks(existing,[scope,event]).state,existing);
});
test("partial network errors preserve loaded decks; capacity respected",async()=>{
 const result=await loadBuiltinDecks(async url=>url.includes("event-loop")?{ok:false}:{ok:true,json:async()=>read("scope")});
 assert.equal(result.failed,1);assert.equal(result.decks[0].id,scope.id);
 const full={...state,decks:[scope,...Array.from({length:99},(_,i)=>({...scope,id:"custom-"+i}))]};
 assert.equal(mergeBuiltinDecks(full,[scope,event]).omitted,1);
 assert.equal(mergeBuiltinDecks(full,[scope,event]).state,full);
});
