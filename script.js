 
"use strict";

// =============================================
// J.A.R.V.I.S PERSONAL AI ASSISTANT
// COMPLETE BRAIN ENGINE
// =============================================

// 1. CONFIGURATION
const JARVIS = {
  name: "J.A.R.V.I.S",
  version: "3.0",
  api: "/api/chat",
  language: "en-IN",
  voiceRate: 0.95,
  voicePitch: 0.8,
  maxMemory: 100
};

// 2. DOM ELEMENTS
const chat = document.getElementById("chat");
const input = document.getElementById("user-input");
const sendBtn = document.getElementById("send-btn");
const micBtn = document.getElementById("mic-btn");
const statusText = document.getElementById("status");

// 3. STORAGE
const loadData = (key, fallback) => {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
};

let conversationMemory = loadData("jarvis_memory", []);
let savedMemories = loadData("jarvis_saved_memories", []);
let favoriteSongs = loadData("jarvis_favorite_songs", []);
let favoritePlaylists = loadData("jarvis_favorite_playlists", []);

let settings = loadData("jarvis_settings", {
  voice: "robot",
  language: "auto",
  mode: "simple",
  speed: "normal",
  autoSpeak: true
});

function saveData(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

function updateStatus(message) {
  if (statusText) statusText.textContent = message;
}

// 4. CHAT DISPLAY
function addMessage(message, sender = "jarvis") {
  if (!chat) return;

  const element = document.createElement("div");
  element.className = sender === "user" ? "user-message" : "jarvis-message";
  element.textContent = message;
  chat.appendChild(element);
  chat.scrollTop = chat.scrollHeight;
}

// 5. VOICE ENGINE
function getVoiceLanguage(text) {
  if (settings.language !== "auto") {
    return settings.language;
  }

  if (/[\u0B00-\u0B7F]/.test(text)) return "or-IN";
  if (/[\u0C00-\u0C7F]/.test(text)) return "te-IN";
  if (/[\u0900-\u097F]/.test(text)) return "hi-IN";

  return "en-IN";
}

function speak(text) {
  if (!settings.autoSpeak || !("speechSynthesis" in window)) {
    return;
  }

  speechSynthesis.cancel();

  const speech = new SpeechSynthesisUtterance(text);
  speech.lang = getVoiceLanguage(text);
  speech.rate = JARVIS.voiceRate;
  speech.pitch = settings.voice === "child" ? 1.3 : 0.8;

  const voices = speechSynthesis.getVoices();

  if (settings.voice !== "robot") {
    const preferred = voices.find(v =>
      v.lang.toLowerCase().startsWith(
        speech.lang.split("-")[0].toLowerCase()
      )
    );

    if (preferred) speech.voice = preferred;
  }

  speechSynthesis.speak(speech);
}

// 6. CONVERSATION MEMORY
function saveConversation(user, assistant) {
  conversationMemory.push({
    user,
    assistant,
    date: new Date().toISOString()
  });

  conversationMemory = conversationMemory.slice(-JARVIS.maxMemory);
  saveData("jarvis_memory", conversationMemory);
}

function rememberInformation(text) {
  const item = text.trim();

  if (!item) return "Please tell me what I should remember.";

  savedMemories.push({
    id: Date.now(),
    text: item,
    date: new Date().toISOString()
  });

  saveData("jarvis_saved_memories", savedMemories);
  return "I have saved that information in your JARVIS memory.";
}

function forgetInformation(text) {
  const query = text.trim().toLowerCase();

  if (!query || query === "all") {
    savedMemories = [];
  } else {
    const previousLength = savedMemories.length;

    savedMemories = savedMemories.filter(
      item => !item.text.toLowerCase().includes(query)
    );

    if (savedMemories.length === previousLength) {
      return "I could not find that saved memory.";
    }
  }

  saveData("jarvis_saved_memories", savedMemories);
  return "The requested saved memory has been removed.";
}

// 7. LIVE GPS LOCATION
let liveLocation = null;
let liveWeather = null;
let gpsWatcher = null;

function startLiveLocation() {
  if (!navigator.geolocation) {
    updateStatus("GPS NOT SUPPORTED");
    return;
  }

  if (gpsWatcher !== null) return;

  updateStatus("REQUESTING GPS PERMISSION");

  gpsWatcher = navigator.geolocation.watchPosition(
    async position => {
      liveLocation = {
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
        accuracy: position.coords.accuracy,
        updatedAt: new Date().toISOString()
      };

      saveData("jarvis_last_location", liveLocation);

      await getLiveWeather();
      updateStatus("GPS ONLINE");
    },
    error => {
      updateStatus("LOCATION UNAVAILABLE");
      console.warn("GPS error:", error.message);
    },
    {
      enableHighAccuracy: true,
      maximumAge: 30000,
      timeout: 20000
    }
  );
}

// 8. LIVE WEATHER
async function getLiveWeather() {
  if (!liveLocation) return null;

  try {
    const { latitude, longitude } = liveLocation;

    const url =
      `https://api.open-meteo.com/v1/forecast` +
      `?latitude=${latitude}` +
      `&longitude=${longitude}` +
      `&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m` +
      `&timezone=auto`;

    const response = await fetch(url);

    if (!response.ok) throw new Error("Weather unavailable");

    const data = await response.json();

    liveWeather = {
      temperature: data.current.temperature_2m,
      feelsLike: data.current.apparent_temperature,
      humidity: data.current.relative_humidity_2m,
      windSpeed: data.current.wind_speed_10m,
      weatherCode: data.current.weather_code,
      time: data.current.time
    };

    return liveWeather;
  } catch (error) {
    console.error("Weather error:", error);
    return null;
  }
}

function getWeatherDescription(code) {
  if (code === 0) return "Clear sky";
  if ([1, 2, 3].includes(code)) return "Cloudy";
  if ([45, 48].includes(code)) return "Foggy";
  if ([51, 53, 55, 61, 63, 65].includes(code)) return "Rain";
  if ([71, 73, 75, 77].includes(code)) return "Snow";
  if ([80, 81, 82].includes(code)) return "Rain showers";
  if ([95, 96, 99].includes(code)) return "Thunderstorm";
  return "Weather information available";
}

// 9. TIME AND DATE TOOLS
function getTime() {
  return new Date().toLocaleTimeString("en-IN", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Kolkata"
  });
}

function getDate() {
  return new Date().toLocaleDateString("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Kolkata"
  });
}

// 10. MUSIC ENGINE
let currentAudio = null;
let localMusicFiles = [];

const musicInput = document.createElement("input");
musicInput.type = "file";
musicInput.accept = "audio/*";
musicInput.multiple = true;
musicInput.hidden = true;
document.body.appendChild(musicInput);

musicInput.addEventListener("change", () => {
  localMusicFiles = Array.from(musicInput.files || []);

  if (!localMusicFiles.length) return;

  const names = localMusicFiles.map(file => file.name);

  favoriteSongs = [
    ...favoriteSongs,
    ...names.filter(name => !favoriteSongs.includes(name))
  ];

  saveData("jarvis_favorite_songs", favoriteSongs);

  playLocalSong(0);
});

function playLocalSong(index = 0) {
  if (!localMusicFiles.length) {
    musicInput.click();
    return "Select your local music files to start playing.";
  }

  const file = localMusicFiles[index];

  if (!file) return "Song not found.";

  if (currentAudio) {
    currentAudio.pause();
    URL.revokeObjectURL(currentAudio.src);
  }

  currentAudio = new Audio(URL.createObjectURL(file));
  currentAudio.play().catch(error => {
    console.error("Playback error:", error);
  });

  return "Playing " + file.name;
}

function openSpotify(query) {
  const search = encodeURIComponent(query || "");
  window.open(
    "https://open.spotify.com/search/" + search,
    "_blank"
  );

  return "Opening Spotify search for " + query;
}

async function handleMusicCommand(text) {
  const command = text.trim();
  const lower = command.toLowerCase();

  if (!/\b(play|pause|stop|resume|music|song|playlist|spotify|favorite|favourite|next)\b/i.test(lower)) {
    return null;
  }

  if (/\b(pause|stop)\b/.test(lower)) {
    if (currentAudio) currentAudio.pause();
    return "Music paused.";
  }

  if (/\b(resume|continue)\b/.test(lower) && currentAudio) {
    await currentAudio.play();
    return "Music resumed.";
  }

  if (/\b(favorites|favourites|favorite songs|favourite songs)\b/.test(lower)) {
    return favoriteSongs.length
      ? "Your saved favorite songs are: " + favoriteSongs.join(", ")
      : "No favorite songs saved yet.";
  }

  if (lower.includes("spotify")) {
    const query = command.replace(/spotify/ig, "")
      .replace(/\b(play|music|song)\b/ig, "").trim();

    return openSpotify(query || "music");
  }

  if (lower.includes("local music") || lower.includes("phone music")) {
    musicInput.click();
    return "Choose music files from your phone.";
  }

  if (lower.includes("playlist")) {
    return favoritePlaylists.length
      ? "Your playlists are: " + favoritePlaylists.join(", ")
      : "No playlists have been saved yet.";
  }

  if (lower.includes("add favorite") || lower.includes("add favourite")) {
    const name = command.replace(/add favou?rite/ig, "").trim();

    if (name) {
      favoriteSongs.push(name);
      saveData("jarvis_favorite_songs", favoriteSongs);
      return name + " added to your favorites.";
    }
  }

  if (lower.includes("play")) {
    if (localMusicFiles.length) return playLocalSong(0);

    musicInput.click();
    return "Select a local song, or say play Spotify followed by a song name.";
  }

  return null;
}

// 11. NORMAL TOOLS
async function handleTools(text) {
  const command = text.toLowerCase();

  if (/\b(time|current time)\b/.test(command)) {
    return "The current time is " + getTime();
  }

  if (/\b(date|today's date|today date)\b/.test(command)) {
    return "Today is " + getDate();
  }

  if (/\b(weather|temperature)\b/.test(command)) {
    if (!liveWeather) await getLiveWeather();

    if (!liveWeather) {
      return "Please allow GPS access so I can check your local weather.";
    }

    return `Current temperature is ${liveWeather.temperature} degrees Celsius.
Feels like ${liveWeather.feelsLike} degrees.
Humidity is ${liveWeather.humidity} percent.
Wind speed is ${liveWeather.windSpeed} kilometers per hour.
Conditions: ${getWeatherDescription(liveWeather.weatherCode)}.`;
  }

  if (/\b(location|where am i|my location)\b/.test(command)) {
    if (!liveLocation) {
      return "Your GPS location is not available. Please allow location permission.";
    }

    return `Your current GPS coordinates are latitude ${liveLocation.latitude} and longitude ${liveLocation.longitude}.`;
  }

  if (command.includes("battery")) {
    if ("getBattery" in navigator) {
      try {
        const battery = await navigator.getBattery();
        return `Battery level is ${Math.round(battery.level * 100)} percent.`;
      } catch {}
    }

    return "Battery information is not supported on this device.";
  }

  return null;
}

// 12. AI BRAIN
async function callGemini(message, image = null, mimeType = null) {
  try {
    updateStatus("BRAIN: PROCESSING");

    const response = await fetch(JARVIS.api, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        message,
        image,
        mimeType,
        conversationMemory,
        savedMemories,
        liveLocation,
        liveWeather,
        settings,
        mode: settings.mode,
        speed: settings.speed
      })
    });

    if (!response.ok) {
      throw new Error("AI server error: " + response.status);
    }

    const data = await response.json();

    return data.reply || data.response || data.message ||
      "I received an empty response from the AI server.";

  } catch (error) {
    console.error("JARVIS AI:", error);

    return "I cannot connect to my AI server right now. Please check your backend and try again.";
  }
}

// 13. MAIN COMMAND ENGINE
async function execute(displayText) {
  const text = displayText.trim();

  if (!text) return;

  addMessage(text, "user");
  input.value = "";

  updateStatus("BRAIN: THINKING");

  let reply = null;
  const lower = text.toLowerCase();

  // MEMORY COMMANDS
  const rememberMatch = text.match(
    /^(?:remember|save this|remember that)\s+(.+)/i
  );

  const forgetMatch = text.match(
    /^(?:forget|delete memory|remove memory)\s+(.+)/i
  );

  if (rememberMatch) {
    reply = rememberInformation(rememberMatch[1]);
  }

  else if (forgetMatch) {
    reply = forgetInformation(forgetMatch[1]);
  }

  else if (/\b(show|list)\s+(my\s+)?memories\b/i.test(lower)) {
    reply = savedMemories.length
      ? savedMemories.map(m => m.text).join("\n")
      : "You have no saved memories.";
  }

  // SETTINGS COMMANDS
  else if (lower.includes("advanced mode")) {
    settings.mode = "advanced";
    saveData("jarvis_settings", settings);
    reply = "Advanced mode activated.";
  }

  else if (lower.includes("simple mode")) {
    settings.mode = "simple";
    saveData("jarvis_settings", settings);
    reply = "Simple mode activated.";
  }

  else if (lower.includes("fast mode")) {
    settings.speed = "fast";
    saveData("jarvis_settings", settings);
    reply = "Fast mode activated.";
  }

  else if (lower.includes("normal mode")) {
    settings.speed = "normal";
    saveData("jarvis_settings", settings);
    reply = "Normal mode activated.";
  }

  else if (lower.includes("robot voice")) {
    settings.voice = "robot";
    saveData("jarvis_settings", settings);
    reply = "AI Robot voice selected.";
  }

  else if (lower.includes("male voice")) {
    settings.voice = "male";
    saveData("jarvis_settings", settings);
    reply = "Male voice selected, if supported by your device.";
  }

  else if (lower.includes("female voice")) {
    settings.voice = "female";
    saveData("jarvis_settings", settings);
    reply = "Female voice selected, if supported by your device.";
  }

  else if (lower.includes("child voice")) {
    settings.voice = "child";
    saveData("jarvis_settings", settings);
    reply = "Child-style voice selected.";
  }

  else if (lower.includes("stop speaking")) {
    settings.autoSpeak = false;
    saveData("jarvis_settings", settings);
    speechSynthesis.cancel();
    reply = "Voice output disabled.";
  }

  else if (lower.includes("start speaking")) {
    settings.autoSpeak = true;
    saveData("jarvis_settings", settings);
    reply = "Voice output enabled.";
  }

  // MUSIC FIRST
  if (reply === null) {
    reply = await handleMusicCommand(text);
  }

  // NORMAL TOOLS SECOND
  if (reply === null) {
    reply = await handleTools(text);
  }

  // GEMINI LAST
  if (reply === null) {
    reply = await callGemini(text);
  }

  addMessage(reply, "jarvis");
  saveConversation(text, reply);
  speak(reply);

  updateStatus("J.A.R.V.I.S ONLINE");

  return reply;
}

// 14. VOICE RECOGNITION
const SpeechRecognition =
  window.SpeechRecognition || window.webkitSpeechRecognition;

let recognition = null;

if (SpeechRecognition) {
  recognition = new SpeechRecognition();
  recognition.continuous = false;
  recognition.interimResults = false;
  recognition.lang = "en-IN";

  recognition.onstart = () => {
    updateStatus("LISTENING...");
  };

  recognition.onresult = event => {
    const spokenText = event.results[0][0].transcript;

    if (input) input.value = spokenText;

    execute(spokenText);
  };

  recognition.onerror = event => {
    updateStatus("VOICE ERROR: " + event.error);
  };

  recognition.onend = () => {
    updateStatus("J.A.R.V.I.S ONLINE");
  };
}

// 15. BUTTON EVENTS
if (sendBtn) {
  sendBtn.addEventListener("click", () => {
    execute(input.value);
  });
}

if (input) {
  input.addEventListener("keydown", event => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      execute(input.value);
    }
  });
}

if (micBtn) {
  micBtn.addEventListener("click", () => {
    if (recognition) {
      recognition.lang = settings.language === "auto"
        ? "en-IN"
        : settings.language;

      recognition.start();
    } else {
      updateStatus("VOICE RECOGNITION NOT SUPPORTED");
    }
  });
}

// 16. INITIALIZATION
function initializeJarvis() {
  updateStatus("J.A.R.V.I.S ONLINE");

  if ("speechSynthesis" in window) {
    speechSynthesis.getVoices();
  }

  startLiveLocation();

  console.log(
    `${JARVIS.name} Version ${JARVIS.version} initialized.`
  );
}

initializeJarvis();
