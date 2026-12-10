import {shuffled} from "./engine.mjs";

export const FOCUS_INTERVALS=Object.freeze([5,10,15,20,30,45,60,90,120,180,300]);
export const DEFAULT_FOCUS_OPTIONS=Object.freeze({order:"sequential",loop:true,skipReviewed:false,auto:false,seconds:20});
const PREFERENCE_KEY="recall-forge:focus-preferences";

export function validateFocusOptions(value){
  if(!value||!["sequential","random"].includes(value.order)||typeof value.loop!=="boolean"||typeof value.skipReviewed!=="boolean"||typeof value.auto!=="boolean"||!FOCUS_INTERVALS.includes(value.seconds))throw Error("집중 보기 설정이 올바르지 않습니다.");
  return {order:value.order,loop:value.loop,skipReviewed:value.skipReviewed,auto:value.auto,seconds:value.seconds};
}
export function readFocusOptions(storage){
  try{return validateFocusOptions(JSON.parse((storage??globalThis.localStorage).getItem(PREFERENCE_KEY)))}catch{return {...DEFAULT_FOCUS_OPTIONS}}
}
export function writeFocusOptions(value,storage){
  try{(storage??globalThis.localStorage).setItem(PREFERENCE_KEY,JSON.stringify(validateFocusOptions(value)));return true}catch{return false}
}
export function eligibleFocusIds(deck,reviewed,options){
  const excluded=options.skipReviewed?new Set(reviewed):new Set();
  return deck.concepts.filter(c=>!excluded.has(c.id)).map(c=>c.id);
}
function makeOrder(ids,options,random,avoid=null){
  const order=options.order==="random"?shuffled(ids,random):[...ids];
  if(options.order==="random"&&order.length>1&&order[0]===avoid){
    [order[0],order[1]]=[order[1],order[0]];
  }
  return order;
}
export function beginFocus(deck,record,options,{resume=false,random=Math.random}={}){
  options=validateFocusOptions(options);
  const order=makeOrder(eligibleFocusIds(deck,record.reviewed,options),options,random);
  let index=0;
  if(resume&&order.includes(record.current)){
    const previous=order.indexOf(record.current);
    if(options.order==="random"){
      [order[0],order[previous]]=[order[previous],order[0]];
    }else index=previous;
  }
  return {deckId:deck.id,options,order,index,round:1,finished:!order.length,reason:order.length?null:"empty"};
}
export function focusCurrent(run){return run&&!run.finished?run.order[run.index]??null:null}
export function focusPreviousIndex(run,deck,reviewed){
  if(!run||run.finished)return -1;
  const allowed=new Set(eligibleFocusIds(deck,reviewed,run.options));
  for(let i=run.index-1;i>=0;i--)if(allowed.has(run.order[i]))return i;
  return -1;
}
export function moveFocus(run,deck,reviewed,direction,{random=Math.random}={}){
  if(run.deckId!==deck.id||run.finished)return run;
  const eligible=eligibleFocusIds(deck,reviewed,run.options),allowed=new Set(eligible);
  if(direction==="previous"){
    const i=focusPreviousIndex(run,deck,reviewed);
    return i>=0?{...run,index:i}:run;
  }
  if(direction!=="next")throw Error("잘못된 집중 보기 이동 방향");
  for(let i=run.index+1;i<run.order.length;i++){
    if(allowed.has(run.order[i]))return {...run,index:i};
  }
  if(!eligible.length)return {...run,finished:true,reason:"empty"};
  if(!run.options.loop)return {...run,finished:true,reason:"round"};
  return {...run,order:makeOrder(eligible,run.options,random,run.order[run.index]),index:0,round:run.round+1};
}

// One interval, measured against a monotonic deadline. Rendering never resets the clock.
export function createFocusClock({now=()=>performance.now(),schedule=(fn,ms)=>setInterval(fn,ms),cancel=handle=>clearInterval(handle),onChange=()=>{},onExpire=()=>{}}={}){
  let remaining=0,total=0,deadline=null,handle=null;
  function snapshot(){return {total,remaining:deadline===null?remaining:Math.max(0,deadline-now()),running:deadline!==null}}
  function clear(){if(handle!==null){cancel(handle);handle=null}}
  function tick(){
    if(deadline===null)return;
    if(now()>=deadline){
      deadline=null;remaining=0;clear();onChange(snapshot());onExpire();
    }else onChange(snapshot());
  }
  function pause(){
    if(deadline!==null){remaining=snapshot().remaining;deadline=null;clear()}
    onChange(snapshot());
  }
  function resume(){
    if(deadline!==null||total===0||remaining<=0)return false;
    deadline=now()+remaining;handle=schedule(tick,100);onChange(snapshot());return true;
  }
  function reset(ms,running=false){
    clear();deadline=null;total=Math.max(0,ms);remaining=total;
    if(running&&total>0)resume();else onChange(snapshot());
  }
  return {snapshot,pause,resume,reset,stop:()=>reset(0)};
}
