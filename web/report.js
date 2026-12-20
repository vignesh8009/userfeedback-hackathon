const channels = ["website","app","email","social","survey","csv","other"];
const topics = [
  [/dashboard.*(?:slow|latency|load|freeze)|(?:slow|latency).*dashboard/i, "Dashboard performance", "Performance", "Measure dashboard load times and check the slowest queries."],
  [/\b(?:password|login|log[ -]?in|sign[ -]?in|sign[ -]?up|otp|authentication)\b/i, "Account access", "Authentication", "Test the sign-in and recovery flow across devices."],
  [/bill(?:ing)?|charg(?:e|ed)|refund|pay(?:ment)?|checkout|price|pricing/i,"Payments and billing","Billing","Trace the checkout and payment confirmation steps."],
  [/export|import|download|upload|\bcsv\b|report/i,"Reports and exports","File handling","Check exported rows and fields against the source data."],
  [/notif|alerts?|reminders?|emails?/i,"Notifications","Communication","Check delivery delays, frequency and notification settings."],
  [/crash|freez|slow|speed|lag|latency|load|fast|unresponsive/i,"Performance","Reliability","Measure response times and investigate the slowest requests."],
  [/search|filter/i,"Search and filters","Usability","Review the searches and filters that failed to return expected results."],
  [/support|helpdesk|customer service/i,"Customer support","Service","Review response times and follow up on unresolved requests."],
  [/color|dark mode|design|layout|interface|navigation|menu|easy|confusing/i,"User experience","Usability","Test the main navigation paths with customers."],
  [/feature|request|would like|please add/i,"Feature requests","Product","Compare the requested changes with the product roadmap."],
];
const tones = ["positive","negative","neutral","mixed"];
const levels = ["low","medium","high","critical"];

function analyze(input) {
  const message = input.message.trim();
  const match = topics.find(([pattern])=>pattern.test(message));
  const source = channels.includes(input.source) ? input.source : "other";
  const critical = /data loss|lost (?:all )?(?:my |our )?data|security breach|data leak|double charged|charged twice|unusable|outage|cannot access/i.test(message);
  const severe = /crash|broken|unable|blocked|fails?|failed|freez|won't (?:open|load)|not working|can(?:not|'t) (?:log|sign)|extremely slow/i.test(message);
  const positive = /\b(great|excellent|loved?|amazing|helpful|easy|perfect|thanks?|fast|smooth|happy|awesome|improved|intuitive|fantastic|better|quick|useful|good|beautiful|reliable)\b/i.test(message.replace(/\b(?:not|never|isn't) (?:very )?\w+/ig,""));
  const negative = critical || severe || /\b(bad|hate|slow|error|missing|terrible|bugs?|difficult|confusing|frustrating|delayed|wrong|frustrated|poor|unhappy|expensive|annoying|unreliable|laggy|unresponsive)\b|(?:not|isn't) (?:very )?(?:useful|fast|good|happy|easy|work|helpful)|doesn't work/i.test(message);
  const estimated = positive && negative ? "mixed" : negative ? "negative" : positive ? "positive" : "neutral";
  const sentiment = tones.includes(input.sentiment) ? input.sentiment : estimated;
  const severity = levels.includes(input.severity) ? input.severity : critical ? "critical" : severe ? "high" : negative || sentiment==="negative" ? "medium" : "low";
  return {message,source,sentiment,severity,category:match?.[2] || "Other",
    date:Number.isInteger(input.date)?input.date:null,
    dateOrigin:input.dateOrigin || (Number.isInteger(input.date)?"provided":"undated"),
    theme:input.theme && input.theme!=="Uncategorized" ? input.theme.slice(0,90) : match?.[1] || "General feedback",
    next:match?.[3] || "Review the feedback and ask for specific examples before prioritizing changes."};
}

function summarize(records) {
  const count = Metrics.counts(records);
  const heights = levels.map(level=>records.filter(r=>r.severity===level).length);
  const themes = Metrics.groups(records,"theme").map(({name,n,items})=>{
    const c=Metrics.counts(items);
    const top=Math.max(...tones.map(t=>c[t]));
    const winners=tones.filter(t=>c[t]===top);
    return {name,n,sentiment:winners.length===1?winners[0]:"mixed",severity:levels[Math.max(...items.map(item=>levels.indexOf(item.severity)))],
      negative:c.negative,positive:c.positive,next:items[0].next};
  });
  return {count,heights,themes,trend:trendReport(records,themes)};
}

function fmtPercent(n,total) {
  return Number((100*n/total).toFixed(1))+"%";
}

function compareGroups(before,after) {
  if (!before.length || !after.length) return null;
  const a=Metrics.counts(before).negative;
  const b=Metrics.counts(after).negative;
  const delta=Number((100*(b/after.length-a/before.length)).toFixed(1));
  const left=new Map(Metrics.groups(before,"theme").map(group=>[group.name,group.n]));
  const right=new Map(Metrics.groups(after,"theme").map(group=>[group.name,group.n]));
  const movements=[...new Set([...left.keys(),...right.keys()])].map(name=>{
    const from=left.get(name)||0;
    const to=right.get(name)||0;
    return {name,from,to,shareChange:to/after.length-from/before.length};
  }).sort((u,v)=>Math.abs(v.shareChange)-Math.abs(u.shareChange)||v.to-u.to||u.name.localeCompare(v.name));
  return {
    from:{negative:a,n:before.length,rate:fmtPercent(a,before.length)},
    to:{negative:b,n:after.length,rate:fmtPercent(b,after.length)},
    delta,movements:movements.slice(0,5)
  };
}

function trendReport(rows,themes) {
  const dated = rows.filter(row=>Number.isInteger(row.date)&&row.dateOrigin!=="legacy");
  const days=[...new Set(dated.map(r=>r.date))].sort((a,b)=>a-b);
  if(days.length<2) {
    return {days,dated,label:rows.length?"Snapshot":"Awaiting feedback",items:themes.slice(0,5)};
  }
  const [from,to]=days.slice(-2);
  const comparison=compareGroups(dated.filter(r=>r.date===from),dated.filter(r=>r.date===to));
  const label=comparison.delta===0?"Stable":comparison.delta<0?"Improving":"Worsening";
  return {label,days,dated,from,to,comparison};
}

function mentionsChange(row) {
  return /\b(?:updates?|updated|upgrades?|upgraded|releases?|released|rollout|rolled out|redesign(?:ed)?|patch(?:es|ed)?|new (?:version|layout|interface|design|feature|dashboard)|version\s+\d+(?:\.\d+)*|v\d+(?:\.\d+)+)\b/i.test(row.message);
}

function releaseReport(rows,mode,value) {
  if (!value) return null;
  if (mode==="order") {
    const split=Number(value);
    if (!Number.isInteger(split)||split<1||split>=rows.length) return null;
    return compareGroups(rows.slice(0,split),rows.slice(split));
  }
  if(mode!=="date")return null;
  const cutoff=Metrics.day(value);
  if(cutoff===null)return null;
  const valid=rows.filter(r=>Number.isInteger(r.date)&&r.dateOrigin!=="legacy");
  return compareGroups(valid.filter(r=>r.date<cutoff),valid.filter(r=>r.date>=cutoff));
}

function downloadReport(rows) {
  const link=document.createElement("a");
  link.href=URL.createObjectURL(new Blob(["\uFEFF",Metrics.csv(rows)],{type:"text/csv;charset=utf-8"}));
  link.download="feedback-analysis.csv";
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),5000);
}

export {analyze, summarize, downloadReport, channels, levels, tones, fmtPercent, mentionsChange, releaseReport};
