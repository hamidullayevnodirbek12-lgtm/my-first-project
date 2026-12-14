import "dotenv/config";
import express from "express";
import OpenAI from "openai";
import path from "node:path";
import { fileURLToPath } from "node:url";

const app = express();
const dir = path.dirname(fileURLToPath(import.meta.url));
app.use(express.json({ limit: "2mb" }));
app.use(express.static(dir));

const ai = process.env.OPENAI_API_KEY
  ? new OpenAI({ apiKey: process.env.OPENAI_API_KEY })
  : null;

const instructions = `You are For My Love AI, a multilingual personal AI agent.
Reply in the user's language. Be accurate, practical, and transparent.
For tasks, break the work into clear steps, complete what you can, and state what remains.
Use web search for current facts, recent events, prices, documentation, and anything that may have changed.
When using web search, include source links/citations in your answer where available.
You may research, reason, write, translate, explain, plan, and generate code.
Never claim to have changed an external account, deployed software, sent a message, purchased anything, or performed an action unless a connected tool actually did it.
Do not ask for or expose API keys, passwords, or other secrets. Do not perform consequential external actions without explicit user approval.
If a request needs file/image input or external integrations that are not connected, explain that limitation clearly.`;

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, aiConfigured: Boolean(ai), agent: true, webSearch: Boolean(ai) });
});

app.post("/api/chat", async (req, res) => {
  try {
    if (!ai) {
      return res.status(503).json({
        error: "Serverda OPENAI_API_KEY sozlanmagan. Hosting Environment Variables bo'limiga kalit qo'shing."
      });
    }

    const messages = Array.isArray(req.body.messages) ? req.body.messages : [];
    const safeMessages = messages
      .filter((item) =>
        item &&
        ["user", "assistant"].includes(item.role) &&
        typeof item.content === "string"
      )
      .slice(-20);

    if (!safeMessages.length) {
      return res.status(400).json({ error: "Xabar topilmadi." });
    }

    const input = safeMessages.map((item) => ({
      role: item.role,
      content: item.content.slice(0, 12000)
    }));

    const response = await ai.responses.create({
      model: process.env.OPENAI_MODEL || "gpt-5.4",
      instructions,
      tools: [{ type: "web_search" }],
      max_tool_calls: 3,
      input
    });

    res.json({
      reply: response.output_text || "Javob yaratilmadi. Qayta urinib ko'ring.",
      agent: true
    });
  } catch (error) {
    console.error("AI request failed:", error);
    res.status(500).json({
      error: "AI so'rovi bajarilmadi. API kaliti, modelga kirish huquqi va billing sozlamalarini tekshiring."
    });
  }
});

app.listen(process.env.PORT || 3000, () => {
  console.log("For My Love AI agent started");
});
