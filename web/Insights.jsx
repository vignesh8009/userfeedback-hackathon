import React, {useMemo, useState} from "react";
import {fmtPercent, mentionsChange, releaseReport} from "./report.js";

function SampleComparison({data,left,right}) {
  const {from,to,delta,movements}=data;
  return <div className="sample-comparison">
    <div className="sample-head">
      {[[from,left],[to,right]].map(([group,label])=><div key={label}>
        <strong>{label}</strong>
        <span>{group.negative} of {group.n} negative · {group.rate}</span>
      </div>)}
      <div>
        <strong>Negative feedback</strong>
        <span>{delta===0?"No change":(delta>0?"+":"")+delta+" percentage point"+(Math.abs(delta)===1?"":"s")}</span>
      </div>
    </div>
    <div className="movements">
      {movements.map(item=><div key={item.name}>
        <b>{item.name}</b>
        <span>{item.from} of {from.n} ({fmtPercent(item.from,from.n)}) → {item.to} of {to.n} ({fmtPercent(item.to,to.n)})</span>
      </div>)}
    </div>
  </div>;
}

export function TrendPanel({rows,trend}){
  const {days,dated,label,comparison,items}=trend;
  const total=rows.length;
  const repeated=items?.filter(t=>t.n>1).length;
  const detail=comparison?"Changes between the two latest feedback dates.":"Most common themes in your feedback.";
  return <section className="paper trends insights">
    <div className="between">
      <div className="heading"><h2>📈 Emerging Trends</h2><p>{detail}</p></div>
      <span className="tag">{label}</span>
    </div>
    {!total?<p>Analyze feedback or import a CSV to see recurring themes.</p>
      :comparison?<><SampleComparison data={comparison} left={Metrics.iso(trend.from)} right={Metrics.iso(trend.to)}/>
        <p className="muted">Comparing {comparison.from.n+comparison.to.n} of {total} responses. Only entries with known dates on these two days are included.</p></>
      :<>
        <p className="snapshot-summary">{total} {total===1?"response":"responses"} · {Metrics.counts(rows).negative} negative · {Metrics.issues(rows).length} negative or high priority</p>
        <div className="snapshot-rows">
          {items.map(t=><div className="snapshot-row" key={t.name}>
            <b>{t.name}</b>
            <progress value={t.n} max={total} aria-label={t.name+" share"} />
            <span>{t.n} of {total} ({fmtPercent(t.n,total)})</span>
          </div>)}
        </div>
        <p className="muted">{!repeated && total>1?"Each theme appears once. ":""}{days.length===1?"Only one confirmed date is available. ":""}For a time comparison, include a <b>date</b> column with at least two different dates in YYYY-MM-DD format.</p>
      </>}
    {rows.some(r=>r.dateOrigin==="legacy") && <p className="muted">Earlier imports may use the upload date. They count in your totals and are excluded from date comparisons.</p>}
  </section>;
}

function Record({entry,number}) {
  const valid=entry.dateOrigin!=="legacy" && Number.isInteger(entry.date);
  return <li className="record">
    <div className="record-details">
      <strong>#{number} · {entry.theme}</strong>
      <span>{entry.source}</span>
      {valid && <time dateTime={Metrics.iso(entry.date)}>{Metrics.iso(entry.date)}</time>}
      <span className={"tag "+entry.sentiment}>{entry.sentiment}</span>
    </div>
    <p>{entry.message}</p>
  </li>;
}

export function ReleasePanel({rows,trend}) {
  const [method,setMethod]=useState("");
  const [date,setDate]=useState("");
  const [split,setSplit]=useState("");
  const dates=trend.days;
  const canDate=dates.length>=2;
  const mode=canDate?(method||"date"):"order";
  const value=mode==="date"?date:split;
  const data=releaseReport(rows,mode,value);
  const mentions=useMemo(()=>rows.map((entry,i)=>({entry,number:i+1})).filter(r=>mentionsChange(r.entry)),[rows]);
  const total=rows.length;
  return <section className="paper insights release-panel">
    <div className="heading"><h2>🔗 Product Change Correlations</h2>
      <p>Review update mentions and compare feedback before and after a release.</p></div>
    {total===0?<p>Add feedback to check for mentions of a release or update.</p>:<>
      <div className="release-count"><b>{mentions.length} of {total}</b> {mentions.length===1?"response mentions":"responses mention"} an update, redesign or version.</div>
      {mentions.length>0 && <details className="release-quotes">
        <summary>Read matching feedback</summary>
        <ul>{mentions.map(r=><Record {...r} key={r.number}/>)}</ul>
      </details>}
      {total===1?<p>Add another response to compare two groups.</p>:<>
        <div className="comparison-tools">
          {canDate && <div className="switch" role="group" aria-label="Comparison method">
            <button type="button" aria-pressed={mode==="date"} onClick={()=>setMethod("date")}>By release date</button>
            <button type="button" aria-pressed={mode==="order"} onClick={()=>setMethod("order")}>By row order</button>
          </div>}
          {mode==="date"?<label>Release date
            <input type="date" value={date} min={Metrics.iso(dates[0]+1)} max={Metrics.iso(dates.at(-1))} onChange={e=>setDate(e.target.value)}/>
          </label>:<label>Last row before release
            <input type="number" inputMode="numeric" min={1} max={total-1} value={split} placeholder={"1 to "+(total-1)} onChange={e=>setSplit(e.target.value)}/>
          </label>}
          {value && <button type="button" className="subtle" onClick={()=>mode==="date"?setDate(""):setSplit("")}>Reset comparison</button>}
        </div>
        <p className="muted">{mode==="date"?
          "Using "+trend.dated.length+" dated responses. The release day belongs to the later group.":
          "Only use row order if you know which responses came before the release. Row numbers follow the import order shown below."}</p>
        <div aria-live="polite">
          {data?<><SampleComparison data={data} left={mode==="date"?"Before release":"Before · rows 1–"+split}
              right={mode==="date"?"On or after release":"After · rows "+(Number(split)+1)+"–"+total}/>
            <p className="muted">These differences alone cannot establish what caused the change.</p></>
          :value?<p className="invalid">{mode==="date"?"Choose a date with feedback on both sides.":"Enter a whole row number from 1 to "+(total-1)+"."}</p>:null}
        </div>
      </>}
    </>}
  </section>;
}

export function FeedbackMemory({rows}) {
  const [query,setQuery]=useState("");
  const [limit,setLimit]=useState(5);
  const matches=useMemo(()=>{
    const selected=new Set(Metrics.search(rows,query));
    return rows.map((entry,i)=>({entry,number:i+1})).filter(r=>selected.has(r.entry));
  },[query,rows]);
  return <section className="paper insights feedback-memory">
    <div className="between">
      <div className="heading"><h2>🧠 Feedback Memory</h2>
        <p>Search the feedback in this tab. The owner’s Hindsight history stays private.</p></div>
      <span className="tag">This tab only</span>
    </div>
    {!rows.length?<p>Messages you analyze in this tab will appear here.</p>:<>
      <div className="recall-controls">
        <input type="search" placeholder="Search messages, themes, sources or sentiment" aria-label="Search feedback"
          value={query} onChange={event=>{setQuery(event.target.value);setLimit(5);}}/>
        <b role="status">{matches.length} of {rows.length} responses</b>
      </div>
      {matches.length===0?<p>No matches. Try a shorter search or clear the search field.</p>:
        <ul>{matches.slice(0,limit).map(r=><Record key={r.number} {...r}/>)}</ul>}
      {limit<matches.length && <button type="button" className="subtle" onClick={()=>setLimit(n=>n+10)}>Show more feedback</button>}
    </>}
  </section>;
}
