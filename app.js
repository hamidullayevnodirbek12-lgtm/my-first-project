const API_BASE = (window.FOR_MY_LOVE_API_URL || "").replace(/\/$/, "");
const box = document.querySelector("#prompt");
const send = document.querySelector("#send");
const chat = document.querySelector("#chat");
const messages = document.querySelector("#messages");
const welcome = document.querySelector("#welcome");
const status = document.querySelector("#agent-status");
const history = [];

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

async function submit() {
  const text = box.value.trim();
  if (!text || send.disabled) return;

  box.value = "";
  history.push({ role: "user", content: text });
  add("user", text);
  send.disabled = true;
  status.textContent = "Agent is working…";
  const waiting = add("assistant", "Vazifani tahlil qilyapman…");

  try {
    const response = await fetch(API_BASE + "/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messages: history })
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Server bilan aloqa yo'q.");

    waiting.remove();
    history.push({ role: "assistant", content: data.reply });
    add("assistant", data.reply);
    status.textContent = "Agent ready · Web search enabled";
  } catch (error) {
    waiting.remove();
    add("assistant", error.message + "\n\nGitHub Pages faqat interfeysni ko'rsatadi. Backend URL config.js fayliga kiritilib, Node.js server alohida hostingda ishlashi kerak.");
    status.textContent = "Backend connection required";
  } finally {
    send.disabled = false;
    box.focus();
  }
}

send.addEventListener("click", submit);
box.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    submit();
  }
});

document.querySelectorAll("[data-prompt]").forEach((button) => {
  button.addEventListener("click", () => {
    box.value = button.dataset.prompt;
    box.focus();
  });
});

document.querySelector("#new").addEventListener("click", () => {
  history.length = 0;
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
checkServer();
