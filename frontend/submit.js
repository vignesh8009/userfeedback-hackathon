"use strict";
(() => {
  const $ = id=>document.getElementById(id);
  const drop = $("drop");
  const input = $("file");
  const text = $("message");
  let collect = null;
  let csv = true;
  let messages = [];
  let reading = false;
  let sending = false;
  let version = 0;

  function notice(message="",success=false) {
    const box = $("notice");
    box.textContent = message;
    box.hidden = !message;
    box.classList.toggle("success",success);
  }
  function refresh() {
    $("length").textContent = `${text.value.length} / 2,000`;
    $("send").disabled = collect===null || sending || (csv ? reading || !messages.length : !text.value.trim());
    $("send").textContent = sending ? "Submitting…" : collect===null ? "Continue" : collect ? "Submit feedback" : "Analyze feedback";
  }
  function mode(useCSV) {
    if (sending) return;
    clearReport();
    csv = useCSV;
    $("csvMode").setAttribute("aria-pressed",String(csv));
    $("textMode").setAttribute("aria-pressed",String(!csv));
    $("csvPanel").hidden = !csv;
    $("textPanel").hidden = csv;
    notice();
    refresh();
    if (!csv) text.focus();
  }
  function resetFile() {
    clearReport();
    version++;
    reading = false;
    messages = [];
    input.value = "";
    $("rows").replaceChildren();
    $("preview").hidden = true;
    $("filename").textContent = "Drop your CSV file here";
    $("browse").textContent = "Choose file";
    notice();
    refresh();
  }
  async function preview(files) {
    if (sending || !files.length) return;
    const [file] = files;
    const n = files.length;
    resetFile();
    const request = version;
    reading = true;
    $("filename").textContent = "Reading file…";
    try {
      if (n!==1 || !/\.csv$/i.test(file.name)) throw Error("Choose one CSV file.");
      if (file.size>256*1024) throw Error("Choose a CSV file smaller than 256 KB.");
      const data = await file.text();
      if (request!==version) return;
      const rows = Metrics.parseCSV(data,{singleMessageColumn:true});
      if (rows.length>100) throw Error("Split this file into batches of up to 100 responses.");
      const invalid = rows.findIndex(r=>r.message.length>2000 || /\u0000/.test(r.message));
      if (invalid!==-1) throw Error(`Check message ${invalid+1}. Use up to 2,000 characters.`);
      messages = rows.map(row=>row.message);
      $("rows").replaceChildren(...messages.map(message=>{
        const li = document.createElement("li");
        li.textContent = message;
        return li;
      }));
      $("count").textContent = `${messages.length} ${messages.length===1?"response":"responses"} ready`;
      $("preview").hidden = false;
      $("filename").textContent = file.name;
      $("browse").textContent = "Change file";
    } catch (error) {
      if (request!==version) return;
      resetFile();
      mode(true);
      notice(error.message);
    } finally {
      if (request===version) {reading = false; refresh();}
    }
  }
  let report = [];
  function clearReport() {
    report = [];
    $("analysis").hidden = true;
    $("results").replaceChildren();
    $("topics").replaceChildren();
  }
  function showRows() {
    const filter = $("filter").value;
    const shown = report.filter(row=>filter==="all" || row.sentiment===filter);
    $("results").replaceChildren(...shown.map(row=>{
      const li = document.createElement("li");
      const label = document.createElement("strong");
      label.textContent = `${row.sentiment} · ${row.theme}`;
      li.append(label,document.createTextNode(row.message));
      return li;
    }));
    if (!shown.length) $("results").textContent = "No responses match this sentiment.";
  }
  function analyze(batch) {
    report = batch.messages.map(message=>({
      message,source:batch.source,date:null,severity:"unknown",...Metrics.classify(message)
    }));
    $("resultTitle").textContent = `Summary of ${report.length} ${report.length===1?"response":"responses"}`;
    const counts = Metrics.counts(report);
    for (const id of ["positive","negative","neutral","mixed"]) $(id).textContent=counts[id];
    $("topics").replaceChildren(...Metrics.groups(report,"theme").map(group=>{
      const item = document.createElement("div");
      const bar = document.createElement("progress");
      const label = document.createElement("span");
      const count = document.createElement("b");
      label.textContent=group.name;
      count.textContent=group.n;
      bar.setAttribute("aria-label",group.name);
      bar.max=report.length;
      bar.value=group.n;
      item.append(label,bar,count);
      return item;
    }));
    $("filter").value = "all";
    showRows();
    $("analysis").hidden = false;
    $("analysis").focus({preventScroll:true});
    $("analysis").scrollIntoView({block:"start"});
  }
  $("filter").onchange = showRows;
  $("download").onclick = ()=>{
    const a = document.createElement("a");
    a.download = "feedback-analysis.csv";
    a.href = URL.createObjectURL(new Blob(["\uFEFF",Metrics.csv(report)],{type:"text/csv;charset=utf-8"}));
    a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),5000);
  };
  function status(online) {
    collect = online;
    $("connection").textContent = online ? "Ready for feedback" : "Browser analysis";
    $("title").textContent = online ? "Share your feedback" : "Analyze feedback";
    $("subtitle").textContent = online ? "Upload a collection of responses or write a message." :
      "Upload a CSV or write a message to see sentiment and common themes.";
    $("columns").textContent = online ? "Only that column will be sent." : "Only that column is analyzed.";
    $("privacy").textContent = online ? "Please leave out passwords and personal details." :
      "Your feedback stays in this tab. Nothing is saved online. Download the results to keep a copy.";
    document.querySelector(".dot").style.background = online ? "#22c55e" : "#60a5fa";
    refresh();
  }
  async function check() {
    try {
      const response = await fetch("/api/health",{cache:"no-store",signal:AbortSignal.timeout(10000)});
      const info = await response.json();
      status(response.ok && info.acceptingFeedback);
    } catch {status(false);}
  }
  $("csvMode").onclick = ()=>mode(true);
  $("textMode").onclick = ()=>mode(false);
  $("clear").onclick = ()=>{resetFile();input.focus();};
  text.oninput = ()=>{clearReport();notice();refresh();};
  input.onchange = ()=>preview(input.files);
  drop.ondragover = e=>{e.preventDefault();drop.classList.add("over");};
  drop.ondragleave = ()=>drop.classList.remove("over");
  drop.ondrop = e=>{
    e.preventDefault();
    drop.classList.remove("over");
    preview(e.dataTransfer.files);
  };

  $("feedback").onsubmit = async event=>{
    event.preventDefault();
    if (sending || $("send").disabled) return;
    const batch = {source:csv?"csv":"website",messages:csv?messages:[text.value.trim()]};
    if (!collect) {notice();analyze(batch);return;}
    sending = true;
    $("controls").disabled = true;
    notice();
    refresh();
    try {
      const response = await fetch("/api/submissions",{
        method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify(batch),signal:AbortSignal.timeout(45000)
      });
      const result = await response.json();
      if (!response.ok || !result.success || result.count!==batch.messages.length) {
        if (response.status===503) status(false);
        throw Error(result.message || "We could not confirm your submission.");
      }
      if (csv) resetFile();
      else text.value = "";
      status(true);
      notice(`Thank you! ${result.count} ${result.count===1?"response was":"responses were"} saved.`,true);
    } catch (error) {
      notice(error.name==="Error" ? error.message : "We could not confirm your submission. Please check your connection.");
    } finally {
      sending = false;
      $("controls").disabled = false;
      refresh();
      $("notice").focus();
    }
  };
  refresh();
  check();
})();
