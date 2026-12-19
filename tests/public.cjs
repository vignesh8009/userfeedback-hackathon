const assert = require("node:assert/strict");
const { once } = require("node:events");

async function checkForm(browser,base,live=false) {
  const errors=[];
  for (const width of [1280,390,320]) {
    const page=await browser.newPage({viewport:{width,height:900}});
    page.setDefaultTimeout(live ? 20000 : 8000);
    page.on("pageerror",error=>errors.push(error.message));
    // A live check can preview files but can never write to production.
    if (live) await page.route("**/api/submissions",route=>route.abort());
    const response=await page.goto(base,{waitUntil:"domcontentloaded"});
    assert.equal(response.status(),200);
    assert.equal(response.headers()["www-authenticate"],undefined);
    await page.getByText("Ready for feedback",{exact:true}).waitFor();
    const upload=content=>page.setInputFiles("#file",{
      name:"responses.csv",mimeType:"text/csv",buffer:Buffer.from(content)
    });
    await upload("email,name\nhidden,example");
    await page.locator("#notice").filter({hasText:/column/}).waitFor();
    assert.equal(await page.isDisabled("#send"),true);
    await upload('message,email\n"Great, easy to use",private@example.org\n"<b>Slow search</b>",other@example.org');
    await page.getByText("2 responses ready").waitFor();
    assert.equal(await page.locator("#rows li").count(),2);
    assert.equal(await page.locator("#rows b").count(),0);
    assert.doesNotMatch(await page.innerText("#rows"),/@example/);
    assert.equal(await page.isEnabled("#send"),true);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    if (!live) {
      await page.screenshot({path:`overview-upload-${width}.png`,fullPage:true});
      await page.click("#send");
      await page.getByText("Thank you! 2 responses were saved.").waitFor();
      assert.equal(await page.isVisible("#preview"),false);
    } else await page.click("#clear");
    await page.click("#textMode");
    await page.fill("#message","  ");
    assert.equal(await page.isDisabled("#send"),true);
    await page.fill("#message","Helpful updates");
    assert.equal(await page.isEnabled("#send"),true);
    if (!live) {
      await page.click("#send");
      await page.getByText("Thank you! 1 response was saved.").waitFor();
      assert.equal(await page.inputValue("#message"),"");
      await page.route("**/api/submissions",route=>route.fulfill({status:503,json:{message:"Storage unavailable."}}));
      await page.fill("#message","A draft to keep");
      await page.click("#send");
      await page.getByText("Storage unavailable.").waitFor();
      assert.equal(await page.inputValue("#message"),"A draft to keep");
    }
    await page.close();
    console.log(`Passed ${live?"hosted":"local"} public form at ${width}px`);
  }
  assert.deepEqual(errors,[]);
}

async function localForm(browser) {
  const { createApp } = require("../backend/server");
  const saved=[];
  const app=createApp({hosted:true,demo:false,connected:()=>true,
    save:async rows=>{saved.push(...rows);return rows;}});
  const server=app.listen(0,"127.0.0.1");
  await once(server,"listening");
  try {
    await checkForm(browser,`http://127.0.0.1:${server.address().port}/`);
    assert.equal(saved.length,9);
    assert.deepEqual(saved.slice(0,3).map(r=>[r.source,r.message]),[
      ["csv","Great, easy to use"],["csv","<b>Slow search</b>"],["website","Helpful updates"]
    ]);
    console.log("Validated CSV and single submissions through Express with isolated storage.");
  } finally {
    server.close();
  }
}
module.exports = {localForm,checkForm};
