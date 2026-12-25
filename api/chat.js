 "use strict";

const GEMINI_API_URL =
  "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent";

module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({
      error: "Only POST requests are allowed."
    });
  }

  try {
    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      return res.status(500).json({
        error: "Gemini API key is not configured."
      });
    }

    const {
      message,
      image,
      mimeType,
      conversationMemory = [],
      savedMemories = [],
      liveLocation = null,
      liveWeather = null,
      settings = {},
      mode = "simple",
      speed = "normal"
    } = req.body || {};

    if (!message && !image) {
      return res.status(400).json({
        error: "Message or image is required."
      });
    }

    const systemPrompt = `
You are J.A.R.V.I.S, a personal AI assistant.

Personality:
- Helpful, intelligent and respectful.
- Speak naturally and clearly.
- Detect the user's language and reply in that language.
- Support English, Hindi, Hinglish, Odia and Telugu.
- Do not use difficult language unnecessarily.

User settings:
Mode: ${mode}
Speed: ${speed}
Voice: ${settings.voice || "robot"}

Saved user memories:
${JSON.stringify(savedMemories).slice(0, 8000)}

Current location:
${JSON.stringify(liveLocation)}

Current weather:
${JSON.stringify(liveWeather)}

Instructions:
- Use location and weather information when relevant.
- Never invent live information.
- Respect the user's saved preferences.
- In advanced mode, provide detailed answers.
- In simple mode, keep answers concise.
- Fast mode should prioritize short, direct answers.
`;

    const contents = [];

    const history = Array.isArray(conversationMemory)
      ? conversationMemory.slice(-12)
      : [];

    for (const item of history) {
      if (item.user) {
        contents.push({
          role: "user",
          parts: [{ text: String(item.user).slice(0, 3000) }]
        });
      }

      if (item.assistant) {
        contents.push({
          role: "model",
          parts: [{ text: String(item.assistant).slice(0, 3000) }]
        });
      }
    }

    const parts = [
      { text: systemPrompt + "\n\nUser message:\n" +
        String(message || "Please describe this image.") }
    ];

    if (image) {
      const base64Image = String(image).replace(
        /^data:image\/[a-zA-Z0-9.+-]+;base64,/,
        ""
      );

      if (
        !mimeType ||
        !/^image\/(jpeg|png|webp|heic|heif)$/.test(mimeType)
      ) {
        return res.status(400).json({
          error: "Unsupported image format."
        });
      }

      parts.push({
        inline_data: {
          mime_type: mimeType,
          data: base64Image
        }
      });
    }

    contents.push({
      role: "user",
      parts
    });

    const response = await fetch(
      `${GEMINI_API_URL}?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          contents,
          generationConfig: {
            temperature: 0.7,
            maxOutputTokens: 2048
          }
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      console.error("Gemini API error:", data.error?.message);

      return res.status(502).json({
        error: "Gemini AI request failed. Check your API configuration."
      });
    }

    const reply =
      data.candidates?.[0]?.content?.parts
        ?.map(part => part.text || "")
        .join("")
        .trim();

    if (!reply) {
      return res.status(502).json({
        error: "Gemini returned an empty response."
      });
    }

    return res.status(200).json({
      reply,
      success: true
    });

  } catch (error) {
    console.error("JARVIS backend error:", error);

    return res.status(500).json({
      error: "Internal server error."
    });
  }
};
