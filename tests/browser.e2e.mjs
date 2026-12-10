import assert from "node:assert/strict";
import {chromium} from "playwright";
const browser=await chromium.launch({headless:true});
try {
 const page=await browser.newPage({viewport:{width:1280,height:900}});
 const errors=[];page.on("pageerror",e=>errors.push(e.message));
 await page.goto("http://127.0.0.1:8000");
 await page.getByRole("heading",{name:"기억에서 꺼내어, 직접 쓰세요."}).waitFor();
 await page.locator("#deck-file").setInputFiles({name:"bad.json",mimeType:"application/json",buffer:Buffer.from("{}")});
 await page.getByRole("alert").waitFor();
 const deck={schemaVersion:1,id:"test",title:"검증 세트",concepts:[{id:"one",term:"바인딩",definition:"식별자와 값의 연결 관계이다.",aliases:["Binding"]}]};
 await page.locator("#deck-file").setInputFiles({name:"test.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(deck))});
 await page.getByRole("button",{name:"가져오기 확정"}).click();
 await page.locator("#setting-intensity").selectOption("200");
 await page.getByRole("button",{name:"새 학습 시작"}).click();
 await page.locator("#answer").fill("틀린 답");
 await page.getByRole("button",{name:"채점하기"}).click();
 await page.getByText("오답입니다. 다시 출제됩니다.").waitFor();
 await page.getByRole("button",{name:"다음 문제"}).click();
 await page.locator("#answer").fill("저장 확인");
 await page.reload();
 await page.locator("#answer").waitFor();
 assert.equal(await page.locator("#answer").inputValue(),"저장 확인");
 for(let i=0;i<4;i++){
  const prompt=await page.locator("h1.prompt").innerText();
  await page.locator("#answer").fill(prompt===deck.concepts[0].term?deck.concepts[0].definition:"Binding");
  await page.getByRole("button",{name:"채점하기"}).click();
  await page.getByText("정답입니다.",{exact:true}).waitFor();
  await page.locator("#next").click();
 }
 await page.getByRole("heading",{name:"학습 목표 달성"}).waitFor();
 assert.match(await page.locator("main").innerText(),/총 5회 응답 · 4회 정답/);
 const [download]=await Promise.all([page.waitForEvent("download"),page.getByRole("button",{name:"백업 다운로드"}).click()]);
 const backupPath=await download.path();assert.ok(backupPath);
 await page.getByRole("button",{name:"학습 세트로"}).click();
 await page.locator("#backup-file").setInputFiles(backupPath);
 page.once("dialog",dialog=>dialog.accept());
 await page.getByRole("button",{name:"가져오기 확정"}).click();
 await page.getByRole("button",{name:"결과 보기"}).click();
 await page.getByRole("heading",{name:"학습 목표 달성"}).waitFor();
 await page.setViewportSize({width:390,height:844});
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth));
 assert.deepEqual(errors,[]);
 console.log("Browser learning flow passed");
} finally {await browser.close();}
