import { Injectable, PipeTransform, BadRequestException } from '@nestjs/common';
import { ZodSchema, ZodError } from 'zod';

@Injectable()
export class ZodValidationPipe implements PipeTransform {
    constructor(private readonly schema: ZodSchema) { }

    transform(value: any) {
        try {
            return this.schema.parse(value);
        } catch (error) {
            if (error instanceof ZodError) {
                throw new BadRequestException({
                    message: 'Validation failed for query parameters',
                    errors: error.issues.map((err) => ({
                        field: err.path.join('.'),
                        message: err.message,
                    })),
                });
            }
            throw new BadRequestException('Invalid query parameters');
        }
    }
}

/** Typed schema parse for internal use (saved searches, AI search); throws 400 on invalid input. */
export function parseQuery<T extends import('zod').ZodTypeAny>(schema: T, value: unknown): import('zod').infer<T> {
    return new ZodValidationPipe(schema).transform(value) as import('zod').infer<T>;
}
