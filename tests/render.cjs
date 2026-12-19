const assert = require("node:assert/strict");
const { chromium } = require("playwright-core");
const { setTimeout: delay } = require("node:timers/promises");

async function verify(url) {
  const base = new URL(url);
  if (base.protocol !== "https:" || base.hostname !== "feedback-synthesizer-vignesh.onrender.com") {
    throw Error("Unexpected deployment URL");
  }
  let health;
  for (let attempt=0; attempt<12; attempt++) {
    try {
      const response = await fetch(new URL("/api/health",base), {signal:AbortSignal.timeout(10000)});
      if (response.ok) {
        health = await response.json();
        if (health.success) break;
      }
    } catch { /* Service can take a minute to wake up. */ }
    await delay(5000);
  }
  assert.equal(health?.success,true,"The Render service did not become ready");
  console.log("Render health check passed. Mode:",health.mode);
  if (health.mode==="live") {
    const res = await fetch(base);
    assert.equal(res.status,401);
    console.log("Private dashboard requires login. No feedback accessed.");
    return;
  }
  assert.equal(health.mode,"demo");
  assert.equal(health.database,"disabled");
  const browser = await chromium.launch({channel:"chrome",headless:true});
  try {
    const page = await browser.newPage({viewport:{width:1280,height:850}});
    const errors = [];
    page.on("pageerror",err=>errors.push(err.message));
    const response=await page.goto(base.href,{waitUntil:"domcontentloaded",timeout:45000});
    assert.equal(response.status(),200);
    await page.waitForFunction(()=>document.querySelector("#totalFeedback")?.textContent.trim()==="24");
    assert.equal(await page.title(),"Feedback Intelligence");
    assert.equal(await page.innerText(".status"),"Demo data");
    await page.fill("#question","Report exports");
    await page.click(".ask-box button");
    assert.match(await page.innerText("#answer"),/missing columns/);
    assert.deepEqual(errors,[]);
    console.log("Hosted demo passed in Chrome. Verified dashboard, sample counts and Ask Memory.");
  } finally {await browser.close();}
}
verify(process.env.RENDER_CHECK_URL).catch(err=>{console.error(err.message);process.exitCode=1;});
