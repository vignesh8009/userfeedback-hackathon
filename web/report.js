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
    date:Number.isInteger(input.date)?input.date:Metrics.day(Date.now()),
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
  const days = [...new Set(records.map(r=>r.date))].sort((a,b)=>a-b);
  let trend={label:"stable",summary:records.length?"Add feedback from another date to compare changes.":"No trend summary available.",items:[]};
  if (days.length>1) {
    const [previous,current]=days.slice(-2);
    const first=records.filter(r=>r.date===previous);
    const last=records.filter(r=>r.date===current);
    const change=Math.round(Metrics.rate(last)-Metrics.rate(first));
    trend={
      label:change>0?"worsening":change<0?"improving":"stable",
      summary:`Negative feedback went from ${Math.round(Metrics.rate(first))}% on ${Metrics.iso(previous)} to ${Math.round(Metrics.rate(last))}% on ${Metrics.iso(current)}.`,
      items:themes.map(t=>{
        const a=first.filter(r=>r.theme===t.name).length;
        const b=last.filter(r=>r.theme===t.name).length;
        return {name:t.name,a,b};
      }).filter(t=>t.a!==t.b).sort((a,b)=>Math.abs(b.b-b.a)-Math.abs(a.b-a.a)).slice(0,6)
    };
  }
  return {count,heights,themes,trend};
}

function downloadReport(rows) {
  const link=document.createElement("a");
  link.href=URL.createObjectURL(new Blob(["\uFEFF",Metrics.csv(rows)],{type:"text/csv;charset=utf-8"}));
  link.download="feedback-analysis.csv";
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),5000);
}

export {analyze, summarize, downloadReport, channels, levels, tones};
