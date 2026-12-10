import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {chromium} from "playwright";
const browser=await chromium.launch({headless:true});
try{
 const page=await browser.newPage({viewport:{width:1280,height:900},colorScheme:"light"});
 const errors=[];page.on("pageerror",e=>errors.push(e.message));
 const click=name=>page.getByRole("button",{name,exact:true}).click();
 const width=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem("recall-forge:v1")));
 const scheme=()=>page.evaluate(()=>getComputedStyle(document.documentElement).colorScheme);
 const png=readFileSync(new URL("../assets/brand/favicon-32.png",import.meta.url));
 const image="data:image/png;base64,"+png.toString("base64");
 let externalRequests=0;
 await page.route("https://example.test/diagram.png",route=>{externalRequests++;return route.fulfill({status:200,contentType:"image/png",body:png})});
 await page.goto("http://127.0.0.1:8000");
 await page.locator(".concept-list").waitFor();
 const github=page.getByRole("link",{name:"GitHub 저장소 (새 탭)"});
 assert.equal(await github.getAttribute("href"),"https://github.com/Seungwoo321/recall-forge");
 assert.equal(await github.getAttribute("target"),"_blank");
 for(const [name,size] of [["favicon-32.png",32],["apple-touch-icon.png",180]]){
   const actual=await page.evaluate(async name=>{const image=new Image();image.src="./assets/brand/"+name;await image.decode();return [image.naturalWidth,image.naturalHeight]},name);
   assert.deepEqual(actual,[size,size]);
 }
 await page.locator("#theme").selectOption("dark");assert.equal(await scheme(),"dark");
 await page.reload();await page.locator(".concept-list").waitFor();
 assert.equal(await page.locator("#theme").inputValue(),"dark");assert.equal(await scheme(),"dark");
 await page.locator("#theme").selectOption("light");await page.emulateMedia({colorScheme:"dark"});assert.equal(await scheme(),"light");
 await page.locator("#theme").selectOption("system");assert.equal(await scheme(),"dark");
 await page.emulateMedia({colorScheme:"light"});assert.equal(await scheme(),"light");
 await page.locator("#theme").selectOption("dark");
 const materials=[
  {type:"diagram",title:"바인딩 흐름",nodes:[{id:"id",label:"식별자 count",row:0,col:0},{id:"value",label:"값 0",row:1,col:0}],edges:[{from:"id",to:"value",label:"연결"}]},
  {type:"image",title:"내장 이미지",src:image,alt:"예제 로고"},
  {type:"image",title:"외부 이미지",src:"https://example.test/diagram.png",alt:"외부 예제"},
  {type:"code",title:"안전한 코드",language:"HTML",code:"<script>throw Error('unsafe')</script>"},
  {type:"table",title:"개념 비교",headers:["용어","정의"],rows:[["식별자","이름"],["값","데이터"]]},
  {type:"text",title:"추가 설명",text:"변수와 값의 관계를 구분합니다."}
 ];
 const deck={schemaVersion:1,id:"visual-test",title:"시각 자료 테스트",concepts:[{id:"one",term:"바인딩",definition:"식별자와 값의 연결 관계이다.",materials},{id:"two",term:"스코프",definition:"식별자를 참조할 수 있는 범위이다.",materials:[materials[0]]}]};
 await click("데이터 관리");
 const invalid={...deck,id:"invalid",concepts:[{...deck.concepts[0],materials:[{type:"image",title:"잘못된",src:"javascript:alert(1)",alt:"금지"}]}]};
 await page.locator("#deck-file").setInputFiles({name:"invalid.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(invalid))});
 await page.getByRole("alert").waitFor();assert.equal((await saved()).decks.some(d=>d.id==="invalid"),false);
 await page.locator("#deck-file").setInputFiles({name:"visual.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(deck))});
 await click("가져오기 확정");
 await page.locator(".concept-list").waitFor();
 const detail=page.locator(".concept-row").first().locator("details.materials");
 assert.equal(await detail.locator(".diagram-svg").count(),0);
 await detail.locator("summary").click();
 await detail.locator(".diagram-svg").waitFor();
 assert.equal(externalRequests,0);
 assert.equal(await detail.locator(".material-code code").innerText(),materials[3].code);
 assert.equal(await detail.locator(".material-code script").count(),0);
 await click("집중 보기");
 await click("처음부터 시작");
 await page.getByRole("heading",{name:"바인딩",exact:true}).waitFor();
 await page.locator(".detail .diagram-svg").waitFor();
 await page.locator("#focus-toggle").click();
 assert.ok(await page.locator("body.expanded").count());
 assert.ok(!(await page.locator(".top").isVisible()));
 assert.ok(!(await page.locator(".sidebar").isVisible()));
 assert.ok(!(await page.locator(".mode-tabs").isVisible()));
 await width();
 await page.screenshot({path:"screenshots/desktop-expanded-learning-dark.png",fullPage:true});
 await page.getByRole("img",{name:"예제 로고"}).evaluate(img=>img.decode());
 assert.equal(externalRequests,0);
 await Promise.all([
   page.waitForResponse(response=>response.url()==="https://example.test/diagram.png"&&response.ok()),
   page.getByRole("button",{name:"이미지 불러오기",exact:true}).click()
 ]);
 await page.waitForFunction(()=>{const img=document.querySelector('img[alt="외부 예제"]');return img?.complete&&img.naturalWidth>0});
 await page.getByRole("img",{name:"외부 예제"}).evaluate(img=>img.decode());
 assert.equal(externalRequests,1);
 await page.getByRole("button",{name:"바인딩 확인",exact:true}).click();
 await click("다음 개념");
 await page.getByRole("heading",{name:"스코프",exact:true}).waitFor();
 assert.ok(await page.locator("body.expanded").count());
 await page.keyboard.press("Escape");
 assert.ok(await page.locator(".top").isVisible());
 assert.ok(await page.locator(".sidebar").isVisible());
 await page.getByRole("heading",{name:"스코프",exact:true}).waitFor();
 await page.locator("#theme").selectOption("light");
 await page.locator("#mode-quiz").click();
 await click("퀴즈 시작");
 await page.locator("#answer").fill("작성 중인 답안");
 const draft=(await saved()).session;
 await page.locator("#focus-toggle").click();
 assert.equal(await page.locator("#answer").inputValue(),"작성 중인 답안");
 assert.deepEqual((await saved()).session,draft);
 assert.ok(!(await page.locator(".top").isVisible()));
 assert.equal(await page.locator(".quiz .materials").count(),0);
 await width();
 await page.screenshot({path:"screenshots/desktop-expanded-quiz-light.png",fullPage:true});
 await page.locator("#answer").focus();
 await page.keyboard.press("Escape");
 assert.equal(await page.locator("#answer").inputValue(),"작성 중인 답안");
 assert.ok(await page.locator("#answer").evaluate(el=>document.activeElement===el));
 await page.locator("#focus-toggle").click();
 await click("정답 보기");
 await page.locator(".quiz .materials").waitFor();
 assert.equal((await saved()).session.correct,0);
 assert.ok(await page.locator("body.expanded").count());
 await click("다음 문제");
 assert.equal(await page.locator(".quiz .materials").count(),0);
 await page.setViewportSize({width:390,height:844});
 await width();
 await page.screenshot({path:"screenshots/mobile-expanded-quiz-light.png",fullPage:true});
 await page.keyboard.press("Escape");
 await page.locator("#mode-learn").click();
 await click("집중 보기");
 await page.locator("#focus-toggle").click();
 await width();
 await page.screenshot({path:"screenshots/mobile-expanded-learning-light.png",fullPage:true});
 await page.keyboard.press("Escape");
 await page.locator("#mode-quiz").click();
 await page.locator("#focus-toggle").click();
 for(let i=0;i<4;i++){
   const prompt=await page.locator(".quiz .prompt").innerText();
   const c=deck.concepts.find(c=>c.term===prompt||c.definition===prompt);
   assert.ok(c);
   await page.locator("#answer").fill(prompt===c.term?c.definition:c.term);
   await click("채점하기");
   await page.locator(".quiz .materials").waitFor();
   await page.locator("#next").click();
 }
 await page.getByRole("heading",{name:"학습 목표 달성",exact:true}).waitFor();
 assert.equal(await page.locator("body.expanded").count(),0);
 assert.ok(await page.locator(".top").isVisible());
 assert.equal((await saved()).session.correct,4);
 await width();
 assert.deepEqual(errors,[]);
 console.log("Brand, theme, materials and expansion E2E passed");
}finally{await browser.close();}
