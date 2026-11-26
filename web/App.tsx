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
import type { SceneWorldState } from "./scene/AdventureScene.js";
import type { RoomId } from "./scene/rooms.js";
import type {
  AdventureConfig,
  HermitToolOutput,
  SpeechRequestItem,
} from "./types.js";
import { useSpeechQueue } from "./useSpeechQueue.js";

const STORAGE_KEY = "eve-adventure.session.v1";
const SPEECH_PREF_KEY = "eve-adventure.speech-enabled.v1";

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

const ROOM_DISPLAY_NAMES: Record<RoomId, string> = {
  clearing: "A Mossy Clearing",
  cottage: "The Abandoned Cottage",
  cellar: "The Cellar",
};

const ITEM_DISPLAY_NAMES: Record<string, string> = {
  potion: "unlabeled potion",
  hoard: "small hoard of coins",
  rusty_key: "rusty key",
};

function loadSavedSession(): SavedSession {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as SavedSession;
  } catch {
    return {};
  }
}

function loadSpeechEnabledPref(): boolean {
  try {
    const raw = localStorage.getItem(SPEECH_PREF_KEY);
    if (raw === null) return true;
    return raw !== "false";
  } catch {
    return true;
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
  itemsHere: string[];
  charactersHere: string[];
  inventory: string[];
  trapdoorUnlocked: boolean;
  sceneState: SceneWorldState;
}

function deriveWorldHud(messages: readonly EveMessage[]): DerivedWorldHud {
  let roomName = "A Mossy Clearing";
  let roomId: RoomId = "clearing";
  let exits: string[] = ["east"];
  let itemsHere: string[] = [];
  let charactersHere: string[] = ["the hermit"];
  const inventorySet = new Set<string>();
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
        roomName = roomMatch[1].trim();
        roomId = normalizeRoomId(roomName);
      }

      const exitsMatch = facts.match(/^exits:\s*(.+)$/m);
      if (exitsMatch) {
        const raw = exitsMatch[1].trim();
        exits =
          raw === "none" ? [] : raw.split(",").map((entry) => entry.trim());
      }

      const itemsMatch = facts.match(/^items here:\s*(.+)$/m);
      if (itemsMatch) {
        const raw = itemsMatch[1].trim();
        itemsHere =
          raw === "none" ? [] : raw.split(",").map((entry) => entry.trim());
      }

      const charsMatch = facts.match(/^characters here:\s*(.+)$/m);
      if (charsMatch) {
        const raw = charsMatch[1].trim();
        charactersHere =
          raw === "none" ? [] : raw.split(",").map((entry) => entry.trim());
      }

      const carryingMatch = facts.match(/^carrying:\s*(.+)$/m);
      if (carryingMatch) {
        inventorySet.clear();
        const raw = carryingMatch[1].trim();
        if (raw !== "nothing") {
          for (const item of raw.split(",")) {
            inventorySet.add(item.trim());
          }
        }
      }

      const tookMatch = facts.match(/^took the (.+)$/m);
      if (tookMatch) {
        inventorySet.add(tookMatch[1].trim());
      }

      const gaveMatch = facts.match(/hands you the (.+)$/m);
      if (gaveMatch) {
        inventorySet.add(gaveMatch[1].trim());
      }

      if (facts.includes("unlocked the trapdoor")) {
        trapdoorUnlocked = true;
      }
    }
  }

  // Prefer deterministic WorldStateSnapshot when returned by tools
  if (latestSnapshot) {
    roomId = normalizeRoomId(latestSnapshot.location);
    roomName = ROOM_DISPLAY_NAMES[roomId];
    trapdoorUnlocked = latestSnapshot.doors?.trapdoor?.locked === false;
    if (Array.isArray(latestSnapshot.inventory)) {
      inventorySet.clear();
      for (const id of latestSnapshot.inventory) {
        inventorySet.add(ITEM_DISPLAY_NAMES[id] ?? id);
      }
    }
    exits =
      roomId === "clearing"
        ? ["east"]
        : roomId === "cottage"
          ? ["west", "down"]
          : ["up"];
    charactersHere = roomId === "clearing" ? ["the hermit"] : [];
  }

  const inventory = [...inventorySet];
  const hermitHasKey = latestSnapshot?.npcHolds?.hermit
    ? latestSnapshot.npcHolds.hermit.includes("rusty_key")
    : !inventory.some((i) => i.includes("key"));
  const potionInCottage = latestSnapshot?.itemLocations
    ? latestSnapshot.itemLocations.potion === "cottage"
    : !inventory.some((i) => i.includes("potion"));
  const hoardInCellar = latestSnapshot?.itemLocations
    ? latestSnapshot.itemLocations.hoard === "cellar"
    : !inventory.some((i) => i.includes("hoard") || i.includes("coin"));
  const potionDrunk = latestSnapshot?.flags?.potion_drunk === true;

  return {
    roomName,
    roomId,
    exits,
    itemsHere,
    charactersHere,
    inventory,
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

const QUICK_ACTIONS = [
  { label: "Look around", command: "look around" },
  {
    label: "Talk to the hermit",
    command: "talk to the hermit about the cottage",
  },
  { label: "Inventory", command: "check my inventory" },
  { label: "Go east", command: "go east" },
  { label: "Go west", command: "go west" },
  { label: "Go down", command: "go down" },
  { label: "Go up", command: "go up" },
];

export function App() {
  const [saved] = useState<SavedSession>(() => loadSavedSession());
  const [config, setConfig] = useState<AdventureConfig | null>(null);
  const [input, setInput] = useState("");
  const [speechEnabled, setSpeechEnabled] = useState<boolean>(() =>
    loadSpeechEnabledPref(),
  );
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [voiceOverrides, setVoiceOverrides] = useState<Record<string, string>>(
    {},
  );
  const spokenIdsRef = useRef<Set<string>>(new Set());
  const feedEndRef = useRef<HTMLDivElement | null>(null);

  const speech = useSpeechQueue(voiceOverrides);
  const serverSpeechAllowed = config ? config.speech.enabled : true;
  const effectiveSpeechEnabled = speechEnabled && serverSpeechAllowed;

  useEffect(() => {
    let active = true;
    fetch("/eve/v1/adventure/config")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: AdventureConfig | null) => {
        if (!active || !data) return;
        setConfig(data);
        const defaults: Record<string, string> = {};
        for (const char of data.speech.characters) {
          defaults[char.id] = char.voice;
        }
        setVoiceOverrides((prev) => ({ ...defaults, ...prev }));
      })
      .catch(() => {
        // Non-fatal: UI still functions with fallback labels.
      });
    return () => {
      active = false;
    };
  }, []);

  const toggleSpeechEnabled = useCallback(() => {
    setSpeechEnabled((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SPEECH_PREF_KEY, String(next));
      } catch {
        // Ignore storage errors.
      }
      if (!next) {
        speech.stop();
      }
      return next;
    });
  }, [speech]);

  const agent = useEveAgent({
    initialEvents: saved.events ?? [],
    initialSession: saved.session,
    resume: saved.session !== undefined,
    prewarm: true,
  });

  // Persist session & events for seamless page reloads.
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

  // Mark restored historical messages as already spoken on initial load.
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

  // Auto-speak completed character lines and Dungeon Master narration when speech is enabled.
  useEffect(() => {
    if (!effectiveSpeechEnabled || !autoSpeak || agent.status !== "idle")
      return;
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
            speaker: part.output.speaker ?? "hermit",
            speakerName: part.output.speakerName ?? "The Hermit",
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
            speakerName: "Dungeon Master",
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
    autoSpeak,
    effectiveSpeechEnabled,
    speech.enqueue,
  ]);

  // Auto-scroll chronicle smoothly on new messages.
  const messageCount = agent.messages.length;
  useEffect(() => {
    if (messageCount === 0 && agent.status === "idle") return;
    feedEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messageCount, agent.status]);

  const worldHud = useMemo(
    () => deriveWorldHud(agent.messages),
    [agent.messages],
  );
  const lastModelId = useMemo(
    () => extractLastResolvedModel(agent.events),
    [agent.events],
  );
  const sceneSpeechState = useMemo(
    () => ({
      activeSpeaker: effectiveSpeechEnabled ? speech.activeSpeaker : null,
      isPlaying: effectiveSpeechEnabled && speech.isPlaying,
    }),
    [effectiveSpeechEnabled, speech.activeSpeaker, speech.isPlaying],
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

  const speakNow = (item: SpeechRequestItem) => {
    if (!effectiveSpeechEnabled) return;
    if (
      speech.activeItemId === item.id &&
      (speech.isPlaying || speech.isLoading)
    ) {
      speech.stop();
      return;
    }
    speech.enqueue([item], { replace: true });
  };

  const narratorVoice = voiceOverrides.narrator ?? "Master Aldric";
  const hermitVoice = voiceOverrides.hermit ?? "Old Mortlake";
  const availableVoices = config?.speech.availableVoices ?? [
    "Master Aldric",
    "Old Mortlake",
    "Morwenna of the Deep",
    "Sir Bramwell",
    "Vyrmathrax the Ancient",
    "Freya",
    "Zoey",
  ];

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
                <div className="speaker-name">
                  {output.speakerName ?? "The Hermit"}
                </div>
                <div className="speaker-voice">
                  {effectiveSpeechEnabled
                    ? `Voice: ${hermitVoice}`
                    : "Speech muted"}
                </div>
              </div>
            </div>
            {effectiveSpeechEnabled ? (
              <button
                className={`voice-btn ${isActive ? "active" : ""}`}
                onClick={() =>
                  speakNow({
                    id: part.callId,
                    speaker: "hermit",
                    speakerName: output.speakerName ?? "The Hermit",
                    text: output.line,
                  })
                }
                type="button"
              >
                {isActive && speech.isLoading
                  ? "Synthesizing..."
                  : isActive && speech.isPlaying
                    ? "Stop"
                    : "Speak"}
              </button>
            ) : null}
          </div>
          <blockquote className="npc-quote">"{output.line}"</blockquote>
          <div className="npc-badges">
            {output.offers ? (
              <span className="badge offer">Offers: {output.offers.item}</span>
            ) : null}
            {output.hint ? (
              <span className="badge hint">Hint: {output.hint}</span>
            ) : null}
          </div>
        </div>
      );
    }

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
    <div className="shell">
      <header className="topbar">
        <div className="brand">
          <div className="brand-crest">E</div>
          <div>
            <h1>Eve Adventure</h1>
            <p className="subtitle">
              Interactive WebGPU 3D Dungeon · eve 1.5 + System 1 + Ollama Phonon
            </p>
          </div>
        </div>
        <div className="topbar-actions">
          {effectiveSpeechEnabled && speech.activeSpeaker ? (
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
                Stop
              </button>
            </div>
          ) : null}
          <button
            className={`toggle-btn ${effectiveSpeechEnabled ? "on" : "muted-toggle"}`}
            disabled={!serverSpeechAllowed}
            onClick={toggleSpeechEnabled}
            title={
              serverSpeechAllowed
                ? "Toggle all speech synthesis on or off"
                : "Disabled on server via SPEECH_ENABLED=false"
            }
            type="button"
          >
            Speech: {effectiveSpeechEnabled ? "ON" : "OFF"}
          </button>
          <button
            className="ghost-btn"
            disabled={isResuming}
            onClick={() => void handleNewAdventure()}
            type="button"
          >
            New Adventure
          </button>
        </div>
      </header>

      <main className="layout">
        <section className="main-stage">
          <AdventureCanvas
            disabled={isResuming}
            onAction={sendCommand}
            roomName={worldHud.roomName}
            speechState={sceneSpeechState}
            worldState={worldHud.sceneState}
          />

          <div className="chronicle">
            <div className="feed">
              {agent.messages.length === 0 ? (
                <div className="welcome-card">
                  <p className="eyebrow">A Mossy Clearing</p>
                  <h2>Explore the World Above & Below</h2>
                  <p>
                    Click characters, doors, potions, or treasure directly in
                    the 3D WebGPU scene above — or type your own commands below.
                  </p>
                  <div className="welcome-starters">
                    <button
                      className="primary-btn"
                      onClick={() => sendCommand("Look around")}
                      type="button"
                    >
                      Look Around
                    </button>
                    <button
                      className="secondary-btn"
                      onClick={() =>
                        sendCommand(
                          "Greet the hermit and ask him about the cottage.",
                        )
                      }
                      type="button"
                    >
                      Speak to the Hermit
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
                              <div className="speaker-name">Dungeon Master</div>
                              <div className="speaker-voice">
                                {effectiveSpeechEnabled
                                  ? `Voice: ${narratorVoice}`
                                  : "Speech muted"}
                              </div>
                            </div>
                          </div>
                          {effectiveSpeechEnabled ? (
                            <button
                              className={`voice-btn ${isSpeakingDm ? "active" : ""}`}
                              onClick={() =>
                                speakNow({
                                  id: message.id,
                                  speaker: "narrator",
                                  speakerName: "Dungeon Master",
                                  text: combinedText,
                                })
                              }
                              type="button"
                            >
                              {isSpeakingDm && speech.isLoading
                                ? "Synthesizing..."
                                : isSpeakingDm && speech.isPlaying
                                  ? "Stop"
                                  : "Speak"}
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
                  <div className="approval-eyebrow">Human-in-the-Loop Gate</div>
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
                  The Dungeon Master weighs your action...
                </div>
              ) : null}

              {agent.error ? (
                <div className="error-banner">{agent.error.message}</div>
              ) : null}

              {effectiveSpeechEnabled && speech.error ? (
                <div className="error-banner subtle">
                  Speech: {speech.error}
                </div>
              ) : null}

              <div ref={feedEndRef} />
            </div>

            <div className="composer-area">
              <div className="quick-bar">
                {QUICK_ACTIONS.map((action) => (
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
                  aria-label="Adventure command"
                  disabled={isResuming}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="What do you do? (or click objects directly in the 3D scene)"
                  value={input}
                />
                {hasActiveTurn ? (
                  <button
                    className="secondary-btn"
                    onClick={() => void agent.cancel()}
                    type="button"
                  >
                    Cancel
                  </button>
                ) : null}
                <button
                  className="primary-btn"
                  disabled={isResuming || input.trim().length === 0}
                  type="submit"
                >
                  Act
                </button>
              </form>
            </div>
          </div>
        </section>

        <aside className="sidebar">
          <div className="hud-card">
            <h3>World Map</h3>
            <div className="map-grid">
              <div
                className={`map-node ${worldHud.roomId === "clearing" ? "current" : ""}`}
              >
                <span className="node-title">Clearing</span>
                <span className="node-meta">Hermit</span>
              </div>
              <span className="map-edge">⇄</span>
              <div
                className={`map-node ${worldHud.roomId === "cottage" ? "current" : ""}`}
              >
                <span className="node-title">Cottage</span>
                <span className="node-meta">Potion</span>
              </div>
              <span className="map-edge">
                {worldHud.trapdoorUnlocked ? "⇄" : "🔒"}
              </span>
              <div
                className={`map-node ${worldHud.roomId === "cellar" ? "current" : ""}`}
              >
                <span className="node-title">Cellar</span>
                <span className="node-meta">Hoard</span>
              </div>
            </div>
            <dl className="hud-stats">
              <div>
                <dt>Location</dt>
                <dd>{worldHud.roomName}</dd>
              </div>
              <div>
                <dt>Exits</dt>
                <dd>{worldHud.exits.join(", ") || "none"}</dd>
              </div>
              <div>
                <dt>Present</dt>
                <dd>{worldHud.charactersHere.join(", ") || "no one"}</dd>
              </div>
              <div>
                <dt>Inventory</dt>
                <dd>{worldHud.inventory.join(", ") || "empty"}</dd>
              </div>
            </dl>
          </div>

          <div className="hud-card">
            <div className="hud-card-header">
              <h3>Character Voices (Phonon)</h3>
              {effectiveSpeechEnabled ? (
                <button
                  className={`mini-toggle ${autoSpeak ? "on" : ""}`}
                  onClick={() => setAutoSpeak((v) => !v)}
                  type="button"
                >
                  Auto: {autoSpeak ? "ON" : "OFF"}
                </button>
              ) : null}
            </div>
            {!effectiveSpeechEnabled ? (
              <p className="muted">
                {serverSpeechAllowed
                  ? "Speech is muted. Click Speech: OFF in the top bar to enable voices."
                  : "Speech is disabled on the server (SPEECH_ENABLED=false in .env)."}
              </p>
            ) : (
              <>
                <div className="voice-row">
                  <label htmlFor="voice-narrator">Dungeon Master</label>
                  <div className="voice-controls">
                    <select
                      id="voice-narrator"
                      onChange={(e) =>
                        setVoiceOverrides((prev) => ({
                          ...prev,
                          narrator: e.target.value,
                        }))
                      }
                      value={narratorVoice}
                    >
                      {availableVoices.map((voice) => (
                        <option key={voice} value={voice}>
                          {voice}
                        </option>
                      ))}
                    </select>
                    <button
                      className="ghost-btn"
                      onClick={() =>
                        speakNow({
                          id: "preview-narrator",
                          speaker: "narrator",
                          speakerName: "Dungeon Master",
                          text: "Birch trees lean over damp stones. A quiet cottage waits to the east.",
                        })
                      }
                      type="button"
                    >
                      Test
                    </button>
                  </div>
                </div>
                <div className="voice-row">
                  <label htmlFor="voice-hermit">The Hermit</label>
                  <div className="voice-controls">
                    <select
                      id="voice-hermit"
                      onChange={(e) =>
                        setVoiceOverrides((prev) => ({
                          ...prev,
                          hermit: e.target.value,
                        }))
                      }
                      value={hermitVoice}
                    >
                      {availableVoices.map((voice) => (
                        <option key={voice} value={voice}>
                          {voice}
                        </option>
                      ))}
                    </select>
                    <button
                      className="ghost-btn"
                      onClick={() =>
                        speakNow({
                          id: "preview-hermit",
                          speaker: "hermit",
                          speakerName: "The Hermit",
                          text: "Forty years by these stones, and travelers still ask the wrong questions.",
                        })
                      }
                      type="button"
                    >
                      Test
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>

          <div className="hud-card">
            <h3>Model Routing (.env)</h3>
            {config ? (
              <dl className="model-list">
                <div>
                  <dt>System 1</dt>
                  <dd>
                    <code>{config.models.roles.system1.modelId}</code>
                    <span className="provider-tag">
                      {config.models.roles.system1.provider}
                    </span>
                  </dd>
                </div>
                <div>
                  <dt>Fast Action</dt>
                  <dd>
                    <code>{config.models.roles.fast.modelId}</code>
                    <span className="provider-tag">
                      {config.models.roles.fast.provider}
                    </span>
                  </dd>
                </div>
                <div>
                  <dt>Story Chat</dt>
                  <dd>
                    <code>{config.models.roles.chat.modelId}</code>
                    <span className="provider-tag">
                      {config.models.roles.chat.provider}
                    </span>
                  </dd>
                </div>
                <div>
                  <dt>Character</dt>
                  <dd>
                    <code>{config.models.roles.character.modelId}</code>
                    <span className="provider-tag">
                      {config.models.roles.character.provider}
                    </span>
                  </dd>
                </div>
                <div>
                  <dt>Speech TTS</dt>
                  <dd>
                    <code>
                      {effectiveSpeechEnabled ? config.speech.model : "muted"}
                    </code>
                    <span className="provider-tag">ollama</span>
                  </dd>
                </div>
              </dl>
            ) : (
              <p className="muted">Connecting to /eve/v1/adventure/config...</p>
            )}
            {lastModelId ? (
              <div className="last-routed">
                Last turn routed to <code>{lastModelId}</code>
              </div>
            ) : null}
          </div>
        </aside>
      </main>
    </div>
  );
}
