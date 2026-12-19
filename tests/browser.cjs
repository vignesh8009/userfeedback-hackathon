const { chromium }=require("playwright-core");
const assert=require("node:assert/strict");
const {pathToFileURL}=require("node:url");
const path=require("node:path");

async function verify(){
  const browser=await chromium.launch({channel:"chrome",headless:true});
  const errors=[];
  try {
    for(const width of [1440,1024,768,390,320]){
      const page=await browser.newPage({viewport:{width,height:900},reducedMotion:width===320?"reduce":"no-preference"});
      page.setDefaultTimeout(6000);
      page.on("pageerror",error=>errors.push(error.message));
      const url=process.env.DASHBOARD_URL || pathToFileURL(path.resolve("frontend/index.html")).href;
      const response=await page.goto(url);
      if(process.env.DASHBOARD_URL){
        assert.equal(response.status(),200);
        await page.waitForFunction(()=>document.querySelector(".status")?.textContent.trim()==="Demo data");
      }
      await page.locator(".legend-row").first().waitFor();
      const checkWidth=async()=>{
        const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
        assert.ok(overflow<=1,`Width ${width} overflowed by ${overflow}px on ${page.url()}`);
      };
      await checkWidth();
      const canvas=page.locator("canvas");
      const box=await canvas.boundingBox();
      assert.ok(box.width>120&&box.height>150);
      const pause=page.locator('[data-do="pause"]');
      if(width===320) assert.equal(await pause.getAttribute("title"),"Play animation");
      else await pause.click();
      assert.equal(await pause.getAttribute("title"),"Play animation");
      const digest=()=>canvas.evaluate(c=>c.toDataURL());
      const first=await digest();
      await page.mouse.move(box.x+box.width*.4,box.y+box.height/2);
      await page.mouse.down();
      await page.mouse.move(box.x+box.width*.65,box.y+box.height*.7,{steps:4});
      await page.mouse.up();
      assert.ok((await digest())!==first,"drag rotates the ring");
      await page.screenshot({path:`overview-${width}.png`,fullPage:true,animations:"disabled"});
      await page.locator(".issue").first().click();
      await page.locator('[data-do="pin"]').click();
      await page.locator('[data-do="compare"]').click();
      await page.locator("#releaseDay").waitFor();
      await page.selectOption("#span","14");await checkWidth();
      await page.locator('nav a[href="#overview"]').click();
      await page.locator('.legend-row[data-value="negative"]').click();
      assert.equal(await page.inputValue("#tone"),"negative");await checkWidth();
      await page.fill("#search","no-such-record-xyz");
      assert.equal(await page.locator("#matches").innerText(),"0 entries");
      await page.locator('[data-do="add"]').click();
      await page.fill('[name="message"]',"A brand new comment");
      await page.locator("#add button").click();
      assert.match(await page.locator("#results .row").first().innerText(),/brand new comment/);
      await page.locator('[data-do="sources"]').first().click();
      await page.setInputFiles("#file",{name:"demo.csv",mimeType:"text/csv",buffer:Buffer.from("message,theme,sentiment,source\nOne entry,Performance,negative,app")});
      await page.locator(".hero").waitFor();
      assert.equal(await page.locator(".sum").innerText(),"1");
      await page.locator('nav a[href="#memory"]').click();
      await page.fill("#question","performance");
      await page.locator("#ask button").click();
      assert.match(await page.locator("#answer").innerText(),/One entry/);
      await checkWidth();
      console.log(`Passed at ${width}px`);
      await page.close();
    }
    assert.deepEqual(errors,[]);
  }finally{await browser.close();}
}
verify().catch(e=>{console.error(e);process.exitCode=1;});
