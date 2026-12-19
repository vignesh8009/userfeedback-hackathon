const express = require("express");
const Feedback = require("./models/feedback");

// Keep the public endpoint independent of paid AI and the owner's memory bank.
function classify(message) {
  const positive = /\b(great|excellent|love|amazing|helpful|easy|perfect|thanks|fast|smooth)\b/i.test(message);
  const negative = /\b(bad|hate|broken|slow|crash(?:es|ed)?|freezes?|error|failed|missing|terrible|bug|difficult|confusing)\b|not work/i.test(message);
  const sentiment = positive && negative ? "mixed" : positive ? "positive" : negative ? "negative" : "neutral";
  const theme = [
    [/login|log in|sign in|password|sign up/i,"Account access"],
    [/export|download|upload|\bcsv\b/i,"File handling"],
    [/payment|billing|refund|checkout/i,"Payments"],
    [/crash|freez|slow|speed|lag|load time|fast/i,"Performance"],
    [/notification|alert|reminder/i,"Notifications"],
    [/search|navigation|layout|menu|design/i,"Usability"]
  ].find(([test])=>test.test(message))?.[1] || "Uncategorized";
  return {sentiment,theme};
}

function submissions({available, save = rows => Feedback.insertMany(rows)}) {
  const router = express.Router();
  const clients = new Map();
  let reset = 0;
  let requests = 0;
  let records = 0;
  const fail = (res,status,message)=>res.status(status).json({success:false,message});
  function limit(req,res,next) {
    res.set("Cache-Control","no-store");
    if (req.get("sec-fetch-site")==="cross-site") return fail(res,403,"Open the feedback page to submit.");
    if (!req.is("application/json")) return fail(res,415,"Send JSON feedback.");
    if (Date.now() >= reset) {
      reset = Date.now()+60000;
      clients.clear();
      requests = records = 0;
    }
    const client = clients.get(req.ip) || {requests:0,records:0};
    if (++requests>120 || ++client.requests>12) {
      res.set("Retry-After","60");
      return fail(res,429,"Please wait a minute before sending more feedback.");
    }
    clients.set(req.ip,client);
    res.locals.client = client;
    next();
  }

  router.post("/",limit,express.json({limit:"512kb",inflate:false}),async (req,res)=>{
    const {source,messages} = req.body || {};
    if (!["csv","website"].includes(source) || !Array.isArray(messages) ||
        !messages.length || messages.length > (source==="csv" ? 100 : 1)) {
      return fail(res,400,"Send one message or a CSV with up to 100 messages.");
    }
    const invalid = messages.findIndex(m=>typeof m!=="string" || !m.trim() || m.length>2000 || /\u0000/.test(m));
    if (invalid!==-1) return fail(res,400,`Check message ${invalid+1}. Use 1 to 2,000 characters.`);
    if (!available()) return fail(res,503,"Feedback storage is unavailable. Please try again later.");
    const client = res.locals.client;
    if (client.records+messages.length>200 || records+messages.length>1000) {
      res.set("Retry-After","60");
      return fail(res,429,"Please wait a minute before sending more feedback.");
    }
    client.records+=messages.length;
    records+=messages.length;
    const rows = messages.map(text=>{
      const message = text.trim();
      return {message,source,...classify(message)};
    });
    try {
      const saved = await save(rows);
      if (saved.length!==rows.length) throw Error("Incomplete write");
      res.status(201).json({success:true,count:saved.length});
    } catch (error) {
      console.error(error.code===13 ? "Feedback write denied by database." : "Feedback write could not be confirmed.");
      fail(res,503,"The server could not confirm your submission. Please check with the site owner.");
    }
  });
  router.use((error,_req,res,_next)=>{
    if (error.status===413) return fail(res,413,"Please split this file into smaller batches.");
    fail(res,400,"Could not read the feedback. Please check the file.");
  });
  return router;
}
module.exports = {submissions};
