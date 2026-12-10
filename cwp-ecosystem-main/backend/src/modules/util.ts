import crypto from 'crypto';
import { pool } from '../db/pool';

export const str = (v: unknown, max: number) => String(v ?? '').trim().slice(0, max);

/** Plain-text field: trimmed, length-capped, angle brackets removed. React escapes on output,
 *  so no HTML-encoding (which would turn "L&T" into "L&amp;T"). */
export const plain = (v: unknown, max: number) => str(v, max).replace(/[<>]/g, '');

export const isUuid = (v: unknown): v is string =>
  typeof v === 'string' &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);

export function paging(q: any, def = 20, max = 50) {
  const limit = Math.min(Math.max(Number(q?.limit) || def, 1), max);
  const offset = Math.max(Number(q?.offset) || 0, 0);
  return { limit, offset };
}

/** Escape LIKE wildcards so user text is matched literally. */
export const likeTerm = (s: string) => `%${s.toLowerCase().replace(/[\\%_]/g, (c) => `\\${c}`)}%`;

export function slugify(text: string) {
  const base = text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 70);
  return `${base || 'item'}-${crypto.randomBytes(3).toString('hex')}`;
}

/** Roles allowed to see non-published content in staff queues. */
export const REVIEWERS = ['moderator', 'editor', 'admin', 'chief_admin'];
export const PUBLISHERS = ['admin', 'chief_admin'];

export const isPublisher = (u: any) => !!u && PUBLISHERS.includes(u.role);
export const isReviewer = (u: any) => !!u && REVIEWERS.includes(u.role);

/** Writes to the existing audit_logs table. Never throws. */
export async function audit(req: any, action: string, target: string) {
  try {
    await pool.query(
      `INSERT INTO audit_logs (actor_id, actor_username, action, target, ip)
       VALUES ($1, $2, $3, $4, $5)`,
      [req.sessionUser?.id ?? null, req.sessionUser?.username ?? null, action, target, req.ip ?? null]
    );
  } catch {
    /* audit must never break the request */
  }
}
