import { createGoogle, type GoogleLanguageModelOptions } from "@ai-sdk/google";
import type { AiEffort, AiProvider } from "@squint/shared";
import type { generateText, LanguageModel } from "ai";
import { createMockModel } from "./mock-model";

type ProviderOptions = NonNullable<Parameters<typeof generateText>[0]["providerOptions"]>;

// The AI model provider. The evaluation code is the same for the real and the demo model.
export interface EvaluationModel {
  provider: AiProvider;
  // From AI_MODEL, never hardcoded
  modelId: string;
  effort: AiEffort;
  model: LanguageModel;
  // Stored in ai_runs.request
  providerOptions: ProviderOptions;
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
        // Set explicitly, so a change of Google's default cannot change the results.
        mediaResolution: "MEDIA_RESOLUTION_HIGH",
      } satisfies GoogleLanguageModelOptions,
    },
    minCallIntervalMs: config.minCallIntervalMs ?? 0,
  };
}
