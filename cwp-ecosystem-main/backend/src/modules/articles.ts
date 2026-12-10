import type { Express } from 'express';
import type { ModuleDeps } from './types';
import { str, plain, isUuid, paging, likeTerm, slugify, audit, isPublisher, REVIEWERS, PUBLISHERS } from './util';

const AUTHORS = ['data_entry', 'editor', ...PUBLISHERS];

export function registerArticlesRoutes(app: Express, d: ModuleDeps) {
  const { pool, csrfProtection, requireAuth, requireRole, sanitizeHtml } = d;

  app.get('/api/articles/topics', async (_req, res) => {
    try {
      const r = await pool.query(`SELECT name, slug FROM article_topics ORDER BY sort_order, name`);
      res.json({ topics: r.rows });
    } catch {
      res.json({
        topics: [
          { name: 'Dams & Hydropower', slug: 'dams-hydropower' },
          { name: 'Harbours & Ports', slug: 'harbours-ports' },
          { name: 'Airports', slug: 'airports' },
          { name: 'Housing & Real Estate', slug: 'housing' },
          { name: 'Guides & How-To', slug: 'guides' },
          { name: 'Case Studies', slug: 'case-studies' },
        ],
      });
    }
  });

  app.get('/api/articles', async (req, res) => {
    try {
      const q = str(req.query.q, 80);
      const topic = str(req.query.topic, 80);
      const { limit, offset } = paging(req.query, 20, 50);
      const conds = [`a.status = 'published'`];
      const params: any[] = [];
      const add = (sql: string, v: any) => {
        params.push(v);
        conds.push(sql.replace(/\$n/g, `$${params.length}`));
      };
      if (q) add(`(LOWER(a.title) LIKE $n OR LOWER(COALESCE(a.standfirst,'')) LIKE $n OR LOWER(a.body) LIKE $n)`, likeTerm(q));
      if (topic) add(`LOWER(a.topic) = LOWER($n)`, topic);
      const where = `WHERE ${conds.join(' AND ')}`;
      const total = await pool.query(`SELECT COUNT(*)::int AS total FROM longform_articles a ${where}`, params);
      const rows = await pool.query(
        `SELECT a.id, a.slug, a.title, a.standfirst, a.topic, a.tags, a.cover_emoji, a.is_featured,
                a.author_name, a.published_at, a.created_at
         FROM longform_articles a ${where}
         ORDER BY a.is_featured DESC, a.published_at DESC NULLS LAST
         LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
        [...params, limit, offset]
      );
      res.json({ articles: rows.rows, total: total.rows[0].total, limit, offset });
    } catch (e: any) {
      console.error('Articles list error:', e.message);
      res.status(500).json({ error: 'Could not load articles' });
    }
  });

  app.get('/api/articles/:slug', async (req, res) => {
    try {
      const slug = str(req.params.slug, 100);
      const r = await pool.query(
        `SELECT id, slug, title, standfirst, body, topic, tags, cover_emoji, is_featured,
                author_name, status, published_at, created_at, updated_at
         FROM longform_articles WHERE slug = $1`,
        [slug]
      );
      if (!r.rowCount || r.rows[0].status !== 'published') return res.status(404).json({ error: 'Article not found' });
      res.json({ article: r.rows[0] });
    } catch {
      res.status(500).json({ error: 'Could not load article' });
    }
  });

  app.post(
    '/api/articles',
    csrfProtection,
    requireAuth,
    requireRole(...AUTHORS),
    async (req: any, res) => {
      try {
        const title = plain(req.body?.title, 200);
        const standfirst = plain(req.body?.standfirst, 400);
        const body = sanitizeHtml(String(req.body?.body || '').slice(0, 50000));
        const topic = plain(req.body?.topic, 80);
        const cover = plain(req.body?.cover || req.body?.cover_emoji, 8) || '📖';
        const tags = Array.isArray(req.body?.tags)
          ? req.body.tags.map((x: any) => plain(x, 40)).filter(Boolean).slice(0, 10)
          : [];
        if (title.length < 8) return res.status(400).json({ error: 'Title too short' });
        if (body.length < 40) return res.status(400).json({ error: 'Body too short' });
        const u = req.sessionUser;
        const status = isPublisher(u) ? 'published' : 'pending_review';
        const slug = slugify(title);
        const r = await pool.query(
          `INSERT INTO longform_articles (slug, title, standfirst, body, topic, tags, cover_emoji, status,
                                          author_id, author_name, published_at)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
           RETURNING id, slug, title, status, created_at`,
          [
            slug,
            title,
            standfirst,
            body,
            topic,
            tags,
            cover,
            status,
            u.id,
            u.username || u.email,
            status === 'published' ? new Date() : null,
          ]
        );
        await audit(req, 'ARTICLE_CREATED', r.rows[0].id);
        res.status(201).json(r.rows[0]);
      } catch (e: any) {
        console.error('Article create error:', e.message);
        res.status(500).json({ error: 'Could not create article' });
      }
    }
  );

  app.patch(
    '/api/articles/:id/publish',
    csrfProtection,
    requireAuth,
    requireRole(...PUBLISHERS),
    async (req: any, res) => {
      try {
        if (!isUuid(req.params.id)) return res.status(400).json({ error: 'Invalid id' });
        const r = await pool.query(
          `UPDATE longform_articles
           SET status = 'published', published_at = now(), reviewed_by = $2, updated_at = now()
           WHERE id = $1 RETURNING id, slug, status`,
          [req.params.id, req.sessionUser.id]
        );
        if (!r.rowCount) return res.status(404).json({ error: 'Not found' });
        await audit(req, 'ARTICLE_PUBLISHED', req.params.id);
        res.json(r.rows[0]);
      } catch {
        res.status(500).json({ error: 'Could not publish article' });
      }
    }
  );

  app.patch(
    '/api/articles/:id/hide',
    csrfProtection,
    requireAuth,
    requireRole(...REVIEWERS),
    async (req: any, res) => {
      try {
        if (!isUuid(req.params.id)) return res.status(400).json({ error: 'Invalid id' });
        const r = await pool.query(
          `UPDATE longform_articles SET status = 'hidden', updated_at = now() WHERE id = $1 RETURNING id, status`,
          [req.params.id]
        );
        if (!r.rowCount) return res.status(404).json({ error: 'Not found' });
        res.json(r.rows[0]);
      } catch {
        res.status(500).json({ error: 'Could not hide article' });
      }
    }
  );
}
