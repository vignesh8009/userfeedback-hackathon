const express = require("express");
const path = require("node:path");
const mongoose = require("mongoose");
const cors = require("cors");
const { protectDashboard } = require("./hosted-access");
const { submissions } = require("./submissions");
require("dotenv").config();

function createApp({hosted, demo, password, save, connected = ()=>mongoose.connection.readyState===1}) {
  const app = express();
  const frontend = path.join(__dirname,"..","frontend");
  const available = ()=>!demo && connected();
  app.disable("x-powered-by");
  if (hosted) app.set("trust proxy", 1);
  else app.use(cors());
  app.use((_req,res,next)=>{
    res.set({"X-Content-Type-Options":"nosniff","X-Frame-Options":"DENY","Referrer-Policy":"no-referrer"});
    next();
  });

  app.get("/api/health", (_req, res) => {
    const acceptingFeedback = available();
    // The browser can analyze files even when online submissions are disabled.
    res.set("Cache-Control","no-store").json({
      success:true,publicFeedback:true,interface:"synthesizer",reportVersion:3,acceptingFeedback,
      mode:acceptingFeedback ? "live" : "browser",
      database:demo ? "disabled" : acceptingFeedback ? "connected" : "disconnected"
    });
  });

  // Only these files and the write-only route are accessible before sign-in.
  const build = path.join(__dirname,"..","web","dist");
  app.use("/assets",express.static(path.join(build,"assets"),{
    maxAge:"365d",immutable:true,fallthrough:false,index:false,redirect:false
  }));
  app.get(["/","/index.html","/submit.html"],(_req,res)=>{
    res.set({"Cache-Control":"no-store","Content-Security-Policy":
      "default-src 'self'; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'"});
    res.sendFile("index.html",{root:build});
  });
  app.get("/favicon.ico",(_req,res)=>res.status(204).end());
  for (const asset of ["style.css","metrics.js","feedback-template.csv"]) {
    app.get("/"+asset,(_req,res)=>res.sendFile(asset,{root:frontend}));
  }
  app.use("/api/submissions",submissions({available,save}));
  if (hosted && !demo) app.use(protectDashboard(password));
  if (demo) {
    app.get("/api/summary", (_req,res) => res.json({success:true,demo:true}));
    app.use("/api", (_req,res) => res.status(404).json({success:false,message:"Demo mode"}));
  } else {
    app.use("/api",(_req,res,next)=>{
      if (!available()) return res.status(503).json({success:false,message:"Storage unavailable"});
      next();
    });
    app.use(express.json({limit:"64kb"}));
    app.use("/api/feedback", require("./routes/feedbackRoutes"));
    app.use("/api/changes", require("./routes/productChangeRoutes"));
  }
  app.get("/dashboard", (_req,res)=>res.sendFile("index.html",{root:frontend}));
  app.get("/app.js", (_req,res)=>res.sendFile("app.js",{root:frontend}));
  return app;
}

function databaseIssue(error,uri) {
  if (/localhost|127\.0\.0\.1|\[::1\]/i.test(uri)) return "local database address";
  if (error.code===18 || /authenticat|bad auth/i.test(error.message)) return "database login failed";
  if (/ENOTFOUND|querySrv|EAI_AGAIN/i.test(error.message)) return "database DNS lookup failed";
  if (error.name==="MongoParseError" || error.name==="MongoInvalidArgumentError") return "invalid connection string";
  if (/atlas|server selection|timed out|ECONN|TLS/i.test(error.message)) return "network or Atlas IP access";
  return "check database configuration";
}

async function start() {
  const hosted = process.env.RENDER === "true" || process.env.NODE_ENV === "production";
  const uri = process.env.MONGO_URI?.trim();
  const demo = hosted && !uri;
  const password = process.env.DASHBOARD_PASSWORD;
  if (hosted && !demo && !(password?.trim().length>=16)) {
    console.warn("Owner dashboard locked. Public submission does not require a password.");
  }
  const app = createApp({hosted,demo,password});
  async function connect() {
    try {
      await mongoose.connect(uri || "mongodb://127.0.0.1:27017/feedbackSynthesizer", {
        serverSelectionTimeoutMS:15000
      });
      console.log("Feedback storage connected.");
    } catch (error) {
      console.error("Feedback storage connection failed:",databaseIssue(error,uri || ""));
      if (hosted) setTimeout(connect,60000).unref();
      else throw error;
    }
  }
  const localAddress = /^mongodb(?:\+srv)?:\/\/(?:[^/]*@)?(?:localhost|127\.0\.0\.1|\[::1\])(?=[/:,?]|$)/i;
  if (hosted && (demo || localAddress.test(uri))) {
    console.log("Browser analysis enabled. Online collection needs a cloud database.");
  } else {
    await connect();
  }
  const port=Number(process.env.PORT || 5000);
  app.listen(port, "0.0.0.0", () => {
    console.log(`Feedback Intelligence listening on port ${port} (${mongoose.connection.readyState===1 ? "live" : "browser"})`);
  });
}
if (require.main === module) {
  start().catch(()=>{
    console.error("Startup failed. Check service settings.");
    process.exitCode=1;
  });
}
module.exports={createApp};
