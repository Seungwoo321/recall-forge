import {validateDeck,validateSettings,validateState,questions,goal,newSession,submit,advance,progress} from "./engine.mjs";
import {learningFor,updateLearning,toggleReviewed,filterConcepts} from "./study.mjs";
import {makePrompt,makeExampleDeck,MATERIAL_TYPES,DEFAULT_MATERIAL_TYPES} from "./prompt.mjs";
import {renderMaterials} from "./materials.mjs";
import {loadBuiltinDecks,mergeBuiltinDecks} from "./catalog.mjs";
import {FOCUS_INTERVALS,readFocusOptions,writeFocusOptions,eligibleFocusIds,beginFocus,focusCurrent,focusPreviousIndex,moveFocus,createFocusClock} from "./focus-study.mjs";
import {initTheme} from "./theme.mjs";
import {focusControl,syncFocus,initFocus} from "./focus.mjs";

const root=document.querySelector("#app"), status=document.querySelector("#storage-status");
const KEY="recall-forge:v1";
const defaults={direction:"both",base:1,intensity:100,mode:"total",fold:false};
let state,view="learn",pending=null,error="",notice="",warning="",uploadSerial=0;
let learnQuery="",learnFilter="all",learnLayout="list",quizSetup=false;
let focusOptions=readFocusOptions(),focusRun=null,focusPreferenceWarning="";
const focusClock=createFocusClock({onChange:renderFocusTimer,onExpire:()=>navigateFocus("next",true)});
let promptConfig={topic:"",count:20,level:"실무·심화",includeMaterials:true,materialTypes:[...DEFAULT_MATERIAL_TYPES]};

function node(tag,props={},...children){
  const el=document.createElement(tag);
  for(const [key,value] of Object.entries(props)){
    if(key==="class")el.className=value;
    else if(key.startsWith("on"))el.addEventListener(key.slice(2),value);
    else if(["disabled","checked","readOnly","value"].includes(key))el[key]=value;
    else el.setAttribute(key,String(value));
  }
  for(const child of children.flat(Infinity))if(child!==null&&child!==undefined)el.append(child instanceof Node?child:document.createTextNode(String(child)));
  return el;
}
const div=(cls,...cs)=>node("div",{class:cls},...cs);
const p=(s,cls="")=>node("p",{class:cls},s);
const button=(label,fn,cls="",attrs={})=>node("button",{type:"button",class:cls,onclick:fn,...attrs},label);
const selected=()=>state.decks.find(d=>d.id===state.selected);
const active=()=>state.decks.find(d=>d.id===state.session?.deckId);
const dirName=d=>d==="term"?"설명 → 개념":"개념 → 설명";

function storageMessage(message,problem=false){
  status.textContent=message;
  document.querySelector("#focus-storage").textContent=problem?message:"";
}
function save(nextState=state){
  try{localStorage.setItem(KEY,JSON.stringify(nextState));storageMessage(warning||"이 브라우저에 저장됨",Boolean(warning));return true}
  catch{storageMessage("저장에 실패했습니다. 브라우저 저장 용량을 확인하거나 백업을 다운로드하세요.",true);return false}
}
function resetTransient(){error="";notice="";pending=null;uploadSerial++;focusClock.pause();syncFocus(false)}
function selectDeck(id){
  state.selected=id;view=state.mode;quizSetup=false;learnQuery="";learnFilter="all";focusRun=null;focusClock.stop();resetTransient();save();render();
}
function setMode(mode){state.mode=mode;view=mode;quizSetup=false;resetTransient();save();render()}
function goWorkspace(){view=state.mode;quizSetup=false;resetTransient();render()}
function goData(){
  view="data";resetTransient();
  if(!promptConfig.topic)promptConfig={...promptConfig,topic:selected().title.slice(0,200)};
  render();
}
document.querySelector("#home").addEventListener("click",goWorkspace);
document.querySelector("#data").addEventListener("click",goData);

function download(name,value,type="application/json"){
  const url=URL.createObjectURL(new Blob([typeof value==="string"?value:JSON.stringify(value,null,2)],{type:type+";charset=utf-8"}));
  const a=node("a",{href:url,download:name});document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function field(label,id,control,help){return div("field",node("label",{for:id},label),control,help?p(help,"muted"):null)}
function selectControl(id,options,value,change){
  const el=node("select",{id,onchange:e=>change(e.target.value)},options.map(([v,t])=>node("option",{value:v},t)));
  el.value=String(value);return el;
}
function selectField(label,key,options){
  const id="setting-"+key;
  return field(label,id,selectControl(id,options,state.settings[key],value=>{
    state.settings={...state.settings,[key]:typeof state.settings[key]==="number"?Number(value):value};save();render();
  }));
}
function render(){
  const prior=document.activeElement,focusId=prior?.id;
  const selection=prior instanceof HTMLInputElement||prior instanceof HTMLTextAreaElement?[prior.selectionStart,prior.selectionEnd]:null;
  root.replaceChildren();root.setAttribute("aria-busy","false");
  document.querySelector("#home").setAttribute("aria-current",view==="data"?"false":"page");
  document.querySelector("#data").setAttribute("aria-current",view==="data"?"page":"false");
  const d=selected();
  const sidebar=node("aside",{class:"sidebar","aria-label":"학습 세트 목록"},
    div("side-title",node("h2",{},"내 학습 세트"),node("span",{},state.decks.length+"개")),
    div("deck-list",state.decks.map(deck=>button([deck.title,node("small",{},deck.concepts.length+"개 개념 · "+learningFor(state,deck.id).reviewed.length+"개 확인")],()=>selectDeck(deck.id),"deck",{"aria-pressed":deck.id===d.id,id:"deck-"+deck.id}))),
    div("sidebar-footer",button("+ 세트 가져오기",goData,"secondary"),button("AI 데이터 만들기",()=>{goData();document.querySelector("#prompt-topic")?.focus()},"quiet")));
  const content=node("section",{class:view==="quiz"?"content quiz-content":"content","aria-label":view==="data"?"데이터 관리":"선택한 학습 세트"});
  root.append(div("workspace",sidebar,content));
  if(view==="data")renderData(content);
  else{
    content.append(p("학습 세트 / "+d.title,"breadcrumb"),div("page-head",div("",node("h1",{},d.title),p(d.concepts.length+"개 개념","muted")),button("JSON 다운로드",()=>download(d.id+".json",d),"secondary")));
    content.append(node("nav",{class:"mode-tabs","aria-label":"학습 방식"},
      button("개념 학습",()=>setMode("learn"),"mode-tab",{"aria-pressed":view==="learn",id:"mode-learn"}),
      button("퀴즈",()=>setMode("quiz"),"mode-tab",{"aria-pressed":view==="quiz",id:"mode-quiz"})));
    if(error)content.append(div("notice error",node("p",{role:"alert"},error)));
    if(notice)content.append(node("p",{role:"status",class:"muted"},notice));
    if(view==="learn")renderLearning(content);else renderQuiz(content);
  }
  syncFocus((view==="learn"&&learnLayout==="focus"&&focusRun&&!focusRun.finished)||(view==="quiz"&&!quizSetup&&state.session?.deckId===d.id&&state.session.queue.length>0));
  syncFocusTimerDock(view==="learn"&&learnLayout==="focus"&&focusRun?.deckId===d.id&&!focusRun.finished&&focusRun.options.auto);
  const next=focusId&&document.getElementById(focusId);
  if(next&&!next.disabled&&next!==prior){
    next.focus({preventScroll:true});
    if(selection&&selection[0]!==null&&typeof next.setSelectionRange==="function")try{next.setSelectionRange(...selection)}catch{}
  }
}
function accepted(c){
  return [
    c.aliases.length?div("aliases","허용 용어: "+c.aliases.join(" · ")):null,
    c.acceptedDefinitions.length?div("aliases","허용 설명: "+c.acceptedDefinitions.join(" / ")):null
  ];
}
function reviewButton(d,c,record){
  const reviewed=record.reviewed.includes(c.id);
  return button(reviewed?"확인함":"확인",()=>{state=toggleReviewed(state,d.id,c.id);save();render()},"secondary review-button",{"aria-pressed":reviewed,"aria-label":c.term+(reviewed?" 확인 취소":" 확인"),id:"review-"+c.id});
}
function updateFocusOption(patch){
  focusOptions={...focusOptions,...patch};
  focusPreferenceWarning=writeFocusOptions(focusOptions)?"":"설정을 이 브라우저에 저장하지 못했습니다.";
  render();
}
function showFocusSetup(){
  focusClock.stop();focusRun=null;learnLayout="focus";syncFocus(false);render();
}
function startFocus(resume=false){
  error="";notice="";
  const d=selected(),record=learningFor(state,d.id);
  focusRun=beginFocus(d,record,focusOptions,{resume});
  persistFocusPosition();resetFocusClock(focusRun.options.auto);render();scrollFocusStart();
  document.querySelector("#focus-card-heading")?.focus({preventScroll:true});
}
function scrollFocusStart(){
  const toolbar=document.querySelector(".focus-toolbar");
  if(!toolbar)return;
  const viewport=document.body.classList.contains("focus-timer-active")?root.getBoundingClientRect():{top:0,bottom:window.innerHeight};
  const bounds=toolbar.getBoundingClientRect();
  if(bounds.top<viewport.top||bounds.bottom>viewport.bottom)toolbar.scrollIntoView({block:"start",behavior:"instant"});
}
function persistFocusPosition(){
  const current=focusCurrent(focusRun);
  if(current!==null){state=updateLearning(state,focusRun.deckId,{current});save()}
}
function resetFocusClock(running){
  if(!focusRun||focusRun.finished||!focusRun.options.auto)focusClock.stop();
  else focusClock.reset(focusRun.options.seconds*1000,running&&!document.hidden);
}
function navigateFocus(direction,automatic=false){
  if(view!=="learn"||learnLayout!=="focus"||!focusRun||focusRun.finished)return;
  if(automatic&&document.hidden){focusClock.pause();return}
  const d=selected(),record=learningFor(state,d.id);
  const running=automatic||focusClock.snapshot().running;
  const next=moveFocus(focusRun,d,record.reviewed,direction);
  if(next===focusRun)return;
  focusRun=next;persistFocusPosition();resetFocusClock(running);render();scrollFocusStart();
  if(focusRun.finished)document.querySelector("#focus-end-heading")?.focus({preventScroll:true});
  else if(!automatic)document.querySelector("#focus-card-heading")?.focus({preventScroll:true});
}
function restartFocus(){
  const d=selected(),record=learningFor(state,d.id);
  const running=focusRun.finished?focusRun.options.auto:focusClock.snapshot().running;
  focusRun=beginFocus(d,record,focusRun.options);
  persistFocusPosition();resetFocusClock(running);render();scrollFocusStart();
  document.querySelector("#focus-card-heading")?.focus({preventScroll:true});
}
function renderFocusTimer(snapshot){
  const value=document.querySelector("#focus-timer-value"),bar=document.querySelector("#focus-timer-progress"),toggle=document.querySelector("#focus-timer-toggle");
  if(!value||!bar||!toggle)return;
  const remaining=Math.ceil(snapshot.remaining/1000);
  const formatted=Math.floor(remaining/60)+":"+String(remaining%60).padStart(2,"0");
  if(value.textContent!==formatted)value.textContent=formatted;
  bar.max=snapshot.total||1;bar.value=snapshot.remaining;
  const running=String(snapshot.running),action=snapshot.running?"자동 넘김 일시정지":"자동 넘김 재개";
  if(toggle.dataset.running!==running){toggle.dataset.running=running;toggle.setAttribute("aria-label",action);toggle.title=action;}
  toggle.disabled=snapshot.total===0;
  const label=document.querySelector("#focus-timer-status");
  if(label){const text=snapshot.running?"자동 넘김 중":"일시정지";if(label.textContent!==text)label.textContent=text;}
}
function toggleFocusTimer(){
  if(focusClock.snapshot().running)focusClock.pause();
  else if(!document.hidden&&!focusClock.resume())resetFocusClock(true);
}
function focusTimer(){
  return div("focus-timer-pill",
    div("focus-timer-readout",
      node("span",{id:"focus-timer-status",class:"visually-hidden",role:"status"},""),
      node("strong",{id:"focus-timer-value",role:"timer","aria-label":"자동 넘김 남은 시간"},""),
      node("progress",{id:"focus-timer-progress",max:1,value:0,"aria-label":"자동 넘김 남은 시간 진행률"})),
    button("",toggleFocusTimer,"focus-timer-toggle",{id:"focus-timer-toggle","aria-label":"자동 넘김 일시정지"}));
}
function syncFocusTimerDock(active){
  const dock=document.querySelector("#focus-timer-dock");
  document.body.classList.toggle("focus-timer-active",Boolean(active));
  dock.hidden=!active;
  if(!active){
    if(dock.childElementCount)dock.replaceChildren();
    return;
  }
  if(!dock.childElementCount)dock.append(focusTimer());
  renderFocusTimer(focusClock.snapshot());
}
function renderFocusSetup(content,d,record){
  const ids=eligibleFocusIds(d,record.reviewed,focusOptions);
  const current=ids.includes(record.current)?d.concepts.find(c=>c.id===record.current):null;
  const option=(label,key,options,decode=v=>v)=>field(label,"focus-"+key,selectControl("focus-"+key,options,String(focusOptions[key]),v=>updateFocusOption({[key]:decode(v)})));
  const duration=selectControl("focus-seconds",FOCUS_INTERVALS.map(seconds=>[seconds,seconds>=60&&seconds%60===0?seconds/60+"분":seconds+"초"]),focusOptions.seconds,v=>updateFocusOption({seconds:Number(v)}));
  duration.disabled=!focusOptions.auto;
  content.append(div("focus-config stack",
    div("subhead",node("h2",{},"집중 보기 설정"),p("읽는 순서와 반복 방식, 자동 넘김을 선택하세요. 확인 기록은 퀴즈와 별개입니다.","muted")),
    div("settings-grid",
      option("순서","order",[["sequential","순차"],["random","랜덤 (매 회차 섞기)"]]),
      option("순회","loop",[["true","반복 순회"],["false","한 바퀴만"]],v=>v==="true"),
      option("확인한 개념","skipReviewed",[["false","포함"],["true","건너뛰기"]],v=>v==="true"),
      option("넘김","auto",[["false","수동 넘김"],["true","자동 넘김"]],v=>v==="true"),
      field("개념별 자동 넘김 간격","focus-seconds",duration,"타이머는 자동 넘김에서만 사용합니다.")),
    div("target",div("",node("strong",{},ids.length+"개"),p("읽을 개념","muted")),p(record.reviewed.length+"개 확인 / "+d.concepts.length+"개 전체","muted")),
    ids.length===0?div("notice",p("읽을 미확인 개념이 없습니다. 확인한 개념을 포함하면 다시 읽을 수 있습니다.")):null,
    focusPreferenceWarning?p(focusPreferenceWarning,"muted"):null,
    div("row",button("처음부터 시작",()=>startFocus(false),"",{id:"focus-start",disabled:ids.length===0}),
      current?button("이어서 보기",()=>startFocus(true),"secondary",{id:"focus-resume"}):null),
    current?p("마지막 위치: "+current.term,"small"):null
  ));
}
function renderFocusRun(content,d,record){
  const run=focusRun,c=d.concepts.find(concept=>concept.id===focusCurrent(run));
  content.append(div("row between focus-toolbar",node("span",{class:"small"},d.title+" · 집중 보기"),
    div("row",button("설정 변경",showFocusSetup,"secondary",{id:"focus-settings"}),!run.finished?focusControl():null)));
  if(run.finished||!c){
    content.append(div("section detail focus-ended",
      node("h2",{id:"focus-end-heading",tabindex:"-1"},run.reason==="empty"?"읽을 개념이 없습니다.":"이번 순회를 마쳤습니다."),
      p(run.reason==="empty"?"모든 대상이 확인되었거나 읽을 개념이 없습니다. 설정에서 확인한 개념을 포함할 수 있습니다.":"처음부터 다시 읽거나 순회 방식을 변경하세요.","muted"),
      div("row",button("처음부터",restartFocus,"",{id:"focus-restart",disabled:eligibleFocusIds(d,record.reviewed,run.options).length===0}))));
    return;
  }
  const mode=run.options.order==="random"?"랜덤":"순차";
  content.append(div("section detail focus-card",
    div("row between focus-card-meta",div("",p(run.round+"회차 · "+(run.index+1)+" / "+run.order.length+"개념","focus-position"),p(mode+" · "+(run.options.loop?"반복":"한 바퀴")+" · "+(run.options.skipReviewed?"확인한 개념 제외":"확인한 개념 포함"),"small")),reviewButton(d,c,record)),
    div("focus-action-bar",
      div("row between focus-navigation",
        button("처음부터",restartFocus,"secondary",{id:"focus-restart"}),
        div("row",button("이전 개념",()=>navigateFocus("previous"),"secondary",{disabled:focusPreviousIndex(run,d,record.reviewed)<0,id:"prev-concept"}),
          button("다음 개념",()=>navigateFocus("next"),"",{id:"next-concept"})))),
    node("h2",{id:"focus-card-heading",tabindex:"-1"},c.term),
    p(c.definition,"definition"),accepted(c),renderMaterials(c)));
}
function renderLearning(content){
  const d=selected(),record=learningFor(state,d.id),list=filterConcepts(d,record,learnQuery,learnFilter);
  const switcher=div("switch",button("전체 보기",()=>{learnLayout="list";focusClock.pause();render()},"",{"aria-pressed":learnLayout==="list",id:"layout-list"}),button("집중 보기",()=>{if(learnLayout!=="focus"){learnLayout="focus";render()}},"",{"aria-pressed":learnLayout==="focus",id:"layout-focus"}));
  const summary=div("learn-summary",node("span",{class:"count"},record.reviewed.length+" / "+d.concepts.length+"개 확인"),node("progress",{value:record.reviewed.length,max:d.concepts.length,"aria-label":"개념 확인 진행률"}),p("퀴즈 정답 횟수와 별개","small"));
  if(learnLayout==="focus"){
    content.append(div("stack learn-chrome",summary,div("row between",p("선택한 세트 전체를 대상으로 읽습니다.","small"),switcher)));
    if(focusRun?.deckId===d.id)renderFocusRun(content,d,record);else renderFocusSetup(content,d,record);
    return;
  }
  const controls=div("controls",div("search",field("개념 검색","concept-search",node("input",{id:"concept-search",type:"search",placeholder:"용어 또는 설명",value:learnQuery,oninput:e=>{learnQuery=e.target.value;if(!e.isComposing)render()},oncompositionend:e=>{learnQuery=e.target.value;render()}}))),field("확인 상태","concept-filter",selectControl("concept-filter",[["all","전체"],["unread","미확인"],["reviewed","확인함"]],learnFilter,v=>{learnFilter=v;render()})),switcher);
  content.append(div("stack learn-chrome",summary,controls,p(list.length+"개 개념","small")));
  if(!list.length){content.append(div("empty","조건에 맞는 개념이 없습니다."));return}
  content.append(node("ul",{class:"concept-list","aria-label":"개념 및 정의"},list.map(c=>node("li",{class:"concept-row"},div("",node("span",{class:"term"},c.term)),div("definition-col",p(c.definition,"definition"),accepted(c),renderMaterials(c,{collapsed:true})),reviewButton(d,c,record)))));
}
function fileField(label,id,kind){return field(label,id,node("input",{id,type:"file",accept:".json,application/json",class:"file",onchange:e=>readUpload(e,kind)}))}
async function readUpload(e,kind){
  const f=e.target.files?.[0];if(!f)return;
  const request=++uploadSerial;pending=null;error="";notice="";
  try{
    if(f.size>(kind==="deck"?2:10)*1024*1024)throw Error(kind==="deck"?"학습 세트는 2 MiB 이하여야 합니다.":"백업은 10 MiB 이하여야 합니다.");
    const data=JSON.parse(await f.text()),value=kind==="deck"?validateDeck(data):validateState(data);
    if(request!==uploadSerial||view!=="data")return;
    if(kind==="deck"&&state.decks.some(d=>d.id===value.id))throw Error("이미 존재하는 세트 ID입니다. 새 ID를 지정해 가져오세요.");
    pending={kind,value,name:f.name};
  }catch(err){if(request!==uploadSerial||view!=="data")return;error=err instanceof SyntaxError?"올바른 JSON 형식이 아닙니다.":err.message}
  render();
}
function applyImport(){
  if(!pending)return;const {kind,value}=pending;
  try{
    let candidate;
    if(kind==="deck"){
      if(state.decks.length>=100)throw Error("최대 100개 세트를 보관할 수 있습니다.");
      if(state.decks.some(d=>d.id===value.id))throw Error("이미 존재하는 세트 ID입니다.");
      candidate={...state,decks:[...state.decks,value],selected:value.id};
    }else{
      if(!confirm("현재 학습 세트와 기록을 백업 파일의 내용으로 교체할까요?"))return;
      candidate=value;
    }
    if(!save(candidate))throw Error("저장 공간이 부족하거나 저장이 차단되어 가져오기를 완료하지 못했습니다. 기존 데이터는 유지됩니다.");
    state=candidate;focusRun=null;focusClock.stop();
    view=state.mode;learnQuery="";learnFilter="all";quizSetup=false;resetTransient();warning="";
    notice=kind==="deck"?"세트를 가져왔습니다. 개념 학습 또는 퀴즈를 선택하세요.":"백업을 복원했습니다.";
    save();render();
  }catch(err){error=err.message;render()}
}
function renderData(content){
  const preview=pending?div("notice",node("h3",{},"검증 통과 · "+pending.name),p(pending.kind==="deck"?pending.value.title+" · "+pending.value.concepts.length+"개 개념":pending.value.decks.length+"개 세트 · 백업 복원"),div("row",button("가져오기 확정",applyImport),button("취소",()=>{pending=null;render()},"secondary"))):null;
  const upload=div("data-section",div("subhead",node("h2",{},"학습 세트 가져오기"),p("JSON 파일의 형식과 중복을 검사한 후 세트를 추가합니다.","muted")),fileField("학습 세트 JSON","deck-file","deck"),div("row",button("텍스트 전용 예제",()=>download("recall-forge-basic.json",makeExampleDeck()),"secondary"),button("참고 자료 포함 예제",()=>download("recall-forge-materials.json",makeExampleDeck(MATERIAL_TYPES.map(item=>item.type))),"secondary")),p("두 예제 모두 schemaVersion 1 규격입니다. 자료 포함 예제에는 지원하는 다섯 가지 자료 유형이 있습니다.","muted"),preview);
  const output=node("textarea",{id:"prompt-output",class:"prompt-text",readOnly:true,"aria-label":"생성된 AI 프롬프트"});
  const promptStatus=node("p",{id:"prompt-status",class:"small",role:"status"});
  const copy=button("프롬프트 복사",async()=>{
    try{await navigator.clipboard.writeText(output.value);promptStatus.textContent="프롬프트를 복사했습니다."}
    catch{output.focus();output.select();promptStatus.textContent="자동 복사가 제한되었습니다. 선택한 내용을 직접 복사하세요."}
  },"",{id:"copy-prompt"});
  const savePrompt=button("TXT 다운로드",()=>download("recall-forge-prompt.txt",output.value,"text/plain"),"secondary",{id:"download-prompt"});
  function refreshPrompt(){
    try{output.value=makePrompt(promptConfig.topic,promptConfig.count,promptConfig.level,{includeMaterials:promptConfig.includeMaterials,materialTypes:promptConfig.materialTypes});copy.disabled=false;savePrompt.disabled=false;promptStatus.textContent=""}
    catch(err){output.value="";copy.disabled=true;savePrompt.disabled=true;promptStatus.textContent=err.message}
  }
  const typeInputs=MATERIAL_TYPES.map(item=>node("label",{class:"material-option"},
    node("input",{id:"prompt-material-"+item.type,type:"checkbox",checked:promptConfig.materialTypes.includes(item.type),onchange:e=>{
      const next=new Set(promptConfig.materialTypes);
      if(e.target.checked)next.add(item.type);else next.delete(item.type);
      promptConfig.materialTypes=MATERIAL_TYPES.filter(type=>next.has(type.type)).map(type=>type.type);
      refreshPrompt();
    }}),div("",node("span",{},item.label),node("small",{},item.description))));
  const types=node("fieldset",{class:"material-types",id:"prompt-material-types",disabled:!promptConfig.includeMaterials},
    node("legend",{},"포함할 자료 유형"),div("material-type-grid",typeInputs));
  const materialsOptions=div("prompt-material-options",
    node("label",{class:"check material-master"},node("input",{id:"prompt-materials",type:"checkbox",checked:promptConfig.includeMaterials,onchange:e=>{
      promptConfig.includeMaterials=e.target.checked;types.disabled=!e.target.checked;refreshPrompt();
    }}),"참고 자료 포함"),
    p("선택한 유형만 AI에 생성하도록 요청합니다. 필요한 경우에만 자료를 추가하며 기존 학습 세트와 채점은 변경하지 않습니다.","muted"),types,p("이미지는 실제로 확인된 URL이나 유효한 내장 이미지가 있을 때만 생성하도록 요청합니다.","small"));
  const maker=div("data-section",div("subhead",node("h2",{},"AI로 학습 데이터 만들기"),p("프롬프트를 복사하여 원하는 AI에 입력하고 결과 JSON 파일을 가져오세요. 이 앱에서 AI를 직접 호출하지 않습니다.","muted")),
    field("학습 주제","prompt-topic",node("input",{id:"prompt-topic",maxlength:200,placeholder:"예: JavaScript 스코프와 클로저",value:promptConfig.topic,oninput:e=>{promptConfig.topic=e.target.value;refreshPrompt()}})),
    div("settings-grid",field("개념 수","prompt-count",node("input",{id:"prompt-count",type:"number",min:1,max:1000,step:1,value:promptConfig.count,oninput:e=>{promptConfig.count=Number(e.target.value);refreshPrompt()}})),field("학습 수준","prompt-level",selectControl("prompt-level",[["입문","입문"],["중급","중급"],["실무·심화","실무·심화"]],promptConfig.level,v=>{promptConfig.level=v;refreshPrompt()}))),
    materialsOptions,field("생성된 프롬프트","prompt-output",output),div("row",copy,savePrompt),promptStatus,p("AI가 생성한 정의의 사실 정확성은 직접 검토해 주세요. 파일 검증은 데이터 규격을 검사하며 정의의 진위를 판별하지 않습니다.","muted"));
  const backup=div("data-section",div("subhead",node("h2",{},"백업 및 복원"),p("학습 세트, 개념 확인 기록, 퀴즈 설정 및 현재 세션을 함께 저장합니다.","muted")),div("row",button("전체 백업 다운로드",()=>download("recall-forge-backup.json",state),"secondary")),fileField("백업 JSON 복원","backup-file","backup"));
  content.append(div("page-head",div("",node("h1",{},"데이터 관리"),p("학습 자료를 만들고 가져오거나 백업합니다.","muted"))),div("data-grid",error?div("notice error",node("p",{role:"alert"},error)):null,upload,maker,backup));refreshPrompt();
}
function start(){
  try{
    validateSettings(state.settings);validateDeck(selected(),state.settings.fold);
    if(state.session&&!confirm(state.session.queue.length?"현재 진행 중인 퀴즈를 종료하고 새 퀴즈를 시작할까요?":"현재 완료 기록을 새 퀴즈로 교체할까요?"))return;
    state.session=newSession(selected(),state.settings);state.mode="quiz";view="quiz";quizSetup=false;error="";save();render();document.querySelector("#answer")?.focus();
  }catch(err){error=err.message;render()}
}
function renderQuiz(content){
  const d=selected(),s=state.session;
  if(s?.deckId===d.id&&!quizSetup){renderSession(content);return}
  const cfg=state.settings,n=d.concepts.length*(cfg.direction==="both"?2:1);
  const other=s&&s.deckId!==d.id?div("notice",div("row between",div("fill",node("h3",{},active().title),p(s.queue.length?"다른 세트에 진행 중인 퀴즈가 있습니다.":"다른 세트의 완료 결과가 있습니다.","muted")),button(s.queue.length?"이어서 퀴즈":"결과 보기",()=>{state.mode="quiz";selectDeck(s.deckId)},"secondary"))):null;
  content.append(div("quiz-config stack",other,div("subhead",node("h2",{},"퀴즈 설정"),p("개념을 먼저 확인하지 않아도 퀴즈를 바로 시작할 수 있습니다.","muted")),
    div("settings-grid",selectField("출제 방향","direction",[["both","양방향"],["term","설명 → 개념"],["definition","개념 → 설명"]]),selectField("기본 정답 횟수","base",Array.from({length:20},(_,i)=>[i+1,(i+1)+"회"])),selectField("반복 강도","intensity",[[100,"100%"],[150,"150%"],[200,"200%"],[300,"300%"]]),selectField("통과 기준","mode",[["total","누적 정답"],["streak","연속 정답 (오답 시 해당 방향 초기화)"]])),
    node("label",{class:"check"},node("input",{type:"checkbox",checked:cfg.fold,onchange:e=>{state.settings={...state.settings,fold:e.target.checked};save();render()}}),"영문 대소문자 무시"),
    div("target",div("",node("strong",{},n*goal(cfg)+"회"),p("최소 정답 목표","muted")),p(n+"개 방향 × "+goal(cfg)+"회","muted")),
    p("채점은 Unicode NFC·공백 정규화 후 등록된 정답과의 문자열 일치 방식입니다. 문장부호는 유지합니다.","muted"),
    div("row",button("퀴즈 시작",start),s?.deckId===d.id?button("기존 퀴즈로 돌아가기",()=>{quizSetup=false;error="";render()},"secondary"):null)));
}
function next(){state.session=advance(state.session);error="";save();render();if(state.session.queue.length)document.querySelector("#answer")?.focus()}
function grade(reveal=false){
  try{state.session=submit(active(),state.session,state.session.draft,reveal);error="";save();render();document.querySelector("#next")?.focus()}
  catch(err){error=err.message;render();document.querySelector("#answer")?.focus()}
}
function renderSession(content){
  const s=state.session,d=active(),pr=progress(s),g=goal(s.settings),qs=questions(d,s.settings);
  const metrics=div("metrics",...[
    ["정답 목표",pr.earned+" / "+pr.target],["숙달 방향",pr.mastered+" / "+pr.total],["정답률",s.attempts?pr.accuracy+"%":"—"]
  ].map(([name,val])=>div("metric",p(name,"small"),node("strong",{},val))));
  const meter=div("stack",metrics,node("progress",{value:pr.earned,max:pr.target,"aria-label":"전체 목표 정답 진행률"}),p("반복 강도 "+s.settings.intensity+"% · 방향별 목표 "+g+"회 · "+(s.settings.mode==="streak"?"연속":"누적")+" 정답","muted"));
  const setup=button("새 퀴즈 설정",()=>{quizSetup=true;error="";render()},"secondary quiz-setup");
  if(!s.queue.length){
    const table=node("table",{},node("thead",{},node("tr",{},["개념","출제 방향","정답 목표"].map(x=>node("th",{},x)))),node("tbody",{},qs.map(q=>node("tr",{},node("td",{},d.concepts.find(c=>c.id===q.id).term),node("td",{},dirName(q.direction)),node("td",{},s.counts[q.key]+" / "+g)))));
    content.append(div("quiz stack",div("row between",node("h2",{},"학습 목표 달성"),setup),meter,p("총 "+s.attempts+"회 응답 · "+s.correct+"회 정답 · "+(s.attempts-s.correct)+"회 오답/정답 보기"),div("row",button("개념 학습으로",()=>setMode("learn"),"secondary"),button("백업 다운로드",()=>download("recall-forge-backup.json",state),"secondary")),node("h2",{},"방향별 학습 결과"),div("table-wrap",table)));
    return;
  }
  const q=qs.find(q=>q.key===s.queue[0]),f=s.feedback;
  const answer=node(q.direction==="term"?"input":"textarea",{id:"answer",autocomplete:"off",spellcheck:"false",maxlength:8000,disabled:!!f,placeholder:q.direction==="term"?"개념 이름을 입력하세요.":"정확한 설명 문장을 입력하세요.",oninput:e=>{state.session.draft=e.target.value;save()},onkeydown:e=>{if(e.isComposing||e.keyCode===229)return;if(e.key==="Enter"&&(q.direction==="term"||e.ctrlKey||e.metaKey)){e.preventDefault();if(!f)grade()}}});
  answer.value=s.draft;
  const feedback=f?div("feedback "+(f.ok?"good":"bad"),node("strong",{role:"status"},f.ok?"정답입니다.":f.reveal?"정답 보기 · 정답 횟수 미반영":"오답입니다. 다시 출제됩니다."),p("정답 원문"),p(q.answers[0],"answer-text"),q.answers.length>1?p("허용 답안: "+q.answers.slice(1).join(" / ")):null,p("입력한 답안: "+(f.input||"(없음)"))):null;
  const nxt=button(s.queue.length===1&&s.counts[q.key]===g?"학습 완료":"다음 문제",next,"",{id:"next"});
  content.append(div("quiz stack",div("row between quiz-heading",node("h2",{},"퀴즈"),div("row",setup,focusControl())),meter,div("section quiz-body stack",div("row between",node("span",{class:"small"},dirName(q.direction)),node("span",{class:"small"},"이 방향 "+s.counts[q.key]+" / "+g+"회")),node("h2",{class:"prompt"},q.prompt),field("내 답안","answer",answer,q.direction==="term"?"Enter로 제출":"Ctrl / Cmd + Enter로 제출"),feedback,f?div("row",nxt):div("row mobile-stack",button("채점하기",()=>grade()),button("정답 보기",()=>grade(true),"secondary")),f?renderMaterials(d.concepts.find(c=>c.id===q.id)):null)));
}
async function boot(){
  initTheme();initFocus();
  document.addEventListener("visibilitychange",()=>{if(document.hidden)focusClock.pause()});
  window.addEventListener("pagehide",()=>focusClock.pause());
  try{
    let saved=null,existing=null,readFailed=false;
    try{saved=localStorage.getItem(KEY);if(saved)existing=validateState(JSON.parse(saved))}
    catch{readFailed=true;warning="기존 저장 데이터를 읽을 수 없습니다. 기존 백업이 있다면 복원하세요."}
    const builtins=await loadBuiltinDecks();
    if(existing){
      state=existing;view=state.mode;
      const merged=mergeBuiltinDecks(state,builtins.decks);
      if(builtins.failed)warning="일부 기본 학습 세트를 불러오지 못했습니다. 기존 학습 데이터는 유지됩니다.";
      if(merged.omitted)warning="최대 100개 저장 제한으로 새로운 기본 세트를 추가하지 못했습니다.";
      if(merged.state!==state){if(save(merged.state))state=merged.state;}
      else storageMessage(warning||"이 브라우저에 저장됨",Boolean(warning));
      render();return;
    }
    if(!builtins.decks.length)throw Error("기본 학습 세트를 불러올 수 없습니다.");
    state={version:1,decks:builtins.decks,selected:builtins.decks[0].id,settings:{...defaults},session:null,mode:"learn",learning:[]};view="learn";
    if(builtins.failed&&!warning)warning="일부 기본 학습 세트를 불러오지 못했습니다. 새로고침하여 다시 시도할 수 있습니다.";
    if(!readFailed&&!saved)save();else storageMessage(warning,Boolean(warning));
    render();
  }catch(err){root.setAttribute("aria-busy","false");root.replaceChildren(node("p",{role:"alert",class:"notice error"},err.message),button("다시 불러오기",()=>location.reload()))}
}
boot();
