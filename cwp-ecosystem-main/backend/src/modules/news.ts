import type { Express } from 'express';
import type { ModuleDeps } from './types';
import { str, plain, isUuid, paging, likeTerm, slugify, audit, isPublisher, REVIEWERS, PUBLISHERS } from './util';

// Authors: Data Entry and Editor submit for review; Admin / Chief publish.
// (Mirrors the Jobs workflow in docs/ROLE-MATRIX.md.)
const AUTHORS = ['data_entry', 'editor', ...PUBLISHERS];

// NOTE: the global express.json limit is 20kb, so body is capped at 12,000 chars.
const BODY_MAX = 12000;

export function registerNewsRoutes(app: Express, d: ModuleDeps) {
  const { pool, csrfProtection, requireAuth, requireRole, sanitizeHtml, safeUrl } = d;

  // ---------- Public ----------

  app.get('/api/news/beats', async (_req, res) => {
    try {
      const r = await pool.query(`SELECT id, name, slug FROM news_beats ORDER BY sort_order, name`);
      res.json({ beats: r.rows });
    } catch (e: any) {
      res.status(500).json({ error: 'Could not load beats' });
    }
  });

  app.get('/api/news/articles', async (req, res) => {
    try {
      const q = str(req.query.q, 80);
      const beat = str(req.query.beat, 60);
      const state = str(req.query.state, 80);
      const { limit, offset } = paging(req.query, 20, 50);

      const conds = [`a.status = 'published'`];
      const params: any[] = [];
      const add = (sql: string, v: any) => {
        params.push(v);
        conds.push(sql.replace(/\$n/g, `$${params.length}`));
      };
      if (q) add(`(LOWER(a.title) LIKE $n OR LOWER(COALESCE(a.standfirst,'')) LIKE $n OR LOWER(a.body) LIKE $n)`, likeTerm(q));
      if (beat) add(`b.slug = $n`, beat);
      if (state) add(`a.state = $n`, state);

      const from = `FROM news_articles a LEFT JOIN news_beats b ON b.id = a.beat_id WHERE ${conds.join(' AND ')}`;
      const total = await pool.query(`SELECT COUNT(*)::int AS total ${from}`, params);
      const rows = await pool.query(
        `SELECT a.id, a.slug, a.title, a.standfirst, a.state, a.is_sponsored, a.published_at, a.updated_at,
                b.name AS beat, b.slug AS beat_slug
         ${from} ORDER BY a.published_at DESC NULLS LAST
         LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
        [...params, limit, offset]
      );
      res.json({ articles: rows.rows, total: total.rows[0].total, limit, offset });
    } catch (e: any) {
      console.error('News list error:', e.message);
      res.status(500).json({ error: 'Could not load news' });
    }
  });

  // Staff queue. Declared before /:slug so these paths are not read as slugs.
  app.get('/api/news/articles/admin/queue', requireAuth, requireRole(...REVIEWERS), async (req, res) => {
    try {
      const status = str(req.query.status, 20) || 'pending_review';
      const r = await pool.query(
        `SELECT a.id, a.slug, a.title, a.status, a.is_sponsored, a.created_at, a.review_note, u.username AS author
         FROM news_articles a LEFT JOIN users u ON u.id = a.created_by
         WHERE ($1 = 'all' OR a.status = $1) ORDER BY a.created_at DESC LIMIT 100`,
        [status]
      );
      res.json({ articles: r.rows });
    } catch (e: any) {
      res.status(500).json({ error: 'Could not load queue' });
    }
  });

  app.get('/api/news/articles/mine/list', requireAuth, async (req: any, res) => {
    try {
      const r = await pool.query(
        `SELECT id, slug, title, status, review_note, created_at FROM news_articles WHERE created_by = $1 ORDER BY created_at DESC LIMIT 100`,
        [req.sessionUser.id]
      );
      res.json({ articles: r.rows });
    } catch (e: any) {
      res.status(500).json({ error: 'Could not load your articles' });
    }
  });

  app.get('/api/news/articles/:slug', async (req: any, res) => {
    try {
      const slug = str(req.params.slug, 120);
      const r = await pool.query(
        `SELECT a.id, a.slug, a.title, a.standfirst, a.body, a.state, a.source_name, a.source_url, a.is_sponsored,
                a.status, a.created_by, a.published_at, a.updated_at, b.name AS beat, b.slug AS beat_slug
         FROM news_articles a LEFT JOIN news_beats b ON b.id = a.beat_id WHERE a.slug = $1`,
        [slug]
      );
      if (!r.rowCount) return res.status(404).json({ error: 'Article not found' });
      const { status, created_by, ...article } = r.rows[0];
      const v = req.sessionUser;
      const mayView = status === 'published' || (v && (REVIEWERS.includes(v.role) || v.id === created_by));
      if (!mayView) return res.status(404).json({ error: 'Article not found' });

      const corrections = await pool.query(
        `SELECT note, created_at FROM news_corrections WHERE article_id = $1 ORDER BY created_at DESC`,
        [article.id]
      );
      res.json({ ...article, status, corrections: corrections.rows });
    } catch (e: any) {
      console.error('News detail error:', e.message);
      res.status(500).json({ error: 'Could not load article' });
    }
  });

  // ---------- Authoring ----------

  app.post('/api/news/articles', csrfProtection, requireAuth, requireRole(...AUTHORS), async (req: any, res) => {
    try {
      const b = req.body || {};
      const title = plain(b.title, 200);
      const body = sanitizeHtml(str(b.body, BODY_MAX));
      if (title.length < 5) return res.status(400).json({ error: 'Headline is required (min 5 characters)' });
      if (body.length < 20) return res.status(400).json({ error: 'Story body is required' });

      let beatId: string | null = null;
      if (b.beat_id) {
        if (!isUuid(b.beat_id)) return res.status(400).json({ error: 'Invalid beat' });
        const bt = await pool.query(`SELECT id FROM news_beats WHERE id = $1`, [b.beat_id]);
        if (!bt.rowCount) return res.status(400).json({ error: 'Beat not found' });
        beatId = b.beat_id;
      }
      const sourceUrl = b.source_url ? safeUrl(str(b.source_url, 300)) : null;
      if (b.source_url && !sourceUrl) return res.status(400).json({ error: 'Invalid source URL' });

      const status = isPublisher(req.sessionUser) ? 'published' : 'pending_review';
      const r = await pool.query(
        `INSERT INTO news_articles
           (slug, title, standfirst, body, beat_id, state, source_name, source_url, is_sponsored, status, created_by, published_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11, CASE WHEN $10 = 'published' THEN NOW() ELSE NULL END)
         RETURNING id, slug, title, status`,
        [
          slugify(title), title, plain(b.standfirst, 400) || null, body, beatId,
          str(b.state, 80) || null, plain(b.source_name, 120) || null, sourceUrl,
          b.is_sponsored === true, status, req.sessionUser.id,
        ]
      );
      await audit(req, 'news.create', r.rows[0].id);
      res.status(201).json({
        ...r.rows[0],
        message: status === 'published' ? 'Story published.' : 'Story submitted for editorial review.',
      });
    } catch (e: any) {
      console.error('News create error:', e.message);
      res.status(500).json({ error: 'Could not create article' });
    }
  });

  // Content edit: Editor / Admin / Chief, or the author while not yet published.
  app.patch('/api/news/articles/:id', csrfProtection, requireAuth, requireRole(...AUTHORS), async (req: any, res) => {
    try {
      if (!isUuid(req.params.id)) return res.status(404).json({ error: 'Article not found' });
      const cur = await pool.query(`SELECT id, status, created_by FROM news_articles WHERE id = $1`, [req.params.id]);
      if (!cur.rowCount) return res.status(404).json({ error: 'Article not found' });
      const u = req.sessionUser;
      const a = cur.rows[0];
      const mayEdit = ['editor', ...PUBLISHERS].includes(u.role) || (a.created_by === u.id && a.status !== 'published');
      if (!mayEdit) return res.status(403).json({ error: 'You cannot edit this article' });

      const b = req.body || {};
      const r = await pool.query(
        `UPDATE news_articles SET
           title = COALESCE($1, title), standfirst = COALESCE($2, standfirst), body = COALESCE($3, body),
           updated_at = NOW()
         WHERE id = $4 RETURNING id, slug, title, status, updated_at`,
        [
          b.title !== undefined ? plain(b.title, 200) || null : null,
          b.standfirst !== undefined ? plain(b.standfirst, 400) : null,
          b.body !== undefined ? sanitizeHtml(str(b.body, BODY_MAX)) || null : null,
          req.params.id,
        ]
      );
      const note = str(b.correction_note, 300);
      if (note && a.status === 'published') {
        await pool.query(`INSERT INTO news_corrections (article_id, note, created_by) VALUES ($1,$2,$3)`, [req.params.id, note, u.id]);
      }
      await audit(req, 'news.edit', req.params.id);
      res.json(r.rows[0]);
    } catch (e: any) {
      console.error('News edit error:', e.message);
      res.status(500).json({ error: 'Could not update article' });
    }
  });

  // Publish / reject: Admin, Chief. Moderator may only hide.
  app.patch('/api/news/articles/:id/status', csrfProtection, requireAuth, requireRole('moderator', ...PUBLISHERS), async (req: any, res) => {
    try {
      if (!isUuid(req.params.id)) return res.status(404).json({ error: 'Article not found' });
      const status = str(req.body?.status, 20);
      if (!['published', 'rejected', 'pending_review', 'hidden'].includes(status)) return res.status(400).json({ error: 'Invalid status' });
      if (req.sessionUser.role === 'moderator' && status !== 'hidden') {
        return res.status(403).json({ error: 'Moderators can only hide articles' });
      }
      const r = await pool.query(
        `UPDATE news_articles SET status = $1, reviewed_by = $2, review_note = $3,
           published_at = CASE WHEN $1 = 'published' THEN COALESCE(published_at, NOW()) ELSE published_at END,
           updated_at = NOW()
         WHERE id = $4 RETURNING id, slug, title, status`,
        [status, req.sessionUser.id, str(req.body?.review_note, 500) || null, req.params.id]
      );
      if (!r.rowCount) return res.status(404).json({ error: 'Article not found' });
      await audit(req, `news.status.${status}`, req.params.id);
      res.json(r.rows[0]);
    } catch (e: any) {
      res.status(500).json({ error: 'Could not update status' });
    }
  });
}
