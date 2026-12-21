
"use strict";

// ==========================================
// J.A.R.V.I.S PERSONAL AI ASSISTANT
// BRAIN ENGINE
// ==========================================

// 1. DOM ELEMENTS
const chat = document.getElementById("chat");
const input = document.getElementById("user-input");
const sendBtn = document.getElementById("send-btn");
const micBtn = document.getElementById("mic-btn");
const statusText = document.getElementById("status");

// 2. SYSTEM CONFIGURATION
const JARVIS = {
  name: "J.A.R.V.I.S",
  version: "1.0",
  language: "en-IN",
  voiceRate: 0.95,
  voicePitch: 0.8,
  maxMemory: 30
};

// 3. MEMORY ENGINE
let conversationMemory = [];

function loadMemory() {
  try {
    const saved = JSON.parse(
      localStorage.getItem("jarvis_memory") || "[]"
    );

    conversationMemory = Array.isArray(saved) ? saved : [];
  } catch {
    conversationMemory = [];
  }
}

function saveMemory() {
  try {
    conversationMemory = conversationMemory.slice(
      -JARVIS.maxMemory
    );

    localStorage.setItem(
      "jarvis_memory",
      JSON.stringify(conversationMemory)
    );
  } catch (error) {
    console.error("Memory storage error:", error);
  }
}

// 4. CHAT ENGINE
function addMessage(sender, message) {
  if (!chat) return;

  const paragraph = document.createElement("p");
  paragraph.textContent = `${sender}: ${message}`;

  chat.appendChild(paragraph);
  chat.scrollTop = chat.scrollHeight;
}

// 5. STATUS ENGINE
function updateStatus(message) {
  if (statusText) {
    statusText.textContent = message;
  }
}

// 6. VOICE ENGINE
function speak(message) {
  if (!("speechSynthesis" in window)) return;

  window.speechSynthesis.cancel();

  const speech = new SpeechSynthesisUtterance(message);

  speech.lang = JARVIS.language;
  speech.rate = JARVIS.voiceRate;
  speech.pitch = JARVIS.voicePitch;

  window.speechSynthesis.speak(speech);
}

// 7. AI BRAIN CONNECTION
async function askJarvis(message) {
  updateStatus("BRAIN: PROCESSING...");

  try {
    const response = await fetch("/api/chat", {
      method: "POST",

      headers: {
        "Content-Type": "application/json"
      },

      body: JSON.stringify({
        message: message,
        history: conversationMemory
      })
    });

    if (!response.ok) {
      throw new Error(`Server error: ${response.status}`);
    }

    const data = await response.json();

    if (!data.reply) {
      throw new Error("Invalid AI response");
    }

    const reply = data.reply;

    addMessage("J.A.R.V.I.S", reply);

    conversationMemory.push(
      {
        role: "user",
        content: message
      },
      {
        role: "assistant",
        content: reply
      }
    );

    saveMemory();
    speak(reply);

  } catch (error) {
    console.error("JARVIS Brain Error:", error);

    addMessage(
      "SYSTEM",
      "AI connection is currently unavailable. Backend setup is pending."
    );

  } finally {
    updateStatus("SYSTEM ONLINE");
  }
}

// 8. MESSAGE PROCESSING
function sendMessage() {
  if (!input) return;

  const message = input.value.trim();

  if (!message) return;

  addMessage("YOU", message);

  input.value = "";

  askJarvis(message);
}

// 9. BUTTON CONTROLS
if (sendBtn) {
  sendBtn.addEventListener("click", sendMessage);
}

if (input) {
  input.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      sendMessage();
    }
  });
}

// 10. VOICE RECOGNITION ENGINE
const SpeechRecognition =
  window.SpeechRecognition ||
  window.webkitSpeechRecognition;

if (SpeechRecognition && micBtn) {

  const recognition = new SpeechRecognition();

  recognition.continuous = false;
  recognition.interimResults = false;
  recognition.lang = JARVIS.language;

  micBtn.addEventListener("click", () => {
    try {
      updateStatus("LISTENING...");
      recognition.start();
    } catch (error) {
      console.log("Microphone:", error);
    }
  });

  recognition.onresult = (event) => {
    const spokenMessage =
      event.results[0][0].transcript;

    input.value = spokenMessage;

    sendMessage();
  };

  recognition.onerror = (event) => {
    updateStatus("VOICE ERROR");
    console.error(event.error);
  };

  recognition.onend = () => {
    if (statusText?.textContent === "LISTENING...") {
      updateStatus("SYSTEM ONLINE");
    }
  };

} else if (micBtn) {

  micBtn.disabled = true;

}

// 11. RESTORE CONVERSATION
function restoreConversation() {

  conversationMemory.forEach((item) => {

    if (item.role === "user") {
      addMessage("YOU", item.content);
    }

    if (item.role === "assistant") {
      addMessage("J.A.R.V.I.S", item.content);
    }

  });

}

// 12. INITIALIZE JARVIS
function initializeJarvis() {

  loadMemory();

  restoreConversation();

  updateStatus("SYSTEM ONLINE");

  console.log(
    `${JARVIS.name} Brain Interface Initialized.`
  );

}

initializeJarvis();

