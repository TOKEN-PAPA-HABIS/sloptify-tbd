import { type AnthropicLanguageModelOptions, createAnthropic } from "@ai-sdk/anthropic";
import { type LanguageModel, createProviderRegistry } from "ai";

export type ModelConfig = {
  /** `vendor:model`, e.g. "anthropic:claude-opus-5-5". */
  AGENT_MODEL: string;
  /** The cheap model that checks photos and designs, in the same form. */
  QC_MODEL: string;
  ANTHROPIC_API_KEY?: string;
};

/** To add a vendor, register its adapter here and declare its key in apps/worker/.env.schema. */
export function createModels(env: ModelConfig): Record<"agent" | "qc", LanguageModel> {
  const registry = createProviderRegistry({
    anthropic: createAnthropic({ apiKey: env.ANTHROPIC_API_KEY }),
  });
  const model = (name: string) => registry.languageModel(name as `anthropic:${string}`);
  return { agent: model(env.AGENT_MODEL), qc: model(env.QC_MODEL) };
}

/** Per vendor; the AI SDK ignores the options of vendors that are not in use. */
export const providerOptions = {
  anthropic: {
    // Every turn sends the whole history again; this makes the repeated part cheaper.
    cacheControl: { type: "ephemeral" },
  } satisfies AnthropicLanguageModelOptions,
};
