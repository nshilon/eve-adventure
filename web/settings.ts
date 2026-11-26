import type { AppLanguage } from "./i18n.js";

export type SpeechEngine = "ollama" | "browser" | "off";
export type RendererPreference = "auto" | "webgl2";

export interface BrowserVoiceTuning {
  voiceName: string; // empty string = auto-pick matching voice for current language
  rate: number;
  pitch: number;
}

export interface AdventureSettings {
  language: AppLanguage;
  speechEngine: SpeechEngine;
  autoSpeak: boolean;
  fallbackToBrowserSpeech: boolean;
  ollamaVoices: {
    narrator: string;
    hermit: string;
  };
  browserVoices: {
    narrator: BrowserVoiceTuning;
    hermit: BrowserVoiceTuning;
  };
  show3dScene: boolean;
  animationsEnabled: boolean;
  rendererPreference: RendererPreference;
  showToolChips: boolean;
}

export const SETTINGS_STORAGE_KEY = "eve-adventure.settings.v1";

export const DEFAULT_SETTINGS: AdventureSettings = {
  language: "en",
  speechEngine: "ollama",
  autoSpeak: true,
  fallbackToBrowserSpeech: true,
  ollamaVoices: {
    narrator: "Master Aldric",
    hermit: "Old Mortlake",
  },
  browserVoices: {
    narrator: {
      voiceName: "",
      rate: 0.96,
      pitch: 0.9,
    },
    hermit: {
      voiceName: "",
      rate: 0.88,
      pitch: 0.72,
    },
  },
  show3dScene: true,
  animationsEnabled: true,
  rendererPreference: "auto",
  showToolChips: true,
};

export function loadSettings(): AdventureSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<AdventureSettings>;
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      ollamaVoices: {
        ...DEFAULT_SETTINGS.ollamaVoices,
        ...(parsed.ollamaVoices ?? {}),
      },
      browserVoices: {
        narrator: {
          ...DEFAULT_SETTINGS.browserVoices.narrator,
          ...(parsed.browserVoices?.narrator ?? {}),
        },
        hermit: {
          ...DEFAULT_SETTINGS.browserVoices.hermit,
          ...(parsed.browserVoices?.hermit ?? {}),
        },
      },
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: AdventureSettings): void {
  try {
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota / private mode issues.
  }
}
