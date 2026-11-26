import type {
  Experimental_DecisionModelV4,
  Experimental_DecisionModelV4Answer,
  Experimental_DecisionModelV4CallOptions,
  Experimental_DecisionModelV4Input,
  Experimental_DecisionModelV4Result,
  Experimental_DecisionModelV4State,
  LanguageModelV4,
} from "@ai-sdk/provider";
import { generateText, Output } from "ai";
import { z } from "zod";

function serializeInput(
  input: Experimental_DecisionModelV4Input | null | undefined,
): string {
  if (input === null || input === undefined) return "";
  if (typeof input === "string") return input;
  return JSON.stringify(input);
}

function serializeState(state: Experimental_DecisionModelV4State): string {
  return state
    .map((part) => {
      if (part.type === "text") return part.text;
      if (part.type === "json") return JSON.stringify(part.value);
      return `[attachment: ${part.mediaType}]`;
    })
    .filter((chunk) => chunk.length > 0)
    .join("\n\n");
}

interface OllamaSystemOneAnswer {
  type: "choice" | "score" | "noul" | "refusal";
  choice?: string;
  score?: number;
  probabilities?: Record<string, number>;
  confidence?: number;
}

interface OllamaSystemOneResponse {
  model?: string;
  answers?: Record<string, OllamaSystemOneAnswer>;
  usage?: {
    input_tokens?: number;
    output_tokens?: number;
  };
  error?: string;
}

/**
 * Wraps Ollama's native System 1 decision endpoint (`POST /v1/systemone`),
 * supporting local decision models such as `nimble:latest` and `pplx-decider:27b`
 * as a first-class AI SDK v4 DecisionModel for eve's `auto()`, `decide()`, and `approval`.
 */
export function createOllamaSystemOneModel(config: {
  host: string;
  modelId: string;
  apiKey?: string;
}): Experimental_DecisionModelV4 {
  const endpoint = `${config.host.replace(/\/+$/, "")}/v1/systemone`;

  return {
    specificationVersion: "v4",
    provider: "ollama.systemone",
    modelId: config.modelId,
    supportedQuestionTypes: ["choice", "score", "boolean"],

    async doDecide(
      options: Experimental_DecisionModelV4CallOptions,
    ): Promise<Experimental_DecisionModelV4Result> {
      const booleanQuestionIds = new Set<string>();
      const wireQuestions: Record<string, Record<string, unknown>> = {};

      for (const [id, question] of Object.entries(options.questions)) {
        if (question.type === "choice") {
          const criteria: Record<string, string> = {};
          for (const [key, value] of Object.entries(question.criteria)) {
            criteria[key] = serializeInput(value) || key;
          }
          wireQuestions[id] = {
            type: "choice",
            ...(question.instructions
              ? { instructions: serializeInput(question.instructions) }
              : {}),
            criteria,
          };
        } else if (question.type === "boolean") {
          // Ollama /v1/systemone accepts choice | noul | score; encode boolean cleanly as choice.
          booleanQuestionIds.add(id);
          wireQuestions[id] = {
            type: "choice",
            instructions:
              serializeInput(question.instructions) || "Answer true or false.",
            criteria: {
              true: serializeInput(question.criteria?.true) || "Yes / true",
              false: serializeInput(question.criteria?.false) || "No / false",
            },
          };
        } else if (question.type === "score") {
          wireQuestions[id] = {
            type: "score",
            ...(question.instructions
              ? { instructions: serializeInput(question.instructions) }
              : {}),
            criteria: question.criteria.map(
              (entry, idx) => serializeInput(entry) || String(idx),
            ),
          };
        } else {
          throw new Error(
            `Unsupported System 1 question type "${question.type}" for Ollama.`,
          );
        }
      }

      const headers: Record<string, string> = {
        "content-type": "application/json",
        ...options.headers,
      };
      if (config.apiKey) {
        headers.authorization = `Bearer ${config.apiKey}`;
      }

      const response = await fetch(endpoint, {
        method: "POST",
        headers,
        body: JSON.stringify({
          model: config.modelId,
          state: serializeState(options.state),
          questions: wireQuestions,
        }),
        signal: options.abortSignal,
      });

      const payload = (await response.json()) as OllamaSystemOneResponse;
      if (!response.ok || payload.error || !payload.answers) {
        const message =
          payload.error ??
          `Ollama /v1/systemone failed with HTTP ${response.status}`;
        throw new Error(message);
      }

      const answers: Record<string, Experimental_DecisionModelV4Answer> = {};
      for (const [id, question] of Object.entries(options.questions)) {
        const raw = payload.answers[id];
        if (!raw || raw.type === "refusal") {
          answers[id] = { type: "refusal" };
          continue;
        }

        if (booleanQuestionIds.has(id)) {
          const probTrue =
            raw.probabilities?.true ?? (raw.choice === "true" ? 1 : 0);
          answers[id] = {
            type: "boolean",
            probability: Math.max(0, Math.min(1, probTrue)),
          };
          continue;
        }

        if (question.type === "choice") {
          const choice = raw.choice ?? Object.keys(question.criteria)[0];
          answers[id] = {
            type: "choice",
            choice,
            ...(raw.probabilities ? { probabilities: raw.probabilities } : {}),
          };
        } else if (question.type === "score") {
          answers[id] = {
            type: "score",
            score: raw.score ?? 0,
            ...(raw.probabilities ? { probabilities: raw.probabilities } : {}),
          };
        }
      }

      return {
        answers,
        usage: {
          inputTokens: payload.usage?.input_tokens,
          outputTokens: payload.usage?.output_tokens,
        },
        warnings: [],
        response: {
          timestamp: new Date(),
          modelId: payload.model ?? config.modelId,
          body: payload,
        },
      };
    },
  };
}

/**
 * Adapts a fast remote language model (such as `gemini-3.5-flash-lite`) to the
 * AI SDK v4 DecisionModel contract so `auto()`, `decide()`, and `approval` work
 * identically when `MODEL_PROVIDER=gemini`.
 */
export function createLanguageModelDecider(config: {
  model: LanguageModelV4;
  provider: string;
  modelId: string;
}): Experimental_DecisionModelV4 {
  return {
    specificationVersion: "v4",
    provider: `${config.provider}.systemone`,
    modelId: config.modelId,
    supportedQuestionTypes: ["choice", "score", "boolean"],

    async doDecide(
      options: Experimental_DecisionModelV4CallOptions,
    ): Promise<Experimental_DecisionModelV4Result> {
      const schemaShape: Record<string, z.ZodTypeAny> = {};
      const questionLines: string[] = [];

      for (const [id, question] of Object.entries(options.questions)) {
        const instructions = serializeInput(question.instructions);
        if (question.type === "choice") {
          const keys = Object.keys(question.criteria) as [string, ...string[]];
          schemaShape[id] = z.enum(keys);
          const criteriaDesc = Object.entries(question.criteria)
            .map(
              ([key, desc]) => `  - "${key}": ${serializeInput(desc) || key}`,
            )
            .join("\n");
          questionLines.push(
            `- ${id} (choice): ${instructions}\n${criteriaDesc}`,
          );
        } else if (question.type === "boolean") {
          schemaShape[id] = z.number().min(0).max(1);
          const trueDesc = serializeInput(question.criteria?.true) || "true";
          const falseDesc = serializeInput(question.criteria?.false) || "false";
          questionLines.push(
            `- ${id} (boolean probability 0..1): ${instructions} (true=${trueDesc}; false=${falseDesc})`,
          );
        } else if (question.type === "score") {
          const maxScore = Math.max(0, question.criteria.length - 1);
          schemaShape[id] = z.number().min(0).max(maxScore);
          const levels = question.criteria
            .map((entry, idx) => `  - ${idx}: ${serializeInput(entry) || idx}`)
            .join("\n");
          questionLines.push(
            `- ${id} (score 0..${maxScore}): ${instructions}\n${levels}`,
          );
        }
      }

      const outputSchema = z.object(schemaShape);
      const { output, usage } = await generateText({
        model: config.model,
        output: Output.object({ schema: outputSchema }),
        system:
          "You are a fast System 1 classifier. Evaluate the provided context strictly against each question and return only the structured classification.",
        prompt: `Context:\n${serializeState(options.state)}\n\nQuestions:\n${questionLines.join("\n")}`,
        abortSignal: options.abortSignal,
        temperature: 0,
      });

      const record = output as Record<string, unknown>;
      const answers: Record<string, Experimental_DecisionModelV4Answer> = {};
      for (const [id, question] of Object.entries(options.questions)) {
        const value = record[id];
        if (question.type === "choice") {
          const fallback = Object.keys(question.criteria)[0];
          const choice =
            typeof value === "string" && value in question.criteria
              ? value
              : fallback;
          answers[id] = { type: "choice", choice };
        } else if (question.type === "boolean") {
          const probability =
            typeof value === "number" ? Math.max(0, Math.min(1, value)) : 0.5;
          answers[id] = { type: "boolean", probability };
        } else if (question.type === "score") {
          const maxScore = Math.max(0, question.criteria.length - 1);
          const score =
            typeof value === "number"
              ? Math.max(0, Math.min(maxScore, value))
              : 0;
          answers[id] = { type: "score", score };
        }
      }

      return {
        answers,
        usage: {
          inputTokens: usage.inputTokens,
          outputTokens: usage.outputTokens,
        },
        warnings: [],
        response: {
          timestamp: new Date(),
          modelId: config.modelId,
        },
      };
    },
  };
}
