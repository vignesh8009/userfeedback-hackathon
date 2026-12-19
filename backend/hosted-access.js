const { createHash, timingSafeEqual } = require("node:crypto");

const digest = value => createHash("sha256").update(value).digest();

// The hosted, single-owner dashboard uses the browser's built-in login dialog.
// The public write-only endpoint is mounted separately.
function protectDashboard(password) {
  if (!password || password.trim().length < 16) {
    return (_req,res)=>res.set("Cache-Control","no-store").status(403)
      .send("Owner access is disabled. Set a DASHBOARD_PASSWORD of at least 16 characters in Render to enable it.");
  }
  const expected = digest("Basic "+Buffer.from("admin:"+password).toString("base64"));
  const buckets = new Map();
  function limited(key, max) {
    const now = Date.now();
    let bucket = buckets.get(key);
    if (!bucket || now >= bucket.expires) {
      if (buckets.size >= 5000) {
        for (const [k,v] of buckets) if (now >= v.expires) buckets.delete(k);
        if (buckets.size >= 5000) return true;
      }
      bucket = {expires:now+60000, count:0};
      buckets.set(key,bucket);
    }
    return ++bucket.count > max;
  }

  return (req,res,next)=>{
    res.set({"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff",
      "X-Frame-Options":"DENY","Referrer-Policy":"no-referrer"});
    const tooMany=()=>res.status(429).set("Retry-After","60").send("Try again in one minute.");
    if (!timingSafeEqual(expected,digest(req.get("authorization") || ""))) {
      if (limited("login:"+req.ip,15)) return tooMany();
      return res.status(401).set("WWW-Authenticate",'Basic realm="Feedback Intelligence", charset="UTF-8"').send("Sign in to continue.");
    }
    if (/^\/api(?:\/|$)/i.test(req.path)) {
      if (req.get("sec-fetch-site")==="cross-site") return res.sendStatus(403);
      if (!["GET","HEAD"].includes(req.method) && !req.is("application/json")) return res.sendStatus(415);
      if (limited("api:"+req.ip,60)) return tooMany();
    }
    next();
  };
}
module.exports={protectDashboard};
