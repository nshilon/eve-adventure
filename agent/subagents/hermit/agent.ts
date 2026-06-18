import { defineAgent } from "eve";
import { z } from "zod";

export default defineAgent({
  // The parent reads this to decide when to delegate.
  description:
    "The hermit who lingers in the mossy clearing. Delegate to him when the player speaks to, asks, or questions the hermit.",
  // A smaller model is fine for a single character, and there will be many calls.
  model: "anthropic/claude-sonnet-4.6",
  // Structured return: the line to speak, plus an optional intent to act on.
  outputSchema: z.object({
    line: z
      .string()
      .describe(
        "What the hermit says, in his own voice, one or two sentences."
      ),
    offers: z
      .object({ item: z.string() })
      .nullable()
      .describe("An item the hermit intends to hand over, by id, or null."),
    hint: z.string().nullable().describe("An optional cryptic hint, or null."),
  }),
});
