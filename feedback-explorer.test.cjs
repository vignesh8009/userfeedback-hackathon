const test = require("node:test");
const assert = require("node:assert/strict");
const M = require("./frontend/metrics.js");
const row=(date,sentiment="negative",theme="Search",severity="medium")=>({message:"Example",date,source:"app",sentiment,theme,severity});
test("handles empty datasets and unclassified feedback",()=>{
  assert.equal(M.rate([]),null);
  assert.equal(M.rate([row(0,"unknown")]),null);
  assert.equal(M.counts([]).negative,0);
  assert.equal(M.normalize({message:"hello"}).sentiment,"unknown");
  assert.equal(M.day(null),null);
  assert.equal(M.day("unknown"),null);
  assert.equal(M.day("1970-01-01"),0);
  assert.equal(M.day("2026-11-03T00:00:00+05:30"),M.day("2026-11-02"));
});
test("release boundary belongs to the second window only",()=>{
  const {before,after,delta}=M.compare([row(null),row(2),row(3),row(9,"neutral"),row(10),row(10,"unknown"),row(16),row(17)],10,7);
  assert.equal(before.length,2);assert.equal(after.length,3);assert.equal(delta,50);
  assert.equal(M.compare([row(7)],10,7).delta,null);
});
test("severity is weighted once and prototype-like themes are supported",()=>{
  const ranks=M.priorities([row(1),row(2),row(3,"negative","__proto__","high"),row(4,"positive","Praise")]);
  assert.equal(ranks.length,2);assert.equal(ranks[0].name,"__proto__");assert.equal(ranks[0].score,3);
});
test("exported CSV preserves quotes, line breaks and commas",()=>{
  const r={...row(20000),message:'First, "too slow"\nSecond line'};
  assert.deepEqual(M.parseCSV("\uFEFF"+M.csv([r])),[r]);
  assert.equal(M.parseCSV("text,source\r\nhello,app")[0].date,null);
  assert.throws(()=>M.parseCSV("message\n\"oops"));
  assert.throws(()=>M.parseCSV("wrong\nhello"));
  assert.throws(()=>M.parseCSV("message,theme\nhello"));
});
test("spreadsheet formulas are inert on export",()=>{
  const r=row(1);r.message="  =WEBSERVICE()";r.theme="+SUM(1)";
  assert.equal(M.csv([r]).includes("'  =WEBSERVICE()"),true);
  assert.equal(M.csv([r]).includes("'+SUM(1)"),true);
});
test("trend buckets include each dated record in range exactly once",()=>{
  const data=Array.from({length:130},(_,i)=>row(i));
  data.push(row(null));
  const series=M.series(data,5,116);
  assert.equal(series.length<=30,true);
  assert.equal(series.reduce((n,b)=>n+b.n,0),111);
  assert.equal(series.at(-1).end,116);
});
test("keyword filtering is case insensitive and combines fields",()=>{
  const data=[row(2),row(4,"positive")];
  assert.equal(M.search(data,"example APP NEGATIVE").length,1);
});

test("structured and unstructured memory recall remain distinct",()=>{
  const {parseMemory}=require("./memory-record");
  const parsed=parseMemory("Feedback:\nWorks!\n\nSentiment:\npositive\n\nTheme:\nNavigation\n\nSeverity:\nlow\n\nSource:\napp\n\nDate:\n2026-10-18");
  assert.equal(parsed.message,"Works!");
  assert.equal(parsed.source,"app");
  assert.equal(parsed.date,"2026-10-18");
  assert.equal(parseMemory("Someone asked about alerts.").sentiment,"unknown");
});
