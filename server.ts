import express from "express";
import dotenv from "dotenv";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === "production";
const CAPACITOR_WEB_ORIGIN = "https://localhost";

// Shared Gemini client for natural language intent parsing
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: { "User-Agent": "aistudio-build" },
  },
});

// Dedicated v1beta client for audio transcription and speech synthesis
const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: "v1beta",
  httpOptions: {
    headers: { "User-Agent": "aistudio-build" },
  },
});

interface ClientAppDescriptor {
  id: string;
  name: string;
  packageName: string;
  category: string;
  description: string;
  aliases: string[];
  supportedActions: string[];
}

interface CommandParameters {
  query?: string;
  recipient?: string;
  message?: string;
  destination?: string;
  durationSeconds?: number;
  time?: string;
  subject?: string;
  expression?: string;
  settingName?: string;
}

interface AnalyzedCommandResult {
  transcript: string;
  matchedAppId: string;
  matchedAppName: string;
  action: string;
  parameters: CommandParameters;
  confidence: number;
  spokenResponse: string;
  reasoning: string;
  language: string;
  sentiment: string;
  alternativeAppIds: string[];
}

const ALLOWED_AUDIO_MIMES = new Set([
  "audio/webm",
  "audio/mp4",
  "audio/m4a",
  "audio/x-m4a",
  "audio/mpeg",
  "audio/mp3",
  "audio/wav",
  "audio/x-wav",
  "audio/ogg",
  "audio/aac",
  "audio/flac",
]);

const ALLOWED_TTS_VOICES = new Set(["Kore", "Puck", "Charon", "Fenrir", "Zephyr"]);

function normalizeMimeType(raw: unknown): string {
  if (typeof raw !== "string") return "audio/webm";
  const base = raw.split(";")[0].trim().toLowerCase();
  if (base === "audio/x-m4a") return "audio/m4a";
  if (base === "audio/x-wav") return "audio/wav";
  if (ALLOWED_AUDIO_MIMES.has(base)) return base;
  return "audio/webm";
}

function sanitizeApps(raw: unknown): ClientAppDescriptor[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .slice(0, 60)
    .filter((item) => item && typeof item === "object" && typeof item.id === "string" && typeof item.name === "string")
    .map((item) => ({
      id: String(item.id).slice(0, 64),
      name: String(item.name).slice(0, 80),
      packageName: typeof item.packageName === "string" ? item.packageName.slice(0, 140) : "",
      category: typeof item.category === "string" ? item.category.slice(0, 40) : "Utility",
      description: typeof item.description === "string" ? item.description.slice(0, 160) : "",
      aliases: Array.isArray(item.aliases)
        ? item.aliases.slice(0, 12).map((a: unknown) => String(a).slice(0, 60))
        : [],
      supportedActions: Array.isArray(item.supportedActions)
        ? item.supportedActions.slice(0, 10).map((a: unknown) => String(a).slice(0, 40))
        : ["open_app"],
    }));
}

function extractGeminiError(err: unknown): { status: number; message: string } {
  const errObj = err as { status?: number; statusCode?: number; message?: string } | null;
  const rawMessage = errObj?.message || "Unexpected error while contacting Gemini.";
  const status = errObj?.status || errObj?.statusCode || 500;

  if (status === 403 || rawMessage.includes("PERMISSION_DENIED") || rawMessage.includes("API_KEY_INVALID")) {
    return {
      status: 403,
      message: "Gemini API key is missing or invalid. Please check your key in Settings > Secrets.",
    };
  }
  if (status === 429 || rawMessage.includes("RESOURCE_EXHAUSTED")) {
    return {
      status: 429,
      message: "Gemini API rate limit or quota reached. Please retry in a moment or check your billing tier in Settings > Secrets.",
    };
  }
  if (status === 404 || rawMessage.includes("NOT_FOUND")) {
    return {
      status: 404,
      message: "The requested Gemini model endpoint was not found. Please try again.",
    };
  }
  return {
    status: status >= 400 && status < 600 ? status : 500,
    message: rawMessage.slice(0, 260),
  };
}

const COMMAND_RESPONSE_SCHEMA = {
  type: "object",
  properties: {
    matchedAppId: {
      type: "string",
      description: "Exact id from the provided app registry that best fulfills the command, or empty string if no app matches.",
    },
    matchedAppName: {
      type: "string",
      description: "Human-readable name of the matched app, or empty string if none.",
    },
    action: {
      type: "string",
      description:
        "Best intent action: open_app, search, navigate, play_media, send_message, call, set_timer, set_alarm, compose_email, create_note, take_photo, calculate, toggle_setting, check_weather, book_ride, or unknown.",
    },
    parameters: {
      type: "object",
      properties: {
        query: { type: "string", description: "Search query, music track/mood, video topic, or question." },
        recipient: { type: "string", description: "Person or contact name to message, call, or email." },
        message: { type: "string", description: "Text body for a message, note, or email." },
        destination: { type: "string", description: "Place, address, or ride destination." },
        durationSeconds: { type: "integer", description: "Timer duration in seconds if applicable." },
        time: { type: "string", description: "Alarm or calendar time if applicable (e.g. 07:30)." },
        subject: { type: "string", description: "Email subject or note title." },
        expression: { type: "string", description: "Math expression for calculator." },
        settingName: { type: "string", description: "Device setting name such as wifi, bluetooth, brightness, display." },
      },
    },
    confidence: {
      type: "integer",
      description: "Confidence percentage between 0 and 100.",
    },
    spokenResponse: {
      type: "string",
      description: "Short natural spoken confirmation under 14 words, e.g. 'Opening Maps for nearby coffee shops.'",
    },
    reasoning: {
      type: "string",
      description: "One concise sentence explaining why this app and action were selected.",
    },
    language: {
      type: "string",
      description: "Detected natural language name, e.g. English, Spanish, Hindi.",
    },
    sentiment: {
      type: "string",
      description: "Detected tone: urgent, neutral, casual, or question.",
    },
    alternativeAppIds: {
      type: "array",
      items: { type: "string" },
      description: "Up to 2 alternative app ids from the registry that could also handle this command.",
    },
  },
  required: [
    "matchedAppId",
    "matchedAppName",
    "action",
    "parameters",
    "confidence",
    "spokenResponse",
    "reasoning",
    "language",
    "sentiment",
    "alternativeAppIds",
  ],
};

async function analyzeCommandIntent(
  transcript: string,
  apps: ClientAppDescriptor[],
): Promise<AnalyzedCommandResult> {
  const catalogText = apps
    .map(
      (app) =>
        `- id: "${app.id}" | name: "${app.name}" | category: "${app.category}" | package: "${app.packageName}" | actions: [${app.supportedActions.join(", ")}] | aliases: [${app.aliases.join(", ")}] | desc: ${app.description}`,
    )
    .join("\n");

  const systemInstruction = [
    "You are VocaLaunch's Android voice command router.",
    "Given a natural language user command (spoken or typed, in any language) and the list of installed Android apps, determine the single best app to launch, the specific action, and structured parameters.",
    "Always prefer exact app IDs from the provided registry. Respect custom user aliases closely.",
    "Understand indirect natural language: e.g. 'take me home' -> Maps navigate, 'I want some lo-fi music' -> Spotify play_media, 'snap a receipt' -> Camera take_photo, 'text Alex I am late' -> Messages/WhatsApp send_message, 'set a 10 minute pasta timer' -> Clock set_timer (durationSeconds: 600), 'what is 18% of 240' -> Calculator calculate.",
    "Keep spokenResponse friendly, concise, and under 14 words.",
    "If the command is truly unrelated or unintelligible, return matchedAppId as '' and action as 'unknown' with low confidence.",
  ].join(" ");

  const prompt = `Installed Android apps:\n${catalogText}\n\nUser voice command:\n"${transcript}"`;

  const interaction = await ai.interactions.create({
    model: "gemini-helium",
    input: prompt,
    system_instruction: systemInstruction,
    generation_config: {
      thinking_level: "low",
    },
    response_format: {
      type: "text",
      mime_type: "application/json",
      schema: COMMAND_RESPONSE_SCHEMA,
    },
    store: false,
  });

  const rawJson = interaction.output_text?.trim();
  if (!rawJson) {
    throw new Error("Gemini returned an empty intent analysis.");
  }

  const parsed = JSON.parse(rawJson) as Partial<AnalyzedCommandResult>;
  const validIds = new Set(apps.map((a) => a.id));
  const matchedAppId =
    typeof parsed.matchedAppId === "string" && validIds.has(parsed.matchedAppId)
      ? parsed.matchedAppId
      : "";
  const matchedApp = apps.find((a) => a.id === matchedAppId);

  const alternativeAppIds = Array.isArray(parsed.alternativeAppIds)
    ? parsed.alternativeAppIds
        .filter((id): id is string => typeof id === "string" && validIds.has(id) && id !== matchedAppId)
        .slice(0, 2)
    : [];

  return {
    transcript,
    matchedAppId,
    matchedAppName: matchedApp?.name || "",
    action: typeof parsed.action === "string" ? parsed.action : "unknown",
    parameters: parsed.parameters && typeof parsed.parameters === "object" ? parsed.parameters : {},
    confidence:
      typeof parsed.confidence === "number"
        ? Math.max(0, Math.min(100, Math.round(parsed.confidence)))
        : 0,
    spokenResponse:
      typeof parsed.spokenResponse === "string" && parsed.spokenResponse.trim()
        ? parsed.spokenResponse.trim()
        : matchedApp
          ? `Opening ${matchedApp.name}.`
          : "I could not match that command to an installed app.",
    reasoning:
      typeof parsed.reasoning === "string" && parsed.reasoning.trim()
        ? parsed.reasoning.trim()
        : matchedApp
          ? `Matched ${matchedApp.name} based on your command intent.`
          : "No matching app found in your Android registry.",
    language: typeof parsed.language === "string" ? parsed.language : "English",
    sentiment: typeof parsed.sentiment === "string" ? parsed.sentiment : "neutral",
    alternativeAppIds,
  };
}

async function createServer() {
  const app = express();
  app.use("/api", (req, res, next) => {
    res.vary("Origin");
    if (req.get("Origin") !== CAPACITOR_WEB_ORIGIN) {
      return next();
    }

    res.setHeader("Access-Control-Allow-Origin", CAPACITOR_WEB_ORIGIN);
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");
    if (req.method === "OPTIONS") {
      return res.sendStatus(204);
    }
    return next();
  });
  app.use(express.json({ limit: "15mb" }));

  // Health check
  app.get("/api/health", (_req, res) => {
    res.json({ ok: true });
  });

  // Analyze typed natural language command
  app.post("/api/voice/analyze-text", async (req, res) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        return res.status(500).json({
          error: "Gemini API key is not configured. Please check Settings > Secrets.",
        });
      }

      const text = typeof req.body?.text === "string" ? req.body.text.trim() : "";
      if (!text) {
        return res.status(400).json({ error: "Please enter a command to analyze." });
      }
      if (text.length > 600) {
        return res.status(400).json({ error: "Command text is too long (max 600 characters)." });
      }

      const apps = sanitizeApps(req.body?.apps);
      if (apps.length === 0) {
        return res.status(400).json({ error: "No Android apps provided in registry." });
      }

      const result = await analyzeCommandIntent(text, apps);
      return res.json(result);
    } catch (err) {
      console.error("Error in /api/voice/analyze-text:", err);
      const { status, message } = extractGeminiError(err);
      return res.status(status).json({ error: message });
    }
  });

  // Transcribe recorded live audio with gemini-3.5-transcribe, then parse intent with gemini-helium
  app.post("/api/voice/analyze-audio", async (req, res) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        return res.status(500).json({
          error: "Gemini API key is not configured. Please check Settings > Secrets.",
        });
      }

      const audioBase64 = typeof req.body?.audioBase64 === "string" ? req.body.audioBase64.trim() : "";
      if (!audioBase64) {
        return res.status(400).json({ error: "No audio data received." });
      }

      // Rough 10MB binary cap (base64 is ~4/3x)
      if (audioBase64.length > 14_000_000) {
        return res.status(413).json({ error: "Audio clip is too large (max ~10 MB)." });
      }

      const mimeType = normalizeMimeType(req.body?.mimeType);
      const apps = sanitizeApps(req.body?.apps);
      if (apps.length === 0) {
        return res.status(400).json({ error: "No Android apps provided in registry." });
      }

      // Step 1: High-accuracy audio transcription via gemini-3.5-transcribe (v1beta)
      const transcription = await audioAi.interactions.create({
        model: "gemini-3.5-transcribe",
        input: [
          {
            type: "audio",
            data: audioBase64,
            mime_type: mimeType,
          },
          {
            type: "text",
            text: "Transcribe this short spoken Android voice command accurately. Return only the exact words spoken, with natural punctuation, no commentary or labels.",
          },
        ],
        store: false,
      });

      const transcript = transcription.output_text?.trim() || "";
      if (!transcript) {
        return res.status(422).json({
          error: "No clear speech was detected in the recording. Please speak a bit closer to the microphone and try again.",
        });
      }

      // Step 2: Natural language intent classification & parameter extraction
      const result = await analyzeCommandIntent(transcript, apps);
      return res.json(result);
    } catch (err) {
      console.error("Error in /api/voice/analyze-audio:", err);
      const { status, message } = extractGeminiError(err);
      return res.status(status).json({ error: message });
    }
  });

  // Synthesize spoken confirmation via gemini-3.8-flash-lite-tts (v1beta)
  app.post("/api/voice/speak", async (req, res) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        return res.status(500).json({
          error: "Gemini API key is not configured. Please check Settings > Secrets.",
        });
      }

      const text = typeof req.body?.text === "string" ? req.body.text.trim() : "";
      if (!text) {
        return res.status(400).json({ error: "Text is required for speech output." });
      }

      const requestedVoice = typeof req.body?.voice === "string" ? req.body.voice : "Kore";
      const voice = ALLOWED_TTS_VOICES.has(requestedVoice) ? requestedVoice : "Kore";

      const interaction = await audioAi.interactions.create({
        model: "gemini-3.8-flash-lite-tts",
        input: [
          {
            type: "text",
            text: text.slice(0, 240),
            annotations: [
              {
                type: "speech_metadata",
                style: "Crisp, helpful, concise mobile voice assistant",
              },
            ],
          },
        ],
        response_format: { type: "audio" },
        generation_config: {
          speech_config: [
            {
              language: "en-US",
              voice,
            },
          ],
        },
        store: false,
      });

      const audio = interaction.output_audio;
      if (!audio?.data) {
        return res.status(502).json({ error: "Speech model returned no audio output." });
      }

      return res.json({
        audioBase64: audio.data,
        mimeType: audio.mime_type || "audio/wav",
      });
    } catch (err) {
      console.error("Error in /api/voice/speak:", err);
      const { status, message } = extractGeminiError(err);
      return res.status(status).json({ error: message });
    }
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get("*", (_req, res) => {
        res.sendFile(path.join(distDir, "index.html"));
      });
    }
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`VocaLaunch server listening on http://localhost:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
