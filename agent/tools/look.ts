import { defineTool } from "eve/tools";
import { z } from "zod";
import { world } from "../lib/world/definition.js";
import { getState } from "../lib/world/store.js";
import { look } from "../lib/world/engine.js";

export default defineTool({
  description:
    "Look at the current room: its description, exits, the items present, and which characters are here. Read-only. Narrate only what this returns.",
  inputSchema: z.object({}),
  async execute() {
    const result = look(world, getState());
    return { ok: result.ok, facts: result.facts };
  },
});
