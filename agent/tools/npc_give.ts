import { defineTool } from "eve/tools";
import { z } from "zod";
import { world } from "../lib/world/definition.js";
import { npcGive } from "../lib/world/engine.js";
import { applyState, getState } from "../lib/world/store.js";

export default defineTool({
  description:
    "Hand an item from a present character to the player. The world decides whether the character may give it. Call this after a character offers an item; never deliver an item any other way.",
  inputSchema: z.object({
    npc: z.string().describe("The character's id, for example hermit."),
    item: z.string().describe("The item id the character offered."),
  }),
  async execute({ npc, item }) {
    const result = npcGive(world, getState(), npc, item);
    if (result.ok) applyState(result.state);
    return { ok: result.ok, facts: result.facts, state: result.state };
  },
});
