import { useEffect, useState } from "react";
import {
  type AdventureSettings,
  DEFAULT_SETTINGS,
  type RendererPreference,
  type SpeechEngine,
} from "./settings.js";
import type { AdventureConfig, SpeechRequestItem } from "./types.js";

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  settings: AdventureSettings;
  onChange: (next: AdventureSettings) => void;
  config: AdventureConfig | null;
  availablePhononVoices: string[];
  browserVoices: SpeechSynthesisVoice[];
  browserSpeechSupported: boolean;
  onTestVoice: (item: SpeechRequestItem) => void;
}

type SettingsTab = "speech" | "scene" | "models";

export function SettingsModal({
  open,
  onClose,
  settings,
  onChange,
  config,
  availablePhononVoices,
  browserVoices,
  browserSpeechSupported,
  onTestVoice,
}: SettingsModalProps) {
  const [tab, setTab] = useState<SettingsTab>("speech");

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const setSpeechEngine = (speechEngine: SpeechEngine) =>
    onChange({ ...settings, speechEngine });

  const setRendererPreference = (rendererPreference: RendererPreference) =>
    onChange({ ...settings, rendererPreference });

  const updateBrowserVoice = (
    speaker: "narrator" | "hermit",
    patch: Partial<AdventureSettings["browserVoices"]["narrator"]>,
  ) => {
    onChange({
      ...settings,
      browserVoices: {
        ...settings.browserVoices,
        [speaker]: {
          ...settings.browserVoices[speaker],
          ...patch,
        },
      },
    });
  };

  const serverOllamaAllowed = config ? config.speech.enabled : true;

  return (
    <div
      aria-labelledby="settings-title"
      aria-modal="true"
      className="modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") onClose();
      }}
      role="dialog"
    >
      <div className="modal-panel">
        <header className="modal-header">
          <div>
            <h2 id="settings-title">Adventure Settings</h2>
            <p className="subtitle">
              Manage speech engines, character voices, WebGPU 3D graphics, and
              runtime info
            </p>
          </div>
          <button className="ghost-btn" onClick={onClose} type="button">
            Close
          </button>
        </header>

        <div className="modal-tabs" role="tablist">
          <button
            aria-selected={tab === "speech"}
            className={`tab-btn ${tab === "speech" ? "active" : ""}`}
            onClick={() => setTab("speech")}
            role="tab"
            type="button"
          >
            Speech & Voices
          </button>
          <button
            aria-selected={tab === "scene"}
            className={`tab-btn ${tab === "scene" ? "active" : ""}`}
            onClick={() => setTab("scene")}
            role="tab"
            type="button"
          >
            3D Scene & UI
          </button>
          <button
            aria-selected={tab === "models"}
            className={`tab-btn ${tab === "models" ? "active" : ""}`}
            onClick={() => setTab("models")}
            role="tab"
            type="button"
          >
            Models (.env)
          </button>
        </div>

        <div className="modal-body">
          {tab === "speech" ? (
            <div className="settings-stack">
              <div className="setting-group">
                <div className="setting-label">Speech Engine</div>
                <div className="segmented">
                  <button
                    className={`seg-btn ${settings.speechEngine === "ollama" ? "active" : ""}`}
                    onClick={() => setSpeechEngine("ollama")}
                    type="button"
                  >
                    Ollama Phonon
                  </button>
                  <button
                    className={`seg-btn ${settings.speechEngine === "browser" ? "active" : ""}`}
                    disabled={!browserSpeechSupported}
                    onClick={() => setSpeechEngine("browser")}
                    type="button"
                  >
                    Web Speech API
                  </button>
                  <button
                    className={`seg-btn ${settings.speechEngine === "off" ? "active" : ""}`}
                    onClick={() => setSpeechEngine("off")}
                    type="button"
                  >
                    Disabled
                  </button>
                </div>
                {!serverOllamaAllowed && settings.speechEngine === "ollama" ? (
                  <p className="setting-note warn">
                    Server has <code>SPEECH_ENABLED=false</code>. Enable
                    fallback or switch to Web Speech API.
                  </p>
                ) : null}
              </div>

              {settings.speechEngine !== "off" ? (
                <>
                  <div className="setting-toggles">
                    <label className="check-row">
                      <input
                        checked={settings.autoSpeak}
                        onChange={(e) =>
                          onChange({ ...settings, autoSpeak: e.target.checked })
                        }
                        type="checkbox"
                      />
                      <span>
                        <strong>Auto-Speak new turns</strong> — Automatically
                        play character lines and Dungeon Master narration.
                      </span>
                    </label>
                    {settings.speechEngine === "ollama" &&
                    browserSpeechSupported ? (
                      <label className="check-row">
                        <input
                          checked={settings.fallbackToBrowserSpeech}
                          onChange={(e) =>
                            onChange({
                              ...settings,
                              fallbackToBrowserSpeech: e.target.checked,
                            })
                          }
                          type="checkbox"
                        />
                        <span>
                          <strong>Fallback to Web Speech API</strong> — Use
                          browser voices if Ollama Phonon is unreachable.
                        </span>
                      </label>
                    ) : null}
                  </div>

                  {settings.speechEngine === "ollama" ? (
                    <div className="voice-grid">
                      <div className="voice-card">
                        <div className="voice-card-head">
                          <strong>Dungeon Master</strong>
                          <button
                            className="ghost-btn"
                            onClick={() =>
                              onTestVoice({
                                id: "settings-test-dm",
                                speaker: "narrator",
                                speakerName: "Dungeon Master",
                                text: "Birch trees lean over damp stones. A quiet cottage waits to the east.",
                              })
                            }
                            type="button"
                          >
                            Test Voice
                          </button>
                        </div>
                        <select
                          aria-label="Dungeon Master Phonon voice"
                          onChange={(e) =>
                            onChange({
                              ...settings,
                              ollamaVoices: {
                                ...settings.ollamaVoices,
                                narrator: e.target.value,
                              },
                            })
                          }
                          value={settings.ollamaVoices.narrator}
                        >
                          {availablePhononVoices.map((voice) => (
                            <option key={voice} value={voice}>
                              {voice}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="voice-card">
                        <div className="voice-card-head">
                          <strong>The Hermit</strong>
                          <button
                            className="ghost-btn"
                            onClick={() =>
                              onTestVoice({
                                id: "settings-test-hermit",
                                speaker: "hermit",
                                speakerName: "The Hermit",
                                text: "Forty years by these stones, and travelers still ask the wrong questions.",
                              })
                            }
                            type="button"
                          >
                            Test Voice
                          </button>
                        </div>
                        <select
                          aria-label="The Hermit Phonon voice"
                          onChange={(e) =>
                            onChange({
                              ...settings,
                              ollamaVoices: {
                                ...settings.ollamaVoices,
                                hermit: e.target.value,
                              },
                            })
                          }
                          value={settings.ollamaVoices.hermit}
                        >
                          {availablePhononVoices.map((voice) => (
                            <option key={voice} value={voice}>
                              {voice}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  ) : (
                    <div className="voice-grid">
                      {(["narrator", "hermit"] as const).map((speaker) => {
                        const tuning = settings.browserVoices[speaker];
                        const isNarrator = speaker === "narrator";
                        return (
                          <div className="voice-card" key={speaker}>
                            <div className="voice-card-head">
                              <strong>
                                {isNarrator ? "Dungeon Master" : "The Hermit"}
                              </strong>
                              <button
                                className="ghost-btn"
                                onClick={() =>
                                  onTestVoice({
                                    id: `settings-browser-${speaker}`,
                                    speaker,
                                    speakerName: isNarrator
                                      ? "Dungeon Master"
                                      : "The Hermit",
                                    text: isNarrator
                                      ? "Birch trees lean over damp stones. A quiet cottage waits to the east."
                                      : "Forty years by these stones, and travelers still ask the wrong questions.",
                                  })
                                }
                                type="button"
                              >
                                Test Voice
                              </button>
                            </div>
                            <select
                              aria-label={`${speaker} browser voice`}
                              onChange={(e) =>
                                updateBrowserVoice(speaker, {
                                  voiceName: e.target.value,
                                })
                              }
                              value={tuning.voiceName}
                            >
                              <option value="">Auto (Default English)</option>
                              {browserVoices.map((v) => (
                                <option
                                  key={`${v.name}-${v.lang}`}
                                  value={v.name}
                                >
                                  {v.name} ({v.lang})
                                </option>
                              ))}
                            </select>
                            <div className="slider-row">
                              <label htmlFor={`rate-${speaker}`}>
                                Rate ({tuning.rate.toFixed(2)}x)
                              </label>
                              <input
                                id={`rate-${speaker}`}
                                max={1.4}
                                min={0.65}
                                onChange={(e) =>
                                  updateBrowserVoice(speaker, {
                                    rate: Number(e.target.value),
                                  })
                                }
                                step={0.02}
                                type="range"
                                value={tuning.rate}
                              />
                            </div>
                            <div className="slider-row">
                              <label htmlFor={`pitch-${speaker}`}>
                                Pitch ({tuning.pitch.toFixed(2)})
                              </label>
                              <input
                                id={`pitch-${speaker}`}
                                max={1.5}
                                min={0.5}
                                onChange={(e) =>
                                  updateBrowserVoice(speaker, {
                                    pitch: Number(e.target.value),
                                  })
                                }
                                step={0.02}
                                type="range"
                                value={tuning.pitch}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </>
              ) : (
                <p className="setting-note">
                  Speech is disabled. All narration and character dialogue will
                  display as text only.
                </p>
              )}
            </div>
          ) : null}

          {tab === "scene" ? (
            <div className="settings-stack">
              <div className="setting-toggles">
                <label className="check-row">
                  <input
                    checked={settings.show3dScene}
                    onChange={(e) =>
                      onChange({ ...settings, show3dScene: e.target.checked })
                    }
                    type="checkbox"
                  />
                  <span>
                    <strong>Render Interactive 3D Scene</strong> — Display the
                    Three.js WebGPU diorama above the Chronicle.
                  </span>
                </label>

                <label className="check-row">
                  <input
                    checked={settings.animationsEnabled}
                    disabled={!settings.show3dScene}
                    onChange={(e) =>
                      onChange({
                        ...settings,
                        animationsEnabled: e.target.checked,
                      })
                    }
                    type="checkbox"
                  />
                  <span>
                    <strong>Character & Environment Animations</strong> —
                    Animate the Hermit, Spirit Wisp, swaying birches, fireflies,
                    potion orbs, and torch flames.
                  </span>
                </label>

                <label className="check-row">
                  <input
                    checked={settings.showToolChips}
                    onChange={(e) =>
                      onChange({ ...settings, showToolChips: e.target.checked })
                    }
                    type="checkbox"
                  />
                  <span>
                    <strong>Show Deterministic Tool Chips</strong> — Display
                    collapsible world-engine tool results (`look`, `move`,
                    `take`) in the Chronicle.
                  </span>
                </label>
              </div>

              <div className="setting-group">
                <div className="setting-label">3D Graphics Backend</div>
                <div className="segmented">
                  <button
                    className={`seg-btn ${settings.rendererPreference === "auto" ? "active" : ""}`}
                    onClick={() => setRendererPreference("auto")}
                    type="button"
                  >
                    Auto (WebGPU -&gt; WebGL2)
                  </button>
                  <button
                    className={`seg-btn ${settings.rendererPreference === "webgl2" ? "active" : ""}`}
                    onClick={() => setRendererPreference("webgl2")}
                    type="button"
                  >
                    Force WebGL2
                  </button>
                </div>
                <p className="setting-note">
                  Changing the graphics backend re-initializes the Three.js
                  renderer cleanly in place.
                </p>
              </div>
            </div>
          ) : null}

          {tab === "models" ? (
            <div className="settings-stack">
              <p className="setting-note">
                Model providers and tiers are configured server-side in{" "}
                <code>.env</code> (see <code>.env.example</code>). Restart the
                dev server after editing <code>.env</code>.
              </p>
              {config ? (
                <dl className="model-list">
                  <div>
                    <dt>Default Provider</dt>
                    <dd>
                      <span className="provider-tag">
                        {config.models.defaultProvider}
                      </span>
                    </dd>
                  </div>
                  <div>
                    <dt>Ollama Host</dt>
                    <dd>
                      <code>{config.models.ollamaHost}</code>
                    </dd>
                  </div>
                  <div>
                    <dt>System 1 Decider</dt>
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
                    <dt>Character (Hermit)</dt>
                    <dd>
                      <code>{config.models.roles.character.modelId}</code>
                      <span className="provider-tag">
                        {config.models.roles.character.provider}
                      </span>
                    </dd>
                  </div>
                  <div>
                    <dt>Ollama Speech Model</dt>
                    <dd>
                      <code>{config.speech.model}</code>
                      <span className="provider-tag">
                        {config.speech.enabled ? "enabled" : "disabled"}
                      </span>
                    </dd>
                  </div>
                </dl>
              ) : (
                <p className="muted">Waiting for /eve/v1/adventure/config...</p>
              )}
            </div>
          ) : null}
        </div>

        <footer className="modal-footer">
          <button
            className="ghost-btn"
            onClick={() => onChange(DEFAULT_SETTINGS)}
            type="button"
          >
            Reset to Defaults
          </button>
          <button className="primary-btn" onClick={onClose} type="button">
            Done
          </button>
        </footer>
      </div>
    </div>
  );
}
