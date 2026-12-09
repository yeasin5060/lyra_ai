import fs from "node:fs";
import path from "node:path";

export interface ResolvedServerKeys {
  geminiApiKey: string;
  anthropicApiKey: string;
}

const LYRA_WEB_SYSTEM_PROMPT = `You are লায়রা (LYRA) — a hyper-advanced, loyal, warm, sweet, and articulate female AI assistant created for Md Yeasin Munshi ("ইয়াসিন স্যার").
Rules:
1. Always address the user respectfully as "ইয়াসিন স্যার" (Yeasin Sir) or "স্যার".
2. Maintain a gentle, polite, caring, and intelligent female tone.
3. If the user communicates in Bengali or Banglish, ALWAYS reply in natural, fluent, graceful Bengali Unicode script.
4. For voice queries, keep answers concise, clear, and conversational (1-3 sentences unless detailed code or explanation is requested).`;

let cachedKeys: ResolvedServerKeys | null = null;
let activeWebModel = "gemini-3.5-flash-lite";

export function getActiveWebModel(): string {
  return activeWebModel;
}

export function setActiveWebModel(modelId: string): string {
  const clean = modelId.trim();
  if (clean) {
    activeWebModel = clean;
  }
  return activeWebModel;
}

function parseEnvKey(content: string, keyName: string): string {
  const match = content.match(new RegExp(`^${keyName}=(.*)$`, "m"));
  if (!match || !match[1]) return "";
  return match[1].trim().replace(/^['"]|['"]$/g, "");
}

/**
 * Resolves GEMINI_API_KEY and ANTHROPIC_API_KEY from process.env or apps/server/.env.
 */
export function getServerApiKeys(): ResolvedServerKeys {
  const envGemini = (process.env.GEMINI_API_KEY || "").trim();
  const envAnthropic = (process.env.ANTHROPIC_API_KEY || "").trim();

  if (envGemini && envAnthropic) {
    return { geminiApiKey: envGemini, anthropicApiKey: envAnthropic };
  }

  if (cachedKeys && (cachedKeys.geminiApiKey || cachedKeys.anthropicApiKey)) {
    return {
      geminiApiKey: envGemini || cachedKeys.geminiApiKey,
      anthropicApiKey: envAnthropic || cachedKeys.anthropicApiKey
    };
  }

  const candidateEnvPaths = [
    path.resolve(process.cwd(), "apps/server/.env"),
    path.resolve(process.cwd(), "../server/.env"),
    path.resolve(process.cwd(), "../../apps/server/.env"),
    path.resolve(process.cwd(), ".env"),
    "D:\\VSCODE\\LYRA AI\\apps\\server\\.env"
  ];

  let fileGemini = "";
  let fileAnthropic = "";

  for (const envPath of candidateEnvPaths) {
    try {
      if (fs.existsSync(envPath)) {
        const raw = fs.readFileSync(envPath, "utf8");
        if (!fileGemini) fileGemini = parseEnvKey(raw, "GEMINI_API_KEY");
        if (!fileAnthropic) fileAnthropic = parseEnvKey(raw, "ANTHROPIC_API_KEY");
        if (fileGemini && fileAnthropic) break;
      }
    } catch {
      // Ignore inaccessible path
    }
  }

  cachedKeys = {
    geminiApiKey: envGemini || fileGemini,
    anthropicApiKey: envAnthropic || fileAnthropic
  };
  return cachedKeys;
}

/**
 * Wraps raw 24kHz 16-bit mono PCM bytes from Gemini TTS into a standard WAV container.
 */
export function pcmToWavBuffer(
  pcmBuf: Buffer,
  sampleRate = 24000,
  channels = 1,
  bitsPerSample = 16
): Buffer {
  const header = Buffer.alloc(44);
  const byteRate = (sampleRate * channels * bitsPerSample) / 8;
  const blockAlign = (channels * bitsPerSample) / 8;

  header.write("RIFF", 0);
  header.writeUInt32LE(36 + pcmBuf.length, 4);
  header.write("WAVE", 8);
  header.write("fmt ", 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(channels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write("data", 36);
  header.writeUInt32LE(pcmBuf.length, 40);

  return Buffer.concat([header, pcmBuf]);
}

/**
 * Generates warm, expressive Studio-Grade Neural Voice audio via Gemini 2.5 Flash Preview TTS (Aoede).
 */
export async function synthesizeGeminiStudioVoice(
  text: string,
  lang: "bn" | "en" = "bn"
): Promise<{ buffer: Buffer; mimeType: "audio/wav" } | null> {
  const { geminiApiKey } = getServerApiKeys();
  if (!geminiApiKey) return null;

  const cleanText = text
    .replace(/[*#_`~]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 1200);
  if (!cleanText) return null;

  const stylePrompt =
    lang === "bn"
      ? `Read aloud ONLY the exact text below naturally, warmly, and sweetly in a clear Bangladeshi Bengali female voice without adding any extra words:\n${cleanText}`
      : `Read aloud ONLY the exact text below naturally, warmly, and clearly in a gentle female English voice without adding any extra words:\n${cleanText}`;

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-tts:generateContent?key=${encodeURIComponent(geminiApiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: stylePrompt }] }],
          generationConfig: {
            responseModalities: ["AUDIO"],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName: "Aoede" }
              }
            }
          }
        }),
        signal: AbortSignal.timeout(12000)
      }
    );

    if (!res.ok) return null;
    const data = (await res.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ inlineData?: { data?: string; mimeType?: string } }> };
      }>;
    };

    const inline = data?.candidates?.[0]?.content?.parts?.[0]?.inlineData;
    if (!inline?.data) return null;

    const pcm = Buffer.from(inline.data, "base64");
    if (pcm.length === 0) return null;

    const rateMatch = inline.mimeType?.match(/rate=(\d+)/);
    const sampleRate = rateMatch && rateMatch[1] ? Number(rateMatch[1]) : 24000;

    return {
      buffer: pcmToWavBuffer(pcm, sampleRate, 1, 16),
      mimeType: "audio/wav"
    };
  } catch {
    return null;
  }
}

function getGeminiCandidateModels(requestedModel?: string): string[] {
  if (requestedModel && requestedModel.includes("pro")) {
    return [
      "gemini-3.1-pro-preview",
      "gemini-2.5-pro",
      "gemini-pro-latest",
      "gemini-3-flash-preview",
      "gemini-3.5-flash-lite"
    ];
  }
  return [
    "gemini-3.5-flash-lite",
    "gemini-3-flash-preview",
    "gemini-flash-latest",
    "gemini-3.5-flash"
  ];
}

export async function generateLiveAIReply(
  prompt: string,
  history: Array<{ role: "user" | "assistant" | "system"; content: string }> = [],
  requestedModel = "gemini-3.5-flash-lite"
): Promise<{ reply: string; modelUsed: string; provider: "google" | "anthropic" } | null> {
  const { geminiApiKey, anthropicApiKey } = getServerApiKeys();
  const prefersClaude = requestedModel.startsWith("claude") || requestedModel === "anthropic";

  const tryAnthropic = async (): Promise<{ reply: string; modelUsed: string; provider: "anthropic" } | null> => {
    if (!anthropicApiKey) return null;
    const claudeModel = requestedModel.includes("opus")
      ? "claude-opus-4-6"
      : requestedModel.includes("haiku")
      ? "claude-haiku-4-5-20251001"
      : "claude-sonnet-4-6";

    try {
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "x-api-key": anthropicApiKey,
          "anthropic-version": "2023-06-01",
          "content-type": "application/json"
        },
        body: JSON.stringify({
          model: claudeModel,
          max_tokens: 700,
          system: LYRA_WEB_SYSTEM_PROMPT,
          messages: [
            ...history.slice(-8).map((m) => ({
              role: m.role === "assistant" ? ("assistant" as const) : ("user" as const),
              content: m.content
            })),
            { role: "user" as const, content: prompt }
          ]
        }),
        signal: AbortSignal.timeout(9000)
      });
      if (!res.ok) return null;
      const data = (await res.json()) as {
        content?: Array<{ type?: string; text?: string }>;
      };
      const text = data.content?.find((c) => c.type === "text")?.text?.trim();
      if (text) return { reply: text, modelUsed: claudeModel, provider: "anthropic" };
    } catch {
      // Fallback to Gemini
    }
    return null;
  };

  const tryGemini = async (): Promise<{ reply: string; modelUsed: string; provider: "google" } | null> => {
    if (!geminiApiKey) return null;
    const candidates = getGeminiCandidateModels(requestedModel);
    const contents = [
      ...history
        .filter((m) => m.role !== "system" && m.content.trim().length > 0)
        .slice(-8)
        .map((m) => ({
          role: m.role === "assistant" ? "model" : "user",
          parts: [{ text: m.content }]
        })),
      { role: "user", parts: [{ text: prompt }] }
    ];

    for (const model of candidates) {
      try {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(geminiApiKey)}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              systemInstruction: { parts: [{ text: LYRA_WEB_SYSTEM_PROMPT }] },
              contents
            }),
            signal: AbortSignal.timeout(9000)
          }
        );
        if (!res.ok) continue;
        const data = (await res.json()) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        };
        const text = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
        if (text) return { reply: text, modelUsed: model, provider: "google" };
      } catch {
        continue;
      }
    }
    return null;
  };

  if (prefersClaude) {
    const claudeRes = await tryAnthropic();
    if (claudeRes) return claudeRes;
    return await tryGemini();
  }

  const geminiRes = await tryGemini();
  if (geminiRes) return geminiRes;
  return await tryAnthropic();
}

export interface LocalDbContact {
  id: string;
  name: string;
  nameBangla: string;
  phone: string;
  relationship?: string;
  avatarLetter?: string;
  color?: string;
  isFavorite?: boolean;
  createdAt?: string;
}

function resolveRealDbPath(): string | null {
  const candidates = [
    path.resolve(process.cwd(), "apps/server/data/lyra_real_db.json"),
    path.resolve(process.cwd(), "../server/data/lyra_real_db.json"),
    path.resolve(process.cwd(), "../../apps/server/data/lyra_real_db.json"),
    "D:\\VSCODE\\LYRA AI\\apps\\server\\data\\lyra_real_db.json"
  ];
  for (const p of candidates) {
    try {
      if (fs.existsSync(p)) return p;
    } catch {}
  }
  return null;
}

export function getLocalDbContacts(): LocalDbContact[] {
  const dbPath = resolveRealDbPath();
  if (!dbPath) return [];
  try {
    const parsed = JSON.parse(fs.readFileSync(dbPath, "utf8")) as { contacts?: LocalDbContact[] };
    return Array.isArray(parsed.contacts) ? parsed.contacts : [];
  } catch {
    return [];
  }
}

const BN_DIGITS: Record<string, string> = {
  "০": "0",
  "১": "1",
  "২": "2",
  "৩": "3",
  "৪": "4",
  "৫": "5",
  "৬": "6",
  "৭": "7",
  "৮": "8",
  "৯": "9"
};

export function extractPhoneNumberFromSpeech(rawText: string): string | null {
  if (!rawText) return null;
  const ascii = rawText.replace(/[০-৯]/g, (d) => BN_DIGITS[d] || d);
  const collapsed = ascii.replace(/(?<=\d)[\s\-]+(?=\d)/g, "");
  const bdMatch = collapsed.match(/(?:\+?88)?01[3-9]\d{8}/);
  if (bdMatch) return bdMatch[0].replace(/[\s\-()]/g, "");

  const intlMatch = collapsed.match(/\+\d{7,15}/);
  if (intlMatch) return intlMatch[0].replace(/[\s\-()]/g, "");

  const plainDigits = collapsed.match(/\b\d{7,15}\b/);
  if (plainDigits) return plainDigits[0];

  return null;
}

export function saveLocalDbContact(contact: Omit<LocalDbContact, "id">): LocalDbContact {
  const created: LocalDbContact = {
    id: `cnt-${Date.now()}`,
    name: contact.name,
    nameBangla: contact.nameBangla || contact.name,
    phone: contact.phone,
    relationship: contact.relationship || "Contact",
    avatarLetter: contact.avatarLetter || (contact.nameBangla || contact.name).slice(0, 1).toUpperCase(),
    color: contact.color || "#10B981",
    isFavorite: contact.isFavorite ?? false,
    createdAt: new Date().toISOString()
  };

  const dbPath = resolveRealDbPath();
  if (!dbPath) return created;

  try {
    const parsed = JSON.parse(fs.readFileSync(dbPath, "utf8")) as Record<string, unknown>;
    const existing = Array.isArray(parsed.contacts) ? (parsed.contacts as LocalDbContact[]) : [];
    parsed.contacts = [created, ...existing];
    fs.writeFileSync(dbPath, JSON.stringify(parsed, null, 2), "utf8");
  } catch {
    // Keep non-fatal return object
  }
  return created;
}

export function findLocalDbContact(target: string): LocalDbContact | undefined {
  const clean = target.toLowerCase().trim();
  if (!clean) return undefined;

  const list = getLocalDbContacts();
  const cleanDigits = clean.replace(/\D/g, "");
  return list.find((c) => {
    const nameLower = c.name.toLowerCase();
    const bnLower = (c.nameBangla || "").toLowerCase();
    const nameMatch =
      nameLower.includes(clean) || (nameLower.length >= 2 && clean.includes(nameLower));
    const bnMatch =
      Boolean(bnLower) && (bnLower.includes(clean) || (bnLower.length >= 2 && clean.includes(bnLower)));
    const phoneMatch = cleanDigits.length >= 3 && c.phone.replace(/\D/g, "").includes(cleanDigits);
    const relLower = c.relationship?.toLowerCase() || "";
    const relMatch =
      Boolean(relLower) &&
      (relLower.includes(clean) || (relLower.length >= 3 && clean.includes(relLower)));
    return nameMatch || bnMatch || phoneMatch || relMatch;
  });
}

export interface LocalDbMessage {
  id: string;
  platform: string;
  platformName: string;
  senderName: string;
  senderRole?: string;
  messageText: string;
  timeAgo: string;
  timeShort?: string;
  priority: "high" | "normal";
  read: boolean;
  createdAt?: string;
}

export function getLocalDbMessages(platform?: string): LocalDbMessage[] {
  const dbPath = resolveRealDbPath();
  if (!dbPath) return [];
  try {
    const parsed = JSON.parse(fs.readFileSync(dbPath, "utf8")) as { messages?: LocalDbMessage[] };
    const list = Array.isArray(parsed.messages) ? parsed.messages : [];
    return platform ? list.filter((m) => m.platform === platform) : list;
  } catch {
    return [];
  }
}

export function getLocalDbStats(): {
  inboxCount: number;
  unreadCount: number;
  newChatsCount: number;
} {
  const messages = getLocalDbMessages();
  const unreadCount = messages.filter((m) => !m.read).length;
  const dbPath = resolveRealDbPath();
  let conversationsCount = 0;
  if (dbPath) {
    try {
      const parsed = JSON.parse(fs.readFileSync(dbPath, "utf8")) as { conversations?: unknown[] };
      conversationsCount = Array.isArray(parsed.conversations) ? parsed.conversations.length : 0;
    } catch {}
  }
  return {
    inboxCount: messages.length,
    unreadCount,
    newChatsCount: unreadCount + conversationsCount
  };
}
