const KEY="recall-forge:theme";
const values=["system","light","dark"];
export function readTheme(){
  try{const value=localStorage.getItem(KEY);return values.includes(value)?value:"system"}catch{return "system"}
}
export function applyTheme(value,{persist=false}={}){
  if(!values.includes(value))value="system";
  const root=document.documentElement;
  if(value==="system")delete root.dataset.theme;else root.dataset.theme=value;
  if(persist)try{localStorage.setItem(KEY,value)}catch{return false}
  return true;
}
export function initTheme(){
  const select=document.querySelector("#theme"),status=document.querySelector("#theme-status");
  const value=readTheme();
  select.value=value;applyTheme(value);
  select.addEventListener("change",()=>{const ok=applyTheme(select.value,{persist:true});status.textContent=ok?"":"테마 설정을 저장하지 못했습니다."});
}
