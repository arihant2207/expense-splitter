import { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { env } from '../config/env';
import { AppError } from './AppError';

interface PgErrorShape {
  code?: string;
  detail?: string;
  constraint?: string;
}

function isPgError(err: unknown): err is PgErrorShape {
  return typeof err === 'object' && err !== null && 'code' in err && typeof (err as PgErrorShape).code === 'string';
}

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction): void {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      error: {
        code: err.code,
        message: err.message,
        ...(err.details ? { details: err.details } : {}),
      },
    });
    return;
  }

  if (err instanceof ZodError) {
    res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid request payload',
        details: err.issues.map((issue) => ({
          field: issue.path.join('.') || undefined,
          message: issue.message,
        })),
      },
    });
    return;
  }

  if (err instanceof SyntaxError && 'status' in err && (err as { status?: number }).status === 400) {
    res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Malformed JSON request body',
      },
    });
    return;
  }

  if (isPgError(err)) {
    // 23505: unique_violation
    if (err.code === '23505') {
      res.status(409).json({
        error: {
          code: 'CONFLICT',
          message: 'Resource already exists',
        },
      });
      return;
    }

    // 23503: foreign_key_violation
    if (err.code === '23503') {
      res.status(400).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Referenced resource does not exist',
        },
      });
      return;
    }

    // 23514: check_violation, 22P02: invalid_text_representation
    if (err.code === '23514' || err.code === '22P02') {
      res.status(400).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Input violates database constraints',
        },
      });
      return;
    }
  }

  // Unexpected error: log internally (message only in production), return generic message
  if (env.nodeEnv === 'production') {
    console.error('[UnhandledError]', err instanceof Error ? err.message : 'Unknown error');
  } else {
    const pgCode = isPgError(err) ? err.code : undefined;
    console.error('[UnhandledError]', {
      message: err instanceof Error ? err.message : String(err),
      ...(pgCode ? { code: pgCode } : {}),
    });
  }
  res.status(500).json({
    error: {
      code: 'INTERNAL_ERROR',
      message: 'An unexpected internal error occurred',
    },
  });
}

