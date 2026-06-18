import { defineTool } from "eve/tools";
import { z } from "zod";
import { world } from "../lib/world/definition.js";
import { getState, applyState } from "../lib/world/store.js";
import { use, resolveItemId } from "../lib/world/engine.js";

export default defineTool({
  description:
    "Use or consume an item the player is carrying. Narrate only what this returns.",
  inputSchema: z.object({ item: z.string() }),
  // Irreversible actions wait for a human. In Slack this becomes buttons.
  needsApproval: ({ toolInput }) => {
    const itemId = resolveItemId(world, toolInput?.item ?? "") ?? toolInput?.item ?? "";
    return itemId === "potion";
  },
  async execute({ item }) {
    const itemId = resolveItemId(world, item) ?? item;
    const result = use(world, getState(), itemId);
    if (result.ok) applyState(result.state);
    return { ok: result.ok, facts: result.facts };
  },
});
