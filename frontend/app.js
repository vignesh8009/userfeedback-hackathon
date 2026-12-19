"use strict";
const $ = selector => document.querySelector(selector);
const M = Metrics, today = M.day(Date.now());
const tones = {positive:"#58ecc5",neutral:"#ab9bff",negative:"#ff8d78",mixed:"#f6c469",unknown:"#a4b1c8"};
const paths = {
  overview:"M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z",
  inbox:"M4 4h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9l-6 4V6a2 2 0 0 1 1-2Z M7 9h10M7 13h6",
  releases:"M3 4v16h18M6 15l5-6 4 4 6-8M16 5h5v5",
  memory:"M10 4Q10 12 2 13Q10 14 10 22Q11 14 19 13Q11 12 10 4Z M19 2v6M16 5h6",
  plus:"M5 12h14M12 5v14", cross:"M6 6l12 12M6 18L18 6", arrow:"M4 12h16m-6-6 6 6-6 6",
  right:"M9 6l6 6-6 6", down:"M6 9l6 6 6-6", pause:"M8 6v12M16 6v12", play:"M7 5l12 7-12 7Z",
  clock:"M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3 2",
  calendar:"M3 5h18v16H3zM7 3v4M17 3v4M3 10h18",
  source:"M3 7l9-5 9 5-9 5zM3 12l9 5 9-5M3 17l9 5 9-5",
  refresh:"M20 10a8 8 0 0 0-14-4L3 9m0-6v6h6m-5 5a8 8 0 0 0 14 4l3-3m0 6v-6h-6",
  export:"M12 3v12M7 10l5 5 5-5M4 15v5h16v-5",
  upload:"M12 15V3M7 8l5-5 5 5M4 15v5h16v-5",
  search:"M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6",
  pulse:"M2 12h5l3-8 4 16 3-8h5", drag:"M4 7l3-3 3 3M7 4v11M20 17l-3 3-3-3m3 3V9",
  flag:"M5 21V4q4-2 7 0t8 0v10q-4 2-8 0t-7 0",
  bolt:"M14 2 4 14h7l-1 8 10-12h-7Z", website:"M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M3 12h18M12 3c-6 6-6 12 0 18 6-6 6-12 0-18Z",
  app:"M6 2h12v20H6zM11 19h2", email:"M3 5h18v14H3zM3 6l9 7 9-7",
  survey:"M5 4h14v17H5zM9 3h6v3H9zM9 11h6M9 15h4", social:"M5 4h14v13H9l-4 4z",
  pin:"M8 3h8l-1 7 4 5H5l4-5zM12 15v6", check:"M4 12l5 5L20 6",
  data:"M3 5c0-4 18-4 18 0s-18 4-18 0v14c0 4 18 4 18 0V5M3 12c0 4 18 4 18 0"
};
const icon=(key,size=17)=>`<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="${Object.hasOwn(paths,key)?paths[key]:paths.source}"/></svg>`;
const esc=value=>String(value??"").replace(/[&<>'"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;","'":"&#39;",'"':"&quot;"}[c]));
const cap=s=>esc(s[0]?.toUpperCase()+s.slice(1));
const fmt=n=>n.toLocaleString("en-US");
const percent=(v,n)=>n?Math.round(100*v/n)+"%":"—";
const dateLabel=(d,long=false)=>d===null?"Undated":new Date(M.iso(d)).toLocaleDateString("en-US",{month:"short",day:"numeric",year:long?"numeric":undefined,timeZone:"UTC"});
const dot=t=>`<i class="dot" style="--ink:${tones[t]}"></i>`;
const chip=t=>`<span class="chip" style="--ink:${tones[t]}">${dot(t)}${cap(t)}</span>`;
const empty=msg=>`<p class="empty">${esc(msg)}</p>`;
const button=(act,label,glyph,cls="",value="")=>`<button type="button" class="${cls}" data-do="${act}" data-value="${esc(value)}">${glyph?icon(glyph):""}${esc(label)}</button>`;
const tool=(act,label,glyph)=>`<button type="button" class="square" title="${esc(label)}" aria-label="${esc(label)}" data-do="${act}">${icon(glyph)}</button>`;
const options=(items,selected)=>items.map(([k,v])=>`<option value="${esc(k)}" ${String(k)===String(selected)?"selected":""}>${esc(v)}</option>`).join("");
const select=(key,items,selected,label,glyph="")=>`<label class="select">${glyph?icon(glyph):""}<select id="${key}" aria-label="${esc(label)}">${options(items,selected)}</select>${icon("down",14)}</label>`;
const pages={overview:"Overview",inbox:"Feedback",releases:"Release impact",memory:"Ask memory"};
const sources=["website","app","email","survey","social","csv","other"];
const motion=window.matchMedia("(prefers-reduced-motion: reduce)");
const modal=$("#modal");
let paused=motion.matches, orbit, page="overview", mode="demo", connected="", busy=false, loadError="";
let rows=[], releases=[], windowDays=30, channel="", tone="", topic="", query="", limit=25;
let selectedDay=today-10, span=7, releaseTheme="", pinned=new Set(), timer;
const act=(text,action,value="")=>`<button class="link" data-do="${action}" data-value="${esc(value)}">${text}${icon("arrow",15)}</button>`;
function toast(message) {
  clearTimeout(timer);$("#toast").textContent=message;$("#toast").hidden=false;
  timer=setTimeout(()=>$("#toast").hidden=true,4400);
}
function sample(){
  const examples=[
    ["Checkout", "Paying with a saved card takes seconds.", "Can I pay with two cards?", "Payment fails at the last step."],
    ["Performance","The dashboard feels much faster now.","How often does the dashboard refresh?","Reports freeze when I change the date range."],
    ["Mobile app","I can do everything on my phone now.","Is the tablet version available?","Opening an attachment closes the Android app."],
    ["Notifications","The weekly digest saves me time.","I would like a monthly summary.","Alerts arrive twice for every new comment."],
    ["Navigation","The new sidebar makes projects easy to find.","Where can I change my shortcuts?","I can't find archived workspaces anymore."],
    ["Data export","CSV exports open perfectly in my spreadsheet.","Could you add a PDF option?","The export drops my last column."],
    ["Sign in","Signing in with a passkey was effortless.","Can I add a second email address?","My reset link has already expired."],
    ["Support","Support fixed my issue in one chat.","Are you available on weekends?","I’ve been waiting two days for a reply."]
  ];
  let seed=2819;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const result=[];
  for (let age=0;age<90;age++){
    const volume=Math.round(7+rand()*9+3*Math.cos(age*.48)+(age<20?3:0));
    for(let i=0;i<volume;i++){
      const index=Math.floor(rand()*examples.length),topic=examples[index],s=rand();
      const sentiment=s<(index===0 && age<10 ? .73:index===1 && age>=10 ? .41:.18)?"negative":s<.41?"neutral":"positive";
      const level=sentiment==="negative"?(rand()<(index===0 ? .75:.22)?"high":"medium"):"low";
      result.push({date:today-age,source:sources[Math.floor(Math.pow(rand(),1.6)*5)],sentiment,severity:level,theme:topic[0],message:topic[{positive:1,neutral:2,negative:3}[sentiment]]});
    }
  }
  return result;
}
function dataset(kind,data,changes=[]){
  mode=kind;rows=data.slice().sort((a,b)=>(b.date??-Infinity)-(a.date??-Infinity));
  releases=changes;selectedDay=changes[0]?.day??today-10;
  windowDays=kind==="demo"?30:0;
  query=channel=tone=topic=releaseTheme="";pinned=new Set();limit=25;
}
function demo(){
  dataset("demo",sample(),[{day:today-10,title:"Checkout redesign"},{day:today-25,title:"Faster reporting"}]);
}
function scoped(){
  return channel?rows.filter(r=>r.source===channel):rows;
}
function current(){
  const all=scoped();
  return windowDays?M.between(all,today-windowDays+1,today+1):all;
}
function filtered(){
  return M.search(current().filter(r=>(!tone||r.sentiment===tone)&&(!topic||r.theme===topic)),query);
}

function overview(data){
  const totals=M.counts(data), previous=windowDays?M.between(scoped(),today-2*windowDays+1,today-windowDays+1).length:0;
  const change=previous?Math.round(100*(data.length-previous)/previous):null;
  const queue=M.priorities(data);
  const sentimentRows=M.tones.filter(t=>totals[t]||!["unknown","mixed"].includes(t)).map(t=>
    `<button class="legend-row" data-do="tone" data-value="${t}" style="--ink:${tones[t]}">
      ${dot(t)}<span>${cap(t)}</span><strong>${fmt(totals[t])}</strong><small>${percent(totals[t],data.length)}</small>${icon("right",14)}
    </button>`).join("");
  const themes=queue.slice(0,4).map(({name,n,high},i)=>`
    <button class="issue" data-do="theme" data-value="${esc(name)}">
      <span class="rank">${String(i+1).padStart(2,"0")}</span>
      <span><b>${esc(name)}</b><small>${n} ${n===1?"report":"reports"}${high?` · ${high} high or critical`:""}</small></span>
      ${pinned.has(name)?icon("pin"):spark(data.filter(r=>r.theme===name),i)}${icon("right",15)}
    </button>`).join("");
  const channels=M.groups(data,"source");
  const allTopics=M.groups(data,"theme").slice(0,6);
  return `${pinned.size?`<div class="tags pins">${[...pinned].map(name=>button("theme",name,"pin","",name)).join("")}</div>`:""}<div class="layout">
    <section class="panel hero">
      <div class="hero-data">
        <h2>${icon("pulse",21)} Sentiment pulse</h2>
        <div class="sum">${fmt(data.length)}</div>
        <div class="sub">Feedback entries ${change!==null?`<span class="change" title="Volume vs previous ${windowDays} days">${change>0?"+":""}${change}%</span>`:""}</div>
        <div class="rail">${M.tones.map(t=>totals[t]?`<i style="flex:${totals[t]};background:${tones[t]}"></i>`:"").join("")}</div>
        <div class="legend">${sentimentRows}</div>
      </div>
      <div class="art">
        <div class="projection"><canvas role="img" aria-label="Rotating 3D ring showing sentiment shares. Use the sentiment list for counts and filters."></canvas></div>
        ${tool("pause",paused?"Play animation":"Pause animation",paused?"play":"pause")}
        <small>${icon("drag",14)} Drag to rotate</small>
      </div>
    </section>
    <section class="panel priorities">
      <div class="section-head"><h2>${icon("bolt",20)} Priority themes</h2>${tool("explain","How priorities are ranked","flag")}</div>
      <div class="queue">${themes||empty("No complaints or urgent reports in this selection.")}</div>
      ${act("Review all issues","issues")}
    </section>
    <section class="panel activity">
      <div class="section-head"><h2>Feedback activity</h2><div class="keys">${dot("positive")}Positive ${dot("negative")}Negative</div></div>
      ${chart(data)}
    </section>
    <section class="panel channels">
      <div class="section-head"><h2>Channel mix</h2><small>${channels.length} sources</small></div>
      <div class="channel-list">${channels.map(({name,n})=>`<button data-do="channel" data-value="${esc(name)}">
        ${icon(name)}<span>${cap(name)}</span><span class="bar"><i style="width:${100*n/data.length}%"></i></span><b>${percent(n,data.length)}</b></button>`).join("")||empty("No channels to display.")}</div>
    </section>
  </div>
  <section class="panel latest"><div class="section-head"><h2>Top themes</h2>${act("Browse feedback","inbox")}</div>
    <div class="tags">${allTopics.map(g=>button("theme",`${g.name} · ${g.n}`,"","",g.name)).join("")||empty("No themes to display.")}</div>
    ${entries(data.slice(0,4))}
  </section>`;
}
function spark(data,i){
  const values=M.series(M.issues(data),today-(windowDays||30)+1,today+1,11).map(b=>b.n);
  const peak=Math.max(1,...values);
  const points=values.map((n,k)=>`${k*64/(values.length-1)},${23-19*n/peak}`).join(" ");
  return `<svg class="spark" viewBox="0 0 64 26" aria-hidden="true"><polyline fill="none" stroke="${[tones.negative,tones.mixed,tones.neutral,"#83b7ff"][i]}" stroke-width="1.8" stroke-linejoin="round" points="${points}"/></svg>`;
}
function chart(data){
  const dated=data.filter(r=>r.date!==null);
  if (!dated.length) return empty("Dated feedback will appear here.");
  const start=windowDays?today-windowDays+1:Math.min(dated.at(-1).date,dated[0].date-6);
  const end=windowDays?today+1:dated[0].date+1;
  const series=M.series(dated,start,end);
  const peak=Math.ceil(Math.max(4,...series.flatMap(b=>[b.positive,b.negative]))/4)*4;
  const x=i=>100*i/(series.length-1), y=n=>164-160*n/peak;
  const lines=["positive","negative"].map(t=>{
    const line=series.map((b,i)=>`${x(i)*6},${y(b[t])}`).join(" ");
    return `<defs><linearGradient id="${t}" x2="0" y2="1"><stop stop-color="${tones[t]}" stop-opacity=".23"/><stop offset="1" stop-color="${tones[t]}" stop-opacity="0"/></linearGradient></defs>
      <polygon points="0,164 ${line} 600,164" fill="url(#${t})"/>
      <polyline points="${line}" vector-effect="non-scaling-stroke" pathLength="1" stroke-linejoin="round" fill="none" stroke="${tones[t]}" stroke-width="2.3"/>`;
  }).join("");
  const labelCount=Math.min(5,series.length);
  return `<div class="chart">${[0,1,2,3,4].map(i=>`<div class="gridline" style="top:${y(peak*i/4)}px"><small>${peak*i/4}</small></div>`).join("")}
    <svg viewBox="0 0 600 168" width="100%" height="168" preserveAspectRatio="none" aria-hidden="true">${lines}</svg>
    <div class="dates">${Array.from({length:labelCount},(_,k)=>`<small>${dateLabel(series[Math.round(k*(series.length-1)/(labelCount-1))].start)}</small>`).join("")}</div>
    ${series.map((b,i)=>{
      const label=`${dateLabel(b.start)}${b.end>b.start+1?" – "+dateLabel(b.end-1):""} · ${b.positive} positive · ${b.negative} negative`;
      return `<button class="bin" data-do="bin" data-value="${b.start},${b.end}" aria-label="${label}" style="left:${x(i)}%;width:${100/series.length}%"><span style="--align:${x(i)}%">${label}</span></button>`;
    }).join("")}</div>`;
}
function entries(data){
  return data.map(r=>`<article class="row">
    <div><b>${esc(r.theme)}</b><p>${esc(r.message)}</p></div>
    ${chip(r.sentiment)}
    <small>${cap(r.source)}</small><small>${dateLabel(r.date,true)}</small>
  </article>`).join("") || empty("No matching feedback. Try another filter or a longer period.");
}
function inbox(){
  return `<section class="panel">
    <div class="filters">
      <label class="search">${icon("search")}<input type="search" id="search" placeholder="Search feedback" aria-label="Search feedback" value="${esc(query)}"></label>
      ${select("tone",[["","All sentiments"],...M.tones.map(t=>[t,cap(t)])],tone,"Sentiment")}
      ${select("topic",[["","All themes"],...M.groups(rows,"theme").map(g=>[g.name,g.name])],topic,"Theme")}
      ${button("clear","Reset","refresh","quiet")}
    </div>
    <div class="section-head"><h2 id="matches"></h2>${button("export","Export CSV","export")}</div>
    <div id="results"></div>
  </section>`;
}
function results(){
  const matches=filtered();
  $("#matches").textContent=`${fmt(matches.length)} ${matches.length===1?"entry":"entries"}`;
  $("#results").innerHTML=entries(matches.slice(0,limit))+(matches.length>limit?button("more","Load more","down","more"):"");
}
function replay(){
  const subset=scoped().filter(r=>!releaseTheme||r.theme===releaseTheme);
  const {before,after,a,b,delta}=M.compare(subset,selectedDay,span);
  const when=d=>dateLabel(d,true);
  const stat=(label,arr,value,day)=>`<section class="panel">
    <h2>${label} release</h2><div class="sum">${value===null?"—":value.toFixed(1)+"%"}</div>
    <p>${M.counts(arr).negative} negative out of ${arr.length-M.counts(arr).unknown} classified entries</p>
    <small>${when(day)} – ${when(day+span-1)}</small>
    <div class="rail"><i style="background:${tones.negative};width:${value||0}%"></i></div>
    ${entries(arr.filter(r=>r.sentiment==="negative").slice(0,3))}
    ${arr.length?button("bin","See all entries","inbox","",day+","+(day+span)):""}
  </section>`;
  return `<section class="panel replay"><h2>Compare negative feedback</h2>
    <p>Choose a release day and compare equal periods before and after it. The release day starts the second period. Dates use UTC.</p>
    <div class="filters">
      ${releases.length?select("release",[["","Custom date"],...releases.map(r=>[r.day,r.title])],selectedDay,"Product release","flag"):""}
      <input aria-label="Release day" type="date" id="releaseDay" value="${M.iso(selectedDay)}">
      ${select("span",[7,14,30].map(n=>[n,`${n} days each`]),span,"Comparison interval","calendar")}
      ${select("releaseTheme",[["","All themes"],...M.groups(rows,"theme").map(g=>[g.name,g.name])],releaseTheme,"Theme")}
    </div>
    <div class="notice">${icon("pulse")}<span>${delta===null?"Choose periods that both contain classified feedback.":`Negative feedback ${Math.abs(delta)<.05?"was unchanged":`${delta>0?"rose":"fell"} by ${Math.abs(delta).toFixed(1)} percentage points`}.`}
    ${selectedDay+span>today?" The second period is incomplete.":""} Changes alone cannot establish a cause.</span></div>
  </section><div class="pair">${stat("Before",before,a,selectedDay-span)}${stat("After",after,b,selectedDay)}</div>`;
}

function memory(){
  const live=mode==="live";
  return `<section class="panel ask">
    <div class="mark">${icon("memory",34)}</div>
    <h2>${live?"Ask feedback memory":"Search the feedback"}</h2>
    <p>${live?"Questions use the connected Hindsight bank across all dates and channels.":"Local search uses the current selection. Search by keyword or explore the reports below."}</p>
    <form id="ask"><input id="question" required maxlength="500" aria-label="Question or keywords" placeholder="${live?"What problems do customers mention most?":"Search for checkout, errors, support…"}">
      <button class="primary">${live?"Ask":"Search"} ${icon("arrow")}</button>
    </form>
    <div class="tags">${live?
      ["Which issues are recurring?","What are customers praising?"].map(q=>button("prompt",q,"","",q)).join("")+button("synthesis",connected==="mongo"?"Theme summary":"AI summary","memory"):
      button("issues","Priority reports","bolt")+button("tone","Positive feedback","pulse","","positive")}</div>
    <div id="answer" aria-live="polite"></div>
  </section>`;
}
function render(){
  orbit?.destroy();orbit=null;
  page=Object.hasOwn(pages,location.hash.slice(1))?location.hash.slice(1):"overview";
  $("nav").innerHTML=Object.entries(pages).map(([key,name])=>`<a href="#${key}" ${page===key?'aria-current="page"':""}>${icon(key)}${name}</a>`).join("");
  $("#actions").innerHTML=tool("sources","Data sources and CSV import","data")+button("add","Add feedback","plus","primary");
  const data=current();
  const status=busy&&mode==="demo"?"Demo · Connecting…":busy?"Connecting…":mode==="demo"?"Demo data":mode==="csv"?"CSV preview":loadError?"Saved view":connected==="mongo"?"MongoDB":"Hindsight";
  const controls=page==="memory"&&mode==="live"?"":select("source",[["","All channels"],...M.groups(rows,"source").map(g=>[g.name,g.name])],channel,"Channel","source")+
    (page==="releases"?"":select("days",[[7,"Last 7 days"],[30,"Last 30 days"],[90,"Last 90 days"],[0,"All time"]],windowDays,"Date range","calendar"));
  const content={overview,inbox,releases:replay,memory}[page](data);
  $("#content").innerHTML=`<div class="toolbar">
    <div class="title"><h1>${pages[page]}</h1><button class="status ${mode==="live"&&!loadError?"online":""}" data-do="sources">${dot(mode==="live"&&!loadError?"positive":"neutral")}${status}${icon("down",13)}</button></div>
    <div class="filters">${controls}${mode==="live"?tool("refresh","Refresh from server","refresh"):""}</div>
    </div>${loadError && mode==="live"?`<p class="notice">${esc(loadError)} Showing the last loaded data.</p>`:""}${content}
    <footer><span>${mode==="demo"?"Simulated feedback · Changes last for this session":mode==="csv"?"Local CSV preview · No uploads":connected==="mongo"?"Feedback database":"Recalled feedback memories"}</span>
    ${act("Data sources","sources")}</footer>`;
  if(page==="overview") {
    orbit=createOrbit($("canvas"),M.counts(data),paused);
    document.querySelectorAll(".legend-row").forEach(b=>{
      b.onmouseenter=b.onfocus=()=>orbit?.focus(b.dataset.value);
      b.onmouseleave=b.onblur=()=>orbit?.focus("");
    });
  }
  if(page==="inbox") results();
}
function navigate(dest){
  if(modal.open) modal.close();
  if(page===dest) render();else location.hash=dest;
  window.scrollTo(0,0);
}
function show(title,html,wide=false){
  modal.className=wide?"wide":"";
  modal.innerHTML=`<div class="section-head"><h2 id="dialogTitle">${esc(title)}</h2>${tool("close","Close","cross")}</div>${html}`;
  if(!modal.open) modal.showModal();
}
function evidence(title,items,heading=""){
  show(title,`${heading}<div class="section-head"><small>${fmt(items.length)} ${items.length===1?"entry":"entries"}</small></div>${entries(items.slice(0,80))}${items.length>80?empty("Showing the first 80 entries."):""}`,true);
}
function themeDetails(name){
  const data=current().filter(r=>r.theme===name);
  const channels=M.groups(data,"source");
  const problems=M.issues(data).length;
  evidence(name,data,`<p>${problems} negative or urgent out of ${data.length} entries across ${channels.length} channels.</p>
    <div class="tags">${button("pin",pinned.has(name)?"Unpin theme":"Pin for this session","pin","",name)}
    ${button("viewTopic","View in feedback","inbox","",name)}
    ${button("compare","Check release impact","releases","",name)}</div>`);
}
function sourceDialog(){
  show("Data sources",`
    <p>${mode==="live"?"Connected data stays separate from examples.":"Demo and imported data stay in this tab. Export your changes before switching datasets."}</p>
    <div class="source-buttons">
      ${button("refresh",busy?"Connecting…":"Connect to server","refresh")}
      ${button("demo","Load sample data","pulse")}
      <label class="file">${icon("upload")} Open CSV<input id="file" type="file" accept=".csv,text/csv"></label>
    </div>
    <p>CSV needs a message column. Include theme, source, sentiment, severity and date for richer analysis. Use YYYY-MM-DD for dates.</p>
    <small role="status" id="fileNote">${esc(loadError)}</small>`);
}
function add(){
  const live=mode==="live";
  show("Add feedback",`<p>${live?"This sends the entry to the connected server for analysis and storage.":"This adds an entry to the current tab only. Export CSV to keep a copy."}</p>
    <form id="add"><label>Customer message<textarea name="message" rows="4" maxlength="4000" required placeholder="What did the customer say?"></textarea></label>
      <label>Channel<select name="source">${options(sources.map(s=>[s,cap(s)]),"website")}</select></label>
      ${live?"":`<label>Theme<input name="theme" maxlength="70" placeholder="e.g. Checkout"></label>
        <div class="formpair"><label>Sentiment<select name="sentiment">${options(M.tones.map(t=>[t,cap(t)]),"neutral")}</select></label>
        <label>Severity<select name="severity">${options(["low","medium","high","critical"].map(s=>[s,cap(s)]),"low")}</select></label></div>`}
      <small role="alert" id="saveError"></small><button class="primary">${icon("plus")}${live?"Analyze and save":"Add to this view"}</button>
    </form>`);
}
async function api(url,body){
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),body||url.includes("summary")||url.includes("memory")||url.includes("themes")?45000:14000);
  try {
    const res=await fetch(url,{method:body?"POST":"GET",headers:body?{"Content-Type":"application/json"}:{},body:body?JSON.stringify(body):undefined,signal:controller.signal,cache:"no-store"});
    if(!res.ok) throw Error(`Server returned ${res.status}.`);
    const js=await res.json();
    if(js.success===false) throw Error("The server could not complete the request.");
    return js;
  } finally {clearTimeout(timer);}
}
async function connect(manual=false){
  if(busy) return;
  if(location.protocol==="file:") {loadError="Open the app through its server to use live data.";if(manual) toast(loadError);return;}
  busy=true;render();
  try {
    let result,changes=[],kind="mongo";
    try {result=await api("/api/feedback");}
    catch {result=await api("/api/explorer");kind="memory";}
    if(!Array.isArray(result.data)) throw Error("No feedback list.");
    if(kind==="mongo"){
      try{
        const records=await api("/api/changes");
        changes=records.data.map(v=>({title:v.title,day:M.day(v.releaseDate)})).filter(r=>r.day!==null);
      }catch{if(manual)toast("Release history unavailable. Pick a date manually.");}
    }
    const fresh=result.data.map(item=>M.normalize(kind==="mongo" && item.analyzedAt===null && item.theme==="Uncategorized"
      ? {...item,sentiment:"unknown",severity:"unknown"} : item)).filter(r=>r.message);
    if(mode==="live"&&connected===kind){
      rows=fresh.sort((a,b)=>(b.date??-Infinity)-(a.date??-Infinity));releases=changes;
      if(!rows.some(r=>r.source===channel)) channel="";
    }else dataset("live",fresh,changes);
    connected=kind;loadError="";
  } catch {
    loadError="Could not connect. Check that the feedback server is running and configured.";
    if(manual)toast(loadError);
  } finally {busy=false;render();}
}
async function save(form){
  if(busy) return;
  const item=Object.fromEntries(new FormData(form));
  if(!item.message.trim()) {$("#saveError").textContent="Enter a message first.";return;}
  if(mode==="live"){
    const btn=form.querySelector("button");
    btn.disabled=true;btn.textContent="Saving…";
    busy=true;
    try {
      await api("/api/feedback",{...item,feedback:item.message});
    } catch {
      const label="Save not confirmed. Refresh before retrying.";
      if(form.isConnected){$("#saveError").textContent=label;btn.disabled=false;btn.textContent="Retry save";}
      else toast(label);
      busy=false;return;
    }
    busy=false;modal.close();
    await connect(true);toast(connected==="mongo"?"Saved to the feedback database.":"Saved. Hindsight indexing may take a moment.");
  }else{
    rows.unshift(M.normalize({...item,date:M.iso(today)}));modal.close();toast("Added to this tab.");
  }
  channel=tone=topic=query="";navigate("inbox");
}
async function ask(question,summary=false){
  const answer=$("#answer");
  if(!question && !summary) return;
  if(mode!=="live"){
    const hits=M.search(current(),question);
    answer.innerHTML=`<h3>${hits.length} matches</h3>${entries(hits.slice(0,25))}`;
    return;
  }
  const token=Symbol();
  answer.request=token;answer.textContent="Looking up feedback…";
  try{
    const mongo=connected==="mongo";
    const response=summary?await api(mongo?"/api/feedback/themes":"/api/summary"):
      mongo?await api("/api/feedback/memory?query="+encodeURIComponent(question)):await api("/api/ask",{question});
    if(answer.request!==token)return;
    if(summary){
      const list=mongo?response.data?.themes:response.insights?.topThemes;
      const notes=[...(response.insights?.emergingProblems||[]),...(response.insights?.recommendedActions||[])];
      answer.innerHTML=(list||[]).map(t=>`<p><b>${esc(t.theme||t.name||t.title||t)}</b> ${esc(t.summary||t.description||t.sentiment||"")}</p>`).join("")+notes.map(n=>`<p>${esc(n)}</p>`).join("") || empty("No summary available.");
    }else if(mongo){
      const hits=response.data?.results||response.data||[];
      answer.innerHTML=hits.map(hit=>`<p>${esc(hit.text||hit.content||hit.memory||hit)}</p>`).join("")||empty("No memories returned.");
    }else answer.textContent=response.answer||"No answer returned.";
  }catch{if(answer.request===token)answer.textContent="Memory unavailable. Check the server and provider connection.";}
}

function exportCSV(){
  const data=filtered();
  if(!data.length) return toast("There are no matching entries to export.");
  const url=URL.createObjectURL(new Blob(["\uFEFF",M.csv(data)],{type:"text/csv;charset=utf-8"}));
  const link=document.createElement("a");
  link.href=url;link.download=`feedback-${M.iso(today)}.csv`;link.click();
  setTimeout(()=>URL.revokeObjectURL(url),3000);
}
document.addEventListener("click",e=>{
  const b=e.target.closest("[data-do]");
  if(!b)return;
  const action=b.dataset.do,value=b.dataset.value;
  if(busy&&["demo","refresh","add","sources"].includes(action))return toast("Please wait for the current request.");
  switch(action){
    case "pause":
      paused=!paused;orbit?.pause(paused);b.innerHTML=icon(paused?"play":"pause");
      b.title=paused?"Play animation":"Pause animation";b.setAttribute("aria-label",b.title);break;
    case "close":modal.close();break;
    case "sources":sourceDialog();break;
    case "demo":modal.close();loadError="";demo();navigate("overview");break;
    case "refresh":modal.close();connect(true);break;
    case "add":add();break;
    case "tone":case "inbox":case "viewTopic":
      query="";tone=action==="tone"?value:"";topic=action==="viewTopic"?value:"";limit=25;navigate("inbox");break;
    case "theme":themeDetails(value);break;
    case "compare":releaseTheme=value;navigate("releases");break;
    case "channel":channel=channel===value?"":value;render();break;
    case "clear":tone=topic=query=channel="";windowDays=0;limit=25;render();break;
    case "more":limit+=25;results();break;
    case "pin":
      if(pinned.has(value))pinned.delete(value);else pinned.add(value);
      render();themeDetails(value);break;
    case "bin":{
      const [a,z]=value.split(",").map(Number);
      const subset=page==="releases"&&releaseTheme?scoped().filter(r=>r.theme===releaseTheme):scoped();
      evidence(`${dateLabel(a,true)}${z>a+1?" – "+dateLabel(z-1,true):""}`,M.between(subset,a,z));break;
    }
    case "explain":show("How themes are ranked",`<p>Each negative or urgent report counts once. Critical reports score 5 points, high severity reports score 3, and other complaints score 1.</p><p>The first four themes have the most points. Small charts show the number of reports over the selected period, or the past 30 days for All time.</p>`);break;
    case "issues":evidence("Priority reports",M.issues(current()));break;
    case "export":exportCSV();break;
    case "prompt":$("#question").value=value;ask(value);break;
    case "synthesis":ask("",true);break;
  }
});
document.addEventListener("input",e=>{
  if(e.target.id==="search"){query=e.target.value;limit=25;results();}
});
document.addEventListener("change",async e=>{
  const {id,value}=e.target;
  switch(id){
    case "file":{
      const file=e.target.files[0];if(!file||busy)return;
      try{
        if(file.size>5*1024*1024) throw Error("Choose a CSV smaller than 5 MB.");
        const parsed=M.parseCSV(await file.text());
        if(!e.target.isConnected||!modal.open)return;
        dataset("csv",parsed);loadError="";navigate("overview");toast(`Opened ${parsed.length} entries in this tab.`);
      }catch(err){if($("#fileNote"))$("#fileNote").textContent=err.message;e.target.value="";}
      return;
    }
    case "source":channel=value;break;
    case "days":windowDays=Number(value);break;
    case "tone":tone=value;break;
    case "topic":topic=value;break;
    case "span":span=Number(value);break;
    case "release":if(!value)return $("#releaseDay").focus();selectedDay=Number(value);break;
    case "releaseTheme":releaseTheme=value;break;
    case "releaseDay":if(!value)return;selectedDay=M.day(value);break;
    default:return;
  }
  limit=25;render();$("#"+id)?.focus({preventScroll:true});
});
document.addEventListener("submit",e=>{
  e.preventDefault();
  if(e.target.id==="ask")ask($("#question").value.trim());
  if(e.target.id==="add")save(e.target);
});
modal.addEventListener("click",e=>{
  if(e.target!==modal)return;
  const r=modal.getBoundingClientRect();
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)modal.close();
});
window.addEventListener("hashchange",()=>{render();window.scrollTo(0,0);});
motion.addEventListener("change",()=>{paused=motion.matches;render();});
demo();
if(location.protocol==="file:") render();
else connect();
