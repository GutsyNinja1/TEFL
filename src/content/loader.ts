import type { ZodError, ZodTypeAny, z } from 'zod';
import { BookSchema, UnitSchema, type Book, type Unit } from './schema';

export class ContentError extends Error {
  constructor(
    public readonly contentId: string,
    public readonly issues: { path: (string | number)[]; message: string }[],
  ) {
    super(
      `Invalid content "${contentId}":\n` +
        issues.map((i) => `  - ${i.path.join('.') || '(root)'}: ${i.message}`).join('\n'),
    );
    this.name = 'ContentError';
  }
}

function idOf(json: unknown): string {
  if (json && typeof json === 'object' && 'id' in json && typeof (json as { id: unknown }).id === 'string') {
    return (json as { id: string }).id;
  }
  return '(unknown id)';
}

function parse<S extends ZodTypeAny>(schema: S, json: unknown): z.infer<S> {
  const result = schema.safeParse(json);
  if (!result.success) {
    const err = result.error as ZodError;
    throw new ContentError(
      idOf(json),
      err.issues.map((i) => ({ path: i.path, message: i.message })),
    );
  }
  return result.data;
}

export function loadUnit(json: unknown): Unit {
  return parse(UnitSchema, json);
}

export function loadBook(json: unknown): Book {
  return parse(BookSchema, json);
}
