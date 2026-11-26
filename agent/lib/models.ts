import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import type { LanguageModelV4 } from "@ai-sdk/provider";
import type { DecisionModel } from "eve/ai";
import type { EveLanguageModel } from "eve/models";
import {
  createLanguageModelDecider,
  createOllamaSystemOneModel,
} from "./systemone.js";

export type ModelProvider = "ollama" | "gemini";
export type ModelRole = "system1" | "fast" | "chat" | "character";

const DEFAULTS = {
  ollama: {
    host: "http://localhost:11434",
    contextLength: 64_000,
    system1: "nimble:latest",
    fast: "gemma4:e4b-mlx",
    chat: "gemma4:12b-mlx",
    character: "gemma4:12b-mlx",
  },
  gemini: {
    contextLength: 1_000_000,
    system1: "gemini-3.5-flash-lite",
    fast: "gemini-3.5-flash-lite",
    chat: "gemini-3.8-flash",
    character: "gemini-3.8-flash",
  },
} as const;

function parseProvider(
  value: string | undefined,
  fallback: ModelProvider,
): ModelProvider {
  const normalized = value?.trim().toLowerCase();
  if (normalized === "ollama" || normalized === "gemini") {
    return normalized;
  }
  return fallback;
}

function parsePositiveInt(value: string | undefined, fallback: number): number {
  const parsed = Number.parseInt(value ?? "", 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

export function getOllamaHost(): string {
  return (process.env.OLLAMA_HOST?.trim() || DEFAULTS.ollama.host).replace(
    /\/+$/,
    "",
  );
}

export function getRoleProvider(role: ModelRole): ModelProvider {
  const globalProvider = parseProvider(process.env.MODEL_PROVIDER, "ollama");
  const envKey = `${role.toUpperCase()}_PROVIDER`;
  return parseProvider(process.env[envKey], globalProvider);
}

export function getRoleModelId(
  role: ModelRole,
  provider = getRoleProvider(role),
): string {
  const envKey = `${provider.toUpperCase()}_${role.toUpperCase()}_MODEL`;
  const configured = process.env[envKey]?.trim();
  if (configured) return configured;
  return DEFAULTS[provider][role];
}

export function getContextWindowTokens(role: ModelRole): number {
  const provider = getRoleProvider(role);
  if (provider === "ollama") {
    return parsePositiveInt(
      process.env.OLLAMA_CONTEXT_LENGTH,
      DEFAULTS.ollama.contextLength,
    );
  }
  return parsePositiveInt(
    process.env.GEMINI_CONTEXT_LENGTH,
    DEFAULTS.gemini.contextLength,
  );
}

function createOllamaLanguageModel(modelId: string): LanguageModelV4 {
  const ollama = createOpenAICompatible({
    name: "ollama",
    baseURL: `${getOllamaHost()}/v1`,
    apiKey: process.env.OLLAMA_API_KEY?.trim() || "ollama",
    includeUsage: true,
  });
  return ollama.chatModel(modelId) as unknown as LanguageModelV4;
}

function createGeminiLanguageModel(modelId: string): LanguageModelV4 {
  const apiKey =
    process.env.GOOGLE_GENERATIVE_AI_API_KEY?.trim() ||
    process.env.GEMINI_API_KEY?.trim();
  const google = createGoogleGenerativeAI({ apiKey });
  return google(modelId) as unknown as LanguageModelV4;
}

export function getLanguageModel(
  role: Exclude<ModelRole, "system1">,
): EveLanguageModel {
  const provider = getRoleProvider(role);
  const modelId = getRoleModelId(role, provider);
  const model =
    provider === "gemini"
      ? createGeminiLanguageModel(modelId)
      : createOllamaLanguageModel(modelId);
  return model as unknown as EveLanguageModel;
}

export function getSystemOneModel(): DecisionModel {
  const provider = getRoleProvider("system1");
  const modelId = getRoleModelId("system1", provider);

  if (provider === "ollama") {
    return createOllamaSystemOneModel({
      host: getOllamaHost(),
      modelId,
      apiKey: process.env.OLLAMA_API_KEY?.trim(),
    }) as unknown as DecisionModel;
  }

  return createLanguageModelDecider({
    model: createGeminiLanguageModel(modelId),
    provider: "gemini",
    modelId,
  }) as unknown as DecisionModel;
}

export function getModelSelection(role: Exclude<ModelRole, "system1">) {
  return {
    model: getLanguageModel(role),
    modelContextWindowTokens: getContextWindowTokens(role),
  };
}

export interface ModelConfigSummary {
  defaultProvider: ModelProvider;
  ollamaHost: string;
  roles: Record<
    ModelRole,
    {
      provider: ModelProvider;
      modelId: string;
      contextWindowTokens: number;
    }
  >;
}

export function getModelConfigSummary(): ModelConfigSummary {
  const roles: ModelRole[] = ["system1", "fast", "chat", "character"];
  return {
    defaultProvider: parseProvider(process.env.MODEL_PROVIDER, "ollama"),
    ollamaHost: getOllamaHost(),
    roles: Object.fromEntries(
      roles.map((role) => {
        const provider = getRoleProvider(role);
        return [
          role,
          {
            provider,
            modelId: getRoleModelId(role, provider),
            contextWindowTokens: getContextWindowTokens(role),
          },
        ];
      }),
    ) as ModelConfigSummary["roles"],
  };
}
