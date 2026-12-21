 
"use strict";

// ==========================================
// J.A.R.V.I.S PERSONAL AI ASSISTANT
// SMART BRAIN ENGINE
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
  version: "2.0",
  language: "en-IN",
  voiceRate: 0.95,
  voicePitch: 0.8,
  maxMemory: 30,
  weatherRefreshMs: 5 * 60 * 1000
};

// 3. MEMORY ENGINE
let conversationMemory = [];
let savedMemories = [];

function loadMemory() {
  try {
    conversationMemory = JSON.parse(
      localStorage.getItem("jarvis_memory") || "[]"
    );

    if (!Array.isArray(conversationMemory)) {
      conversationMemory = [];
    }
  } catch {
    conversationMemory = [];
  }

  try {
    savedMemories = JSON.parse(
      localStorage.getItem("jarvis_saved_memories") || "[]"
    );

    if (!Array.isArray(savedMemories)) {
      savedMemories = [];
    }
  } catch {
    savedMemories = [];
  }
}

function saveMemory() {
  conversationMemory =
    conversationMemory.slice(-JARVIS.maxMemory);

  localStorage.setItem(
    "jarvis_memory",
    JSON.stringify(conversationMemory)
  );
}

function saveImportantMemory(value) {
  const memory = value.trim();

  if (!memory) return false;

  if (
    savedMemories.some(
      item => item.toLowerCase() === memory.toLowerCase()
    )
  ) {
    return false;
  }

  savedMemories.push(memory);

  localStorage.setItem(
    "jarvis_saved_memories",
    JSON.stringify(savedMemories)
  );

  return true;
}

function forgetMemory(query) {
  const search = query.trim().toLowerCase();

  if (!search) {
    savedMemories = [];
  } else {
    savedMemories = savedMemories.filter(
      item => !item.toLowerCase().includes(search)
    );
  }

  localStorage.setItem(
    "jarvis_saved_memories",
    JSON.stringify(savedMemories)
  );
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

// 7. LIVE LOCATION AND WEATHER ENGINE
let currentLocation = null;
let currentWeather = null;
let locationWatchId = null;
let lastWeatherUpdate = 0;
let weatherLoading = false;

async function getWeather(lat, lon) {
  const url =
    `https://api.open-meteo.com/v1/forecast` +
    `?latitude=${lat}&longitude=${lon}` +
    `&current=temperature_2m,relative_humidity_2m,` +
    `apparent_temperature,is_day,precipitation,` +
    `weather_code,wind_speed_10m` +
    `&timezone=auto`;

  const response = await fetch(url);

  if (!response.ok) {
    throw new Error("Weather service unavailable");
  }

  const data = await response.json();

  return data.current;
}

async function getLocationName(lat, lon) {
  try {
    const url =
      `https://nominatim.openstreetmap.org/reverse` +
      `?format=jsonv2&lat=${lat}&lon=${lon}`;

    const response = await fetch(url);

    if (!response.ok) return "Current GPS location";

    const data = await response.json();

    const address = data.address || {};

    return (
      address.city ||
      address.town ||
      address.village ||
      address.county ||
      address.state ||
      "Current GPS location"
    );
  } catch {
    return "Current GPS location";
  }
}

function describeWeather(code) {
  const conditions = {
    0: "Clear sky",
    1: "Mainly clear",
    2: "Partly cloudy",
    3: "Overcast",
    45: "Fog",
    48: "Depositing rime fog",
    51: "Light drizzle",
    53: "Moderate drizzle",
    55: "Heavy drizzle",
    61: "Slight rain",
    63: "Moderate rain",
    65: "Heavy rain",
    71: "Slight snow",
    73: "Moderate snow",
    75: "Heavy snow",
    80: "Rain showers",
    81: "Moderate rain showers",
    82: "Heavy rain showers",
    95: "Thunderstorm",
    96: "Thunderstorm with hail",
    99: "Severe thunderstorm"
  };

  return conditions[code] || "Weather condition unavailable";
}

async function updateLiveWeather(lat, lon, force = false) {
  if (weatherLoading) return;

  const now = Date.now();

  if (
    !force &&
    now - lastWeatherUpdate < JARVIS.weatherRefreshMs
  ) {
    return;
  }

  weatherLoading = true;

  try {
    const weather = await getWeather(lat, lon);

    currentWeather = {
      temperature: weather.temperature_2m,
      feelsLike: weather.apparent_temperature,
      humidity: weather.relative_humidity_2m,
      wind: weather.wind_speed_10m,
      condition: describeWeather(weather.weather_code),
      updatedAt: new Date().toISOString()
    };

    lastWeatherUpdate = now;

    console.log("Live weather updated:", currentWeather);

  } catch (error) {
    console.error("Weather error:", error);
  } finally {
    weatherLoading = false;
  }
}

function startLiveLocation() {
  if (!navigator.geolocation) {
    console.warn("GPS is not supported.");
    return;
  }

  updateStatus("LOCATION: REQUESTING GPS...");

  locationWatchId = navigator.geolocation.watchPosition(
    async position => {
      const { latitude, longitude, accuracy } = position.coords;

      const moved =
        !currentLocation ||
        Math.abs(currentLocation.latitude - latitude) > 0.001 ||
        Math.abs(currentLocation.longitude - longitude) > 0.001;

      currentLocation = {
        latitude,
        longitude,
        accuracy,
        updatedAt: new Date().toISOString()
      };

      if (moved || !currentWeather) {
        updateStatus("LOCATION: UPDATING...");

        currentLocation.name = await getLocationName(
          latitude,
          longitude
        );

        await updateLiveWeather(latitude, longitude, true);

        updateStatus("SYSTEM ONLINE");
      }
    },

    error => {
      console.error("GPS error:", error.message);
      updateStatus("GPS: PERMISSION OR SIGNAL ERROR");
    },

    {
      enableHighAccuracy: true,
      maximumAge: 30000,
      timeout: 20000
    }
  );
}

function getWeatherReport() {
  if (!currentLocation || !currentWeather) {
    return "I don't have your current location and weather yet. Please allow GPS access.";
  }

  const w = currentWeather;

  return (
    `Your current location is ${currentLocation.name}. ` +
    `Temperature is ${w.temperature} degrees Celsius. ` +
    `Feels like ${w.feelsLike} degrees. ` +
    `Weather is ${w.condition}. ` +
    `Humidity is ${w.humidity} percent. ` +
    `Wind speed is ${w.wind} kilometres per hour.`
  );
}

// 8. SMART PERSONAL MEMORY COMMANDS
function handleMemoryCommand(message) {
  const text = message.trim();

  const rememberMatch = text.match(
    /^(?:jarvis[, ]*)?(?:remember that|remember|save this|yaad rakhna|yaad rakho)\s*(?:that\s*)?(.+)$/i
  );

  if (rememberMatch) {
    const value = rememberMatch[1].trim();

    if (saveImportantMemory(value)) {
      return "Understood. I'll remember that.";
    }

    return "I already have that information saved.";
  }

  const forgetAll = /^(?:jarvis[, ]*)?(?:forget everything|forget all memories|sab kuch bhool jao|saari memories bhool jao)$/i;

  if (forgetAll.test(text)) {
    forgetMemory("");
    return "All saved personal memories have been cleared.";
  }

  const forgetMatch = text.match(
    /^(?:jarvis[, ]*)?(?:forget that|forget|remove memory|bhool jao|bhool jana)\s*(.*)$/i
  );

  if (forgetMatch) {
    const query = forgetMatch[1].trim();

    if (!query) {
      return "Please tell me which memory I should forget.";
    }

    const before = savedMemories.length;

    forgetMemory(query);

    return savedMemories.length < before
      ? "Understood. I've removed the matching saved memory."
      : "I couldn't find that saved memory.";
  }

  return null;
}

// 9. AI BRAIN CONNECTION
async function askJarvis(message) {
  updateStatus("BRAIN: PROCESSING...");

  try {
    const response = await fetch("/api/chat", {
      method: "POST",

      headers: {
        "Content-Type": "application/json"
      },

      body: JSON.stringify({
        message,
        history: conversationMemory,
        savedMemories,
        liveLocation: currentLocation,
        liveWeather: currentWeather
      })
    });

    if (!response.ok) {
      throw new Error(`Server error: ${response.status}`);
    }

    const data = await response.json();

    if (!data.reply) {
      throw new Error("Invalid AI response");
    }

    addMessage("J.A.R.V.I.S", data.reply);

    conversationMemory.push(
      { role: "user", content: message },
      { role: "assistant", content: data.reply }
    );

    saveMemory();
    speak(data.reply);

  } catch (error) {
    console.error("JARVIS Brain Error:", error);

    addMessage(
      "SYSTEM",
      "AI connection unavailable. Please check backend setup."
    );
  } finally {
    updateStatus("SYSTEM ONLINE");
  }
}

// 10. MESSAGE PROCESSING
async function sendMessage() {
  if (!input) return;

  const message = input.value.trim();

  if (!message) return;

  addMessage("YOU", message);
  input.value = "";

  // Personal memory commands
  const memoryReply = handleMemoryCommand(message);

  if (memoryReply !== null) {
    addMessage("J.A.R.V.I.S", memoryReply);
    speak(memoryReply);
    return;
  }

  // Direct weather commands
  if (
    /\b(weather|temperature|forecast|humidity)\b/i.test(message) ||
    /mausam|tapman/i.test(message)
  ) {
    if (!currentWeather) {
      if (currentLocation) {
        await updateLiveWeather(
          currentLocation.latitude,
          currentLocation.longitude,
          true
        );
      }
    }

    const report = getWeatherReport();

    addMessage("J.A.R.V.I.S", report);
    speak(report);
    return;
  }

  await askJarvis(message);
}

// 11. BUTTON CONTROLS
if (sendBtn) {
  sendBtn.addEventListener("click", sendMessage);
}

if (input) {
  input.addEventListener("keydown", event => {
    if (event.key === "Enter") {
      sendMessage();
    }
  });
}

// 12. VOICE RECOGNITION ENGINE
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

  recognition.onresult = event => {
    const spokenMessage =
      event.results[0][0].transcript;

    if (!input) return;

    input.value = spokenMessage;
    sendMessage();
  };

  recognition.onerror = event => {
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

// 13. RESTORE CONVERSATION
function restoreConversation() {
  conversationMemory.forEach(item => {
    if (item.role === "user") {
      addMessage("YOU", item.content);
    }

    if (item.role === "assistant") {
      addMessage("J.A.R.V.I.S", item.content);
    }
  });
}

// 14. INITIALIZE JARVIS
function initializeJarvis() {
  loadMemory();
  restoreConversation();

  updateStatus("SYSTEM ONLINE");

  // Start live GPS tracking
  startLiveLocation();

  console.log(
    `${JARVIS.name} Brain Engine Initialized.`
  );

  console.log("Saved personal memories:", savedMemories);
}

initializeJarvis();
