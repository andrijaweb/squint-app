import { createAnthropic } from "@ai-sdk/anthropic";
import type { AiEffort, AiProvider } from "@squint/shared";
import type { LanguageModel } from "ai";
import { createMockModel } from "./mock-model";

/**
 * The AI model provider: the one planned interface besides storage (CLAUDE.md). It is the
 * AI SDK's own LanguageModel, so the evaluation code is identical for the real model and
 * the demo model; only this factory knows which one is used.
 */
export interface EvaluationModel {
  provider: AiProvider;
  /** Recorded in ai_runs; for Anthropic it comes from AI_MODEL, never from code. */
  modelId: string;
  effort: AiEffort;
  model: LanguageModel;
}

export interface EvaluationModelConfig {
  provider: AiProvider;
  modelId: string;
  effort: AiEffort;
  apiKey?: string;
}

export function createEvaluationModel(config: EvaluationModelConfig): EvaluationModel {
  if (config.provider === "mock") {
    return {
      provider: "mock",
      modelId: "mock-demo",
      effort: config.effort,
      model: createMockModel(),
    };
  }
  const anthropic = createAnthropic({ apiKey: config.apiKey });
  return {
    provider: "anthropic",
    modelId: config.modelId,
    effort: config.effort,
    model: anthropic(config.modelId),
  };
}
