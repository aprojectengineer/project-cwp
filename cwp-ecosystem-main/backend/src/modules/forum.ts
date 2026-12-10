import type { Express } from 'express';
import type { ModuleDeps } from './types';
import { str, plain, isUuid, paging, likeTerm, audit, REVIEWERS, PUBLISHERS } from './util';

const AUTHORS = ['seeker', 'recruiter', 'data_entry', 'moderator', 'editor', ...PUBLISHERS];

export function registerForumRoutes(app: Express, d: ModuleDeps) {
  const { pool, csrfProtection, requireAuth, requireRole, sanitizeHtml } = d;

  app.get('/api/forum/categories', async (_req, res) => {
    try {
      const r = await pool.query(`SELECT name, slug FROM forum_categories ORDER BY sort_order, name`);
      res.json({ categories: r.rows });
    } catch {
      res.json({
        categories: [
          { name: 'Materials', slug: 'materials' },
          { name: 'Codes', slug: 'codes' },
          { name: 'Structural', slug: 'structural' },
          { name: 'MEP', slug: 'mep' },
          { name: 'Site Problem', slug: 'site-problem' },
          { name: 'General', slug: 'general' },
        ],
      });
    }
  });

  app.get('/api/forum/threads', async (req, res) => {
    try {
      const q = str(req.query.q, 80);
      const category = str(req.query.category, 60);
      const { limit, offset } = paging(req.query, 20, 50);
      const conds = [`t.status = 'published'`];
      const params: any[] = [];
      const add = (sql: string, v: any) => {
        params.push(v);
        conds.push(sql.replace(/\$n/g, `$${params.length}`));
      };
      if (q) add(`(LOWER(t.title) LIKE $n OR LOWER(t.body) LIKE $n)`, likeTerm(q));
      if (category) add(`LOWER(t.category) = LOWER($n)`, category);
      const where = `WHERE ${conds.join(' AND ')}`;
      const total = await pool.query(`SELECT COUNT(*)::int AS total FROM forum_threads t ${where}`, params);
      const rows = await pool.query(
        `SELECT t.id, t.title, t.body, t.category, t.tags, t.author_name, t.author_role,
                t.replies_count, t.likes_count, t.safety_disclaimer, t.created_at
         FROM forum_threads t ${where}
         ORDER BY t.created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
        [...params, limit, offset]
      );
      res.json({ threads: rows.rows, total: total.rows[0].total, limit, offset });
    } catch (e: any) {
      console.error('Forum list error:', e.message);
      res.status(500).json({ error: 'Could not load forum threads' });
    }
  });

  app.get('/api/forum/threads/:id', async (req, res) => {
    try {
      if (!isUuid(req.params.id)) return res.status(400).json({ error: 'Invalid id' });
      const t = await pool.query(
        `SELECT id, title, body, category, tags, author_name, author_role, replies_count, likes_count,
                safety_disclaimer, status, created_at
         FROM forum_threads WHERE id = $1`,
        [req.params.id]
      );
      if (!t.rowCount) return res.status(404).json({ error: 'Thread not found' });
      if (t.rows[0].status !== 'published') return res.status(404).json({ error: 'Thread not found' });
      const replies = await pool.query(
        `SELECT id, body, author_name, author_role, created_at
         FROM forum_replies WHERE thread_id = $1 AND status = 'published' ORDER BY created_at ASC LIMIT 200`,
        [req.params.id]
      );
      res.json({ thread: t.rows[0], replies: replies.rows });
    } catch (e: any) {
      console.error('Forum thread error:', e.message);
      res.status(500).json({ error: 'Could not load thread' });
    }
  });

  app.post('/api/forum/threads', csrfProtection, requireAuth, async (req: any, res) => {
    try {
      const title = plain(req.body?.title, 200);
      const body = sanitizeHtml(String(req.body?.body || '').slice(0, 8000));
      const category = plain(req.body?.category, 60) || 'General';
      const tags = Array.isArray(req.body?.tags)
        ? req.body.tags.map((x: any) => plain(x, 40)).filter(Boolean).slice(0, 8)
        : [];
      const safety = !!req.body?.safety_disclaimer;
      if (title.length < 8) return res.status(400).json({ error: 'Title too short' });
      if (body.length < 20) return res.status(400).json({ error: 'Body too short' });
      const u = req.sessionUser;
      const r = await pool.query(
        `INSERT INTO forum_threads (title, body, category, tags, safety_disclaimer, author_id, author_name, author_role, status)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'published')
         RETURNING id, title, category, created_at`,
        [title, body, category, tags, safety, u.id, u.username || u.email, u.role]
      );
      await audit(req, 'FORUM_THREAD_CREATED', r.rows[0].id);
      res.status(201).json(r.rows[0]);
    } catch (e: any) {
      console.error('Forum create error:', e.message);
      res.status(500).json({ error: 'Could not create thread' });
    }
  });

  app.post('/api/forum/threads/:id/replies', csrfProtection, requireAuth, async (req: any, res) => {
    try {
      if (!isUuid(req.params.id)) return res.status(400).json({ error: 'Invalid id' });
      const body = sanitizeHtml(String(req.body?.body || '').slice(0, 4000));
      if (body.length < 5) return res.status(400).json({ error: 'Reply too short' });
      const t = await pool.query(`SELECT id, status FROM forum_threads WHERE id = $1`, [req.params.id]);
      if (!t.rowCount || t.rows[0].status !== 'published') return res.status(404).json({ error: 'Thread not found' });
      const u = req.sessionUser;
      const r = await pool.query(
        `INSERT INTO forum_replies (thread_id, body, author_id, author_name, author_role)
         VALUES ($1,$2,$3,$4,$5) RETURNING id, created_at`,
        [req.params.id, body, u.id, u.username || u.email, u.role]
      );
      await pool.query(`UPDATE forum_threads SET replies_count = replies_count + 1, updated_at = now() WHERE id = $1`, [
        req.params.id,
      ]);
      res.status(201).json(r.rows[0]);
    } catch (e: any) {
      console.error('Forum reply error:', e.message);
      res.status(500).json({ error: 'Could not post reply' });
    }
  });

  app.patch(
    '/api/forum/threads/:id/hide',
    csrfProtection,
    requireAuth,
    requireRole(...REVIEWERS),
    async (req: any, res) => {
      try {
        if (!isUuid(req.params.id)) return res.status(400).json({ error: 'Invalid id' });
        const r = await pool.query(
          `UPDATE forum_threads SET status = 'hidden', updated_at = now() WHERE id = $1 RETURNING id, status`,
          [req.params.id]
        );
        if (!r.rowCount) return res.status(404).json({ error: 'Not found' });
        await audit(req, 'FORUM_THREAD_HIDDEN', req.params.id);
        res.json(r.rows[0]);
      } catch (e: any) {
        res.status(500).json({ error: 'Could not hide thread' });
      }
    }
  );
}
