import { Injectable, Logger } from '@nestjs/common';
import { embedMany, generateObject, generateText, streamText } from 'ai';
import { z } from 'zod';
import {
    AIEmbedResponse,
    AIGenerateObjectResponse,
    AIGenerateOptions,
    AIGenerateStructuredOptions,
    AIGenerateStructuredResponse,
    AIGenerateTextResponse,
    AiModels,
    AiProviders,
    AIStreamTextOptions,
} from '../interfaces/ai.interface';
import { AiConfig } from '../utils/ai.config';
import { calculateAiCost } from '../utils/ai-cost';

const EMBED_BATCH_SIZE = 96;

/** Provider-agnostic LLM wrapper. Feature code goes through the procurement AI facade. */
@Injectable()
export class AiService {
    private readonly logger = new Logger(AiService.name);

    constructor(private readonly aiConfig: AiConfig) {}

    get isConfigured(): boolean {
        return this.aiConfig.isConfigured;
    }

    async generateText(options: AIGenerateOptions): Promise<AIGenerateTextResponse> {
        const model = options.model ?? AiModels.openai.gpt4oMini;
        try {
            const { text, usage } = await generateText({
                prompt: options.prompt,
                model: this.aiConfig.getModelAdapter(options.provider, model),
                system: options.system || 'You are a helpful assistant.',
                temperature: options.temperature,
                maxOutputTokens: options.maxTokens,
                topP: options.topP,
                frequencyPenalty: options.frequencyPenalty,
                presencePenalty: options.presencePenalty,
            });

            return {
                response: text,
                model,
                usage: calculateAiCost({
                    provider: options.provider,
                    model,
                    inputTokens: usage.inputTokens ?? 0,
                    outputTokens: usage.outputTokens ?? 0,
                }),
            };
        } catch (error) {
            this.logger.error(`Error generating text: ${error.message}`);
            throw new Error(`Failed to generate text: ${error.message}`);
        }
    }

    /** Structured single-object generation validated against a Zod schema (retries on schema errors). */
    async generateStructured<T extends z.ZodTypeAny>(options: AIGenerateStructuredOptions<T>): Promise<AIGenerateStructuredResponse<z.infer<T>>> {
        const model = options.model ?? AiModels.openai.gpt4oMini;
        const maxAttempts = 2;
        let lastError: Error | undefined;

        for (let attempt = 1; attempt <= maxAttempts; attempt++) {
            try {
                const { object, usage } = await generateObject({
                    model: this.aiConfig.getModelAdapter(options.provider, model),
                    schema: options.schema as z.ZodTypeAny,
                    schemaName: options.schemaName,
                    system: options.system,
                    prompt: options.prompt,
                    temperature: options.temperature ?? 0.2,
                    maxOutputTokens: options.maxTokens,
                } as Parameters<typeof generateObject>[0]);

                return {
                    object: object as z.infer<T>,
                    model,
                    usage: calculateAiCost({
                        provider: options.provider,
                        model,
                        inputTokens: usage.inputTokens ?? 0,
                        outputTokens: usage.outputTokens ?? 0,
                    }),
                };
            } catch (error) {
                lastError = error;
                this.logger.warn(`Structured generation attempt ${attempt} failed: ${error.message}`);
            }
        }

        throw new Error(`Failed to generate structured output: ${lastError?.message}`);
    }

    async generateTextWithSchema(options: AIGenerateOptions): Promise<AIGenerateObjectResponse> {
        const model = options.model ?? AiModels.openai.gpt4o;
        const { object, usage } = await generateObject({
            model: this.aiConfig.getModelAdapter(options.provider, model),
            output: 'array',
            schema: options.schema || z.any(),
            prompt: options.prompt,
            system: options.system || 'You are a helpful assistant.',
        });

        return {
            response: object as any,
            usage: calculateAiCost({ provider: options.provider, model, inputTokens: usage.inputTokens ?? 0, outputTokens: usage.outputTokens ?? 0 }),
        };
    }

    async streamText(options: AIStreamTextOptions): Promise<void> {
        const model = options.model ?? AiModels.openai.gpt4oMini;
        const stream = streamText({
            model: this.aiConfig.getModelAdapter(options.provider, model),
            system: options.system,
            prompt: options.prompt,
            temperature: options.temperature,
            maxOutputTokens: options.maxTokens,
        });

        let fullText = '';
        for await (const chunk of stream.textStream) {
            options.onToken?.(chunk);
            fullText += chunk;
        }
        options.onComplete?.(fullText);
    }

    async embedText(text: string, model?: string): Promise<number[]> {
        const { embeddings } = await this.embedTexts([text], model);
        return embeddings[0] ?? [];
    }

    /** Batched embeddings. */
    async embedTexts(texts: string[], model: string = AiModels.openai.embeddingSmall): Promise<AIEmbedResponse> {
        const embeddings: number[][] = [];
        let inputTokens = 0;

        for (let i = 0; i < texts.length; i += EMBED_BATCH_SIZE) {
            const batch = texts.slice(i, i + EMBED_BATCH_SIZE).map((t) => t.slice(0, 8000) || ' ');
            const result = await embedMany({ model: this.aiConfig.getEmbeddingAdapter(model), values: batch });
            embeddings.push(...result.embeddings);
            inputTokens += result.usage?.tokens ?? 0;
        }

        return {
            embeddings,
            model,
            usage: calculateAiCost({ provider: AiProviders.openai, model, inputTokens, outputTokens: 0 }),
        };
    }
}
