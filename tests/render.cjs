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
  if (!health.publicFeedback) {
    console.log("Previous release is still serving. Re-run this check after deployment.");
    return;
  }
  assert.equal(health.acceptingFeedback,true,"The site is not accepting submissions");
  assert.equal(health.database,"connected");
  const browser = await chromium.launch({channel:"chrome",headless:true});
  try {
    await require("./public.cjs").checkForm(browser,base.href,true);
    const owner=await fetch(new URL("/dashboard",base));
    assert.ok([401,403].includes(owner.status));
    console.log("Hosted public feedback form verified in Chrome. Owner route status",owner.status);
  } finally {await browser.close();}
}
verify(process.env.RENDER_CHECK_URL).catch(err=>{console.error(err.message);process.exitCode=1;});
