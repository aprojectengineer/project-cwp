import type { RequestHandler } from 'express';
import type { Pool } from 'pg';

/**
 * Security primitives injected from index.ts so that every ecosystem module
 * uses exactly the same session / CSRF / role checks as the Jobs feature.
 */
export type ModuleDeps = {
  pool: Pool;
  csrfProtection: RequestHandler;
  requireAuth: RequestHandler;
  requireRole: (...roles: string[]) => RequestHandler;
  sanitizeHtml: (s: string) => string;
  safeUrl: (s: string) => string | null;
  validateEmail: (s: string) => boolean;
  validatePhone: (s: string) => boolean;
};
