let source = "loading";

function statusLabel(text, color) {
    const status = document.querySelector(".status");
    status.lastChild.textContent = " " + text;
    status.querySelector(".dot").style.background = color;
}

function sampleSummary() {
    source = "demo";
    statusLabel("Demo data", "#fbbf24");
    return {
        success:true, memories:24,
        sentimentCounts:{positive:14,negative:7,neutral:3},
        insights:{
            overallSentiment:"positive",
            topThemes:[
                {theme:"Dashboard performance",mentions:9},
                {theme:"Report exports",mentions:7},
                {theme:"Notifications",mentions:5},
                {theme:"Navigation",mentions:3}
            ],
            emergingProblems:["Large dashboards load slowly.","Some exported reports are missing columns."]
        }
    };
}

async function dashboardSummary() {
    if (location.protocol === "file:" || location.hostname.endsWith(".githack.com")) {
        return sampleSummary();
    }
    statusLabel("Connecting…", "#fbbf24");
    const response = await fetch("/api/summary");
    if (response.status === 404) {
        const alternate = await fetch("/api/feedback/summary");
        if (!alternate.ok) throw Error("Feedback unavailable");
        const {data} = await alternate.json();
        const counts = data.sentimentCounts;
        const top = Object.entries(counts).sort((a,b)=>b[1]-a[1]);
        source = "mongo";
        document.getElementById("recent").hidden = false;
        statusLabel("MongoDB connected", "#22c55e");
        return {
            success:true, memories:data.totalFeedback, sentimentCounts:counts,
            insights:{
                topThemes:data.topThemes.map(t=>({theme:t.theme,mentions:t.count})),
                overallSentiment:top[0]?.[1] ? top[0][0] : "neutral",
                emergingProblems:[]
            }
        };
    }
    if (response.status === 503) return sampleSummary();
    if (!response.ok) throw Error("Feedback unavailable");
    const summary = await response.json();
    if (!summary.success) throw Error("Feedback unavailable");
    if (summary.demo === true) return sampleSummary();
    source = "memory";
    statusLabel("Hindsight Memory Active", "#22c55e");
    return summary;
}

async function queryMemory(question) {
    if (source === "mongo") {
        const response = await fetch("/api/feedback/memory?query="+encodeURIComponent(question));
        if (!response.ok) throw Error("Unable to search memory.");
        const {data} = await response.json();
        const hits = data?.results || data || [];
        return {success:true,memories:hits.length,answer:hits.map(h=>h.text||h.content||h.memory||h).join("\n")};
    }
    const response = await fetch("/api/ask", {
        method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({question})
    });
    if (!response.ok) throw Error("Unable to search memory.");
    return response.json();
}


// ==========================================
// FEEDBACK INTELLIGENCE FRONTEND
// ==========================================


// ==========================================
// LOAD DASHBOARD
// ==========================================

async function loadDashboard() {

    try {

        console.log("Loading dashboard...");

        const data = await dashboardSummary();

        // ==========================================
        // TOTAL FEEDBACK
        // ==========================================

        const totalFeedback =
            document.getElementById(
                "totalFeedback"
            );

        if (totalFeedback) {

            totalFeedback.textContent =
                data.memories || 0;

        }


        // ==========================================
        // SENTIMENT COUNTS
        // ==========================================

        /*
         IMPORTANT:

         Backend returns:

         {
             success: true,
             memories: 10,

             sentimentCounts: {
                 positive: 5,
                 negative: 3,
                 neutral: 2
             }
         }

         sentimentCounts is at TOP LEVEL.
        */

        const sentiment =
            data.sentimentCounts || {

                positive: 0,
                negative: 0,
                neutral: 0

            };


        // ==========================================
        // POSITIVE
        // ==========================================

        const positiveElement =
            document.getElementById(
                "positive"
            );

        if (positiveElement) {

            positiveElement.textContent =
                Number(
                    sentiment.positive || 0
                );

        }


        // ==========================================
        // NEGATIVE
        // ==========================================

        const negativeElement =
            document.getElementById(
                "negative"
            );

        if (negativeElement) {

            negativeElement.textContent =
                Number(
                    sentiment.negative || 0
                );

        }


        // ==========================================
        // NEUTRAL
        // ==========================================

        const neutralElement =
            document.getElementById(
                "neutral"
            );

        if (neutralElement) {

            neutralElement.textContent =
                Number(
                    sentiment.neutral || 0
                );

        }


        // ==========================================
        // INSIGHTS
        // ==========================================

        const insights =
            data.insights || {};


        // ==========================================
        // EMERGING ISSUES
        // ==========================================

        const problems =
            insights.emergingProblems || [];

        const issuesElement =
            document.getElementById(
                "issues"
            );

        if (issuesElement) {

            issuesElement.textContent =
                problems.length;

        }


        // ==========================================
        // TOP THEMES
        // ==========================================

        const themesContainer =
            document.getElementById(
                "themes"
            );

        if (
            themesContainer
        ) {

            if (
                insights.topThemes &&
                insights.topThemes.length > 0
            ) {

                themesContainer.innerHTML = "";

                insights.topThemes.forEach(
                    theme => {

                        const item =
                            document.createElement(
                                "div"
                            );

                        item.className =
                            "theme-item";

                        item.innerHTML = `
                            <span>
                                ${escapeHtml(
                                    theme.theme ||
                                    "Unknown theme"
                                )}
                            </span>

                            <strong>
                                ${Number(
                                    theme.mentions || 0
                                )}
                            </strong>
                        `;

                        themesContainer.appendChild(
                            item
                        );

                    }
                );

            }

            else {

                themesContainer.innerHTML =
                    "<p>No themes available.</p>";

            }

        }


        // ==========================================
        // OVERALL SENTIMENT
        // ==========================================

        const sentimentValue =
            document.getElementById(
                "sentimentValue"
            );

        if (sentimentValue) {

            sentimentValue.textContent =
                capitalize(
                    insights.overallSentiment ||
                    "Neutral"
                );

        }


        // ==========================================
        // TREND
        // ==========================================

        const trendMessage =
            document.getElementById(
                "trendMessage"
            );

        if (trendMessage) {

            trendMessage.textContent =
                "Dashboard performance complaints and other product issues are being analyzed from historical customer feedback.";

        }


        // ==========================================
        // EMERGING PROBLEMS
        // ==========================================

        const problemsContainer =
            document.getElementById(
                "problems"
            );

        if (
            problemsContainer
        ) {

            if (
                problems.length > 0
            ) {

                problemsContainer.innerHTML = "";

                problems.forEach(
                    problem => {

                        const item =
                            document.createElement(
                                "div"
                            );

                        item.className =
                            "problem-item";

                        item.innerHTML = `
                            ⚠️ ${escapeHtml(
                                problem
                            )}
                        `;

                        problemsContainer.appendChild(
                            item
                        );

                    }
                );

            }

            else {

                problemsContainer.innerHTML =
                    "<p>No emerging problems detected.</p>";

            }

        }


        // ==========================================
        // PRODUCT CHANGE
        // ==========================================

        const releaseAnalysis =
            document.getElementById(
                "releaseAnalysis"
            );

        if (releaseAnalysis) {

            releaseAnalysis.innerHTML = `
                <p>
                    Product feedback is being analyzed
                    against historical changes and releases.
                </p>
            `;

        }


        // ==========================================
        // CONSOLE RESULT
        // ==========================================

        console.log(
            "================================="
        );

        console.log(
            "✅ Dashboard loaded successfully."
        );

        console.log(
            "Positive:",
            sentiment.positive
        );

        console.log(
            "Negative:",
            sentiment.negative
        );

        console.log(
            "Neutral:",
            sentiment.neutral
        );

        console.log(
            "================================="
        );

    }

    catch (error) {
        source = "offline";
        statusLabel("Memory unavailable", "#f87171");
        for (const id of ["themes","trendMessage","problems","releaseAnalysis"]) {
            document.getElementById(id).textContent = "Feedback unavailable. Please retry later.";
        }


        console.error(
            "❌ Dashboard error:",
            error
        );


        // ==========================================
        // SHOW ERROR VALUES
        // ==========================================

        const totalFeedback =
            document.getElementById(
                "totalFeedback"
            );

        if (totalFeedback) {

            totalFeedback.textContent =
                "--";

        }


        const positive =
            document.getElementById(
                "positive"
            );

        if (positive) {

            positive.textContent =
                "--";

        }


        const negative =
            document.getElementById(
                "negative"
            );

        if (negative) {

            negative.textContent =
                "--";

        }


        const neutral =
            document.getElementById(
                "neutral"
            );

        if (neutral) {

            neutral.textContent =
                "--";

        }


        const issues =
            document.getElementById(
                "issues"
            );

        if (issues) {

            issues.textContent =
                "--";

        }

    }

}


// ==========================================
// ASK HINDSIGHT MEMORY
// ==========================================

async function askMemory() {

    const questionInput =
        document.getElementById(
            "question"
        );

    const answer =
        document.getElementById(
            "answer"
        );


    if (
        !questionInput ||
        !answer
    ) {

        console.error(
            "Question or answer element not found."
        );

        return;

    }


    const question =
        questionInput.value.trim();


    // ==========================================
    // EMPTY QUESTION
    // ==========================================

    if (!question) {

        answer.innerHTML =
            "<p>Please enter a question.</p>";

        return;

    }


    // ==========================================
    // LOADING
    // ==========================================

    if (source === "demo") {
        const q = question.toLowerCase();
        const reply = /export|report/.test(q) ? "7 entries mention report exports. Some reports are missing columns."
            : /positive|sentiment/.test(q) ? "14 positive, 7 negative and 3 neutral entries."
            : /notification/.test(q) ? "5 entries mention notifications."
            : /navigation/.test(q) ? "3 entries mention navigation."
            : /problem|complain|issue|performance|dashboard|theme|slow/.test(q) ? "Dashboard performance is the largest theme with 9 mentions. Customers report slow loading and missing report columns."
            : "Try asking about performance, exports or sentiment.";
        answer.textContent = "Demo data · " + reply;
        return;
    }
    if (source !== "memory" && source !== "mongo") {
        answer.textContent = "Feedback memory is not connected.";
        return;
    }
    answer.innerHTML = "<p>🧠 Searching Hindsight memory...</p>";


    try {

        const data = await queryMemory(question);

        if (!data.success) {

            throw new Error(
                data.error ||
                "Unable to get answer"
            );

        }


        // ==========================================
        // DISPLAY ANSWER
        // ==========================================

        answer.innerHTML = `

            <h3>
                🧠 AI Answer
            </h3>

            <p>
                ${escapeHtml(
                    data.answer ||
                    "No answer available."
                )}
            </p>

            <small>
                Based on
                ${Number(
                    data.memories || 0
                )}
                relevant Hindsight memories.
            </small>

        `;

    }

    catch (error) {

        console.error(
            "Ask error:",
            error
        );


        answer.innerHTML = `

            <p>
                ❌ ${escapeHtml(
                    error.message
                )}
            </p>

        `;

    }

}


// ==========================================
// ENTER KEY FOR ASK
// ==========================================

document.addEventListener(
    "DOMContentLoaded",
    () => {

        const question =
            document.getElementById(
                "question"
            );


        if (question) {

            question.addEventListener(
                "keydown",
                event => {

                    if (
                        event.key === "Enter"
                    ) {

                        event.preventDefault();

                        askMemory();

                    }

                }
            );

        }


        // Load dashboard
        loadDashboard();

    }
);


// ==========================================
// HELPER: CAPITALIZE
// ==========================================

function capitalize(text) {

    if (!text) {

        return "";

    }

    const value =
        String(text);

    return (
        value.charAt(0).toUpperCase() +
        value.slice(1)
    );

}


// ==========================================
// HELPER: ESCAPE HTML
// ==========================================

function escapeHtml(text) {

    const div =
        document.createElement(
            "div"
        );

    div.textContent =
        String(text);

    return div.innerHTML;

}
document.getElementById("recent").addEventListener("toggle",async event=>{
    if (!event.target.open || source!=="mongo") return;
    const list = document.getElementById("recentList");
    list.textContent = "Loading…";
    try {
        const response = await fetch("/api/feedback/recent");
        if (!response.ok) throw Error();
        const {data} = await response.json();
        list.replaceChildren(...data.map(row=>{
            const item = document.createElement("li");
            item.className = "answer";
            item.textContent = row.message;
            return item;
        }));
        if (!data.length) list.textContent = "No feedback yet.";
    } catch {
        list.textContent = "Could not load recent feedback.";
    }
});
