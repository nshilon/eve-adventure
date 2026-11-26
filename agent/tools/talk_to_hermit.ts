import { decide } from "eve/ai";
import { defineWorkflowTool } from "eve/tools";
import { z } from "zod";
import { getSystemOneModel } from "../lib/models.js";
import { resolveCharacterVoice } from "../lib/voices.js";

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

async function resolveHermitVoiceStep() {
  "use step";
  return resolveCharacterVoice("hermit");
}

async function assessPlayerSpeech(message: string, abortSignal: AbortSignal) {
  "use step";
  try {
    const decision = await decide({
      model: getSystemOneModel(),
      signal: abortSignal,
      state: { playerMessage: message },
      questions: {
        asksAboutSecret: {
          type: "boolean",
          instructions:
            "Did the player ask plainly about the cottage, the cellar, the trapdoor, or a key (in English or Hebrew, e.g. בקתה, מרתף, דלת סתרים, מפתח)?",
          criteria: {
            true: "Player explicitly asks about the cottage, cellar, trapdoor, or key",
            false:
              "Player is greeting, chatting, or asking about unrelated topics",
          },
        },
        tone: {
          type: "choice",
          instructions: "Classify the player's tone toward the hermit.",
          criteria: {
            polite: "Friendly, courteous, or respectful",
            curious: "Inquisitive, direct, or investigative",
            demanding: "Impatient, pushy, or confrontational",
          },
        },
      },
    });
    return {
      asksAboutSecret: decision.answers.asksAboutSecret.probability >= 0.5,
      tone: decision.answers.tone.choice,
    };
  } catch {
    return null;
  }
}

export default defineWorkflowTool({
  description:
    "Speak to the hermit when look reports he is present. Pass along exactly what the player said. Returns his spoken line, any item he offers, and an optional hint.",
  inputSchema: z.object({
    message: z
      .string()
      .min(1)
      .describe("Exactly what the player said or asked the hermit."),
    language: z
      .enum(["en", "he"])
      .optional()
      .describe(
        "Optional reply language: 'en' for English or 'he' for Hebrew.",
      ),
  }),
  async execute({ message, language }, ctx) {
    "use workflow";
    // Quick System 1 pre-classification (runs in a durable step) to guide character consistency.
    const assessment = await assessPlayerSpeech(message, ctx.abortSignal);
    const langInstruction =
      language === "he"
        ? "\n[Respond in natural, weathered Hebrew (עברית) for `line` and `hint`. Keep `offers.item` as 'rusty_key'.]"
        : "";
    const promptForHermit = assessment
      ? `Player says: "${message}"\n\n[Quick instinct — tone: ${assessment.tone}; asked about cottage/cellar/trapdoor/key: ${assessment.asksAboutSecret ? "yes" : "no"}]${langInstruction}`
      : `${message}${langInstruction}`;

    const response = await ctx.agent("hermit").send(promptForHermit, {
      outputSchema: hermitReplySchema,
      signal: ctx.abortSignal,
    });
    const result = await response.result();
    if (result.status === "failed") {
      throw new Error(`The hermit did not answer: ${result.error.message}`);
    }
    const voice = await resolveHermitVoiceStep();
    if (result.data) {
      return {
        speaker: "hermit" as const,
        speakerName: "The Hermit",
        voice,
        ...result.data,
      };
    }
    return {
      speaker: "hermit" as const,
      speakerName: "The Hermit",
      voice,
      line:
        result.reply?.trim() ||
        "The hermit mutters under his breath and looks away.",
      offers: null,
      hint: null,
    };
  },
});
