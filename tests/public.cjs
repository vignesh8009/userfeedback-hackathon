const assert=require("node:assert/strict");
const {once}=require("node:events");

async function checkForm(browser,url,live=false,collect=false) {
  for(const width of [1440,1024,768,390,320]){
    const errors=[];
    const writes=[];
    const page=await browser.newPage({viewport:{width,height:950}});
    page.setDefaultTimeout(live?20000:8000);
    page.on("pageerror",err=>errors.push(err.message));
    page.on("response",r=>{if(r.status()===401)errors.push("Unexpected login prompt");});
    // Block all live writes, even if collection becomes available during the test.
    await page.route("**/api/submissions",route=>{
      writes.push(route.request().postDataJSON());
      if(live || !collect) return route.abort();
      return route.continue();
    });
    // Keep the single entry after both CSV dates regardless of the test runner clock.
    await page.clock.setFixedTime(new Date("2026-05-03T12:00:00Z"));
    const res=await page.goto(url,{waitUntil:"domcontentloaded"});
    assert.equal(res.status(),200);
    assert.equal(res.headers()["www-authenticate"],undefined);
    await page.getByRole("heading",{name:"User Feedback Synthesizer"}).waitFor();
    await page.locator("footer").getByText(collect?"MongoDB connected":"Browser analysis").waitFor();
    assert.equal(await page.title(),"User Feedback Synthesizer");
    assert.equal(await page.locator("select option").count(),7);
    assert.equal(await page.locator(".metric").count(),4);
    assert.equal(await page.locator(".charts .plot").count(),2);
    assert.equal(await page.locator("input[type=file]").isVisible(),true);
    assert.equal(await page.locator("textarea").isVisible(),true);
    assert.match(await page.locator(".mast").evaluate(el=>getComputedStyle(el).backgroundImage),/linear-gradient/);
    const overflow=()=>page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
    assert.ok(await overflow()<=1,"Initial overflow at "+width);
    if(!collect)await page.screenshot({path:`overview-synthesizer-${width}.png`,fullPage:true});
    await page.locator("textarea").fill("The dashboard is extremely slow after the latest update.");
    await page.selectOption("select","app");
    const run=!live || !collect;
    if (run){
      await page.locator("form button").click();
      await page.locator(".result").getByText("Dashboard performance").waitFor();
      assert.equal(await page.locator(".metric strong").first().innerText(),"1");
    }
    const select=csv=>page.setInputFiles("input[type=file]",{name:"feedback.csv",mimeType:"text/csv",buffer:Buffer.from(csv)});
    await select("name,email\nExample,someone@example.org");
    await page.locator("#csv-status").filter({hasText:/column/}).waitFor();
    assert.equal(await page.locator("#import").count(),0);
    await select('message,source,email,date\n"Great, easy to use",website,a@example.org,2026-05-01\n"<b>Search crashes</b>",app,b@example.org,2026-05-02');
    await page.getByText("CSV Preview",{exact:true}).waitFor();
    assert.equal(await page.locator("tbody tr").count(),2);
    assert.equal(await page.locator("tbody b").count(),0);
    assert.doesNotMatch(await page.innerText("tbody"),/@example/);
    assert.match(await page.innerText("#import"),/Analyze & Import 2 Records/);
    assert.ok(await overflow()<=1,"Preview overflow at "+width);
    if(run) {
      await page.click("#import");
      await page.getByText(/Imported 2 records/).waitFor();
      assert.equal(await page.locator(".preview").count(),0);
      assert.deepEqual(await page.locator(".metric strong").allTextContents(),["3","2","2","3"]);
      assert.equal(await page.innerText(".trends .tag"),"Stable");
      await page.getByLabel("Release date").fill("2026-05-02");
      const comparison=await page.innerText(".release-panel .sample-head");
      assert.match(comparison,/0 of 1 negative/);
      assert.match(comparison,/2 of 2 negative/);
      assert.match(comparison,/\+100 percentage points/);
      await page.locator(".recharts-pie-sector").first().waitFor();
      await page.locator(".recharts-bar-rectangle").first().waitFor();
      await page.locator(".refresh").click();
      await page.locator(".toast").getByText(/refreshed/).waitFor();
      assert.ok(await overflow()<=1,"Report overflow at "+width);
      const [download]=await Promise.all([page.waitForEvent("download"),page.click("#download")]);
      const result=await require("node:fs/promises").readFile(await download.path(),"utf8");
      assert.match(result,/Great, easy to use/);
      assert.doesNotMatch(result,/@example/);
      if(!collect) await page.screenshot({path:`overview-results-${width}.png`,fullPage:true});
      await page.reload();
      await page.locator(".metric strong").first().getByText("3",{exact:true}).waitFor();
      await page.getByText("Clear this tab",{exact:true}).click();
      assert.equal(await page.locator(".metric strong").first().innerText(),"0");
      if (!collect && [1440,390,320].includes(width)) await checkTwentyFive(page,select,width,live);
    }
    assert.equal(writes.length,collect&&!live?2:0);
    assert.doesNotMatch(JSON.stringify(writes),/@example/);
    assert.deepEqual(errors,[]);
    await page.close();
    console.log(`Verified ${live?"Render":"local"} Synthesizer at ${width}px, ${run?"analysis, import, charts, export":"preview only"}, ${writes.length} writes`);
  }
}
async function checkTwentyFive(page,select,width,live){
  const rows=Array.from({length:25},(_,index)=>{
    const message=index===0?"The latest update makes checkout easy":index<10?"Great support":"Slow search";
    return message+" ticket "+(index+1)+",app";
  });
  await select("message,source\n"+rows.join("\n"));
  await page.getByText("CSV Preview",{exact:true}).waitFor();
  await page.click("#import");
  await page.getByText(/Imported 25 records/).waitFor();
  assert.equal(await page.innerText(".trends .tag"),"Snapshot");
  assert.equal(await page.locator(".snapshot-row").count(),3);
  assert.match(await page.innerText(".snapshot-rows"),/15 of 25 \(60%\)/);
  assert.match(await page.innerText(".release-count"),/1 of 25/);
  await page.click(".release-quotes summary");
  assert.match(await page.innerText(".release-quotes ul"),/latest update/);
  const split=page.getByLabel("Last row before release");
  await split.fill("25");
  await page.locator(".release-panel .invalid").waitFor();
  assert.equal(await page.locator(".release-panel .sample-head").count(),0);
  await split.fill("10");
  const release=await page.innerText(".release-panel .sample-head");
  assert.match(release,/0 of 10 negative/);
  assert.match(release,/15 of 15 negative/);
  assert.match(release,/\+100 percentage points/);
  const search=page.getByLabel("Search feedback");
  await search.fill("ticket 25");
  assert.equal(await page.locator(".feedback-memory li").count(),1);
  assert.match(await page.innerText(".feedback-memory ul"),/Slow search ticket 25/);
  await search.fill("something-unrelated");
  await page.getByText(/No matches/).waitFor();
  await search.fill("");
  await page.getByText("Show more feedback").click();
  assert.equal(await page.locator(".feedback-memory li").count(),15);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  if(!live) await page.screenshot({path:`overview-snapshot-${width}.png`,fullPage:true});
  // Model the old browser data format, where an undated CSV was stamped on import.
  if(width===1440) await page.evaluate(()=>{
    const key="feedback-synthesizer.session.v1";
    const rows=JSON.parse(sessionStorage.getItem(key));
    for(const row of rows) { delete row.dateOrigin; row.date=20700; }
    sessionStorage.setItem(key,JSON.stringify(rows));
  });
  await page.reload();
  await page.locator(".metric strong").first().getByText("25",{exact:true}).waitFor();
  assert.equal(await page.innerText(".trends .tag"),"Snapshot");
  if (width===1440) assert.match(await page.innerText(".trends"),/Earlier imports/);
  await page.getByText("Clear this tab",{exact:true}).click();
  assert.equal(await page.locator(".feedback-memory li").count(),0);
  console.log(`Verified ${live?"Render":"local"} 25 undated rows at ${width}px, release evidence, split, search, reload and clear`);
}

async function localForm(browser){
  const {createApp}=require("../backend/server");
  const rows=[];
  const app=createApp({hosted:true,demo:false,connected:()=>true,save:async records=>{rows.push(...records);return records;}});
  const server=app.listen(0,"127.0.0.1");
  await once(server,"listening");
  try {
    await checkForm(browser,`http://127.0.0.1:${server.address().port}/`,false,true);
    assert.equal(rows.length,15);
    assert.deepEqual(rows.slice(0,3).map(r=>r.source),["app","website","app"]);
  } finally {server.close();}
}
module.exports={checkForm,localForm};
