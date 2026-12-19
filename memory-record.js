// Unstructured recall results may be excerpts. Leave missing labels unknown.
function parseMemory(text,meta={}) {
    const body=String(text||"").trim().replace(/\r\n/g,"\n");
    const record=/^(?:CUSTOMER FEEDBACK\s*)?(?:User )?Feedback:\s*([\s\S]*)\n+(?:AI Analysis:\s*)?Sentiment:\s*([^\n]+)\n+Theme:\s*([^\n]+)/i.exec(body);
    const field=name=>body.match(new RegExp("^"+name+":\\s*([^\\n]+)","im"))?.[1]?.trim();
    return {
        message:record?record[1].replace(/\n+AI Analysis:\s*$/i,"").trim():body,
        sentiment:record?.[2].trim()||"unknown",
        theme:record?.[3].trim()||"Uncategorized",
        source:(record&&field("Source"))||"memory",
        severity:record?field("Severity"):"unknown",
        date:(record&&field("Date"))||meta.occurred_start||meta.event_date||null
    };
}
module.exports={parseMemory};
