import {validateDeck} from "./engine.mjs";
import {enrichExampleDeck} from "./materials.mjs";

export const BUILTIN_DECKS=Object.freeze(["scope","event-loop"]);
export async function loadBuiltinDecks(fetcher=fetch){
  const results=await Promise.allSettled(BUILTIN_DECKS.map(async name=>{
    const response=await fetcher("./data/"+name+".json");
    if(!response.ok)throw Error("기본 학습 세트를 불러올 수 없습니다: "+name);
    return validateDeck(await response.json());
  }));
  return {decks:results.filter(r=>r.status==="fulfilled").map(r=>r.value),
    failed:results.filter(r=>r.status==="rejected").length};
}
export function mergeBuiltinDecks(state,builtins){
  let result=state,omitted=0;
  for(const deck of builtins){
    if(result.decks.some(d=>d.id===deck.id)){
      result=enrichExampleDeck(result,deck);
    }else if(result.decks.length<100){
      result={...result,decks:[...result.decks,deck]};
    }else omitted++;
  }
  return {state:result,omitted};
}
