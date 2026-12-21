import { ZodError } from 'zod';
import type { IpcErrorCode, IpcResult } from '../../src/types/memospace';

export function ok<T>(data: T): IpcResult<T> {
  return { ok: true, data };
}

export function fail<T>(code: IpcErrorCode, message: string): IpcResult<T> {
  return { ok: false, error: { code, message } };
}

export async function handleIpc<T>(fn: () => T | Promise<T>): Promise<IpcResult<T>> {
  try {
    const data = await fn();
    return ok(data);
  } catch (err) {
    if (err instanceof ZodError) {
      return fail(
        'VALIDATION_ERROR',
        err.issues.map((i) => `${i.path.join('.') || 'input'}: ${i.message}`).join('; ')
      );
    }
    const message = err instanceof Error ? err.message : 'Unexpected internal error';
    const isSqlite =
      typeof err === 'object' &&
      err !== null &&
      'code' in err &&
      typeof (err as { code?: unknown }).code === 'string' &&
      ((err as { code: string }).code.startsWith('SQLITE_') ||
        message.toLowerCase().includes('sqlite'));
    return fail(isSqlite ? 'DATABASE_ERROR' : 'INTERNAL_ERROR', message);
  }
}
