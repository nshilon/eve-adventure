import { defineAgent } from "eve";
import { auto } from "eve/models";
import {
  getContextWindowTokens,
  getLanguageModel,
  getModelSelection,
  getSystemOneModel,
} from "./lib/models.js";

const fastSelection = getModelSelection("fast");
const chatSelection = getModelSelection("chat");

export default defineAgent({
  // System 1 decision model routes each turn:
  // - Quick mechanical actions -> fast low-latency model (no reasoning overhead)
  // - Expressive narration, NPC delegation, and puzzles -> rich chat model
  model: auto({
    model: getSystemOneModel(),
    fallback: chatSelection,
    options: {
      fast_action: {
        ...fastSelection,
        reasoning: "none",
        description:
          "Simple, direct world commands: looking around, checking inventory, moving north/south/east/west/up/down, taking an item, or unlocking a door.",
      },
      story_chat: {
        ...chatSelection,
        description:
          "Talking to NPCs like the hermit, asking lore or riddle questions, creative problem-solving, multi-step plans, or rich narrative roleplay.",
      },
    },
  }),
  // Compact older adventure turns with the fast model to keep context crisp and cheap.
  compaction: {
    model: getLanguageModel("fast"),
    modelContextWindowTokens: getContextWindowTokens("fast"),
  },
});
