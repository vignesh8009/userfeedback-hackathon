const {chromium}=require("playwright-core");
const assert=require("node:assert/strict");
const {pathToFileURL}=require("node:url");
const path=require("node:path");

async function verify(){
  const browser=await chromium.launch({channel:"chrome",headless:true});
  const url=process.env.DASHBOARD_URL ? new URL("/dashboard",process.env.DASHBOARD_URL).href : pathToFileURL(path.resolve("frontend/index.html")).href;
  const errors=[];
  try {
    if (process.env.DASHBOARD_URL) {
      const {localForm,checkForm}=require("./public.cjs");
      await localForm(browser);
      await checkForm(browser,process.env.DASHBOARD_URL,false,false);
    }
    for(const width of [1440,1024,768,390,320]){
      const page=await browser.newPage({viewport:{width,height:900}});
      page.setDefaultTimeout(7500);
      page.on("pageerror",e=>errors.push(e.message));
      const response=await page.goto(url);
      if(process.env.DASHBOARD_URL) assert.equal(response.status(),200);
      await page.waitForFunction(()=>document.querySelector("#totalFeedback")?.textContent.trim()==="24");
      assert.equal(await page.title(),"Feedback Intelligence");
      assert.equal(await page.locator(".cards .card").count(),4);
      assert.equal(await page.locator(".grid .panel").count(),2);
      assert.equal(await page.locator("canvas, .hero, .projection").count(),0);
      assert.equal(await page.locator(".status").innerText(),"Demo data");
      assert.equal(await page.locator("#issues").innerText(),"2");
      assert.equal(await page.locator("#sentimentValue").innerText(),"Positive");
      assert.equal(await page.locator("#themes strong").count(),4);
      const visual=await page.evaluate(()=>({
        background:getComputedStyle(document.body).backgroundColor,
        header:getComputedStyle(document.querySelector("header")).backgroundColor,
        overflow:document.documentElement.scrollWidth-innerWidth
      }));
      assert.equal(visual.background,"rgb(244, 246, 248)");
      assert.equal(visual.header,"rgb(17, 24, 39)");
      assert.ok(visual.overflow<=1,`Overflow of ${visual.overflow}px at ${width}px`);
      await page.screenshot({path:`overview-${width}.png`,fullPage:true});
      await page.click(".ask-box button");
      assert.match(await page.innerText("#answer"),/enter a question/i);
      await page.fill("#question","What are customers complaining about?");
      await page.press("#question","Enter");
      assert.match(await page.innerText("#answer"),/Dashboard performance/);
      await page.fill("#question","Report exports");
      await page.click(".ask-box button");
      assert.match(await page.innerText("#answer"),/missing columns/);
      await page.close();
      console.log(`Passed at ${width}px`);
    }
    if(process.env.DASHBOARD_URL){
      const page=await browser.newPage();
      page.setDefaultTimeout(7500);
      page.on("pageerror",e=>errors.push(e.message));
      await page.route("**/api/summary",route=>route.fulfill({json:{
        success:true,memories:17,sentimentCounts:{positive:9,negative:8},insights:{
          overallSentiment:"positive",topThemes:[{theme:"Search",mentions:12}],emergingProblems:["Search lag"]
        }
      }}));
      await page.route("**/api/ask",route=>route.fulfill({json:{
        success:true,answer:"Search is slow.",memories:3
      }}));
      await page.goto(url);
      await page.waitForFunction(()=>document.querySelector("#totalFeedback")?.textContent.trim()==="17");
      assert.equal(await page.innerText(".status"),"Hindsight Memory Active");
      await page.fill("#question","What is slow?");
      await page.click(".ask-box button");
      await page.locator("#answer").getByText("Search is slow.").waitFor();
      await page.close();
      console.log("Passed with simulated API responses");
    }
    assert.deepEqual(errors,[]);
  } finally {await browser.close();}
}
verify().catch(e=>{console.error(e);process.exitCode=1;});
