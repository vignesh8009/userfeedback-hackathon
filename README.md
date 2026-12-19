# Feedback Intelligence

This branch uses the original light dashboard, including the feedback totals, theme and sentiment panels, trend, emerging problems, release analysis and Ask Feedback Memory.

## Open the dashboard

Open `frontend/index.html` directly in Chrome or Edge to see sample feedback. The status shows **Demo data**. The Ask box uses sample answers in this mode. The original trend dates and release description are illustrative.

## Run with real feedback

Use Node.js 22 or newer and choose one server. Keep API keys in local environment files outside the frontend directory.

- **Hindsight and Groq** — Set GROQ_API_KEY, HINDSIGHT_BASE_URL, HINDSIGHT_API_KEY and BANK_ID in the root .env. Run `npm ci` and `npm start` in the repository root. Open http://localhost:3000. Without provider configuration, the dashboard shows demo data.
- **MongoDB and Groq** — In backend/.env set MONGO_URI, GROQ_API_KEY, HINDSIGHT_API_URL and HINDSIGHT_API_KEY. In backend run `npm ci` and `node server.js`. Open http://localhost:5000. The dashboard uses the database summary and calls the feedback memory endpoint for questions.

Use these servers locally. Add authentication and access controls before exposing them publicly.

## Render deployment

The service runs from the repository root so changes in both frontend and backend trigger deployment. Use Node 22, build with `npm ci --prefix backend --omit=dev`, start with `node backend/server.js` and check `/api/health`.

Without MONGO_URI, the hosted app displays only the labeled sample dashboard. Database routes and AI calls are disabled. Local development still uses the local database by default.

To use private feedback, add these values in the Render service's Environment settings and deploy the changes together.

- MONGO_URI — the Atlas connection string including the target database name. Allow the service's outbound IP ranges in Atlas.
- DASHBOARD_PASSWORD — a unique random password of at least 16 characters. Sign in as admin over HTTPS. The hosted server refuses to start with a configured database and no password.
- GROQ_API_KEY — optional for analysis of new submissions.
- HINDSIGHT_API_URL and HINDSIGHT_API_KEY — optional for memory storage and recall. Set HINDSIGHT_BANK_ID to override the default user-feedback bank.

Keep all secrets out of Git. Atlas uses its own records. This service does not copy data from your laptop.

## Checks

Run `npm test` for the feedback analysis and memory parser tests. The branch workflow tests access controls, starts the hosted backend in demo mode and checks the original dashboard in Chrome at five widths. It also tests the Ask box with simulated service responses.
