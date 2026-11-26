import { useEffect, useState } from "react";
import { type AppLanguage, STRINGS } from "./i18n.js";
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
  const t = STRINGS[settings.language];

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const setLanguage = (language: AppLanguage) => {
    // When switching to Hebrew while on Ollama Phonon (English checkpoint), keep user's choice
    // or clear explicit English browser voice override so he-IL auto-selects cleanly.
    onChange({
      ...settings,
      language,
      browserVoices: {
        narrator: { ...settings.browserVoices.narrator, voiceName: "" },
        hermit: { ...settings.browserVoices.hermit, voiceName: "" },
      },
    });
  };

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

  // Sort matching-language browser voices first for convenience
  const sortedBrowserVoices = [...browserVoices].sort((a, b) => {
    const aMatch =
      settings.language === "he"
        ? /^(he|iw)/i.test(a.lang)
        : /^en/i.test(a.lang);
    const bMatch =
      settings.language === "he"
        ? /^(he|iw)/i.test(b.lang)
        : /^en/i.test(b.lang);
    if (aMatch !== bMatch) return aMatch ? -1 : 1;
    return a.name.localeCompare(b.name);
  });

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
            <h2 id="settings-title">{t.settingsTitle}</h2>
            <p className="subtitle">{t.settingsSubtitle}</p>
          </div>
          <button className="ghost-btn" onClick={onClose} type="button">
            {t.close}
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
            {t.tabSpeech}
          </button>
          <button
            aria-selected={tab === "scene"}
            className={`tab-btn ${tab === "scene" ? "active" : ""}`}
            onClick={() => setTab("scene")}
            role="tab"
            type="button"
          >
            {t.tabScene}
          </button>
          <button
            aria-selected={tab === "models"}
            className={`tab-btn ${tab === "models" ? "active" : ""}`}
            onClick={() => setTab("models")}
            role="tab"
            type="button"
          >
            {t.tabModels}
          </button>
        </div>

        <div className="modal-body">
          {tab === "speech" ? (
            <div className="settings-stack">
              <div className="setting-group">
                <div className="setting-label">{t.languageLabel}</div>
                <div className="segmented">
                  <button
                    className={`seg-btn ${settings.language === "en" ? "active" : ""}`}
                    onClick={() => setLanguage("en")}
                    type="button"
                  >
                    English (LTR)
                  </button>
                  <button
                    className={`seg-btn ${settings.language === "he" ? "active" : ""}`}
                    onClick={() => setLanguage("he")}
                    type="button"
                  >
                    עברית (RTL)
                  </button>
                </div>
                <p className="setting-note">{t.languageNote}</p>
              </div>

              <div className="setting-group">
                <div className="setting-label">{t.speechEngineLabel}</div>
                <div className="segmented">
                  <button
                    className={`seg-btn ${settings.speechEngine === "ollama" ? "active" : ""}`}
                    onClick={() => setSpeechEngine("ollama")}
                    type="button"
                  >
                    {t.ollamaPhonon}
                  </button>
                  <button
                    className={`seg-btn ${settings.speechEngine === "browser" ? "active" : ""}`}
                    disabled={!browserSpeechSupported}
                    onClick={() => setSpeechEngine("browser")}
                    type="button"
                  >
                    {t.webSpeechApi}
                  </button>
                  <button
                    className={`seg-btn ${settings.speechEngine === "off" ? "active" : ""}`}
                    onClick={() => setSpeechEngine("off")}
                    type="button"
                  >
                    {t.disabled}
                  </button>
                </div>
                {settings.language === "he" &&
                settings.speechEngine === "ollama" &&
                browserSpeechSupported ? (
                  <div className="hebrew-tip-row">
                    <p className="setting-note warn">{t.hebrewPhononHint}</p>
                    <button
                      className="ghost-btn"
                      onClick={() => setSpeechEngine("browser")}
                      type="button"
                    >
                      {t.webSpeechApi}
                    </button>
                  </div>
                ) : null}
                {!serverOllamaAllowed && settings.speechEngine === "ollama" ? (
                  <p className="setting-note warn">
                    {t.serverSpeechDisabledNote}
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
                        <strong>{t.autoSpeakSettingTitle}</strong> —{" "}
                        {t.autoSpeakSettingDesc}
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
                          <strong>{t.fallbackSettingTitle}</strong> —{" "}
                          {t.fallbackSettingDesc}
                        </span>
                      </label>
                    ) : null}
                  </div>

                  {settings.speechEngine === "ollama" ? (
                    <div className="voice-grid">
                      <div className="voice-card">
                        <div className="voice-card-head">
                          <strong>{t.dungeonMaster}</strong>
                          <button
                            className="ghost-btn"
                            onClick={() =>
                              onTestVoice({
                                id: "settings-test-dm",
                                speaker: "narrator",
                                speakerName: t.dungeonMaster,
                                text: t.dmSampleLine,
                              })
                            }
                            type="button"
                          >
                            {t.testVoice}
                          </button>
                        </div>
                        <select
                          aria-label={t.dungeonMaster}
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
                          <strong>{t.hermit}</strong>
                          <button
                            className="ghost-btn"
                            onClick={() =>
                              onTestVoice({
                                id: "settings-test-hermit",
                                speaker: "hermit",
                                speakerName: t.hermit,
                                text: t.hermitSampleLine,
                              })
                            }
                            type="button"
                          >
                            {t.testVoice}
                          </button>
                        </div>
                        <select
                          aria-label={t.hermit}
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
                                {isNarrator ? t.dungeonMaster : t.hermit}
                              </strong>
                              <button
                                className="ghost-btn"
                                onClick={() =>
                                  onTestVoice({
                                    id: `settings-browser-${speaker}`,
                                    speaker,
                                    speakerName: isNarrator
                                      ? t.dungeonMaster
                                      : t.hermit,
                                    text: isNarrator
                                      ? t.dmSampleLine
                                      : t.hermitSampleLine,
                                  })
                                }
                                type="button"
                              >
                                {t.testVoice}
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
                              <option value="">{t.autoBrowserVoice}</option>
                              {sortedBrowserVoices.map((v) => (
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
                                {t.rateLabel} ({tuning.rate.toFixed(2)}x)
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
                                {t.pitchLabel} ({tuning.pitch.toFixed(2)})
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
                <p className="setting-note">{t.speechDisabledBody}</p>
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
                    <strong>{t.render3dTitle}</strong> — {t.render3dDesc}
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
                    <strong>{t.animationsTitle}</strong> — {t.animationsDesc}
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
                    <strong>{t.toolChipsTitle}</strong> — {t.toolChipsDesc}
                  </span>
                </label>
              </div>

              <div className="setting-group">
                <div className="setting-label">{t.graphicsBackendLabel}</div>
                <div className="segmented">
                  <button
                    className={`seg-btn ${settings.rendererPreference === "auto" ? "active" : ""}`}
                    onClick={() => setRendererPreference("auto")}
                    type="button"
                  >
                    {t.backendAuto}
                  </button>
                  <button
                    className={`seg-btn ${settings.rendererPreference === "webgl2" ? "active" : ""}`}
                    onClick={() => setRendererPreference("webgl2")}
                    type="button"
                  >
                    {t.backendWebGL2}
                  </button>
                </div>
                <p className="setting-note">{t.backendNote}</p>
              </div>
            </div>
          ) : null}

          {tab === "models" ? (
            <div className="settings-stack">
              <p className="setting-note">{t.modelsEnvNote}</p>
              {config ? (
                <dl className="model-list">
                  <div>
                    <dt>{t.defaultProviderLabel}</dt>
                    <dd>
                      <span className="provider-tag">
                        {config.models.defaultProvider}
                      </span>
                    </dd>
                  </div>
                  <div>
                    <dt>{t.ollamaHostLabel}</dt>
                    <dd>
                      <code>{config.models.ollamaHost}</code>
                    </dd>
                  </div>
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
                  <div>
                    <dt>{t.speechModelLabel}</dt>
                    <dd>
                      <code>{config.speech.model}</code>
                      <span className="provider-tag">
                        {config.speech.enabled ? t.enabled : t.disabled}
                      </span>
                    </dd>
                  </div>
                </dl>
              ) : (
                <p className="muted">{t.connectingConfig}</p>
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
            {t.resetDefaults}
          </button>
          <button className="primary-btn" onClick={onClose} type="button">
            {t.done}
          </button>
        </footer>
      </div>
    </div>
  );
}
