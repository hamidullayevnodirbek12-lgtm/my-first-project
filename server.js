import "dotenv/config";
import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";

const app = express();
const dir = path.dirname(fileURLToPath(import.meta.url));
app.use(express.json({ limit: "2mb" }));
app.use(express.static(dir));

const instructions = `You are For My Love AI, a multilingual personal AI agent.
Reply in the user's language. Be accurate, practical, warm, and transparent.
For tasks, break the work into clear steps and complete what you can.
You may research from your trained knowledge, reason, write, translate, explain, plan, and generate code.
Do not claim to have changed an external account, deployed software, sent a message, or performed an action unless a connected tool actually did it.
Do not ask for or expose API keys, passwords, or other secrets.
Your knowledge may not include the latest events. Be honest when current verification is unavailable.`;

app.get("/api/health", (_req, res) => {
  res.json({
    ok: true,
    aiConfigured: Boolean(process.env.GEMINI_API_KEY || process.env.Gemini_API_Key),
    agent: true,
    provider: "Gemini",
    webSearch: false
  });
});

app.post("/api/chat", async (req, res) => {
  try {
    const apiKey = process.env.GEMINI_API_KEY || process.env.Gemini_API_Key;
    if (!apiKey) {
      return res.status(503).json({
        error: "Gemini API kaliti sozlanmagan. Render Environment Variables bo'limiga GEMINI_API_KEY qo'shing."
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

    const contents = safeMessages.map((item) => ({
      role: item.role === "assistant" ? "model" : "user",
      parts: [{ text: item.content.slice(0, 12000) }]
    }));

    const model = process.env.GEMINI_MODEL || "gemini-2.5-flash-lite";
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey
        },
        body: JSON.stringify({
          system_instruction: { parts: [{ text: instructions }] },
          contents,
          generationConfig: { temperature: 0.7, maxOutputTokens: 2048 }
        }),
        signal: AbortSignal.timeout(60000)
      }
    );

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      console.error("Gemini API error:", response.status, data?.error?.status || "unknown");
      if (response.status === 429) {
        return res.status(429).json({
          error: "Gemini bepul tarifining vaqtinchalik limiti tugadi. Birozdan keyin qayta urinib ko'ring."
        });
      }
      if (response.status === 400 || response.status === 403) {
        return res.status(502).json({
          error: "Gemini API kaliti yoki model ruxsatini tekshirish kerak. Render sozlamalaridagi GEMINI_API_KEY ni tekshiring."
        });
      }
      return res.status(502).json({ error: "Gemini xizmati hozir javob bermadi. Keyinroq qayta urinib ko'ring." });
    }

    const reply = data?.candidates?.[0]?.content?.parts
      ?.map((part) => part.text || "")
      .join("")
      .trim();

    if (!reply) {
      return res.status(502).json({ error: "Gemini bo'sh javob qaytardi. Qayta urinib ko'ring." });
    }

    res.json({ reply, agent: true, provider: "Gemini" });
  } catch (error) {
    console.error("Gemini request failed:", error.name || "Error");
    res.status(500).json({
      error: "AI so'rovi bajarilmadi. Server aloqasini tekshirib, qayta urinib ko'ring."
    });
  }
});

app.listen(process.env.PORT || 3000, () => {
  console.log("For My Love AI agent started (Gemini free tier)");
});
