import { defineWorkflowTool } from "eve/tools";
import { z } from "zod";

const hermitReplySchema = z.object({
  line: z
    .string()
    .describe("What the hermit says, in his own voice, one or two sentences."),
  offers: z
    .object({ item: z.string() })
    .nullable()
    .describe("An item the hermit intends to hand over, by id, or null."),
  hint: z.string().nullable().describe("An optional cryptic hint, or null."),
});

export type HermitReply = z.infer<typeof hermitReplySchema>;

export default defineWorkflowTool({
  description:
    "Speak to the hermit when look reports he is present. Pass along exactly what the player said. Returns his spoken line, any item he offers, and an optional hint.",
  inputSchema: z.object({
    message: z
      .string()
      .min(1)
      .describe("Exactly what the player said or asked the hermit."),
  }),
  async execute({ message }, ctx) {
    "use workflow";
    const response = await ctx.agent("hermit").send(message, {
      outputSchema: hermitReplySchema,
      signal: ctx.abortSignal,
    });
    const result = await response.result();
    if (result.status === "failed") {
      throw new Error(`The hermit did not answer: ${result.error.message}`);
    }
    if (result.data) {
      return result.data;
    }
    return {
      line:
        result.reply?.trim() ||
        "The hermit mutters under his breath and looks away.",
      offers: null,
      hint: null,
    };
  },
});
