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
test("public form stays accessible if owner login is not configured", async t=>{
  for(const password of [undefined,"short"]){
    const request=await serve(t,{demo:false,password});
    for(const path of ["/","/index.html","/submit.js","/style.css","/submit.css","/metrics.js","/feedback-template.csv"]){
      const response=await request(path);
      assert.equal(response.status,200);
      assert.equal(response.headers.get("www-authenticate"),null);
    }
    assert.equal((await request("/favicon.ico")).status,204);
    for(const path of ["/dashboard","/app.js","/api/feedback","/api/feedback/recent","/api/feedback/memory","/api/changes"]){
      assert.equal((await request(path)).status,403);
    }
    const health=await (await request("/api/health")).json();
    assert.equal(health.mode,"browser");
    assert.equal(health.database,"disconnected");
    assert.equal(health.acceptingFeedback,false);
    assert.equal((await post(request,["Offline"])).status,503);
  }
});
test("owner can open the dashboard while visitors only get the upload page",async t=>{
  const password=randomBytes(24).toString("hex");
  const request=await serve(t,{demo:false,password});
  assert.match(await (await request("/")).text(),/Upload CSV/);
  for(const path of ["/dashboard","/api/feedback","/api/feedback/recent","/api/feedback/summary","/api/feedback/memory","/api/changes"]){
    assert.equal((await request(path)).status,401);
  }
  const headers={authorization:"Basic "+Buffer.from("admin:"+password).toString("base64")};
  const response=await request("/dashboard",{headers});
  assert.equal(response.status,200);
  assert.match(response.headers.get("cache-control"),/no-store/);
  assert.equal((await request("/api/changes",{method:"POST",headers})).status,415);
});

function post(request,messages,source="csv",headers={}) {
  return request("/api/submissions",{method:"POST",headers:{"content-type":"application/json",...headers},
    body:JSON.stringify({messages,source,severity:"critical",untrusted:true})});
}
test("one validated batch reaches storage, with no private fields in the receipt",async t=>{
  const saved=[];
  const request=await serve(t,{demo:false,connected:()=>true,save:async rows=>{saved.push(...rows);return rows;}});
  assert.equal((await (await request("/api/health")).json()).acceptingFeedback,true);
  const response=await post(request,["  Uploads are great  ","Slow search"]);
  assert.equal(response.status,201);
  assert.deepEqual(await response.json(),{success:true,count:2});
  assert.deepEqual(saved[0],{message:"Uploads are great",source:"csv",sentiment:"positive",theme:"File handling"});
  assert.equal(saved[1].sentiment,"negative");
  assert.equal((await post(request,["Single message"],"website")).status,201);
  assert.equal(saved[2].source,"website");
  assert.equal((await request("/api/submissions")).status,403);
});
test("invalid rows, invalid source, cross-site requests and oversized bodies never write",async t=>{
  let writes=0;
  const request=await serve(t,{demo:false,connected:()=>true,save:async rows=>{writes++;return rows;}});
  for(const invalid of [[],["ok"," "],[null],[{"$set":"x"}],["a".repeat(2001)],Array(101).fill("x")]){
    assert.equal((await post(request,invalid)).status,400);
  }
  assert.equal((await post(request,["One","Two"],"website")).status,400);
  assert.equal((await post(request,["No"],"app")).status,400);
  assert.equal((await post(request,["No"],"csv",{"sec-fetch-site":"cross-site"})).status,403);
  assert.equal((await post(request,["No"],"csv",{"content-type":"text/plain"})).status,415);
  assert.equal((await post(request,["a".repeat(530000)])).status,413);
  assert.equal(writes,0);
});
test("batch limits and failed writes give no false acknowledgement",async t=>{
  const request=await serve(t,{demo:false,connected:()=>true,save:async ()=>{throw Error("sensitive");}});
  const result=await post(request,Array(100).fill("One"));
  assert.equal(result.status,503);
  assert.doesNotMatch(await result.text(),/sensitive/);
  await post(request,Array(100).fill("Two"));
  assert.equal((await post(request,["Three"])).status,429);
});
