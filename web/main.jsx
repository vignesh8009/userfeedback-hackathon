import React, {useState, useEffect, useMemo, useRef} from "react";
import {createRoot} from "react-dom/client";
import {ResponsiveContainer, PieChart, Pie, Legend, Tooltip, XAxis, YAxis, CartesianGrid, BarChart, Bar} from "recharts";
import {analyze, summarize, downloadReport, channels, levels, tones} from "./report.js";
import "./dashboard.css";

const title = word=>word.charAt(0).toUpperCase()+word.slice(1);
const labels = {website:"Website", app:"App", email:"Email", social:"Social Media", survey:"Survey", csv:"CSV", other:"Other"};
const colors = ["#22c55e","#ef4444","#64748b","#f59e0b"];
const memoryKey = "feedback-synthesizer.session.v1";
function readSession(){
  try {
    const data = JSON.parse(sessionStorage.getItem(memoryKey) || "[]");
    return Array.isArray(data) ? data.slice(-1000).map(analyze) : [];
  } catch {return [];}
}

function Heading({children,detail}) {
  return <div className="heading"><h2>{children}</h2><p>{detail}</p></div>;
}

function Dashboard() {
  const [rows,setRows]=useState(readSession);
  const [server,setServer]=useState(false);
  const [checking,setChecking]=useState(true);
  const [syncText,setSyncText]=useState("");
  const [single,setSingle]=useState(null);
  const [draft,setDraft]=useState("");
  const [channel,setChannel]=useState("website");
  const [note,setNote]=useState("");
  const [pending,setPending]=useState("");
  const [upload,setUpload]=useState([]);
  const [filename,setFilename]=useState("");
  const [hint,setHint]=useState("");
  const file=useRef(null);
  const reading=useRef(0);
  const busy=!!pending;
  const report=useMemo(()=>summarize(rows),[rows]);

  async function refresh(announce=true) {
    setChecking(true);
    let active=false;
    try {
      const response=await fetch("/api/health",{cache:"no-store",signal:AbortSignal.timeout(10000)});
      active=response.ok && (await response.json()).acceptingFeedback===true;
    } catch {active=false;}
    setServer(active);
    setChecking(false);
    if(announce){
      setRows(old=>[...old]);
      setSyncText(active?"Dashboard refreshed. Online collection is connected.":"Dashboard refreshed from this tab.");
      setTimeout(()=>setSyncText(""),3500);
    }
  }
  useEffect(()=>{refresh(false);},[]);
  function clearFile(){
    reading.current++;
    if(file.current) file.current.value="";
    setFilename("");
    setUpload([]);
    setHint("");
  }
  async function selectFile(chosen) {
    if(!chosen || busy) return;
    const id=++reading.current;
    setFilename(chosen.name);
    setUpload([]);
    setHint("Reading CSV file…");
    try {
      if(!/\.csv$/i.test(chosen.name)) throw Error("Choose a .csv file.");
      if(chosen.size>256*1024) throw Error("Choose a CSV of 256 KB or less.");
      const data=await chosen.text();
      if(id!==reading.current)return;
      const parsed=Metrics.parseCSV(data,{singleMessageColumn:true});
      if(parsed.length>100)throw Error("Please import up to 100 records at a time.");
      const invalid=parsed.findIndex(r=>r.message.length>2000 || r.message.includes("\u0000"));
      if(invalid>=0)throw Error("Check message "+(invalid+1)+". Use at most 2,000 characters.");
      setUpload(parsed);
      setHint(parsed.length+" feedback records found.");
    } catch(error) {
      if(id===reading.current) setHint(error.message);
    }
  }

  async function processBatch(items,kind){
    if(!items.length || checking || busy)return;
    const isCsv=kind==="csv";
    const notify=isCsv?setHint:setNote;
    setPending(kind);
    notify("Analyzing feedback…");
    try {
      const batch=items.map(analyze);
      if(server){
        const response=await fetch("/api/submissions",{
          method:"POST",headers:{"Content-Type":"application/json"},
          body:JSON.stringify({source:kind,messages:batch.map(r=>r.message),channels:batch.map(r=>r.source)}),
          signal:AbortSignal.timeout(45000)
        });
        const result=await response.json();
        if(!response.ok || !result.success || result.count!==batch.length){
          throw Error(result.message || "Could not confirm the submission.");
        }
      }
      const next=rows.concat(batch).slice(-1000);
      setRows(next);
      try {sessionStorage.setItem(memoryKey,JSON.stringify(next));} catch { /* Refresh still works in memory. */ }
      if(isCsv){clearFile();} else {setSingle(batch[0]);setDraft("");}
      notify((isCsv?"✅ Imported "+batch.length+" records.":"✅ Feedback analyzed.")+
        (server?" Saved online.":" Results are in this tab only."));
    } catch(error) {
      notify(error.name==="Error"?error.message:"Could not confirm the submission. Your input is still here.");
    } finally {setPending("");}
  }
  function submit(event){
    event.preventDefault();
    if(!draft.trim()){setNote("Please enter feedback.");return;}
    processBatch([{message:draft,source:channel}],"website");
  }
  const help=server?"Messages and their source will be shared with the site owner.":"Analysis uses keywords in this tab. Nothing is saved online.";
  return <>
    <header className="mast">
      <div>
        <div className="kicker">AI PRODUCT INTELLIGENCE</div>
        <h1>User Feedback Synthesizer</h1>
        <p>Turn scattered customer feedback into actionable product insights.</p>
      </div>
      <button className="refresh" onClick={()=>refresh()} disabled={checking || busy}>↻ Refresh Intelligence</button>
    </header>
    <div className="toast" role="status">{syncText}</div>
    <section className="paper composer">
      <Heading detail="Submit customer feedback to identify sentiment, theme and severity.">💬 Analyze New Feedback</Heading>
      <form onSubmit={submit}>
        <textarea aria-label="Customer feedback" rows="4" maxLength="2000" placeholder="Example: The dashboard is extremely slow after the latest update..."
          value={draft} onChange={event=>{setDraft(event.target.value);setNote("");}} disabled={busy}/>
        <div className="controls">
          <select aria-label="Feedback source" value={channel} onChange={event=>setChannel(event.target.value)} disabled={busy}>
            {channels.map(key=><option value={key} key={key}>{labels[key]}</option>)}
          </select>
          <button type="submit" disabled={checking||busy}>{pending==="website"?"Analyzing…":"🤖 Analyze Feedback"}</button>
        </div>
        {server && <p className="disclosure">{help}</p>}
        <div className="notice" role="status">{note}</div>
      </form>
      {single && <div className="result">
        <h3>🤖 Analysis Result</h3>
        <div className="fields">{["sentiment","theme","category","severity"].map(key=>
          <div key={key}><span>{title(key)}</span><b className={key==="severity" || key==="sentiment"?single[key]:""}>{single[key]}</b></div>)}</div>
        <p>{single.next}</p>
      </div>}
    </section>

    <section className="paper bulk">
      <div className="importer">
        <Heading detail="Upload multiple customer feedback records for analysis.">📂 Bulk CSV Feedback Upload</Heading>
        <div className="drop" onDragOver={event=>event.preventDefault()} onDrop={event=>{
          event.preventDefault();
          if(!busy && event.dataTransfer.files.length===1) selectFile(event.dataTransfer.files[0]);
        }}>
          <input type="file" ref={file} aria-label="Upload CSV" accept=".csv,text/csv" disabled={busy}
            onChange={event=>selectFile(event.target.files[0])}/>
          {filename && <div className="selected"><strong>📄 {filename}</strong>
            <button className="subtle" disabled={busy} onClick={clearFile}>Clear</button></div>}
          <div className="notice" id="csv-status" role="status">{hint}</div>
          {upload.length>0 && <button id="import" disabled={checking||busy} onClick={()=>processBatch(upload,"csv")}>
            {pending==="csv"?"Analyzing CSV…":"🚀 Analyze & Import "+upload.length+" Records"}</button>}
        </div>
        {upload.length>0 && <div className="preview">
          <h3>CSV Preview</h3><p>Showing the first {Math.min(10,upload.length)} records.</p>
          <div className="scroll"><table><thead><tr><th>#</th><th>Message</th><th>Source</th></tr></thead>
          <tbody>{upload.slice(0,10).map((entry,i)=><tr key={i}><td>{i+1}</td><td>{entry.message}</td><td>{entry.source}</td></tr>)}</tbody>
          </table></div>
        </div>}
        <div className="links"><span>{help}</span><a href="/feedback-template.csv" download>CSV template</a></div>
      </div>
    </section>
    <Results rows={rows} report={report}/>
    {rows.length>0 && <div className="tools">
      <button id="download" onClick={()=>downloadReport(rows)}>Download results</button>
      <button className="subtle" disabled={busy} onClick={()=>{
        try {sessionStorage.removeItem(memoryKey);} catch {}
        setRows([]);setNote("");setSingle(null);clearFile();
      }}>Clear this tab</button>
    </div>}
    <footer><strong>User Feedback Synthesizer</strong><span>{server?"MongoDB connected":"Browser analysis"}</span></footer>
  </>;
}

function Results({rows,report}) {
  const {count,heights,themes,trend}=report;
  const sentiment=tones.map((tone,i)=>({name:title(tone),value:count[tone],fill:colors[i]})).filter(t=>t.value);
  const severity=levels.map((level,i)=>({name:title(level),value:heights[i]}));
  const cards=[
    ["💬","Total Feedback",rows.length],["⚠️","Negative Feedback",count.negative],
    ["🔥","High Severity",heights[2]+heights[3]],["🧠","Feedback Themes",themes.length]
  ];
  return <>
    <div className="stats">
      {cards.map(([symbol,label,number])=><div className="metric" key={label}>
        <div aria-hidden="true">{symbol}</div><div><span>{label}</span><strong>{number}</strong></div>
      </div>)}
    </div>
    <div className="charts">
      <section className="paper">
        <Heading detail="Overall customer sentiment">Sentiment Distribution</Heading>
        <div className="plot">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart><Pie data={sentiment} dataKey="value" nameKey="name" outerRadius="78%" label animationDuration={600}/>
              <Tooltip/><Legend/></PieChart>
          </ResponsiveContainer>
        </div>
      </section>
      <section className="paper">
        <Heading detail="Priority distribution">Issue Severity</Heading>
        <div className="plot">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={severity}><CartesianGrid strokeDasharray="3 3"/><XAxis dataKey="name" fontSize={13}/>
              <YAxis allowDecimals={false} width={36}/><Tooltip/><Bar dataKey="value" fill="#6366f1" radius={[8,8,0,0]} animationDuration={600}/>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>
    </div>
    <section className="paper">
      <Heading detail="Recurring topics across customer feedback">🔥 Top Feedback Themes</Heading>
      <div className="tiles">
        {!themes.length && <p className="empty">No themes available.</p>}
        {themes.map((t,i)=><article key={t.name}>
          <div className="between"><b>#{i+1}</b><span className={"tag "+t.severity}>{t.severity}</span></div>
          <h3>{t.name}</h3>
          <p>{t.positive} positive · {t.negative} negative · {t.n-t.negative-t.positive} neutral or mixed</p>
          <div className="between"><strong>{t.n} {t.n===1?"mention":"mentions"}</strong>
            <span className={"tag "+t.sentiment}>{t.sentiment}</span></div>
        </article>)}
      </div>
    </section>
    <section className="paper trends">
      <div className="between"><Heading detail="How user feedback is changing over time">📈 Emerging Trends</Heading>
        <span className="tag">{trend.label}</span></div>
      <p>{trend.summary}</p>
      {trend.items.length===0 && <p className="empty">No trends available.</p>}
      {trend.items.map(t=><div key={t.name} className="between shift"><b>{t.name}</b><span>{t.a} → {t.b} mentions</span></div>)}
    </section>
    <section className="paper">
      <Heading detail="Automatically generated from feedback themes, severity and sentiment">🎯 Recommended Product Actions</Heading>
      <div className="tiles recommendations">
        {!themes.length && <p className="empty">No recommendations available.</p>}
        {themes.map(t=>{
          const urgent=["critical","high"].includes(t.severity);
          const good=!urgent && t.sentiment==="positive";
          return <article key={t.name} className={urgent?"urgent":good?"good":"review"}>
            <b>{urgent?"HIGH PRIORITY":good?"POSITIVE SIGNAL":"MEDIUM PRIORITY"}</b><h3>{t.name}</h3>
            <p>{good?"Keep what customers value and check for regressions after the next release.":t.next}</p>
          </article>;
        })}
      </div>
    </section>
    <section className="paper">
      <Heading detail="Feedback patterns observed around product releases">🔗 Product Change Correlations</Heading>
      <p className="empty">No release history is available in this tab.</p>
    </section>
    <section className="paper">
      <Heading detail="Relevant historical feedback recalled from long-term memory">🧠 Hindsight Memory</Heading>
      <p className="empty">Historical feedback is private to the site owner.</p>
    </section>
  </>;
}

createRoot(document.querySelector("#root")).render(<Dashboard/>);
