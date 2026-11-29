import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import OpenAI from "openai";

dotenv.config();
const app = express();
app.use(cors({ origin: process.env.CLIENT_ORIGIN || true }));
app.use(express.json({ limit: "1mb" }));

app.post("/api/chat", async (req, res) => {
  try {
    if (!process.env.OPENAI_API_KEY) {
      return res.status(503).json({ error: "AI is not configured yet. Add OPENAI_API_KEY to your server .env file." });
    }
    const { message, weather, location } = req.body || {};
    if (typeof message !== "string" || !message.trim()) {
      return res.status(400).json({ error: "Please enter a question." });
    }
    const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
    const response = await client.responses.create({
      model: process.env.OPENAI_MODEL || "gpt-6.2-astra",
      instructions: [
        "You are AeroVista's weather explainer. Be concise, clear, and safety-conscious.",
        "Use only the supplied weather data for specific local conditions. If data is missing, say so.",
        "Never claim certainty about future weather. Explain that forecasts are estimates and can change.",
        "For dangerous weather, advise following local meteorological authorities and emergency services.",
        "Do not invent official warnings, storm tracks, or precise impact predictions."
      ].join(" "),
      input: `Selected location: ${location || "Not specified"}\nWeather data (may be absent): ${JSON.stringify(weather || {})}\nUser question: ${message}`
    });
    res.json({ answer: response.output_text || "I couldn't form an answer just now." });
  } catch (error) {
    console.error("AI request failed:", error?.message || error);
    res.status(500).json({ error: "The weather assistant is temporarily unavailable." });
  }
});

app.get("/api/health", (_req, res) => res.json({ ok: true }));
const port = Number(process.env.PORT || 8787);
app.listen(port, () => console.log(`AeroVista API listening on http://localhost:${port}`));
