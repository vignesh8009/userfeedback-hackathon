const { HindsightClient } = require("@vectorize-io/hindsight-client");

const hindsight = process.env.HINDSIGHT_API_URL && process.env.HINDSIGHT_API_KEY && new HindsightClient({
  baseUrl: process.env.HINDSIGHT_API_URL,
  apiKey: process.env.HINDSIGHT_API_KEY,
});

const BANK_ID = process.env.HINDSIGHT_BANK_ID || "user-feedback";

async function storeFeedbackMemory(feedback, analysis) {
  if (!hindsight) return false;
  try {
    const memory = `
User Feedback:
${feedback}

AI Analysis:
Sentiment: ${analysis.sentiment}
Theme: ${analysis.theme}
Category: ${analysis.category}
Severity: ${analysis.severity}
Analysis: ${analysis.analysis}
    `.trim();

    await hindsight.retain(
      BANK_ID,
      memory
    );

    console.log("🧠 Feedback stored in Hindsight");

    return true;
  } catch (error) {
    console.error("❌ Hindsight retain failed:");

    return false;
  }
}

async function recallFeedbackMemories(query) {
  if (!hindsight) throw new Error("Memory is not configured.");
  try {
    const result = await hindsight.recall(
      BANK_ID,
      query
    );

    console.log("🧠 Hindsight memories recalled");

    return result;
  } catch (error) {
    console.error("❌ Hindsight recall failed:");

    throw error;
  }
}

module.exports = {
  storeFeedbackMemory,
  recallFeedbackMemories,
};