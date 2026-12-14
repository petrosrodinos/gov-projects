import { BadRequestException, Injectable, PipeTransform } from '@nestjs/common';
import { SavedItemType } from 'generated/prisma';

/** URL slug → enum: `opportunity | consultation | award | contract` (lower-case in the path, upper-case in the database). */
@Injectable()
export class SavedItemTypePipe implements PipeTransform<string, SavedItemType> {
    transform(value: string): SavedItemType {
        const type = Object.values(SavedItemType).find((t) => t.toLowerCase() === value);
        if (!type) throw new BadRequestException(`Unknown item type "${value}". Expected one of: ${Object.values(SavedItemType).map((t) => t.toLowerCase()).join(', ')}`);
        return type;
    }
}
