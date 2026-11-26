import { afterEach, describe, expect, test } from "bun:test";
import {
  getContextWindowTokens,
  getModelConfigSummary,
  getRoleModelId,
  getRoleProvider,
} from "../agent/lib/models.js";
import { prepareSpeechText } from "../agent/lib/speech.js";
import {
  getCharacterVoiceProfiles,
  resolveCharacterVoice,
} from "../agent/lib/voices.js";
import { world } from "../agent/lib/world/definition.js";
import {
  initialState,
  inventory,
  look,
  move,
  npcGive,
  take,
  unlock,
  use,
} from "../agent/lib/world/engine.js";
import { STRINGS } from "../web/i18n.js";
import { DEFAULT_SETTINGS } from "../web/settings.js";

const ENV_KEYS = [
  "MODEL_PROVIDER",
  "SYSTEM1_PROVIDER",
  "FAST_PROVIDER",
  "CHAT_PROVIDER",
  "CHARACTER_PROVIDER",
  "OLLAMA_HOST",
  "OLLAMA_CONTEXT_LENGTH",
  "OLLAMA_SYSTEM1_MODEL",
  "OLLAMA_FAST_MODEL",
  "OLLAMA_CHAT_MODEL",
  "OLLAMA_CHARACTER_MODEL",
  "GEMINI_CONTEXT_LENGTH",
  "GEMINI_SYSTEM1_MODEL",
  "GEMINI_FAST_MODEL",
  "GEMINI_CHAT_MODEL",
  "GEMINI_CHARACTER_MODEL",
  "VOICE_NARRATOR",
  "VOICE_HERMIT",
] as const;

const savedEnv = new Map<string, string | undefined>();
for (const key of ENV_KEYS) {
  savedEnv.set(key, process.env[key]);
}

afterEach(() => {
  for (const key of ENV_KEYS) {
    const original = savedEnv.get(key);
    if (original === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = original;
    }
  }
});

describe("world engine", () => {
  test("completes the full clearing -> hermit key -> cottage -> cellar loop", () => {
    let state = initialState(world);

    const startLook = look(world, state);
    expect(startLook.ok).toBe(true);
    expect(startLook.facts).toContain("A Mossy Clearing");
    expect(startLook.facts).toContain("the hermit");

    // Hermit hands over the rusty key
    const given = npcGive(world, state, "hermit", "rusty_key");
    expect(given.ok).toBe(true);
    state = given.state;

    // Hermit cannot give the same key twice
    const givenAgain = npcGive(world, state, "hermit", "rusty_key");
    expect(givenAgain.ok).toBe(false);

    // Move east to cottage
    const movedEast = move(world, state, "east");
    expect(movedEast.ok).toBe(true);
    state = movedEast.state;

    // Trapdoor blocks going down until unlocked
    const blockedDown = move(world, state, "down");
    expect(blockedDown.ok).toBe(false);
    expect(blockedDown.facts).toContain("locked");

    // Take and drink the potion
    const tookPotion = take(world, state, "potion");
    expect(tookPotion.ok).toBe(true);
    state = tookPotion.state;

    const drank = use(world, state, "potion");
    expect(drank.ok).toBe(true);
    expect(drank.state.flags.potion_drunk).toBe(true);
    state = drank.state;

    // Unlock trapdoor and descend to cellar
    const unlocked = unlock(world, state, "trapdoor");
    expect(unlocked.ok).toBe(true);
    state = unlocked.state;

    const movedDown = move(world, state, "down");
    expect(movedDown.ok).toBe(true);
    state = movedDown.state;

    const tookHoard = take(world, state, "hoard");
    expect(tookHoard.ok).toBe(true);
    state = tookHoard.state;

    const inv = inventory(world, state);
    expect(inv.facts).toContain("small hoard of coins");
  });
});

describe("model provider & System 1 configuration", () => {
  test("resolves local ollama defaults and custom overrides", () => {
    process.env.MODEL_PROVIDER = "ollama";
    delete process.env.SYSTEM1_PROVIDER;
    delete process.env.CHAT_PROVIDER;
    delete process.env.OLLAMA_SYSTEM1_MODEL;
    delete process.env.OLLAMA_CHAT_MODEL;

    expect(getRoleProvider("system1")).toBe("ollama");
    expect(getRoleModelId("system1")).toBe("nimble:latest");
    expect(getRoleModelId("fast")).toBe("gemma4:e4b-mlx");
    expect(getRoleModelId("chat")).toBe("gemma4:12b-mlx");
    expect(getContextWindowTokens("chat")).toBe(64_000);
  });

  test("resolves remote gemini defaults", () => {
    process.env.MODEL_PROVIDER = "gemini";
    delete process.env.SYSTEM1_PROVIDER;
    delete process.env.CHAT_PROVIDER;
    delete process.env.GEMINI_SYSTEM1_MODEL;
    delete process.env.GEMINI_CHAT_MODEL;

    const summary = getModelConfigSummary();
    expect(summary.defaultProvider).toBe("gemini");
    expect(summary.roles.system1.provider).toBe("gemini");
    expect(summary.roles.system1.modelId).toBe("gemini-3.5-flash-lite");
    expect(summary.roles.chat.modelId).toBe("gemini-3.8-flash");
    expect(summary.roles.chat.contextWindowTokens).toBe(1_000_000);
  });

  test("supports hybrid local System 1 + remote Gemini chat via per-role env", () => {
    process.env.MODEL_PROVIDER = "ollama";
    process.env.SYSTEM1_PROVIDER = "ollama";
    process.env.CHAT_PROVIDER = "gemini";
    process.env.OLLAMA_SYSTEM1_MODEL = "pplx-decider:27b";
    process.env.GEMINI_CHAT_MODEL = "gemini-3.8-flash";

    expect(getRoleProvider("system1")).toBe("ollama");
    expect(getRoleModelId("system1")).toBe("pplx-decider:27b");
    expect(getRoleProvider("chat")).toBe("gemini");
    expect(getRoleModelId("chat")).toBe("gemini-3.8-flash");
  });
});

describe("character voices & speech preparation", () => {
  test("assigns personalized default voices and honors env overrides", () => {
    delete process.env.VOICE_NARRATOR;
    delete process.env.VOICE_HERMIT;

    expect(resolveCharacterVoice("narrator")).toBe("Master Aldric");
    expect(resolveCharacterVoice("hermit")).toBe("Old Mortlake");

    process.env.VOICE_HERMIT = "Vyrmathrax the Ancient";
    expect(resolveCharacterVoice("hermit")).toBe("Vyrmathrax the Ancient");

    const profiles = getCharacterVoiceProfiles();
    expect(profiles.map((p) => p.id)).toEqual(["narrator", "hermit"]);
  });

  test("cleans markdown formatting for natural TTS delivery", () => {
    const cleaned = prepareSpeechText(
      "### **The Clearing**\n*Birch trees* lean over `damp stones`. [Map](https://example.com)",
    );
    expect(cleaned).toBe("The Clearing Birch trees lean over damp stones. Map");
  });
});

describe("localization & settings", () => {
  test("provides complete English (LTR) and Hebrew (RTL) translations", () => {
    expect(STRINGS.en.dir).toBe("ltr");
    expect(STRINGS.he.dir).toBe("rtl");
    expect(STRINGS.he.rooms.clearing.name).toBe("קרחת יער טחובה");
    expect(STRINGS.he.rooms.cottage.name).toBe("הבקתה הנטושה");
    expect(STRINGS.he.rooms.cellar.name).toBe("המרתף");
    expect(Object.keys(STRINGS.he.interactives).sort()).toEqual(
      Object.keys(STRINGS.en.interactives).sort(),
    );
    expect(DEFAULT_SETTINGS.language).toBe("en");
    expect(DEFAULT_SETTINGS.speechEngine).toBe("ollama");
    expect(DEFAULT_SETTINGS.animationsEnabled).toBe(true);
  });
});
