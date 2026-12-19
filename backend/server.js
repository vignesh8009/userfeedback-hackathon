const express = require("express");
const path = require("node:path");
const mongoose = require("mongoose");
const cors = require("cors");
const { protectDashboard } = require("./hosted-access");
require("dotenv").config();

function createApp({hosted, demo, password}) {
  const app = express();
  app.disable("x-powered-by");
  if (hosted) app.set("trust proxy", 1);
  else app.use(cors());

  // Render can check readiness without authenticating or reading feedback.
  app.get("/api/health", (_req, res) => {
    const connected = mongoose.connection.readyState === 1;
    const ready = demo || connected;
    res.set("Cache-Control","no-store").status(ready ? 200 : 503).json({
      success:ready,
      mode:demo ? "demo" : "live",
      database:demo ? "disabled" : connected ? "connected" : "disconnected"
    });
  });

  if (hosted && !demo) app.use(protectDashboard(password));

  if (demo) {
    // No database or AI routes are loaded in the public preview.
    app.get("/api/summary", (_req,res) => res.json({success:true,demo:true}));
    app.use("/api", (_req,res) => res.status(404).json({success:false,message:"Demo mode"}));
  } else {
    app.use(express.json({limit:"64kb"}));
    const feedbackRoutes = require("./routes/feedbackRoutes");
    app.use("/api/feedback", feedbackRoutes);
    app.use("/api/changes", require("./routes/productChangeRoutes"));
  }
  app.use(express.static(path.join(__dirname, "..", "frontend")));
  return app;
}

async function start() {
  const hosted = process.env.RENDER === "true" || process.env.NODE_ENV === "production";
  const uri = process.env.MONGO_URI?.trim();
  const demo = hosted && !uri;
  const app = createApp({hosted,demo,password:process.env.DASHBOARD_PASSWORD});
  if (!demo) {
    await mongoose.connect(uri || "mongodb://127.0.0.1:27017/feedbackSynthesizer", {
      serverSelectionTimeoutMS:15000
    });
  }
  const port=Number(process.env.PORT || 5000);
  app.listen(port, "0.0.0.0", () => {
    console.log(`Feedback Intelligence listening on port ${port} (${demo ? "demo" : "live"})`);
  });
}

if (require.main === module) {
  start().catch(error=>{
    console.error(error.code === "NEEDS_PASSWORD"
      ? "Set DASHBOARD_PASSWORD to at least 16 characters before connecting live data."
      : "Startup failed. Check database configuration, Atlas network access and service settings.");
    process.exitCode=1;
  });
}
module.exports={createApp};
