import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createOpenAI, type OpenAIProvider } from '@ai-sdk/openai';
import { AIModelInfo, AiModels, AiProvider, AiProviders } from '../interfaces/ai.interface';

@Injectable()
export class AiConfig {
    private openaiProvider: OpenAIProvider | null = null;

    constructor(private readonly configService: ConfigService) {}

    private readonly supportedModels: AIModelInfo[] = Object.values(AiModels.openai).map((model) => ({
        provider: AiProviders.openai,
        model,
    }));

    get isConfigured(): boolean {
        return !!this.configService.get<string>('OPENAI_API_KEY');
    }

    private getOpenAI(): OpenAIProvider {
        if (!this.openaiProvider) {
            const apiKey = this.configService.get<string>('OPENAI_API_KEY');
            if (!apiKey) throw new ServiceUnavailableException('AI provider is not configured');
            this.openaiProvider = createOpenAI({ apiKey });
        }
        return this.openaiProvider;
    }

    getModelAdapter(provider: AiProvider = AiProviders.openai, model: string = AiModels.openai.gpt4o) {
        switch (provider) {
            case AiProviders.grok:
                throw new Error('Grok provider not yet implemented. SDK required.');
            case AiProviders.gemini:
                throw new Error('Gemini provider not yet implemented. SDK required.');
            case AiProviders.openai:
            default:
                return this.getOpenAI()(model);
        }
    }

    getEmbeddingAdapter(model: string = AiModels.openai.embeddingSmall) {
        return this.getOpenAI().embedding(model);
    }

    isModelSupported(provider: AiProvider, model: string): boolean {
        return this.supportedModels.some((m) => m.provider === provider && m.model === model);
    }

    getSupportedModels(): AIModelInfo[] {
        return [...this.supportedModels];
    }

    getModelsByProvider(provider: AiProvider): AIModelInfo[] {
        return this.supportedModels.filter((m) => m.provider === provider);
    }

    validateProviderAndModel(provider: AiProvider, model: string): void {
        if (!this.isModelSupported(provider, model)) {
            const available = this.getModelsByProvider(provider).map((m) => m.model).join(', ');
            throw new Error(`Model ${model} is not supported for provider ${provider}. Available: ${available || 'none'}`);
        }
    }
}
