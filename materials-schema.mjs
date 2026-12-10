const MAX_IMAGE_BYTES=512*1024;
const ID=/^[A-Za-z0-9_-]{1,80}$/;

function fail(path,message){throw Error(path+" : "+message)}
function text(value,path,max=4000){
  if(typeof value!=="string"||!value.trim()||value.length>max)fail(path,"1~"+max+"자의 문자열 필요");
  return value.trim();
}
function array(value,path,min,max){
  if(!Array.isArray(value)||value.length<min||value.length>max)fail(path,min+"~"+max+"개 배열 필요");
  return value;
}
function object(value,path){
  if(!value||typeof value!=="object"||Array.isArray(value))fail(path,"객체 필요");
  return value;
}
function id(value,path){if(typeof value!=="string"||!ID.test(value))fail(path,"올바른 ID 필요");return value}
function integer(value,path,min,max){if(!Number.isInteger(value)||value<min||value>max)fail(path,min+"~"+max+" 정수 필요");return value}
function imageSource(value,path){
  if(typeof value!=="string"||value.length>Math.ceil(MAX_IMAGE_BYTES/3)*4+64)fail(path,"이미지 주소 또는 내장 이미지의 크기가 올바르지 않습니다.");
  if(value.startsWith("data:")){
    const match=/^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(value);
    if(!match||match[2].length%4!==0)fail(path,"PNG/JPEG/WebP base64 data URL만 허용합니다.");
    let bytes;
    try{bytes=atob(match[2])}catch{fail(path,"잘못된 base64 데이터입니다.")}
    if(bytes.length>MAX_IMAGE_BYTES)fail(path,"내장 이미지는 512 KiB 이하여야 합니다.");
    const mime=match[1], b=(i)=>bytes.charCodeAt(i);
    const png=bytes.length>=24&&[137,80,78,71,13,10,26,10].every((v,i)=>b(i)===v)&&bytes.slice(12,16)==="IHDR";
    const jpeg=bytes.length>=4&&b(0)===255&&b(1)===216&&b(2)===255;
    const webp=bytes.length>=16&&bytes.slice(0,4)==="RIFF"&&bytes.slice(8,12)==="WEBP";
    if(!(mime==="png"?png:mime==="jpeg"?jpeg:webp))fail(path,"이미지 MIME과 파일 헤더가 일치하지 않습니다.");
    return value;
  }
  let url;
  try{url=new URL(value)}catch{fail(path,"유효한 HTTPS 이미지 주소 필요")}
  if(value.length>2048||url.protocol!=="https:"||url.username||url.password)fail(path,"인증정보 없는 HTTPS 주소만 허용합니다.");
  return url.href;
}
export function validateMaterials(value,path="materials"){
  if(value===undefined)return [];
  return array(value,path,0,10).map((item,i)=>{
    const p=path+"["+i+"]",m=object(item,p),title=text(m.title,p+".title",120);
    if(m.type==="diagram"){
      const ids=new Set(),positions=new Set();
      const nodes=array(m.nodes,p+".nodes",1,12).map((item,j)=>{
        const k=p+".nodes["+j+"]",n=object(item,k),key=id(n.id,k+".id"),row=integer(n.row,k+".row",0,5),col=integer(n.col,k+".col",0,3);
        if(ids.has(key)||positions.has(row+":"+col))fail(k,"노드 ID 및 위치는 고유해야 합니다.");
        ids.add(key);positions.add(row+":"+col);
        return {id:key,label:text(n.label,k+".label",90),row,col};
      });
      const edges=array(m.edges,p+".edges",0,24).map((item,j)=>{
        const k=p+".edges["+j+"]",e=object(item,k);
        if(!ids.has(e.from)||!ids.has(e.to)||e.from===e.to)fail(k,"등록된 서로 다른 노드를 연결해야 합니다.");
        return {from:e.from,to:e.to,...(e.label===undefined?{}:{label:text(e.label,k+".label",60)})};
      });
      return {type:m.type,title,nodes,edges};
    }
    if(m.type==="image")return {type:m.type,title,src:imageSource(m.src,p+".src"),alt:text(m.alt,p+".alt",300),...(m.caption===undefined?{}:{caption:text(m.caption,p+".caption",1000)})};
    if(m.type==="code")return {type:m.type,title,language:text(m.language,p+".language",40),code:text(m.code,p+".code")};
    if(m.type==="text")return {type:m.type,title,text:text(m.text,p+".text")};
    if(m.type==="table"){
      const headers=array(m.headers,p+".headers",1,6).map((v,j)=>text(v,p+".headers["+j+"]",120));
      const rows=array(m.rows,p+".rows",1,30).map((r,j)=>array(r,p+".rows["+j+"]",headers.length,headers.length).map((v,k)=>text(v,p+".rows["+j+"]["+k+"]",500)));
      return {type:m.type,title,headers,rows};
    }
    fail(p+".type","diagram, image, code, table, text 중 하나여야 합니다.");
  });
}
