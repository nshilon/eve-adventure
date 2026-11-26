import { useCallback, useEffect, useRef, useState } from "react";
import type { AdventureSettings } from "./settings.js";
import type { SpeechRequestItem } from "./types.js";

export interface SpeechQueueState {
  activeItemId: string | null;
  activeSpeaker: string | null;
  activeVoice: string | null;
  activeEngine: "ollama" | "browser" | null;
  isLoading: boolean;
  isPlaying: boolean;
  error: string | null;
  browserVoices: SpeechSynthesisVoice[];
  browserSpeechSupported: boolean;
  enqueue: (
    items: SpeechRequestItem[],
    options?: { replace?: boolean },
  ) => void;
  stop: () => void;
}

function cleanSpeechText(raw: string): string {
  return raw
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\*([^*]+)\*/g, "$1")
    .replace(/_([^_]+)_/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/^#+\s+/gm, "")
    .replace(/\s+/g, " ")
    .trim();
}

function pickDefaultBrowserVoice(
  voices: SpeechSynthesisVoice[],
  speaker: string,
  language: "en" | "he",
): SpeechSynthesisVoice | null {
  if (voices.length === 0) return null;
  if (language === "he") {
    const hebrew = voices.filter((v) => {
      const lang = v.lang.toLowerCase();
      return lang.startsWith("he") || lang.startsWith("iw");
    });
    if (hebrew.length > 0) {
      return speaker === "hermit" && hebrew.length > 1 ? hebrew[1] : hebrew[0];
    }
  }
  const english = voices.filter((v) => v.lang.toLowerCase().startsWith("en"));
  const pool = english.length > 0 ? english : voices;
  if (speaker === "hermit" && pool.length > 1) {
    return (
      pool.find((v) =>
        /daniel|arthur|fred|ralph|oliver|george/i.test(v.name),
      ) ?? pool[1]
    );
  }
  return (
    pool.find((v) =>
      /daniel|alex|samantha|serena|martha|karen/i.test(v.name),
    ) ?? pool[0]
  );
}

export function useSpeechQueue(
  settings: AdventureSettings,
  serverOllamaSpeechEnabled: boolean,
): SpeechQueueState {
  const [activeItemId, setActiveItemId] = useState<string | null>(null);
  const [activeSpeaker, setActiveSpeaker] = useState<string | null>(null);
  const [activeVoice, setActiveVoice] = useState<string | null>(null);
  const [activeEngine, setActiveEngine] = useState<"ollama" | "browser" | null>(
    null,
  );
  const [isLoading, setIsLoading] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [browserVoices, setBrowserVoices] = useState<SpeechSynthesisVoice[]>(
    [],
  );

  const browserSpeechSupported =
    typeof window !== "undefined" && "speechSynthesis" in window;

  const queueRef = useRef<SpeechRequestItem[]>([]);
  const processingRef = useRef(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const cacheRef = useRef<Map<string, { url: string; voice: string }>>(
    new Map(),
  );
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const serverOllamaRef = useRef(serverOllamaSpeechEnabled);
  serverOllamaRef.current = serverOllamaSpeechEnabled;
  const browserVoicesRef = useRef(browserVoices);
  browserVoicesRef.current = browserVoices;

  // Populate Web Speech API voices as soon as the browser loads them
  useEffect(() => {
    if (!browserSpeechSupported) return;
    const loadVoices = () => {
      const list = window.speechSynthesis.getVoices();
      if (list.length > 0) {
        setBrowserVoices(list);
      }
    };
    loadVoices();
    window.speechSynthesis.addEventListener("voiceschanged", loadVoices);
    return () => {
      window.speechSynthesis.removeEventListener("voiceschanged", loadVoices);
    };
  }, [browserSpeechSupported]);

  const stopPlaybackOnly = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current = null;
    }
    if (browserSpeechSupported) {
      window.speechSynthesis.cancel();
    }
  }, [browserSpeechSupported]);

  const speakWithBrowser = useCallback(
    (item: SpeechRequestItem): Promise<void> => {
      return new Promise((resolve, reject) => {
        if (!browserSpeechSupported) {
          reject(new Error("Web Speech API is not supported in this browser."));
          return;
        }
        const cleaned = cleanSpeechText(item.text);
        if (!cleaned) {
          resolve();
          return;
        }
        const speakerKey = item.speaker === "hermit" ? "hermit" : "narrator";
        const language = settingsRef.current.language;
        const tuning = settingsRef.current.browserVoices[speakerKey];
        const voices =
          browserVoicesRef.current.length > 0
            ? browserVoicesRef.current
            : window.speechSynthesis.getVoices();

        const selectedVoice =
          (tuning.voiceName
            ? voices.find((v) => v.name === tuning.voiceName)
            : null) ?? pickDefaultBrowserVoice(voices, speakerKey, language);

        const utterance = new SpeechSynthesisUtterance(cleaned);
        utterance.lang =
          selectedVoice?.lang ?? (language === "he" ? "he-IL" : "en-US");
        if (selectedVoice) {
          utterance.voice = selectedVoice;
        }
        utterance.rate = tuning.rate;
        utterance.pitch = tuning.pitch;

        setActiveEngine("browser");
        setActiveVoice(selectedVoice?.name ?? "System Voice");
        setIsLoading(false);

        utterance.onstart = () => setIsPlaying(true);
        utterance.onend = () => {
          setIsPlaying(false);
          resolve();
        };
        utterance.onerror = (ev) => {
          setIsPlaying(false);
          if (ev.error === "canceled" || ev.error === "interrupted") {
            resolve();
          } else {
            reject(new Error(`Web Speech error: ${ev.error}`));
          }
        };

        window.speechSynthesis.cancel();
        window.speechSynthesis.speak(utterance);
      });
    },
    [browserSpeechSupported],
  );

  const speakWithOllama = useCallback(
    async (item: SpeechRequestItem): Promise<void> => {
      const speakerKey = item.speaker === "hermit" ? "hermit" : "narrator";
      const requestedVoice =
        item.voiceOverride ||
        settingsRef.current.ollamaVoices[speakerKey] ||
        undefined;
      const cacheKey = `${item.speaker}|${requestedVoice ?? "default"}|${item.text}`;

      let cached = cacheRef.current.get(cacheKey);
      if (!cached) {
        setActiveEngine("ollama");
        setIsLoading(true);
        setIsPlaying(false);
        const controller = new AbortController();
        abortRef.current = controller;

        const response = await fetch("/eve/v1/adventure/speak", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            text: item.text,
            speaker: item.speaker,
            voice: requestedVoice,
          }),
          signal: controller.signal,
        });

        if (!response.ok) {
          const errPayload = (await response.json().catch(() => null)) as {
            error?: string;
          } | null;
          throw new Error(
            errPayload?.error ??
              `Ollama speech failed (HTTP ${response.status})`,
          );
        }

        const resolvedVoice =
          response.headers.get("x-adventure-voice") ??
          requestedVoice ??
          "Phonon";
        const blob = await response.blob();
        const url = URL.createObjectURL(blob);
        cached = { url, voice: resolvedVoice };
        cacheRef.current.set(cacheKey, cached);
      }

      setActiveEngine("ollama");
      setActiveVoice(cached.voice);
      setIsLoading(false);

      await new Promise<void>((resolve, reject) => {
        const audio = new Audio(cached.url);
        audioRef.current = audio;
        audio.onplay = () => setIsPlaying(true);
        audio.onended = () => {
          setIsPlaying(false);
          audioRef.current = null;
          resolve();
        };
        audio.onerror = () => {
          setIsPlaying(false);
          audioRef.current = null;
          reject(new Error("Browser failed to decode speech audio."));
        };
        void audio.play().catch((playErr: unknown) => {
          setIsPlaying(false);
          audioRef.current = null;
          reject(playErr);
        });
      });
    },
    [],
  );

  const processNext = useCallback(async () => {
    if (processingRef.current) return;
    const engine = settingsRef.current.speechEngine;
    if (engine === "off") {
      queueRef.current = [];
      return;
    }

    const next = queueRef.current.shift();
    if (!next) {
      setActiveItemId(null);
      setActiveSpeaker(null);
      setActiveVoice(null);
      setActiveEngine(null);
      setIsLoading(false);
      setIsPlaying(false);
      return;
    }

    processingRef.current = true;
    setError(null);
    setActiveItemId(next.id);
    setActiveSpeaker(next.speakerName);

    try {
      if (engine === "browser") {
        await speakWithBrowser(next);
      } else {
        if (!serverOllamaRef.current) {
          throw new Error("Ollama speech is disabled on the server.");
        }
        try {
          await speakWithOllama(next);
        } catch (ollamaErr: unknown) {
          const isAbort =
            ollamaErr instanceof DOMException &&
            ollamaErr.name === "AbortError";
          if (
            !isAbort &&
            settingsRef.current.fallbackToBrowserSpeech &&
            browserSpeechSupported
          ) {
            await speakWithBrowser(next);
          } else {
            throw ollamaErr;
          }
        }
      }
    } catch (err: unknown) {
      if (!(err instanceof DOMException && err.name === "AbortError")) {
        setError(
          err instanceof Error ? err.message : "Could not synthesize speech.",
        );
      }
      setIsLoading(false);
      setIsPlaying(false);
    } finally {
      processingRef.current = false;
      if (
        queueRef.current.length > 0 &&
        settingsRef.current.speechEngine !== "off"
      ) {
        void processNext();
      } else {
        setActiveItemId(null);
        setActiveSpeaker(null);
        setActiveVoice(null);
        setActiveEngine(null);
      }
    }
  }, [browserSpeechSupported, speakWithBrowser, speakWithOllama]);

  const stop = useCallback(() => {
    queueRef.current = [];
    stopPlaybackOnly();
    processingRef.current = false;
    setActiveItemId(null);
    setActiveSpeaker(null);
    setActiveVoice(null);
    setActiveEngine(null);
    setIsLoading(false);
    setIsPlaying(false);
  }, [stopPlaybackOnly]);

  const enqueue = useCallback(
    (items: SpeechRequestItem[], options?: { replace?: boolean }) => {
      if (settingsRef.current.speechEngine === "off") return;
      const valid = items.filter((item) => item.text.trim().length > 0);
      if (valid.length === 0) return;
      if (options?.replace) {
        stop();
      }
      queueRef.current.push(...valid);
      void processNext();
    },
    [processNext, stop],
  );

  // Immediately stop playback if the user switches speech engine to "off"
  useEffect(() => {
    if (settings.speechEngine === "off") {
      stop();
    }
  }, [settings.speechEngine, stop]);

  useEffect(() => {
    return () => {
      stopPlaybackOnly();
      for (const entry of cacheRef.current.values()) {
        URL.revokeObjectURL(entry.url);
      }
      cacheRef.current.clear();
    };
  }, [stopPlaybackOnly]);

  return {
    activeItemId,
    activeSpeaker,
    activeVoice,
    activeEngine,
    isLoading,
    isPlaying,
    error,
    browserVoices,
    browserSpeechSupported,
    enqueue,
    stop,
  };
}
