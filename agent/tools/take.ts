import { defineTool } from "eve/tools";
import { z } from "zod";
import { world } from "../lib/world/definition.js";
import { resolveItemId, take } from "../lib/world/engine.js";
import { applyState, getState } from "../lib/world/store.js";

export default defineTool({
  description:
    "Pick up an item present in the current room. The world decides whether it can be taken. Narrate only the result.",
  inputSchema: z.object({
    item: z
      .string()
      .describe(
        "The item name or id to pick up, for example 'unlabeled potion' or 'rusty_key'.",
      ),
  }),
  async execute({ item }) {
    const itemId = resolveItemId(world, item) ?? item;
    const result = take(world, getState(), itemId);
    if (result.ok) applyState(result.state);
    return { ok: result.ok, facts: result.facts, state: result.state };
  },
});
