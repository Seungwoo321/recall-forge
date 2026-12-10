let expanded=false,allowed=false;

function update(){
  document.body.classList.toggle("expanded",expanded);
  for(const button of document.querySelectorAll("[data-focus-toggle]")){
    button.setAttribute("aria-pressed",String(expanded));
    button.textContent=expanded?"확대 종료 (Esc)":"전체 확대";
    button.title=expanded?"일반 화면으로 돌아가기 (Esc)":"학습 영역 전체 확대";
  }
}
export function syncFocus(canExpand){
  allowed=Boolean(canExpand);
  if(!allowed)expanded=false;
  update();
}
export function focusControl(){
  const button=document.createElement("button");
  button.type="button";
  button.id="focus-toggle";
  button.className="secondary focus-toggle";
  button.dataset.focusToggle="";
  button.textContent=expanded?"확대 종료 (Esc)":"전체 확대";
  button.setAttribute("aria-pressed",String(expanded));
  button.addEventListener("click",()=>{
    if(!allowed)return;
    expanded=!expanded;update();
    if(expanded){window.scrollTo(0,0);if(document.body.classList.contains("focus-timer-active"))document.querySelector("#app")?.scrollTo(0,0);}
    else button.scrollIntoView({block:"nearest"});
  });
  return button;
}
export function initFocus(){
  document.addEventListener("keydown",event=>{
    if(event.key!=="Escape"||event.isComposing||!expanded)return;
    event.preventDefault();expanded=false;update();
    // Retain the answer field focus when Esc is pressed while typing.
    if(document.activeElement===document.body)document.querySelector("#focus-toggle")?.focus();
  });
}
