import { defineTool } from "eve/tools";
import { z } from "zod";
import { world } from "../lib/world/definition.js";
import { resolveItemId, use } from "../lib/world/engine.js";
import { applyState, getState } from "../lib/world/store.js";

export default defineTool({
  description:
    "Use or consume an item the player is carrying. Narrate only what this returns.",
  inputSchema: z.object({ item: z.string() }),
  // Irreversible actions wait for a human. In Slack and Web UI this becomes approval buttons.
  approval: {
    request: ({ toolInput }) => {
      const itemId =
        resolveItemId(world, toolInput?.item ?? "") ?? toolInput?.item ?? "";
      return itemId === "potion" ? "user-approval" : "not-applicable";
    },
    prompt: ({ input }) =>
      `Drink the ${input.item}? Its effects are unknown and irreversible.`,
  },
  async execute({ item }) {
    const itemId = resolveItemId(world, item) ?? item;
    const result = use(world, getState(), itemId);
    if (result.ok) applyState(result.state);
    return { ok: result.ok, facts: result.facts };
  },
});
