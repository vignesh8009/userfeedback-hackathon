const test = require("node:test");
const assert = require("node:assert/strict");
const { randomBytes } = require("node:crypto");
const { once } = require("node:events");
const { createApp } = require("./server");

async function serve(t, config) {
  const app = createApp({hosted:true,...config});
  const server=app.listen(0,"127.0.0.1");
  await once(server,"listening");
  t.after(()=>new Promise(resolve=>server.close(resolve)));
  return (path,opts)=>fetch(`http://127.0.0.1:${server.address().port}${path}`,opts);
}

test("hosted preview can only read example content",async t=>{
  const request=await serve(t,{demo:true});
  const health=await request("/api/health");
  assert.equal(health.status,200);
  assert.equal((await health.json()).database,"disabled");
  assert.equal((await (await request("/api/summary")).json()).demo,true);
  assert.equal((await request("/")).status,200);
  for(const path of ["/api/feedback","/api/changes","/api/feedback/memory","/api/ask"]){
    assert.equal((await request(path)).status,404);
    assert.equal((await request(path,{method:"POST"})).status,404);
  }
});
test("hosted live service requires an owner password",()=>{
  assert.throws(()=>createApp({hosted:true,demo:false}),{code:"NEEDS_PASSWORD"});
});
test("live data and AI are private, readiness reports database outages",async t=>{
  const password=randomBytes(24).toString("hex");
  const request=await serve(t,{demo:false,password});
  assert.equal((await request("/api/health")).status,503);
  for(const path of ["/","/api/feedback","/api/feedback/summary","/api/feedback/memory","/api/changes"]){
    assert.equal((await request(path)).status,401);
  }
  const headers={authorization:"Basic "+Buffer.from("admin:"+password).toString("base64")};
  const response=await request("/",{headers});
  assert.equal(response.status,200);
  assert.match(response.headers.get("cache-control"),/no-store/);
  assert.equal((await request("/api/changes",{method:"POST",headers})).status,415);
});
