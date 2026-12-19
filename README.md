# Feedback Intelligence

This branch uses the original light dashboard, including the feedback totals, theme and sentiment panels, trend, emerging problems, release analysis and Ask Feedback Memory.

## Open the dashboard

Open `frontend/index.html` directly in Chrome or Edge to see sample feedback. The status shows **Demo data**. The Ask box uses sample answers in this mode. The original trend dates and release description are illustrative.

## Run with real feedback

Use Node.js 22 or newer and choose one server. Keep API keys in local environment files outside the frontend directory.

- **Hindsight and Groq** — Set GROQ_API_KEY, HINDSIGHT_BASE_URL, HINDSIGHT_API_KEY and BANK_ID in the root .env. Run `npm ci` and `npm start` in the repository root. Open http://localhost:3000. Without provider configuration, the dashboard shows demo data.
- **MongoDB and Groq** — In backend/.env set MONGO_URI, GROQ_API_KEY, HINDSIGHT_API_URL and HINDSIGHT_API_KEY. In backend run `npm ci` and `node server.js`. Open http://localhost:5000. The dashboard uses the database summary and calls the feedback memory endpoint for questions.

Use these servers locally. Add authentication and access controls before exposing them publicly.

## Checks

Run `npm test` for the feedback analysis and memory parser tests. The branch workflow starts Express and checks the original dashboard in Chrome at five widths. It also tests the Ask box with simulated service responses.
