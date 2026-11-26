import { useCallback, useEffect, useRef, useState } from "react";
import type { SpeechRequestItem } from "./types.js";

export interface SpeechQueueState {
  activeItemId: string | null;
  activeSpeaker: string | null;
  activeVoice: string | null;
  isLoading: boolean;
  isPlaying: boolean;
  error: string | null;
  enqueue: (
    items: SpeechRequestItem[],
    options?: { replace?: boolean },
  ) => void;
  stop: () => void;
}

export function useSpeechQueue(
  voiceOverrides: Record<string, string>,
): SpeechQueueState {
  const [activeItemId, setActiveItemId] = useState<string | null>(null);
  const [activeSpeaker, setActiveSpeaker] = useState<string | null>(null);
  const [activeVoice, setActiveVoice] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const queueRef = useRef<SpeechRequestItem[]>([]);
  const processingRef = useRef(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const cacheRef = useRef<Map<string, { url: string; voice: string }>>(
    new Map(),
  );
  const overridesRef = useRef(voiceOverrides);
  overridesRef.current = voiceOverrides;

  const stopAudioElement = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current = null;
    }
  }, []);

  const processNext = useCallback(async () => {
    if (processingRef.current) return;
    const next = queueRef.current.shift();
    if (!next) {
      setActiveItemId(null);
      setActiveSpeaker(null);
      setActiveVoice(null);
      setIsLoading(false);
      setIsPlaying(false);
      return;
    }

    processingRef.current = true;
    setError(null);
    setActiveItemId(next.id);
    setActiveSpeaker(next.speakerName);

    const requestedVoice =
      next.voiceOverride || overridesRef.current[next.speaker] || undefined;
    const cacheKey = `${next.speaker}|${requestedVoice ?? "default"}|${next.text}`;

    try {
      let cached = cacheRef.current.get(cacheKey);
      if (!cached) {
        setIsLoading(true);
        setIsPlaying(false);
        const controller = new AbortController();
        abortRef.current = controller;

        const response = await fetch("/eve/v1/adventure/speak", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            text: next.text,
            speaker: next.speaker,
            voice: requestedVoice,
          }),
          signal: controller.signal,
        });

        if (!response.ok) {
          const errPayload = (await response.json().catch(() => null)) as {
            error?: string;
          } | null;
          throw new Error(
            errPayload?.error ?? `Speech failed (HTTP ${response.status})`,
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
      if (queueRef.current.length > 0) {
        void processNext();
      } else {
        setActiveItemId(null);
        setActiveSpeaker(null);
        setActiveVoice(null);
      }
    }
  }, []);

  const stop = useCallback(() => {
    queueRef.current = [];
    stopAudioElement();
    processingRef.current = false;
    setActiveItemId(null);
    setActiveSpeaker(null);
    setActiveVoice(null);
    setIsLoading(false);
    setIsPlaying(false);
  }, [stopAudioElement]);

  const enqueue = useCallback(
    (items: SpeechRequestItem[], options?: { replace?: boolean }) => {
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

  useEffect(() => {
    return () => {
      stopAudioElement();
      for (const entry of cacheRef.current.values()) {
        URL.revokeObjectURL(entry.url);
      }
      cacheRef.current.clear();
    };
  }, [stopAudioElement]);

  return {
    activeItemId,
    activeSpeaker,
    activeVoice,
    isLoading,
    isPlaying,
    error,
    enqueue,
    stop,
  };
}
