import { defineTool } from "eve/tools";
import { z } from "zod";
import { world } from "../lib/world/definition.js";
import { getState } from "../lib/world/store.js";
import { inventory } from "../lib/world/engine.js";

export default defineTool({
  description:
    "List what the player is carrying. Read-only. Narrate only what this returns.",
  inputSchema: z.object({}),
  async execute() {
    const result = inventory(world, getState());
    return { ok: result.ok, facts: result.facts };
  },
});
