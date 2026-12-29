import { z } from 'zod';
import { ValidationError } from '../../../shared/errors/index.js';

const PeriodSchema = z.enum(['day', 'week', 'season']);

export const MeltBodySchema = z.union([
  z.object({ medalId: z.string().min(1) }).strict(),
  z.object({
    stack: z.string().min(1),
    count: z.number().int().positive()
  }).strict()
]);

export const BoardQuerySchema = z.object({
  id: z.string().min(1),
  period: PeriodSchema.optional().default('week')
});

export const RecordsQuerySchema = z.object({
  period: PeriodSchema.optional().default('season')
});

export type MeltRequest = z.infer<typeof MeltBodySchema>;
export type BoardQuery = z.infer<typeof BoardQuerySchema>;
export type RecordsQuery = z.infer<typeof RecordsQuerySchema>;

export function parseLadder<T>(schema: z.ZodType<T>, data: unknown): T {
  const parsed = schema.safeParse(data);
  if (!parsed.success) {
    throw new ValidationError(firstZodMessage(parsed.error));
  }
  return parsed.data;
}

function firstZodMessage(error: z.ZodError): string {
  const messages: string[] = [];
  collectZodMessages(error, messages);
  const specific = messages.filter(message => message !== 'Invalid input');
  return specific[specific.length - 1] ?? messages[messages.length - 1] ?? 'Invalid request body';
}

function collectZodMessages(error: z.ZodError, messages: string[]) {
  for (const issue of error.issues) {
    if (issue.code === 'invalid_union') {
      for (const nested of issue.unionErrors) collectZodMessages(nested, messages);
      continue;
    }
    if (issue.code === 'unrecognized_keys') {
      for (const key of issue.keys) messages.push(`Unrecognized key: ${key}`);
      continue;
    }
    messages.push(issue.message);
  }
}
