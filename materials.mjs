import {validateMaterials} from "./materials-schema.mjs";

const SVG="http://www.w3.org/2000/svg";
let serial=0;
function el(tag,attrs={},...children){
  const node=document.createElement(tag);
  for(const [key,value] of Object.entries(attrs))node.setAttribute(key,String(value));
  for(const child of children.flat(Infinity))if(child!==null&&child!==undefined)node.append(child instanceof Node?child:document.createTextNode(String(child)));
  return node;
}
function svg(tag,attrs={},content){
  const node=document.createElementNS(SVG,tag);
  for(const [key,value] of Object.entries(attrs))node.setAttribute(key,String(value));
  if(content!==undefined)node.textContent=content;
  return node;
}
function wrapLabel(label,width=16){
  const lines=[];
  for(const paragraph of label.split("\n")){
    let line="";
    for(const char of Array.from(paragraph)){
      if(Array.from(line).length>=width){lines.push(line);line=""}
      line+=char;
    }
    if(line||!lines.length)lines.push(line);
  }
  return lines;
}
function renderDiagram(m){
  const w=260,gx=90,gy=82,pad=16;
  const labels=new Map(m.nodes.map(n=>[n.id,wrapLabel(n.label)]));
  const h=Math.max(100,...[...labels.values()].map(lines=>lines.length*18+32));
  const cols=Math.max(...m.nodes.map(n=>n.col))+1,rows=Math.max(...m.nodes.map(n=>n.row))+1;
  const width=cols*w+(cols-1)*gx+2*pad,height=rows*h+(rows-1)*gy+2*pad;
  const id="diagram-arrow-"+(++serial),root=svg("svg",{viewBox:"0 0 "+width+" "+height,role:"img","aria-label":m.title,class:"diagram-svg",width,height});
  root.append(svg("title",{},m.title));
  const desc=m.nodes.map(n=>n.label).join(" · ")+"; "+m.edges.map(e=>m.nodes.find(n=>n.id===e.from).label+" → "+m.nodes.find(n=>n.id===e.to).label+(e.label?" ("+e.label+")":"")).join("; ");
  root.append(svg("desc",{},desc));
  const defs=svg("defs"),marker=svg("marker",{id,viewBox:"0 0 10 10",refX:9,refY:5,markerWidth:7,markerHeight:7,orient:"auto-start-reverse"});
  marker.append(svg("path",{d:"M 0 0 L 10 5 L 0 10 z",class:"diagram-arrow"}));defs.append(marker);root.append(defs);
  const positions=new Map(m.nodes.map(n=>[n.id,{x:pad+n.col*(w+gx),y:pad+n.row*(h+gy)}]));
  for(const edge of m.edges){
    const a=positions.get(edge.from),b=positions.get(edge.to),dx=b.x-a.x,dy=b.y-a.y;
    let x1=a.x+w/2,y1=a.y+h/2,x2=b.x+w/2,y2=b.y+h/2;
    if(Math.abs(dy)>=Math.abs(dx)){y1+=Math.sign(dy)*h/2;y2-=Math.sign(dy)*h/2}
    else{x1+=Math.sign(dx)*w/2;x2-=Math.sign(dx)*w/2}
    root.append(svg("path",{d:"M "+x1+" "+y1+" L "+x2+" "+y2,class:"diagram-edge","marker-end":"url(#"+id+")"}));
    if(edge.label){
      const full=Array.from(edge.label),label=full.length>20?full.slice(0,19).join("")+"…":edge.label;
      const t=svg("text",{x:(x1+x2)/2,y:(y1+y2)/2-9,class:"diagram-edge-label","text-anchor":"middle"},label);
      t.append(svg("title",{},edge.label));root.append(t);
    }
  }
  for(const n of m.nodes){
    const {x,y}=positions.get(n.id),group=svg("g");
    group.append(svg("rect",{x,y,width:w,height:h,rx:9,class:"diagram-node"}));
    const lines=labels.get(n.id);
    const label=svg("text",{x:x+w/2,y:y+h/2-(lines.length-1)*17/2+4,class:"diagram-node-label","text-anchor":"middle"});
    lines.forEach((line,i)=>label.append(svg("tspan",{x:x+w/2,dy:i===0?0:17},line)));
    group.append(label);root.append(group);
  }
  const detail=m.edges.filter(e=>e.label&&Array.from(e.label).length>20).map(e=>el("li",{},m.nodes.find(n=>n.id===e.from).label+" → "+m.nodes.find(n=>n.id===e.to).label+": "+e.label));
  return el("div",{},el("div",{class:"diagram-scroll",tabindex:"0","aria-label":"다이어그램: "+m.title},root),detail.length?el("ul",{class:"diagram-edges-list"},detail):null);
}
function renderImage(m){
  const area=el("div",{class:"image-slot"});
  function load(){
    const img=el("img",{alt:m.alt,loading:m.src.startsWith("data:")?"lazy":"eager",decoding:"async",referrerpolicy:"no-referrer"});
    img.addEventListener("error",()=>{area.replaceChildren(el("p",{class:"muted",role:"status"},"이미지를 불러오지 못했습니다."),retry())},{once:true});
    img.src=m.src;area.replaceChildren(img);
  }
  function retry(){const b=el("button",{type:"button",class:"secondary"},"이미지 불러오기");b.addEventListener("click",load);return b}
  if(m.src.startsWith("data:"))load();
  else area.append(el("p",{class:"muted"},"외부 이미지 · 클릭하면 원본 서버에 요청합니다."),retry());
  return el("figure",{class:"material-image"},area,m.caption?el("figcaption",{},m.caption):null);
}
function materialView(m){
  if(m.type==="diagram")return renderDiagram(m);
  if(m.type==="image")return renderImage(m);
  if(m.type==="code")return el("div",{class:"material-code"},el("span",{class:"small"},m.language),el("pre",{},el("code",{},m.code)));
  if(m.type==="text")return el("p",{class:"material-text"},m.text);
  return el("div",{class:"material-table",tabindex:0,"aria-label":m.title},el("table",{},el("thead",{},el("tr",{},m.headers.map(v=>el("th",{scope:"col"},v)))),el("tbody",{},m.rows.map(row=>el("tr",{},row.map(v=>el("td",{},v)))))));
}
export function renderMaterials(concept,{collapsed=false}={}){
  const materials=concept?.materials??[];
  if(!materials.length)return null;
  const root=el(collapsed?"details":"section",{class:"materials","aria-label":"참고 자료"});
  root.append(el(collapsed?"summary":"h3",{},"참고 자료 · "+materials.length+"개"));
  const body=el("div",{class:"materials-body"});
  let built=false;
  function fill(){if(built)return;built=true;for(const m of materials)body.append(el("article",{class:"material"},el("h4",{},m.title),materialView(m)))}
  root.append(body);
  if(collapsed)root.addEventListener("toggle",()=>{if(root.open)fill()});else fill();
  return root;
}

export function enrichExampleDeck(state,builtIn){
  // Only fill missing materials on the exact built-in content. Never replace user definitions or existing materials.
  const existing=state.decks.find(d=>d.id===builtIn.id);
  if(!existing||existing.title!==builtIn.title||existing.concepts.length!==builtIn.concepts.length)return state;
  const byId=new Map(builtIn.concepts.map(c=>[c.id,c]));
  const core=c=>JSON.stringify([c.term,c.definition,c.aliases??[],c.acceptedDefinitions??[]]);
  if(existing.concepts.some(c=>!byId.has(c.id)||core(c)!==core(byId.get(c.id))))return state;
  let changed=false;
  const concepts=existing.concepts.map(c=>{
    const source=byId.get(c.id);
    if(c.materials?.length||!source.materials?.length)return c;
    changed=true;return {...c,materials:validateMaterials(source.materials)};
  });
  return changed?{...state,decks:state.decks.map(d=>d.id===existing.id?{...d,concepts}:d)}:state;
}
