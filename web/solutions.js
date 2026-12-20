// Local suggestions, ordered from specific symptoms to broader product areas.
function plan(title,check,action,verify,kind="Fix"){
  return {title,check,action,verify,kind};
}

function preserve(has){
  if (has(/support|agent|helpdesk|customer service/i))
    return plan("Keep the helpful support approach",
      "Identify the explanation or follow-up that helped the customer finish.",
      "Save an anonymized example in the team’s reply guide, including a final confirmation step.",
      "Review similar tickets next week for repeat questions and reopened cases.","Keep");
  if (has(/dashboard|load time|speed|performance/i))
    return plan("Protect the faster load time",
      "Time the current view on the reported device with a typical account and a large one.",
      "Save these timings and add a page-load check to the release tests.",
      "Repeat on the next build and compare the time until the screen is usable.","Keep");
  if (has(/refund/i))
    return plan("Maintain the refund turnaround",
      "Compare the request, approval and completion times for this case.",
      "Document the handoff and confirmation that kept the customer informed.",
      "Check the next batch of refund requests for delays or missed confirmations.","Keep");
  if (has(/checkout|payment|total/i))
    return plan("Preserve accurate order totals",
      "Compare the checkout amount, receipt and order record for this example.",
      "Save a test order with the same tax, discount and rounding rules.",
      "Confirm the same total appears at checkout, on the receipt and in order history.","Keep");
  if (has(/export|download|csv/i))
    return plan("Keep downloads reliable",
      "Record the file type, filters and size that now work.",
      "Add a repeat export of a known dataset to the release checks.",
      "Open the file and compare its headers, row count and last row to the source.","Keep");
  if (has(/fingerprint|login|sign[ -]?in/i))
    return plan("Keep sign-in simple",
      "Record the successful sign-in steps on the device the customer used.",
      "Include that path and the alternate sign-in method in release tests.",
      "Check that both methods still work after signing out and restarting the app.","Keep");
  if (has(/settings|menu|navigation/i))
    return plan("Keep settings easy to find",
      "Note the starting screen, labels and taps needed to reach these settings.",
      "Keep that route visible when changing the menu or layout.",
      "Have a first-time user find and change the setting without hints.","Keep");
  return plan("Preserve what worked",
    "Identify the task and the part of the experience the customer liked.",
    "Capture that successful path as an example for the team.",
    "Repeat the task after the next change and check whether customers still report the same benefit.","Keep");
}

export function solutionFor({message,sentiment,severity}){
  const has=pattern=>pattern.test(message);
  const file=has(/\b(?:csv|export\w*|download\w*|reports?)\b/i);
  const request=has(/\b(?:please (?:add|allow|let|include|support|enable)|would (?:love|like)|could you|can you add|wish|feature request|need an?|please provide)\b/i);
  const problem=has(/\b(?:still|but|however|except|cannot|can't|won't|doesn't|not|broken|fails?|failed|errors?|missing|stuck|delayed|wrong|difficult|too (?:small|slow)|unreadable|freez\w*|crash\w*)\b/i);
  if (has(/\b(?:security breach|data leak|unauthorized access|exposed private|lost (?:all )?(?:my |our )?data|data loss)\b/i))
    return plan("Escalate possible data exposure or loss",
      "Record the time and affected area without requesting passwords or private data.",
      "Route the report to the incident owner for containment and recovery review. Preserve the original evidence.",
      "Have the owner verify access and data integrity before closing the incident.","Escalate");
  const fixed=has(/\b(?:fixed|resolved|solved)\b/i) && !has(/\b(?:but|still|except|however|not|isn.t|never)\b/i);
  if (sentiment==="positive" && !request && (!problem || fixed) && !["critical","high"].includes(severity)) return preserve(has);
  if (has(/(?:charg\w*|debit\w*|payment).{0,32}(?:twice|double|duplicate|two times)|(?:double|duplicate|two)\W+(?:charg\w*|debits?|payments?)/i))
    return plan("Investigate a duplicate charge",
      "Match the order reference to payment records. Distinguish a pending authorization from two settled charges.",
      "Ask billing to review any confirmed duplicate. Reuse the same payment request ID when checkout retries.",
      "Retry a test order twice and confirm there is one settled charge and one receipt.");
  if (has(/\brefund\w*\b/i))
    return plan("Trace the refund",
      "Match the order reference to the refund request and its last recorded status.",
      "Have billing review a stalled or rejected request and send the customer the confirmed status.",
      "Check for one completed refund on the order and confirm the customer received the update.");
  if (has(/password reset|reset.{0,16}password|reset link|forgot (?:my )?password/i))
    return plan("Repair password recovery",
      "Request two reset links on a test account and try the newest one first. Check its expiry and redirect.",
      "Correct the link target or expiry handling if it fails. Offer a fresh link when the previous one has expired.",
      "Confirm the latest link works once, a reused link fails, and the new password signs in.");
  if (has(/\botp\b|verification code|one.time (?:password|code)|2fa/i)){
    if (has(/never|late\b|receiv|arriv|delay|not (?:getting|sent)/i))
      return plan("Trace code delivery",
        "Compare send and delivery times for a test account using the same channel.",
        "Fix failed delivery retries and show when a new code can be requested.",
        "Check that one fresh code arrives in time and the previous code no longer works.");
    return plan("Unblock code verification",
      "Enter a test code and check whether the request finishes or the screen stays busy.",
      "Handle success, rejection and timeout separately. Clear the loading state on every path and allow a retry.",
      "Try a valid code, an expired code and a network interruption. Each should lead to a clear next screen.");
  }
  if (file && has(/schedul|automatic|recurring|every (?:day|week|month)/i) && (request || !problem))
    return plan("Schedule recurring exports",
      "Confirm the file format, delivery time, time zone and who may receive the report.",
      "Add a schedule to saved report filters, check recipient permissions on each run and show the next run time.",
      "Run a test schedule. Confirm one correct file reaches only the allowed recipients and pausing stops delivery.","Build");
  if (file && has(/\bdates?\b|time ?zone|week(?:ly)?|day (?:early|late)/i))
    return plan("Correct the export dates",
      "Compare records near midnight and both ends of the selected range with their exported dates.",
      "Use the selected time zone consistently for filtering and formatting. Include the first day and stop at the start of the next period.",
      "Export a full week and confirm that boundary records appear once on the expected day.");
  if (file && has(/column|header|field|missing (?:rows?|data)/i))
    return plan("Restore missing export fields",
      "Compare selected fields and source rows with the CSV headers and values, including the last column.",
      "Generate headers and values from one ordered field list. Preserve empty cells and quote commas correctly.",
      "Reopen a test export with commas and blank cells. Check every row has the expected column count and final value.");
  if (has(/share|sharing/i) && has(/search|filters?/i))
    return plan("Share a saved search",
      "Confirm who should be able to open or edit a saved search.",
      "Add a share link for the saved filters and apply the viewer’s permissions when fetching results.",
      "Open the link as a teammate and an outsider. Check that filters match and restricted results stay hidden.","Build");
  if (has(/notif|reminder|alerts?/i) && !request){
    if (has(/night|quiet|often|too many|frequen|spam|settings/i))
      return plan("Give users control over reminders",
        "Compare reminder times with the customer’s local time zone and selected channels.",
        "Offer quiet hours and a frequency setting. Apply them before sending each reminder.",
        "Schedule reminders inside and outside an overnight quiet period. Only the allowed one should arrive.");
    return plan("Find the notification delay",
      "Compare event, send and receipt times with the screen locked and unlocked.",
      "If sending is late, fix queue delays. If receipt is late, review delivery settings and explain how to check device permissions.",
      "Send a test alert in each state and compare arrival times. Check that retries do not create duplicates.");
  }
  if (has(/dark (?:mode|theme)|contrast|icons? (?:are )?(?:hard|difficult)/i)){
    if (request && !problem) return plan("Add a dark theme",
      "List the screens, charts and controls that need a dark appearance.",
      "Use shared theme colors and add a saved setting with a system default.",
      "Switch themes, reload and check all labels, icons and focus indicators in both modes.","Build");
    return plan("Make dark mode readable",
      "Inspect affected icons and labels against their backgrounds in normal, selected and disabled states.",
      "Adjust foreground colors and add clear labels to ambiguous icons while preserving the dark palette.",
      "Check contrast in both themes and ask someone to identify each menu action without guessing.");
  }
  if (has(/small screen|mobile|font size|tiny text|small text|text size/i) && has(/text|read|layout|cut off|overlap|font/i))
    return plan("Clarify the mobile layout",
      "Open the reported screen at phone width and find labels that wrap badly, overlap or confuse users.",
      "Shorten unclear labels, let text wrap and replace fixed heights with flexible spacing.",
      "Test at 320 and 390 pixels with larger text. Confirm every label and action stays visible.");
  if (has(/dashboard/i) && has(/\bdates?\b|range|filter/i) && has(/freez|hang|stuck|crash/i))
    return plan("Stop the dashboard freezing on filter changes",
      "Switch date ranges quickly and watch for overlapping requests or repeated renders.",
      "Cancel stale requests, apply only the latest result and release the loading state on failure.",
      "Switch ranges several times on a slow connection. The last range should load and controls should remain responsive.");
  if (request && !has(/failed|error|crash/i)) return plan("Prototype the requested feature",
    "Ask who needs this, what they do today and what would count as success.",
    "Sketch the shortest path from their current screen to the requested result. Try it with one customer before building the full version.",
    "Have the requester complete the task unaided. Check that the existing workflow still works.","Build");
  if (has(/search|filters?/i)){
    if (has(/missing|new (?:project|item|record)|created|find|no results|not show/i))
      return plan("Find missing search results",
        "Create a test record, clear active filters and compare the source record with the search index.",
        "Repair missed index updates or stale cache entries. Keep the viewer’s permissions in place.",
        "Search after creating and renaming a record. Confirm authorized users can find it and others cannot.");
    return plan("Improve search and filtering",
      "Replay the query with and without filters. Compare the result order, time and count.",
      "Fix the filter that drops valid results or optimize the slow query. Show active filters and a clear reset option.",
      "Repeat with a known match, a typo and no matches. Check the results and response time for each.");
  }
  if (has(/dashboard/i) && has(/slow|load|speed|lag|performance|delay|latency/i)){
    if (has(/projects|large (?:team|account)|many (?:users|items)/i))
      return plan("Speed up large dashboards",
        "Compare the same view on small and large accounts. Count requests and measure the response size.",
        "Batch repeated project lookups, fetch summary totals first and load project details in pages.",
        "Test with 10, 50 and 100 projects. Compare load times and check that totals still include every project.");
    return plan("Speed up dashboard loading",
      has(/month/i)?"Time the switch from a daily to a monthly view. Identify the slowest request or chart.":"Measure the time spent fetching data and drawing each chart on the affected dashboard.",
      "Load summary totals first. If queries are slow, aggregate by date before sending data. Defer charts outside the visible area.",
      "Repeat five loads with the same filters and compare the median time. Verify the totals still match the source.");
  }
  if (has(/sign[ -]?(in|up)|log[ -]?in|password|authenticat/i))
    return plan("Restore account access",
      "Repeat sign-in with a test account. Check which step fails, including the redirect back to the app.",
      "Fix the failing step and show a clear recovery option for expired sessions or invalid details.",
      "Confirm a valid login opens the correct account and invalid details allow a safe retry.");
  if (has(/payment|checkout|billing|charged|transaction/i))
    return plan("Reconcile the checkout result",
      "Compare the order total, payment status and receipt using the same order reference.",
      "Reconcile the order with the confirmed payment state before offering a retry. Show pending payments clearly.",
      "Simulate success, decline and timeout in a test checkout. Each should show the correct status and total.");
  if (has(/upload|import/i))
    return plan("Find the failing import step",
      "Try a small valid file, then isolate the first failing row or file size.",
      "Validate the format before importing and identify the failing row or file limit in the error message.",
      "Import a corrected file and verify the record count. Reject a bad file without saving partial rows.");
  if (file)
    return plan("Check the report download",
      "Compare a small download with the failing file using the same account and filters.",
      "Check the first failing step from report generation to file delivery. Show a retry option on failure.",
      "Open both small and large reports and match their contents to the selected data.");
  if (has(/support|customer service|helpdesk|reply|response time/i))
    return plan("Follow up on the support case",
      "Find the last unanswered question and check how long the customer has waited.",
      "Assign one person to reply with the next action and a realistic update time. Flag overdue tickets.",
      "Ask the customer to confirm the outcome and check that the same question is no longer open.");
  if (has(/crash|freez|stuck|unresponsive|hangs|blank screen/i))
    return plan("Isolate the crash or freeze",
      "Reproduce the last action on the reported device and app version. Identify the first error or stalled request.",
      "Fix that failure path, preserve unsaved work and offer a retry when a request times out.",
      "Repeat the action several times, including offline and after reconnecting. The app should stay usable.");
  if (has(/slow|latency|lag|load|speed|delay/i))
    return plan("Reduce waiting time",
      "Time the same task on a typical device and identify the longest request or screen update.",
      "Remove redundant requests and load only what the first screen needs. Show progress during longer work.",
      "Compare five runs before and after the change under the same network conditions.");
  if (has(/layout|navigation|design|confusing|usability|menu|button|interface/i))
    return plan("Simplify the confusing step",
      "Ask a user to attempt the task and note the first hesitation or wrong turn.",
      "Rename the unclear control, make the next action visible and show confirmation when it succeeds.",
      "Have another user repeat the task without help and check for the same wrong turn.");
  return plan("Clarify the report",
    "Ask what the customer tried, what they expected and what happened instead.",
    "Get one example without private information. Reproduce it and assign the first failing step to its owner.",
    "Repeat that example after the change and ask the customer to confirm the outcome.","Review");
}
