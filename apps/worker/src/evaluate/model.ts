import { createGoogle, type GoogleLanguageModelOptions } from "@ai-sdk/google";
import type { AiEffort, AiProvider } from "@squint/shared";
import type { generateText, LanguageModel } from "ai";
import { createMockModel } from "./mock-model";

type ProviderOptions = NonNullable<Parameters<typeof generateText>[0]["providerOptions"]>;

/**
 * The AI model provider: the one planned interface besides storage (CLAUDE.md). It is the
 * AI SDK's own LanguageModel plus the provider-specific options, so the evaluation code is
 * identical for the real model and the demo model; only this factory knows which one is used.
 */
export interface EvaluationModel {
  provider: AiProvider;
  /** Recorded in ai_runs; for Google it comes from AI_MODEL, never from code. */
  modelId: string;
  effort: AiEffort;
  model: LanguageModel;
  /** Sent with every call and stored in ai_runs.request. */
  providerOptions: ProviderOptions;
  /** Least time between the starts of two calls, to stay under the per-minute limits. */
  minCallIntervalMs: number;
}

export interface EvaluationModelConfig {
  provider: AiProvider;
  modelId: string;
  effort: AiEffort;
  apiKey?: string;
  minCallIntervalMs?: number;
}

export function createEvaluationModel(config: EvaluationModelConfig): EvaluationModel {
  if (config.provider === "mock") {
    return {
      provider: "mock",
      modelId: "mock-demo",
      effort: config.effort,
      model: createMockModel(),
      providerOptions: {},
      minCallIntervalMs: 0,
    };
  }
  const google = createGoogle({ apiKey: config.apiKey });
  return {
    provider: "google",
    modelId: config.modelId,
    effort: config.effort,
    model: google(config.modelId),
    providerOptions: {
      google: {
        thinkingConfig: { thinkingLevel: config.effort },
        // HIGH is the current default for images (1,120 tokens each); set explicitly so a
        // change of Google's default cannot silently change results.
        mediaResolution: "MEDIA_RESOLUTION_HIGH",
      } satisfies GoogleLanguageModelOptions,
    },
    minCallIntervalMs: config.minCallIntervalMs ?? 0,
  };
}
