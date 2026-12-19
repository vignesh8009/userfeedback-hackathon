"use strict";
(() => {
  const $ = id=>document.getElementById(id);
  const drop = $("drop");
  const input = $("file");
  const text = $("message");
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
    $("send").disabled = sending || (csv ? reading || !messages.length : !text.value.trim());
    $("send").textContent = sending ? "Submitting…" : "Submit feedback";
  }
  function mode(useCSV) {
    if (sending) return;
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
  function status(online) {
    $("connection").textContent = online ? "Ready for feedback" : "Submissions unavailable";
    document.querySelector(".dot").style.background = online ? "#22c55e" : "#fbbf24";
  }
  async function check() {
    try {
      const response = await fetch("/api/health",{cache:"no-store"});
      const info = await response.json();
      status(response.ok && info.acceptingFeedback);
    } catch {status(false);}
  }
  $("csvMode").onclick = ()=>mode(true);
  $("textMode").onclick = ()=>mode(false);
  $("clear").onclick = ()=>{resetFile();input.focus();};
  text.oninput = ()=>{notice();refresh();};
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
