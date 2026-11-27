import { z } from 'zod';

export interface AIGenerateOptions {
    provider?: AiProvider;
    model?: AiModel;
    system?: string;
    prompt: string;
    schema?: z.ZodSchema;
    output?: 'json' | 'no-schema';
    temperature?: number;
    maxTokens?: number;
    topP?: number;
    frequencyPenalty?: number;
    presencePenalty?: number;
}

export interface AIGenerateStructuredOptions<T extends z.ZodTypeAny> {
    provider?: AiProvider;
    model?: AiModel;
    system: string;
    prompt: string;
    schema: T;
    schemaName?: string;
    temperature?: number;
    maxTokens?: number;
}

export interface AIGenerateTextResponse {
    response: string;
    usage?: AICostResponse;
    model?: string;
}

export interface AIGenerateObjectResponse {
    response: z.ZodSchema[] | null;
    usage?: AICostResponse;
}

export interface AIGenerateStructuredResponse<T> {
    object: T;
    usage: AICostResponse;
    model: string;
}

export interface AIEmbedResponse {
    embeddings: number[][];
    usage: AICostResponse;
    model: string;
}

export interface AIStreamTextOptions extends AIGenerateOptions {
    onToken?: (token: string) => void;
    onComplete?: (fullText: string) => void;
}

export interface AIModelInfo {
    provider: AiProvider;
    model: AiModel;
}

export interface AICost {
    provider?: AiProvider;
    model?: AiModel;
    inputTokens: number;
    outputTokens: number;
}

export interface AICostResponse {
    inputTokens: number;
    outputTokens: number;
    totalTokens: number;
    inputRate: number;
    outputRate: number;
    inputCost: number;
    outputCost: number;
    totalCost: number;
}

export const AiProviders = {
    openai: 'openai',
    grok: 'grok',
    gemini: 'gemini',
} as const;

export const AiModels = {
    openai: {
        gpt4o: 'gpt-4o',
        gpt4oMini: 'gpt-4o-mini',
        gpt41: 'gpt-4.1',
        gpt41Mini: 'gpt-4.1-mini',
        gpt4Turbo: 'gpt-4-turbo',
        gpt4: 'gpt-4',
        gpt35Turbo: 'gpt-3.5-turbo',
        embeddingSmall: 'text-embedding-3-small',
        embeddingLarge: 'text-embedding-3-large',
    },
    grok: {
        grokBeta: 'grok-beta',
        grokPro: 'grok-pro',
    },
    gemini: {
        geminiPro: 'gemini-pro',
        geminiProVision: 'gemini-pro-vision',
        gemini15Pro: 'gemini-1.5-pro',
        gemini15Flash: 'gemini-1.5-flash',
    },
};

export type AiProvider = (typeof AiProviders)[keyof typeof AiProviders];
export type AiModel = string;
