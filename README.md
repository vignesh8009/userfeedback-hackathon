# User Feedback Synthesizer

The Render homepage serves the React dashboard. It combines a manual feedback form and CSV preview with charts, themes, trends and recommended actions. The private owner page remains at /dashboard.

## Run the same build as Render

Use Node 22.12 or newer. From the repository root run `npm ci --prefix backend --omit=dev` and `node backend/server.js`. The install also builds web/dist with Vite. Local development expects MongoDB at localhost by default. To try the public page without MongoDB set NODE_ENV to production and leave MONGO_URI unset.

## Share feedback

Visitors can import a CSV with one message, feedback or text column and an optional source column. Each file can contain up to 100 messages, with up to 2,000 characters per message and a maximum file size of 256 KB. Use the date column (YYYY-MM-DD) for comparisons. Undated imports contribute to theme counts without being assigned the upload date. The dashboard uses keyword estimates for unlabeled records. It keeps the latest 1,000 entries in the current browser session and offers a CSV export. Clearing the tab removes its local report only.

With a reachable database, the public form sends messages and allowed source labels to POST /api/submissions. Personal metadata such as extra email columns stays in the browser. With storage unavailable the site operates entirely in the browser. /api/health reports interface, database status and acceptingFeedback. Owner records, release history and AI memory are never requested by the public frontend.

## How to solve feedback

After a single submission, the analysis result shows what to check, a suggested action and a way to verify it. For a CSV, choose **View solutions for this CSV**. Each theme also links to its own responses, starting with the most urgent open one. In **Feedback Memory**, open **How to solve** on any row, then use **Mark as resolved** or **Reopen**. Filter by status or search for a message.

Rules in web/solutions.js run in the browser. They offer suggestions for issues, implementation steps for feature requests, and checks to preserve positive experiences. Unclear reports ask for more context. The app does not apply fixes automatically. Status stays in this tab through reloads. **Download results** includes each status, suggested solution, initial check, action and verification step. Keep the CSV for reference before closing the tab. Imports start as open.

## Feedback analysis

Emerging Trends compares the negative share for the latest two known dates. With fewer dates it shows a theme snapshot. Rows retained from earlier versions may contain the import date, so they stay searchable and contribute to totals but are excluded from date comparisons.

Product Change Correlations identifies messages that refer to an update or version. Enter a release date to compare dated messages, or specify the last row before release if you know how the records are ordered. These comparisons describe differences in the provided feedback and do not establish causation.

Feedback Memory searches the current tab by message, source, theme, sentiment and severity. It never queries the owner's Hindsight bank.

## Render settings

Keep private values in Render Environment. Set MONGO_URI to the cloud database URI and configure a DASHBOARD_PASSWORD of at least 16 characters to enable the live admin login. The admin username is admin. GROQ_API_KEY, HINDSIGHT_API_URL and HINDSIGHT_API_KEY are for owner APIs only.

## Checks

Run `npm test` and `node --test backend/hosted.test.cjs`. The branch workflow builds the web client, checks both storage modes in Chrome and exercises the live public link without writing test feedback to the database.
