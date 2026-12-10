import {validateMaterials} from "./materials-schema.mjs";

export function norm(x,fold=false){const s=x.normalize("NFC").trim().replace(/\s+/gu," ");return fold?s.toLowerCase():s}

export function validateDeck(x,fold=false){
 if(!x||typeof x!=="object"||x.schemaVersion!==1)throw Error("schemaVersion은 1이어야 합니다.");
 const id=(v,p)=>{if(typeof v!=="string"||!/^[A-Za-z0-9_-]{1,80}$/.test(v))throw Error(p+" : 영숫자, - 또는 _ 1~80자 필요");return v};
 const str=(v,p)=>{if(typeof v!=="string"||!v.trim()||v.length>4000)throw Error(p+" : 비어 있지 않은 문자열 1~4000자 필요");return v.trim()};
 const arr=(v,p)=>{if(v===undefined)return [];if(!Array.isArray(v)||v.length>50)throw Error(p+" : 최대 50개 문자열 배열 필요");return v.map((s,i)=>str(s,p+"["+i+"]"))};
 if(!Array.isArray(x.concepts)||x.concepts.length<1||x.concepts.length>1000)throw Error("concepts는 1~1000개 배열이어야 합니다.");
 const ids=new Set(),terms=new Map(),defs=new Map();
 const concepts=x.concepts.map((c,i)=>{
 const p="concepts["+i+"]";if(!c||typeof c!=="object")throw Error(p+" : 객체 필요");
 const item={id:id(c.id,p+".id"),term:str(c.term,p+".term"),definition:str(c.definition,p+".definition"),aliases:arr(c.aliases,p+".aliases"),acceptedDefinitions:arr(c.acceptedDefinitions,p+".acceptedDefinitions")};
 item.materials=validateMaterials(c.materials,p+".materials");
 if(ids.has(item.id))throw Error(p+" : 중복 id");ids.add(item.id);
 for(const [map,values,field] of [[terms,[item.term,...item.aliases],"용어"],[defs,[item.definition,...item.acceptedDefinitions],"설명"]]){
 for(const v of values){const k=norm(v,fold);if(map.has(k)&&map.get(k)!==item.id)throw Error(p+" : "+field+" 답안 중복 ("+map.get(k)+")");map.set(k,item.id)}
 }return item;
 });return {schemaVersion:1,id:id(x.id,"id"),title:str(x.title,"title"),concepts};
}

export function validateSettings(x){
 if(!x||!["both","term","definition"].includes(x.direction)||!Number.isInteger(x.base)||x.base<1||x.base>20||![100,150,200,300].includes(x.intensity)||!["total","streak"].includes(x.mode)||typeof x.fold!=="boolean")throw Error("학습 설정이 올바르지 않습니다.");
 return {direction:x.direction,base:x.base,intensity:x.intensity,mode:x.mode,fold:x.fold};
}

export function questions(deck,settings){const ds=settings.direction==="both"?["term","definition"]:[settings.direction];return deck.concepts.flatMap(c=>ds.map(d=>({key:c.id+":"+d,id:c.id,direction:d,prompt:d==="term"?c.definition:c.term,answers:d==="term"?[c.term,...c.aliases]:[c.definition,...c.acceptedDefinitions]})))}

export function goal(settings){return Math.ceil(settings.base*settings.intensity/100)}

export function shuffled(xs,rand=Math.random){const a=[...xs];for(let i=a.length-1;i>0;i--){const j=Math.floor(rand()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}

export function newSession(deck,settings,rand=Math.random){settings=validateSettings(settings);deck=validateDeck(deck,settings.fold);const qs=questions(deck,settings);return {deckId:deck.id,settings,counts:Object.fromEntries(qs.map(q=>[q.key,0])),queue:shuffled(qs.map(q=>q.key),rand),attempts:0,correct:0,feedback:null,draft:""}}

export function submit(deck,s,input,reveal=false){
 if(s.feedback||!s.queue.length)throw Error("이미 제출했거나 종료된 문제입니다.");
 if(typeof input!=="string"||(!reveal&&!input.trim())||input.length>8000)throw Error("답안을 입력해 주세요 (최대 8000자).");
 const q=questions(deck,s.settings).find(q=>q.key===s.queue[0]);if(!q)throw Error("잘못된 문제");
 const ok=!reveal&&q.answers.some(a=>norm(a,s.settings.fold)===norm(input,s.settings.fold));
 const counts={...s.counts,[q.key]:ok?Math.min(goal(s.settings),s.counts[q.key]+1):s.settings.mode==="streak"?0:s.counts[q.key]};
 return {...s,counts,attempts:s.attempts+1,correct:s.correct+Number(ok),draft:input,feedback:{ok,input,reveal}};
}

export function advance(s){if(!s.feedback)return s;const [key,...queue]=s.queue;if(s.counts[key]<goal(s.settings))queue.push(key);return {...s,queue,feedback:null,draft:""}}

export function progress(s){const g=goal(s.settings),a=Object.values(s.counts);return {earned:a.reduce((n,v)=>n+v,0),target:g*a.length,mastered:a.filter(v=>v===g).length,total:a.length,accuracy:s.attempts?Math.round(s.correct/s.attempts*100):0}}

export function validateState(x){
 if(!x||x.version!==1||!Array.isArray(x.decks)||x.decks.length<1||x.decks.length>100)throw Error("지원하지 않는 백업 형식입니다.");
 const decks=x.decks.map(d=>validateDeck(d)),ids=new Set(decks.map(d=>d.id));if(ids.size!==decks.length||!ids.has(x.selected))throw Error("세트 ID 오류");
 const settings=validateSettings(x.settings);let session=null;
 if(x.session!==null){
 const s=x.session,d=decks.find(d=>d.id===s?.deckId);if(!d)throw Error("세션의 세트가 없습니다.");
 const cfg=validateSettings(s.settings);validateDeck(d,cfg.fold);const qs=questions(d,cfg),keys=qs.map(q=>q.key),g=goal(cfg);
 if(!s.counts||Object.keys(s.counts).length!==keys.length||keys.some(k=>!Number.isInteger(s.counts[k])||s.counts[k]<0||s.counts[k]>g))throw Error("세션 정답 횟수 오류");
 if(!Array.isArray(s.queue)||new Set(s.queue).size!==s.queue.length||s.queue.some(k=>!keys.includes(k))||keys.some(k=>s.counts[k]<g&&!s.queue.includes(k))||s.queue.some((k,i)=>s.counts[k]>=g&&!(i===0&&s.feedback)))throw Error("세션 출제 순서 오류");
 if(!Number.isSafeInteger(s.attempts)||!Number.isSafeInteger(s.correct)||s.correct<0||s.attempts<s.correct||s.correct<Object.values(s.counts).reduce((a,b)=>a+b,0)||typeof s.draft!=="string"||s.draft.length>8000)throw Error("세션 기록 오류");
 let f=null;if(s.feedback!==null){f=s.feedback;if(!s.queue.length||typeof f?.ok!=="boolean"||typeof f.reveal!=="boolean"||typeof f.input!=="string"||f.input.length>8000||s.attempts<1)throw Error("채점 기록 오류");const q=qs.find(q=>q.key===s.queue[0]);if(f.ok!==(!f.reveal&&q.answers.some(a=>norm(a,cfg.fold)===norm(f.input,cfg.fold))))throw Error("채점 기록 불일치");f={ok:f.ok,reveal:f.reveal,input:f.input}}
 session={deckId:d.id,settings:cfg,counts:Object.fromEntries(keys.map(k=>[k,s.counts[k]])),queue:[...s.queue],attempts:s.attempts,correct:s.correct,feedback:f,draft:s.draft};
 }
 const mode=x.mode===undefined?(session?.queue.length&&session.deckId===x.selected?"quiz":"learn"):x.mode;
 if(!["learn","quiz"].includes(mode))throw Error("학습 모드 오류");
 const learning=x.learning===undefined?[]:x.learning;
 if(!Array.isArray(learning)||learning.length>decks.length)throw Error("개념 학습 기록 오류");
 const seenDecks=new Set();
 const records=learning.map(record=>{
  const deck=decks.find(d=>d.id===record?.deckId);
  if(!deck||seenDecks.has(deck.id))throw Error("개념 학습 세트 오류");
  seenDecks.add(deck.id);
  const ids=new Set(deck.concepts.map(c=>c.id));
  if(!Array.isArray(record.reviewed)||record.reviewed.length>ids.size||new Set(record.reviewed).size!==record.reviewed.length||record.reviewed.some(id=>!ids.has(id)))throw Error("확인한 개념 ID 오류");
  if(record.current!==null&&!ids.has(record.current))throw Error("집중 보기 개념 ID 오류");
  return {deckId:deck.id,reviewed:[...record.reviewed],current:record.current};
 });
 return {version:1,decks,selected:x.selected,settings,session,mode,learning:records};
}
