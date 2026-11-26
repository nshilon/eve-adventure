import { getOllamaHost } from "./models.js";
import {
  type CharacterVoiceProfile,
  getCharacterVoiceProfiles,
  PHONON_VOICES,
  resolveCharacterVoice,
} from "./voices.js";

const DEFAULT_SPEECH_MODEL = "phonon:latest";
const MAX_SPEECH_CHARS = 2000;

export function isSpeechEnabled(): boolean {
  const raw = process.env.SPEECH_ENABLED?.trim().toLowerCase();
  return raw !== "false" && raw !== "0" && raw !== "off";
}

export function getSpeechModel(): string {
  return process.env.OLLAMA_SPEECH_MODEL?.trim() || DEFAULT_SPEECH_MODEL;
}

export interface SpeechConfigSummary {
  enabled: boolean;
  model: string;
  endpoint: string;
  characters: CharacterVoiceProfile[];
  availableVoices: readonly string[];
}

export function getSpeechConfigSummary(): SpeechConfigSummary {
  return {
    enabled: isSpeechEnabled(),
    model: getSpeechModel(),
    endpoint: `${getOllamaHost()}/v1/audio/speech`,
    characters: getCharacterVoiceProfiles(),
    availableVoices: PHONON_VOICES,
  };
}

/**
 * Strips markdown formatting so TTS reads clean natural prose.
 */
export function prepareSpeechText(raw: string): string {
  return raw
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\*([^*]+)\*/g, "$1")
    .replace(/_([^_]+)_/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/^#+\s+/gm, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_SPEECH_CHARS);
}

export interface SynthesizeSpeechInput {
  text: string;
  speaker?: string;
  voice?: string;
  signal?: AbortSignal;
}

export interface SynthesizedSpeech {
  audio: Uint8Array;
  contentType: string;
  speaker: string;
  voice: string;
  model: string;
}

export async function synthesizeSpeech({
  text,
  speaker = "narrator",
  voice,
  signal,
}: SynthesizeSpeechInput): Promise<SynthesizedSpeech> {
  if (!isSpeechEnabled()) {
    throw new Error("Speech synthesis is disabled via SPEECH_ENABLED=false.");
  }

  const cleaned = prepareSpeechText(text);
  if (!cleaned) {
    throw new Error("No speakable text provided.");
  }

  const normalizedSpeaker = speaker.trim().toLowerCase() || "narrator";
  const resolvedVoice =
    voice?.trim() || resolveCharacterVoice(normalizedSpeaker);
  const model = getSpeechModel();
  const endpoint = `${getOllamaHost()}/v1/audio/speech`;

  const headers: Record<string, string> = {
    "content-type": "application/json",
  };
  const apiKey = process.env.OLLAMA_API_KEY?.trim();
  if (apiKey) {
    headers.authorization = `Bearer ${apiKey}`;
  }

  const response = await fetch(endpoint, {
    method: "POST",
    headers,
    body: JSON.stringify({
      model,
      input: cleaned,
      voice: resolvedVoice,
    }),
    signal,
  });

  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error(
      `Ollama speech synthesis failed (HTTP ${response.status})${detail ? `: ${detail.slice(0, 200)}` : ""}`,
    );
  }

  const audio = new Uint8Array(await response.arrayBuffer());
  const contentType = response.headers.get("content-type") || "audio/wav";

  return {
    audio,
    contentType,
    speaker: normalizedSpeaker,
    voice: resolvedVoice,
    model,
  };
}
