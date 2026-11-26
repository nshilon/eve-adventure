import { defineTool } from "eve/tools";
import { z } from "zod";
import { world } from "../lib/world/definition.js";
import { unlock } from "../lib/world/engine.js";
import { applyState, getState } from "../lib/world/store.js";

export default defineTool({
  description:
    "Unlock a door or trapdoor. The world requires the player to be carrying the right key. Narrate only the result.",
  inputSchema: z.object({
    door: z.string().describe("The door id to unlock, for example trapdoor."),
  }),
  async execute({ door }) {
    const result = unlock(world, getState(), door);
    if (result.ok) applyState(result.state);
    return { ok: result.ok, facts: result.facts, state: result.state };
  },
});
