# Feedback Intelligence

This branch uses the original light dashboard, including the feedback totals, theme and sentiment panels, trend, emerging problems, release analysis and Ask Feedback Memory.

## Collect feedback

Share the Render service's root link. Visitors can preview a CSV or enter one message without signing in. The uploader accepts one message, feedback or text column, up to 100 rows, 256 KB per file and 2,000 characters per message. Other columns stay in the browser. The write-only POST /api/submissions route returns a count after MongoDB saves the messages. It uses basic keyword tags for the dashboard and does not send anonymous messages to Groq or Hindsight.

Open /dashboard to see the original dashboard. Recent feedback shows up to 50 messages to the owner. A separate admin password controls access to this page and all private APIs.

## Open the dashboard

Open `frontend/index.html` directly in Chrome or Edge to see sample feedback. The status shows **Demo data**. The Ask box uses sample answers in this mode. The original trend dates and release description are illustrative.

## Run with real feedback

Use Node.js 22 or newer and choose one server. Keep API keys in local environment files outside the frontend directory.

- **Hindsight and Groq** — Set GROQ_API_KEY, HINDSIGHT_BASE_URL, HINDSIGHT_API_KEY and BANK_ID in the root .env. Run `npm ci` and `npm start` in the repository root. Open http://localhost:3000. Without provider configuration, the dashboard shows demo data.
- **MongoDB and Groq** — In backend/.env set MONGO_URI, GROQ_API_KEY, HINDSIGHT_API_URL and HINDSIGHT_API_KEY. In backend run `npm ci` and `node server.js`. Open http://localhost:5000 for submissions or http://localhost:5000/dashboard for the dashboard. The dashboard uses the database summary and calls the feedback memory endpoint for questions.

Use these servers locally. Add authentication and access controls before exposing them publicly.

## Render deployment

The service runs from the repository root so changes in both frontend and backend trigger deployment. Use Node 22, build with `npm ci --prefix backend --omit=dev`, start with `node backend/server.js` and check `/api/health`.

If Render has no MONGO_URI, it points to localhost, or the connection fails, visitors can analyze feedback privately and download a CSV in their browser. This mode sends no messages to the server. The health response identifies browser mode with acceptingFeedback set to false. With no configured database, /dashboard shows labeled samples only. With a configured database, it requires owner access. Local development still uses the local database by default.

To use private feedback, add these values in the Render service's Environment settings and deploy the changes together.

- MONGO_URI — the Atlas connection string including the target database name. Allow the service's outbound IP ranges in Atlas.
- DASHBOARD_PASSWORD — a unique random password of at least 16 characters. Sign in as admin over HTTPS. A missing or short password locks the live owner dashboard and private routes. Public feedback still works with a connected database.
- GROQ_API_KEY — optional for analysis through the owner API.
- HINDSIGHT_API_URL and HINDSIGHT_API_KEY — optional for memory storage and recall. Set HINDSIGHT_BANK_ID to override the default user-feedback bank.

Keep all secrets out of Git. Atlas uses its own records. This service does not copy data from your laptop.

## Checks

Run `npm test` for the feedback analysis and memory parser tests. The branch workflow tests access controls, starts the hosted backend in demo mode and checks the original dashboard in Chrome at five widths. It also tests the Ask box with simulated service responses and both public submission paths with isolated storage. The live Render check previews a file without sending test responses.
