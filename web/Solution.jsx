import React, {useId, useState} from "react";
import {solutionFor} from "./solutions.js";

export function Solution({entry,expanded=false,onToggle,busy}) {
  const [open,setOpen]=useState(expanded);
  const id=useId();
  const {title,kind,check,action,verify}=solutionFor(entry);
  const actionLabel={Keep:"Preserve",Build:"Implement",Fix:"Suggested fix",Review:"Next step",Escalate:"Next step"}[kind];
  return <div className="solution" data-kind={kind}>
    <div className="solution-head">
      <button type="button" className="solution-toggle" aria-expanded={open} aria-controls={id}
        onClick={()=>setOpen(value=>!value)}>
        How to solve <span aria-hidden="true">⌄</span>
      </button>
      <strong>{title}</strong>
      <span className={entry.resolved?"status resolved":"status"}>{entry.resolved?"Resolved":"Open"}</span>
    </div>
    <div id={id} hidden={!open} className="plan-body">
      <dl>
        {[[ "Check first",check ],[actionLabel,action],["Verify",verify]].map(([label,step],index)=>
          <div key={label}><dt><span aria-hidden="true">{index+1}</span>{label}</dt><dd>{step}</dd></div>)}
      </dl>
      <div className="plan-footer">
        <span>Suggested steps · Track progress in this tab</span>
        <button type="button" disabled={busy} onClick={()=>onToggle(entry.id)}>
          {entry.resolved?"Reopen":"Mark as resolved"}
        </button>
      </div>
    </div>
  </div>;
}
