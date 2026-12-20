const Metrics = (() => {
  const tones = ["positive","neutral","negative","mixed","unknown"];
  const DAY = 86400000;
  const day = value => {
    if (value == null || value === "") return null;
    const ms = new Date(value).getTime();
    return Number.isFinite(ms) ? Math.floor(ms / DAY) : null;
  };
  const iso = d => new Date(d * DAY).toISOString().slice(0,10);
  const clean = value => typeof value === "string" ? value.trim() : "";
  function normalize(item) {
    const tone = clean(item.sentiment).toLowerCase();
    const level = clean(item.severity).toLowerCase();
    return {
      message: clean(item.message || item.feedback || item.text),
      theme: clean(item.theme || item.category) || "Uncategorized",
      source: clean(item.source).toLowerCase() || "other",
      sentiment: tones.includes(tone) ? tone : "unknown",
      severity: ["critical","high","medium","low"].includes(level) ? level : "unknown",
      date: day(item.createdAt || item.date || item.timestamp),
    };
  }
  function counts(rows) {
    const values = Object.fromEntries(tones.map(t => [t, 0]));
    for (const row of rows) values[row.sentiment]++;
    return values;
  }
  function groups(rows, field) {
    const map = new Map();
    for (const row of rows) {
      const name = row[field];
      if (!map.has(name)) map.set(name, []);
      map.get(name).push(row);
    }
    return [...map].map(([name, items]) => ({name, items, n:items.length}))
      .sort((a,b) => b.n - a.n || a.name.localeCompare(b.name));
  }
  // Dates are UTC days. All ranges are half-open, including the release day on the right.
  const between = (rows, start, end) => rows.filter(r => r.date !== null && r.date >= start && r.date < end);
  const urgent = r => r.severity === "critical" || r.severity === "high";
  const issues = rows => rows.filter(r => r.sentiment === "negative" || urgent(r));
  function priorities(rows) {
    return groups(issues(rows), "theme").map(group => ({
      ...group, high:group.items.filter(urgent).length,
      score:group.items.reduce((n,r) => n + (r.severity === "critical" ? 5 : urgent(r) ? 3 : 1), 0)
    })).sort((a,b) => b.score - a.score || b.n - a.n);
  }
  function rate(rows) {
    const totals = counts(rows);
    const n = rows.length - totals.unknown;
    return n ? 100 * totals.negative / n : null;
  }
  function compare(rows, date, days) {
    const before = between(rows,date-days,date), after = between(rows,date,date+days);
    const a = rate(before), b = rate(after);
    return {before, after, a, b, delta:a === null || b === null ? null : b-a};
  }
  function series(rows, start, end, max = 30) {
    const step = Math.max(1, Math.ceil((end-start)/max));
    const buckets = [];
    for (let d=start; d<end; d+=step) buckets.push({start:d, end:Math.min(end,d+step), n:0, ...counts([])});
    for (const r of between(rows,start,end)) {
      const b = buckets[Math.floor((r.date-start)/step)];
      b.n++;
      b[r.sentiment]++;
    }
    return buckets;
  }
  function search(rows, query) {
    const tokens = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
    return rows.filter(row => {
      const fields = [row.message,row.theme,row.source,row.sentiment,row.severity].join(" ").toLowerCase();
      return tokens.every(token => fields.includes(token));
    });
  }
  function csv(rows, extraFields = []) {
    const cell = value => {
      let s = String(value);
      if (/^[\s\u0000]*[=+@-]|^[\t\r\n]/.test(s)) s = "'" + s;
      return '"' + s.replaceAll('"', '""') + '"';
    };
    const header = ["message,theme,sentiment,severity,source,date",...extraFields.map(cell)].join(",");
    return [header,
      ...rows.map(r=>[r.message,r.theme,r.sentiment,r.severity,r.source,r.date===null?"":iso(r.date),...extraFields.map(key=>r[key]??"")].map(cell).join(","))].join("\r\n");
  }
  function parseCSV(input, {singleMessageColumn=false}={}) {
    let field="", quoted=false, row=[], table=[];
    const str = input.replace(/^\uFEFF/,"").replace(/\r\n?/g,"\n")+"\n";
    for (let i=0; i<str.length; i++) {
      const c=str[i];
      if (quoted) {
        if (c !== '"') field+=c;
        else if (str[i+1]==='"') {field+='"';i++;}
        else quoted=false;
      } else if (c==='"' && !field) quoted=true;
      else if (c==="," || c==="\n") {
        row.push(field.trim()); field="";
        if (c==="\n") {if (row.some(Boolean)) table.push(row); row=[];}
      } else field+=c;
    }
    if (quoted || !table.length) throw Error("Check the file for empty content or an unclosed quote.");
    const headers = table.shift().map(h=>h.toLowerCase().replace(/[_ ]/g,"").replace(/^createdat$/,"createdAt"));
    if (!headers.some(h=>["message","feedback","text"].includes(h))) throw Error("Include a message, feedback or text column.");
    if (singleMessageColumn && headers.filter(h=>["message","feedback","text"].includes(h)).length!==1) {
      throw Error("Use exactly one message, feedback or text column.");
    }
    if (table.length > 10000) throw Error("Choose a file with at most 10,000 entries.");
    const rows = table.map((cells,i)=>{
      if (cells.length!==headers.length) throw Error(`Check the column count in record ${i+1}.`);
      const item = Object.fromEntries(headers.map((h,j)=>[h,cells[j]]));
      const r = normalize(item);
      if (!r.message) throw Error(`Record ${i+1} needs a message.`);
      return r;
    });
    if (!rows.length) throw Error("Include at least one feedback entry.");
    return rows;
  }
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
  return {classify,day,iso,normalize,tones,counts,groups,between,urgent,issues,priorities,rate,compare,series,search,csv,parseCSV};
})();
if (typeof module !== "undefined") module.exports = Metrics;
