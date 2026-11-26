import type { ClientSessionState, SessionStreamEvent } from "eve/client";
import { activeTurn, openInteractions } from "eve/events";
import { type EveMessage, type EveToolPart, useEveAgent } from "eve/react";
import {
  type FormEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { AdventureCanvas } from "./AdventureCanvas.js";
import { type AppLanguage, STRINGS } from "./i18n.js";
import { SettingsModal } from "./SettingsModal.js";
import type { SceneWorldState } from "./scene/AdventureScene.js";
import type { RoomId } from "./scene/rooms.js";
import {
  type AdventureSettings,
  loadSettings,
  saveSettings,
} from "./settings.js";
import type {
  AdventureConfig,
  HermitToolOutput,
  SpeechRequestItem,
} from "./types.js";
import { useSpeechQueue } from "./useSpeechQueue.js";

const STORAGE_KEY = "eve-adventure.session.v1";

interface SavedSession {
  events?: readonly SessionStreamEvent[];
  session?: ClientSessionState;
}

interface WorldStateSnapshot {
  location?: string;
  inventory?: string[];
  itemLocations?: Record<string, string>;
  doors?: Record<string, { locked: boolean }>;
  npcHolds?: Record<string, string[]>;
  flags?: Record<string, boolean>;
}

function loadSavedSession(): SavedSession {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as SavedSession;
  } catch {
    return {};
  }
}

function isHermitOutput(output: unknown): output is HermitToolOutput {
  return (
    typeof output === "object" &&
    output !== null &&
    typeof (output as { line?: unknown }).line === "string"
  );
}

function extractFacts(output: unknown): string | null {
  if (
    typeof output === "object" &&
    output !== null &&
    typeof (output as { facts?: unknown }).facts === "string"
  ) {
    return (output as { facts: string }).facts;
  }
  return null;
}

function extractStateSnapshot(output: unknown): WorldStateSnapshot | null {
  if (
    typeof output === "object" &&
    output !== null &&
    typeof (output as { state?: unknown }).state === "object" &&
    (output as { state?: unknown }).state !== null
  ) {
    return (output as { state: WorldStateSnapshot }).state;
  }
  return null;
}

function normalizeRoomId(value: string | undefined): RoomId {
  const lower = (value ?? "").toLowerCase();
  if (lower.includes("cellar")) return "cellar";
  if (lower.includes("cottage")) return "cottage";
  return "clearing";
}

interface DerivedWorldHud {
  roomName: string;
  roomId: RoomId;
  exits: string[];
  charactersHere: string[];
  inventory: string[];
  trapdoorUnlocked: boolean;
  sceneState: SceneWorldState;
}

function deriveWorldHud(
  messages: readonly EveMessage[],
  language: AppLanguage,
): DerivedWorldHud {
  const t = STRINGS[language];
  let roomId: RoomId = "clearing";
  let exits: string[] = ["east"];
  let charactersHere: string[] = ["hermit"];
  const inventoryIds = new Set<string>();
  let trapdoorUnlocked = false;
  let latestSnapshot: WorldStateSnapshot | null = null;

  for (const msg of messages) {
    for (const part of msg.parts) {
      if (part.type !== "tool" || part.state !== "completed") continue;

      const snapshot = extractStateSnapshot(part.output);
      if (snapshot) {
        latestSnapshot = snapshot;
      }

      const facts = extractFacts(part.output);
      if (!facts) continue;

      const roomMatch = facts.match(/^room:\s*(.+)$/m);
      if (roomMatch) {
        roomId = normalizeRoomId(roomMatch[1].trim());
      }

      const exitsMatch = facts.match(/^exits:\s*(.+)$/m);
      if (exitsMatch) {
        const raw = exitsMatch[1].trim();
        exits =
          raw === "none" ? [] : raw.split(",").map((entry) => entry.trim());
      }

      const carryingMatch = facts.match(/^carrying:\s*(.+)$/m);
      if (carryingMatch) {
        inventoryIds.clear();
        const raw = carryingMatch[1].trim();
        if (raw !== "nothing") {
          for (const item of raw.split(",")) {
            inventoryIds.add(item.trim());
          }
        }
      }

      const tookMatch = facts.match(/^took the (.+)$/m);
      if (tookMatch) inventoryIds.add(tookMatch[1].trim());

      const gaveMatch = facts.match(/hands you the (.+)$/m);
      if (gaveMatch) inventoryIds.add(gaveMatch[1].trim());

      if (facts.includes("unlocked the trapdoor")) {
        trapdoorUnlocked = true;
      }
    }
  }

  if (latestSnapshot) {
    roomId = normalizeRoomId(latestSnapshot.location);
    trapdoorUnlocked = latestSnapshot.doors?.trapdoor?.locked === false;
    if (Array.isArray(latestSnapshot.inventory)) {
      inventoryIds.clear();
      for (const id of latestSnapshot.inventory) {
        inventoryIds.add(id);
      }
    }
    exits =
      roomId === "clearing"
        ? ["east"]
        : roomId === "cottage"
          ? ["west", "down"]
          : ["up"];
    charactersHere = roomId === "clearing" ? ["hermit"] : [];
  } else {
    charactersHere = roomId === "clearing" ? ["hermit"] : [];
  }

  const localizeItem = (raw: string): string => {
    if (t.items[raw]) return t.items[raw];
    const lower = raw.toLowerCase();
    if (lower.includes("potion")) return t.items.potion;
    if (lower.includes("hoard") || lower.includes("coin")) return t.items.hoard;
    if (lower.includes("key")) return t.items.rusty_key;
    return raw;
  };

  const rawInventory = [...inventoryIds];
  const hermitHasKey = latestSnapshot?.npcHolds?.hermit
    ? latestSnapshot.npcHolds.hermit.includes("rusty_key")
    : !rawInventory.some((i) => i.toLowerCase().includes("key"));
  const potionInCottage = latestSnapshot?.itemLocations
    ? latestSnapshot.itemLocations.potion === "cottage"
    : !rawInventory.some((i) => i.toLowerCase().includes("potion"));
  const hoardInCellar = latestSnapshot?.itemLocations
    ? latestSnapshot.itemLocations.hoard === "cellar"
    : !rawInventory.some(
        (i) =>
          i.toLowerCase().includes("hoard") || i.toLowerCase().includes("coin"),
      );
  const potionDrunk = latestSnapshot?.flags?.potion_drunk === true;

  return {
    roomName: t.rooms[roomId].name,
    roomId,
    exits: exits.map((d) => t.directions[d] ?? d),
    charactersHere: charactersHere.map((c) => t.npcs[c] ?? c),
    inventory: rawInventory.map(localizeItem),
    trapdoorUnlocked,
    sceneState: {
      location: roomId,
      hermitHasKey,
      potionInCottage,
      hoardInCellar,
      trapdoorLocked: !trapdoorUnlocked,
      potionDrunk,
    },
  };
}

function extractLastResolvedModel(
  events: readonly SessionStreamEvent[],
): string | null {
  for (let i = events.length - 1; i >= 0; i--) {
    const event = events[i] as {
      type?: string;
      data?: { model?: string; modelId?: string };
    };
    if (event.type === "model.started") {
      const id = event.data?.modelId ?? event.data?.model;
      if (typeof id === "string" && id.length > 0) return id;
    }
  }
  return null;
}

export function App() {
  const [saved] = useState<SavedSession>(() => loadSavedSession());
  const [config, setConfig] = useState<AdventureConfig | null>(null);
  const [settings, setSettings] = useState<AdventureSettings>(() =>
    loadSettings(),
  );
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [input, setInput] = useState("");
  const spokenIdsRef = useRef<Set<string>>(new Set());
  const feedEndRef = useRef<HTMLDivElement | null>(null);
  const languageRef = useRef<AppLanguage>(settings.language);
  languageRef.current = settings.language;

  const t = STRINGS[settings.language];
  const serverOllamaSpeechEnabled = config ? config.speech.enabled : true;
  const speech = useSpeechQueue(settings, serverOllamaSpeechEnabled);
  const speechIsOn = settings.speechEngine !== "off";

  const updateSettings = useCallback((next: AdventureSettings) => {
    setSettings(next);
    saveSettings(next);
  }, []);

  // Sync HTML lang & RTL/LTR direction whenever language changes
  useEffect(() => {
    document.documentElement.lang = settings.language;
    document.documentElement.dir = STRINGS[settings.language].dir;
  }, [settings.language]);

  useEffect(() => {
    let active = true;
    fetch("/eve/v1/adventure/config")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: AdventureConfig | null) => {
        if (!active || !data) return;
        setConfig(data);
        const narratorDefault = data.speech.characters.find(
          (c) => c.id === "narrator",
        )?.voice;
        const hermitDefault = data.speech.characters.find(
          (c) => c.id === "hermit",
        )?.voice;
        setSettings((prev) => ({
          ...prev,
          ollamaVoices: {
            narrator:
              prev.ollamaVoices.narrator || narratorDefault || "Master Aldric",
            hermit: prev.ollamaVoices.hermit || hermitDefault || "Old Mortlake",
          },
        }));
      })
      .catch(() => {
        // Non-fatal: UI still functions with fallback labels.
      });
    return () => {
      active = false;
    };
  }, []);

  const cycleQuickMute = useCallback(() => {
    if (settings.speechEngine === "off") {
      const preferred =
        settings.language === "he" && speech.browserSpeechSupported
          ? "browser"
          : serverOllamaSpeechEnabled
            ? "ollama"
            : "browser";
      updateSettings({
        ...settings,
        speechEngine: preferred,
      });
    } else {
      speech.stop();
      updateSettings({ ...settings, speechEngine: "off" });
    }
  }, [serverOllamaSpeechEnabled, settings, speech, updateSettings]);

  const agent = useEveAgent({
    initialEvents: saved.events ?? [],
    initialSession: saved.session,
    resume: saved.session !== undefined,
    prewarm: true,
    prepareSend: (payload) => ({
      ...payload,
      clientContext: {
        language: languageRef.current === "he" ? "Hebrew (עברית)" : "English",
        languageCode: languageRef.current,
      },
    }),
  });

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ events: agent.events, session: agent.session }),
      );
    } catch {
      // Ignore storage quota issues.
    }
  }, [agent.events, agent.session]);

  useEffect(() => {
    if (
      saved.events &&
      saved.events.length > 0 &&
      spokenIdsRef.current.size === 0
    ) {
      for (const msg of agent.messages) {
        spokenIdsRef.current.add(msg.id);
        for (const part of msg.parts) {
          if (part.type === "tool") spokenIdsRef.current.add(part.callId);
        }
      }
    }
  }, [agent.messages, saved.events]);

  useEffect(() => {
    if (!speechIsOn || !settings.autoSpeak || agent.status !== "idle") return;
    const queue: SpeechRequestItem[] = [];

    for (const msg of agent.messages) {
      if (msg.role !== "assistant") continue;

      for (const part of msg.parts) {
        if (
          part.type === "tool" &&
          part.state === "completed" &&
          part.name === "talk_to_hermit" &&
          isHermitOutput(part.output) &&
          !spokenIdsRef.current.has(part.callId)
        ) {
          spokenIdsRef.current.add(part.callId);
          queue.push({
            id: part.callId,
            speaker: "hermit",
            speakerName: t.hermit,
            text: part.output.line,
          });
        }
      }

      if (!spokenIdsRef.current.has(msg.id)) {
        const text = msg.parts
          .filter((p) => p.type === "text")
          .map((p) => p.text)
          .join("\n")
          .trim();
        if (text.length > 0) {
          spokenIdsRef.current.add(msg.id);
          queue.push({
            id: msg.id,
            speaker: "narrator",
            speakerName: t.dungeonMaster,
            text,
          });
        }
      }
    }

    if (queue.length > 0) {
      speech.enqueue(queue);
    }
  }, [
    agent.messages,
    agent.status,
    settings.autoSpeak,
    speech.enqueue,
    speechIsOn,
    t.dungeonMaster,
    t.hermit,
  ]);

  const messageCount = agent.messages.length;
  useEffect(() => {
    if (messageCount === 0 && agent.status === "idle") return;
    feedEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messageCount, agent.status]);

  const worldHud = useMemo(
    () => deriveWorldHud(agent.messages, settings.language),
    [agent.messages, settings.language],
  );
  const lastModelId = useMemo(
    () => extractLastResolvedModel(agent.events),
    [agent.events],
  );

  // Map localized display speaker back to canonical ID for language-independent 3D animation
  const canonicalActiveSpeaker =
    speech.activeSpeaker === t.hermit || speech.activeSpeaker === "The Hermit"
      ? "hermit"
      : speech.activeSpeaker
        ? "narrator"
        : null;

  const sceneSpeechState = useMemo(
    () => ({
      activeSpeaker: speechIsOn ? canonicalActiveSpeaker : null,
      isPlaying: speechIsOn && speech.isPlaying,
    }),
    [canonicalActiveSpeaker, speechIsOn, speech.isPlaying],
  );

  const pendingApprovals = useMemo(
    () =>
      openInteractions(agent.view).filter(
        (item) => item.request.kind !== "sign-in" && item.answer === undefined,
      ),
    [agent.view],
  );

  const isBusy = agent.status === "busy";
  const isResuming = agent.status === "resuming";
  const hasActiveTurn = activeTurn(agent.view) !== undefined;

  const sendCommand = useCallback(
    (command: string) => {
      const trimmed = command.trim();
      if (!trimmed || isResuming) return;
      speech.stop();
      setInput("");
      void agent.send(trimmed);
    },
    [agent, isResuming, speech],
  );

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    sendCommand(input);
  };

  const handleNewAdventure = async () => {
    speech.stop();
    spokenIdsRef.current.clear();
    localStorage.removeItem(STORAGE_KEY);
    if (agent.session) {
      try {
        await agent.end();
      } catch {
        // Ignore if session already ended.
      }
    }
    agent.newSession();
  };

  const speakNow = useCallback(
    (item: SpeechRequestItem) => {
      if (settings.speechEngine === "off") return;
      if (
        speech.activeItemId === item.id &&
        (speech.isPlaying || speech.isLoading)
      ) {
        speech.stop();
        return;
      }
      speech.enqueue([item], { replace: true });
    },
    [settings.speechEngine, speech],
  );

  const availablePhononVoices = config?.speech.availableVoices ?? [
    "Master Aldric",
    "Old Mortlake",
    "Morwenna of the Deep",
    "Sir Bramwell",
    "Vyrmathrax the Ancient",
    "Freya",
    "Zoey",
  ];

  const activeVoiceLabel = (speaker: "narrator" | "hermit"): string => {
    if (settings.speechEngine === "off") return t.speechDisabled;
    if (settings.speechEngine === "browser") {
      const configured = settings.browserVoices[speaker].voiceName;
      return `Web Speech · ${configured || (settings.language === "he" ? "he-IL" : "Auto")}`;
    }
    return `Phonon · ${settings.ollamaVoices[speaker]}`;
  };

  const speechStatusButtonLabel =
    settings.speechEngine === "off"
      ? t.speechOff
      : settings.speechEngine === "browser"
        ? t.speechBrowser
        : t.speechOllama;

  const renderToolPart = (part: EveToolPart) => {
    if (
      part.name === "talk_to_hermit" &&
      part.state === "completed" &&
      isHermitOutput(part.output)
    ) {
      const output = part.output;
      const isActive = speech.activeItemId === part.callId;
      return (
        <div className="npc-card" key={part.callId}>
          <div className="npc-card-header">
            <div className="speaker-meta">
              <span className="speaker-sigil hermit">H</span>
              <div>
                <div className="speaker-name">{t.hermit}</div>
                <div className="speaker-voice">
                  {activeVoiceLabel("hermit")}
                </div>
              </div>
            </div>
            {speechIsOn ? (
              <button
                className={`voice-btn ${isActive ? "active" : ""}`}
                onClick={() =>
                  speakNow({
                    id: part.callId,
                    speaker: "hermit",
                    speakerName: t.hermit,
                    text: output.line,
                  })
                }
                type="button"
              >
                {isActive && speech.isLoading
                  ? t.synthesizing
                  : isActive && speech.isPlaying
                    ? t.stop
                    : t.speak}
              </button>
            ) : null}
          </div>
          <blockquote className="npc-quote">"{output.line}"</blockquote>
          <div className="npc-badges">
            {output.offers ? (
              <span className="badge offer">
                {t.offersLabel}:{" "}
                {t.items[output.offers.item] ?? output.offers.item}
              </span>
            ) : null}
            {output.hint ? (
              <span className="badge hint">
                {t.hintLabel}: {output.hint}
              </span>
            ) : null}
          </div>
        </div>
      );
    }

    if (!settings.showToolChips) return null;

    const facts = extractFacts(part.output);
    return (
      <details className={`tool-chip state-${part.state}`} key={part.callId}>
        <summary>
          <span className="tool-dot" />
          <span className="tool-name">{part.name}</span>
          <span className="tool-state">{part.state}</span>
        </summary>
        {facts ? <pre className="tool-facts">{facts}</pre> : null}
      </details>
    );
  };

  return (
    <div className="shell" dir={t.dir}>
      <header className="topbar">
        <div className="brand">
          <div className="brand-crest">E</div>
          <div>
            <h1>{t.appTitle}</h1>
            <p className="subtitle">{t.appSubtitle}</p>
          </div>
        </div>
        <div className="topbar-actions">
          {speechIsOn && speech.activeSpeaker ? (
            <div className="now-speaking">
              <span className="eq-bars" aria-hidden="true">
                <i />
                <i />
                <i />
              </span>
              <span>
                {speech.activeSpeaker} ({speech.activeVoice ?? "..."})
              </span>
              <button className="ghost-btn" onClick={speech.stop} type="button">
                {t.stop}
              </button>
            </div>
          ) : null}
          <button
            className={`toggle-btn ${speechIsOn ? "on" : "muted-toggle"}`}
            onClick={cycleQuickMute}
            type="button"
          >
            {speechStatusButtonLabel}
          </button>
          <button
            className="secondary-btn"
            onClick={() => setSettingsOpen(true)}
            type="button"
          >
            {t.settings} ({settings.language === "he" ? "עב" : "EN"})
          </button>
          <button
            className="ghost-btn"
            disabled={isResuming}
            onClick={() => void handleNewAdventure()}
            type="button"
          >
            {t.newAdventure}
          </button>
        </div>
      </header>

      <main className="layout">
        <section className="main-stage">
          {settings.show3dScene ? (
            <AdventureCanvas
              animationsEnabled={settings.animationsEnabled}
              disabled={isResuming}
              forceWebGL={settings.rendererPreference === "webgl2"}
              language={settings.language}
              onAction={sendCommand}
              roomName={worldHud.roomName}
              speechState={sceneSpeechState}
              worldState={worldHud.sceneState}
            />
          ) : null}

          <div className="chronicle">
            <div className="feed">
              {agent.messages.length === 0 ? (
                <div className="welcome-card">
                  <p className="eyebrow">{t.welcomeEyebrow}</p>
                  <h2>{t.welcomeTitle}</h2>
                  <p>{t.welcomeBody}</p>
                  <div className="welcome-starters">
                    <button
                      className="primary-btn"
                      onClick={() => sendCommand(t.quickActions[0].command)}
                      type="button"
                    >
                      {t.lookAroundBtn}
                    </button>
                    <button
                      className="secondary-btn"
                      onClick={() => sendCommand(t.quickActions[1].command)}
                      type="button"
                    >
                      {t.speakHermitBtn}
                    </button>
                  </div>
                </div>
              ) : null}

              {agent.messages.map((message) => {
                if (message.role === "user") {
                  const text = message.parts
                    .filter((p) => p.type === "text")
                    .map((p) => p.text)
                    .join("\n");
                  return (
                    <article className="msg user" key={message.id}>
                      <div className="user-bubble">{text}</div>
                    </article>
                  );
                }

                const textParts = message.parts.filter(
                  (p) => p.type === "text",
                );
                const toolParts = message.parts.filter(
                  (p) => p.type === "tool",
                );
                const combinedText = textParts
                  .map((p) => p.text)
                  .join("\n")
                  .trim();
                const isSpeakingDm = speech.activeItemId === message.id;

                return (
                  <article className="msg assistant" key={message.id}>
                    {toolParts.length > 0 ? (
                      <div className="tool-stack">
                        {toolParts.map((part) => renderToolPart(part))}
                      </div>
                    ) : null}

                    {combinedText.length > 0 ? (
                      <div className="dm-card">
                        <div className="dm-header">
                          <div className="speaker-meta">
                            <span className="speaker-sigil dm">DM</span>
                            <div>
                              <div className="speaker-name">
                                {t.dungeonMaster}
                              </div>
                              <div className="speaker-voice">
                                {activeVoiceLabel("narrator")}
                              </div>
                            </div>
                          </div>
                          {speechIsOn ? (
                            <button
                              className={`voice-btn ${isSpeakingDm ? "active" : ""}`}
                              onClick={() =>
                                speakNow({
                                  id: message.id,
                                  speaker: "narrator",
                                  speakerName: t.dungeonMaster,
                                  text: combinedText,
                                })
                              }
                              type="button"
                            >
                              {isSpeakingDm && speech.isLoading
                                ? t.synthesizing
                                : isSpeakingDm && speech.isPlaying
                                  ? t.stop
                                  : t.speak}
                            </button>
                          ) : null}
                        </div>
                        <div className="dm-prose">
                          {textParts.map((part, idx) => (
                            <p key={part.id ?? idx}>{part.text}</p>
                          ))}
                        </div>
                      </div>
                    ) : null}
                  </article>
                );
              })}

              {pendingApprovals.map(({ interactionId, request }) => (
                <div className="approval-card" key={interactionId}>
                  <div className="approval-eyebrow">{t.hitlGate}</div>
                  <p className="approval-prompt">{request.prompt}</p>
                  <div className="approval-actions">
                    {(request.options ?? []).map((option) => (
                      <button
                        className={
                          option.id === "approve"
                            ? "primary-btn"
                            : "secondary-btn"
                        }
                        disabled={isResuming}
                        key={option.id}
                        onClick={() =>
                          void agent.respond([
                            { interactionId, optionId: option.id },
                          ])
                        }
                        type="button"
                      >
                        {option.label}
                      </button>
                    ))}
                  </div>
                </div>
              ))}

              {isBusy ? (
                <div className="status-pill">
                  <span className="pulse-dot" />
                  {t.dmThinking}
                </div>
              ) : null}

              {agent.error ? (
                <div className="error-banner">{agent.error.message}</div>
              ) : null}

              {speechIsOn && speech.error ? (
                <div className="error-banner subtle">
                  Speech: {speech.error}
                </div>
              ) : null}

              <div ref={feedEndRef} />
            </div>

            <div className="composer-area">
              <div className="quick-bar">
                {t.quickActions.map((action) => (
                  <button
                    className="quick-chip"
                    disabled={isResuming}
                    key={action.label}
                    onClick={() => sendCommand(action.command)}
                    type="button"
                  >
                    {action.label}
                  </button>
                ))}
              </div>
              <form className="composer" onSubmit={handleSubmit}>
                <input
                  aria-label={t.commandPlaceholder}
                  disabled={isResuming}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder={t.commandPlaceholder}
                  value={input}
                />
                {hasActiveTurn ? (
                  <button
                    className="secondary-btn"
                    onClick={() => void agent.cancel()}
                    type="button"
                  >
                    {t.cancel}
                  </button>
                ) : null}
                <button
                  className="primary-btn"
                  disabled={isResuming || input.trim().length === 0}
                  type="submit"
                >
                  {t.act}
                </button>
              </form>
            </div>
          </div>
        </section>

        <aside className="sidebar">
          <div className="hud-card">
            <h3>{t.worldMapTitle}</h3>
            <div className="map-grid" dir="ltr">
              <div
                className={`map-node ${worldHud.roomId === "clearing" ? "current" : ""}`}
              >
                <span className="node-title">{t.rooms.clearing.short}</span>
                <span className="node-meta">{t.rooms.clearing.badge}</span>
              </div>
              <span className="map-edge">⇄</span>
              <div
                className={`map-node ${worldHud.roomId === "cottage" ? "current" : ""}`}
              >
                <span className="node-title">{t.rooms.cottage.short}</span>
                <span className="node-meta">{t.rooms.cottage.badge}</span>
              </div>
              <span className="map-edge">
                {worldHud.trapdoorUnlocked ? "⇄" : "🔒"}
              </span>
              <div
                className={`map-node ${worldHud.roomId === "cellar" ? "current" : ""}`}
              >
                <span className="node-title">{t.rooms.cellar.short}</span>
                <span className="node-meta">{t.rooms.cellar.badge}</span>
              </div>
            </div>
            <dl className="hud-stats">
              <div>
                <dt>{t.locationLabel}</dt>
                <dd>{worldHud.roomName}</dd>
              </div>
              <div>
                <dt>{t.exitsLabel}</dt>
                <dd>{worldHud.exits.join(", ") || t.none}</dd>
              </div>
              <div>
                <dt>{t.presentLabel}</dt>
                <dd>{worldHud.charactersHere.join(", ") || t.noOne}</dd>
              </div>
              <div>
                <dt>{t.inventoryLabel}</dt>
                <dd>{worldHud.inventory.join(", ") || t.empty}</dd>
              </div>
            </dl>
          </div>

          <div className="hud-card">
            <div className="hud-card-header">
              <h3>{t.voiceStudioTitle}</h3>
              <button
                className="mini-toggle"
                onClick={() => setSettingsOpen(true)}
                type="button"
              >
                {t.configure}
              </button>
            </div>
            <dl className="hud-stats">
              <div>
                <dt>{t.engineLabel}</dt>
                <dd>
                  {settings.speechEngine === "off"
                    ? t.disabled
                    : settings.speechEngine === "browser"
                      ? t.webSpeechApi
                      : t.ollamaPhonon}
                </dd>
              </div>
              <div>
                <dt>{t.dungeonMaster}</dt>
                <dd>{activeVoiceLabel("narrator")}</dd>
              </div>
              <div>
                <dt>{t.hermit}</dt>
                <dd>{activeVoiceLabel("hermit")}</dd>
              </div>
              <div>
                <dt>{t.autoSpeakLabel}</dt>
                <dd>{speechIsOn && settings.autoSpeak ? t.on : t.off}</dd>
              </div>
            </dl>
          </div>

          <div className="hud-card">
            <h3>{t.modelsTitle}</h3>
            {config ? (
              <dl className="model-list">
                <div>
                  <dt>{t.system1Label}</dt>
                  <dd>
                    <code>{config.models.roles.system1.modelId}</code>
                    <span className="provider-tag">
                      {config.models.roles.system1.provider}
                    </span>
                  </dd>
                </div>
                <div>
                  <dt>{t.fastActionLabel}</dt>
                  <dd>
                    <code>{config.models.roles.fast.modelId}</code>
                    <span className="provider-tag">
                      {config.models.roles.fast.provider}
                    </span>
                  </dd>
                </div>
                <div>
                  <dt>{t.storyChatLabel}</dt>
                  <dd>
                    <code>{config.models.roles.chat.modelId}</code>
                    <span className="provider-tag">
                      {config.models.roles.chat.provider}
                    </span>
                  </dd>
                </div>
                <div>
                  <dt>{t.characterLabel}</dt>
                  <dd>
                    <code>{config.models.roles.character.modelId}</code>
                    <span className="provider-tag">
                      {config.models.roles.character.provider}
                    </span>
                  </dd>
                </div>
              </dl>
            ) : (
              <p className="muted">{t.connectingConfig}</p>
            )}
            {lastModelId ? (
              <div className="last-routed">
                {t.lastRoutedPrefix} <code>{lastModelId}</code>
              </div>
            ) : null}
          </div>
        </aside>
      </main>

      <SettingsModal
        availablePhononVoices={availablePhononVoices}
        browserSpeechSupported={speech.browserSpeechSupported}
        browserVoices={speech.browserVoices}
        config={config}
        onChange={updateSettings}
        onClose={() => setSettingsOpen(false)}
        onTestVoice={speakNow}
        open={settingsOpen}
        settings={settings}
      />
    </div>
  );
}
