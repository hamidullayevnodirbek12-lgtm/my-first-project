const API_BASE = (window.FOR_MY_LOVE_API_URL || "").replace(/\/$/, "");
const STORAGE_KEY = "for-my-love-ai-chat-v1";
const box = document.querySelector("#prompt");
const send = document.querySelector("#send");
const chat = document.querySelector("#chat");
const messages = document.querySelector("#messages");
const welcome = document.querySelector("#welcome");
const status = document.querySelector("#agent-status");
let history = loadHistory();

function loadHistory() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    return Array.isArray(saved) ? saved.filter(x =>
      x && ["user", "assistant"].includes(x.role) && typeof x.content === "string"
    ).slice(-40) : [];
  } catch { return []; }
}

function saveHistory() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(history.slice(-40))); }
  catch { status.textContent = "Chat history could not be saved on this device"; }
}

function add(role, text) {
  welcome.style.display = "none";
  const row = document.createElement("div");
  row.className = "message " + role;
  const bubble = document.createElement("div");
  bubble.className = "bubble";
  bubble.textContent = text;
  row.append(bubble);
  messages.append(row);
  chat.scrollTop = chat.scrollHeight;
  return row;
}

function renderHistory() {
  if (!history.length) return;
  welcome.style.display = "none";
  history.forEach(item => add(item.role, item.content));
}

async function submit() {
  const text = box.value.trim();
  if (!text || send.disabled) return;

  box.value = "";
  history.push({ role: "user", content: text });
  history = history.slice(-40);
  saveHistory();
  add("user", text);
  send.disabled = true;
  status.textContent = "Agent is working…";
  const waiting = add("assistant", "Vazifani tahlil qilyapman…");

  try {
    const response = await fetch(API_BASE + "/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messages: history.slice(-20) })
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Server bilan aloqa yo'q.");

    waiting.remove();
    history.push({ role: "assistant", content: data.reply });
    history = history.slice(-40);
    saveHistory();
    add("assistant", data.reply);
    status.textContent = "Agent ready · Web search enabled";
  } catch (error) {
    waiting.remove();
    add("assistant", error.message + "\n\nBackend ulanmagan yoki API sozlamasi noto'g'ri. Server sozlamalarini tekshiring.");
    status.textContent = "Backend connection required";
  } finally {
    send.disabled = false;
    box.focus();
  }
}

send.addEventListener("click", submit);
box.addEventListener("keydown", event => {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    submit();
  }
});

document.querySelectorAll("[data-prompt]").forEach(button => {
  button.addEventListener("click", () => {
    box.value = button.dataset.prompt;
    box.focus();
  });
});

document.querySelector("#new").addEventListener("click", () => {
  history = [];
  saveHistory();
  messages.replaceChildren();
  welcome.style.display = "";
  box.value = "";
});

async function checkServer() {
  try {
    const response = await fetch(API_BASE + "/api/health");
    const data = await response.json();
    status.textContent = data.aiConfigured
      ? "Agent ready · Web search enabled"
      : "Server online · API key required";
  } catch {
    status.textContent = "Connect Node.js backend to activate agent";
  }
}

renderHistory();
checkServer();
