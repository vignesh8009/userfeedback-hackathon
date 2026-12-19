# Feedback Synthesizer

Explore customer feedback as a moving 3D ring, follow a priority theme back to the original comments, and see how the share of negative feedback changed around a release.

## Open the demo

Download this branch as a ZIP, extract it and open **frontend/index.html** in Chrome or Edge. No installation or account is required. The sample dataset is simulated. Drag the ring to rotate it, select a sentiment to read the comments, or open **Checkout** under Priority themes and select **Check release impact**.

Use the data button beside **Add feedback** to open a CSV. The CSV needs a message, text or feedback column. Optional columns are theme, sentiment, severity, source and date (YYYY-MM-DD). The limit is 5 MB and 10,000 records. Imported data and demo edits stay in the tab. Export from Feedback before switching datasets or reloading. Pins and filters are temporary.

## Run with real data

Use Node.js 22 or newer. Choose one server. Both serve the same frontend. Keep credentials in local environment files, outside the frontend directory. Do not expose these development servers publicly without authentication and access controls.

- **Hindsight and Groq** — Set GROQ_API_KEY, HINDSIGHT_BASE_URL, HINDSIGHT_API_KEY and BANK_ID in the root .env. Run `npm ci` and `npm start` in the repository root. Open http://localhost:3000. The ring summarizes recalled records. Recall may return only some records or excerpts. Unlabeled excerpts stay unclassified. Use Ask memory for questions and AI summaries.
- **MongoDB and Groq** — In backend/.env set MONGO_URI, GROQ_API_KEY, HINDSIGHT_API_URL and HINDSIGHT_API_KEY. In backend run `npm ci` and `node server.js`. Open http://localhost:5000. Feedback and releases come from /api/feedback and /api/changes. Ask memory shows matching Hindsight entries.

If the server cannot supply records, the initial view is labeled Demo data. An empty connected dataset stays empty. Only adding an entry in connected mode sends feedback to the server and configured providers.

## Reading the dashboard

- The 3D mesh represents sentiment shares. The legend gives exact counts. The small percentage beside total volume compares with the preceding period when it contains data.
- Each negative or urgent entry counts once towards a priority theme. Critical severity scores 5 points, high scores 3, all other qualifying reports score 1. Select a theme to inspect its evidence and pin it.
- Release impact compares equal calendar windows in UTC. The release day starts the second window. Unknown sentiments are excluded from the rate. Undated entries appear in All time only. These comparisons do not establish causation.
- Reduced motion preferences pause automatic movement. Use the pause button to switch motion on or off.

## Tests

Run `npm test` in the repository root for analysis, date boundaries, CSV and memory parsing tests. They use the Node.js standard library and need no API credentials.
