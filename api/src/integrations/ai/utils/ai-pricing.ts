import { AiProviders, AiModels } from '../interfaces/ai.interface';

/** USD per token. Keep in sync with provider pricing; unknown models cost 0 (logged). */
export const AiPricing: Record<string, Record<string, { input: number; output: number }>> = {
    [AiProviders.openai]: {
        [AiModels.openai.gpt4o]: { input: 2.5e-6, output: 10e-6 },
        [AiModels.openai.gpt4oMini]: { input: 0.15e-6, output: 0.6e-6 },
        [AiModels.openai.gpt41]: { input: 2e-6, output: 8e-6 },
        [AiModels.openai.gpt41Mini]: { input: 0.4e-6, output: 1.6e-6 },
        [AiModels.openai.gpt4Turbo]: { input: 10e-6, output: 30e-6 },
        [AiModels.openai.gpt4]: { input: 30e-6, output: 60e-6 },
        [AiModels.openai.gpt35Turbo]: { input: 0.5e-6, output: 1.5e-6 },
        [AiModels.openai.embeddingSmall]: { input: 0.02e-6, output: 0 },
        [AiModels.openai.embeddingLarge]: { input: 0.13e-6, output: 0 },
    },
    [AiProviders.grok]: {
        [AiModels.grok.grokPro]: { input: 0.00002, output: 0.00004 },
        [AiModels.grok.grokBeta]: { input: 0.000015, output: 0.00003 },
    },
    [AiProviders.gemini]: {
        [AiModels.gemini.gemini15Pro]: { input: 0.000009, output: 0.000027 },
        [AiModels.gemini.gemini15Flash]: { input: 0.000003, output: 0.000006 },
        [AiModels.gemini.geminiPro]: { input: 0.000008, output: 0.00002 },
        [AiModels.gemini.geminiProVision]: { input: 0.000008, output: 0.00002 },
    },
};
