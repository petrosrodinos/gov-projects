import { AiPricing } from './ai-pricing';
import { AICost, AICostResponse, AiModels, AiProviders } from '../interfaces/ai.interface';

/** Computes token cost; unknown models are priced at 0 instead of throwing. */
export function calculateAiCost(cost: AICost): AICostResponse {
    const { provider, model, inputTokens = 0, outputTokens = 0 } = cost;
    const modelPricing = AiPricing[provider ?? AiProviders.openai]?.[model ?? AiModels.openai.gpt4o];
    const inputRate = modelPricing?.input ?? 0;
    const outputRate = modelPricing?.output ?? 0;
    const inputCost = (inputTokens ?? 0) * inputRate;
    const outputCost = (outputTokens ?? 0) * outputRate;

    return {
        inputTokens: inputTokens ?? 0,
        outputTokens: outputTokens ?? 0,
        totalTokens: (inputTokens ?? 0) + (outputTokens ?? 0),
        inputRate,
        outputRate,
        inputCost,
        outputCost,
        totalCost: inputCost + outputCost,
    };
}
