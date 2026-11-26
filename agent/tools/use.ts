import { decide } from "eve/ai";
import { defineTool } from "eve/tools";
import { z } from "zod";
import { getSystemOneModel } from "../lib/models.js";
import { world } from "../lib/world/definition.js";
import { resolveItemId, use } from "../lib/world/engine.js";
import { applyState, getState } from "../lib/world/store.js";

export default defineTool({
  description:
    "Use or consume an item the player is carrying. Narrate only what this returns.",
  inputSchema: z.object({ item: z.string() }),
  // Irreversible actions wait for a human. Potions always require approval;
  // other items are screened rapidly by the System 1 decision model.
  approval: {
    request: async ({ toolInput, abortSignal }) => {
      const rawItem = toolInput?.item ?? "";
      const itemId = resolveItemId(world, rawItem) ?? rawItem;
      if (itemId === "potion") return "user-approval";

      try {
        const decision = await decide({
          model: getSystemOneModel(),
          signal: abortSignal,
          state: { action: "use_item", item: rawItem, resolvedId: itemId },
          questions: {
            risk: {
              type: "choice",
              instructions:
                "Is using or consuming this item potentially irreversible or risky for the player?",
              criteria: {
                safe: "Ordinary, reversible, or harmless item use",
                risky:
                  "Consuming an unknown substance, triggering a trap, or irreversible action",
              },
            },
          },
        });
        return decision.answers.risk.choice === "risky"
          ? "user-approval"
          : "not-applicable";
      } catch {
        return "not-applicable";
      }
    },
    prompt: ({ input }) =>
      `Use the ${input.item}? Its effects may be irreversible.`,
  },
  async execute({ item }) {
    const itemId = resolveItemId(world, item) ?? item;
    const result = use(world, getState(), itemId);
    if (result.ok) applyState(result.state);
    return { ok: result.ok, facts: result.facts, state: result.state };
  },
});
