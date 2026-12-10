import type { Express } from 'express';
import type { ModuleDeps } from './types';
import { str, plain, isUuid, paging, likeTerm, audit, isPublisher, REVIEWERS, PUBLISHERS } from './util';

export function registerTendersRoutes(app: Express, d: ModuleDeps) {
  const { pool, csrfProtection, requireAuth, requireRole, sanitizeHtml, safeUrl } = d;

  app.get('/api/tenders', async (req, res) => {
    try {
      const q = str(req.query.q, 80);
      const sector = str(req.query.sector, 80);
      const status = str(req.query.status, 40) || 'open';
      const { limit, offset } = paging(req.query, 20, 50);
      const conds = [`t.status IN ('open','awarded','closed')`];
      const params: any[] = [];
      const add = (sql: string, v: any) => {
        params.push(v);
        conds.push(sql.replace(/\$n/g, `$${params.length}`));
      };
      if (status && status !== 'all') {
        // still restrict to public statuses
        if (['open', 'awarded', 'closed'].includes(status)) {
          conds[0] = `t.status = $${params.length + 1}`;
          params.push(status);
        }
      }
      if (q) add(`(LOWER(t.title) LIKE $n OR LOWER(COALESCE(t.authority,'')) LIKE $n OR LOWER(COALESCE(t.city,'')) LIKE $n)`, likeTerm(q));
      if (sector) add(`LOWER(t.sector) = LOWER($n)`, sector);
      const where = `WHERE ${conds.join(' AND ')}`;
      const total = await pool.query(`SELECT COUNT(*)::int AS total FROM tenders t ${where}`, params);
      const rows = await pool.query(
        `SELECT t.id, t.title, t.authority, t.city, t.state, t.sector, t.value_hint,
                t.submission_deadline, t.nit_ref, t.boq_available, t.status, t.pipeline_stage,
                t.summary, t.source_url, t.created_at
         FROM tenders t ${where}
         ORDER BY t.submission_deadline ASC NULLS LAST, t.created_at DESC
         LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
        [...params, limit, offset]
      );
      res.json({ tenders: rows.rows, total: total.rows[0].total, limit, offset });
    } catch (e: any) {
      console.error('Tenders list error:', e.message);
      res.status(500).json({ error: 'Could not load tenders' });
    }
  });

  app.get('/api/tenders/:id', async (req, res) => {
    try {
      if (!isUuid(req.params.id)) return res.status(400).json({ error: 'Invalid id' });
      const r = await pool.query(
        `SELECT id, title, authority, city, state, sector, value_hint, submission_deadline, nit_ref,
                boq_available, status, pipeline_stage, summary, source_url, created_at, updated_at
         FROM tenders WHERE id = $1`,
        [req.params.id]
      );
      if (!r.rowCount) return res.status(404).json({ error: 'Tender not found' });
      if (!['open', 'awarded', 'closed'].includes(r.rows[0].status)) {
        return res.status(404).json({ error: 'Tender not found' });
      }
      res.json({ tender: r.rows[0] });
    } catch {
      res.status(500).json({ error: 'Could not load tender' });
    }
  });

  app.post(
    '/api/tenders',
    csrfProtection,
    requireAuth,
    requireRole('data_entry', 'editor', ...PUBLISHERS),
    async (req: any, res) => {
      try {
        const title = plain(req.body?.title, 200);
        const authority = plain(req.body?.authority, 160);
        const city = plain(req.body?.city, 80);
        const state = plain(req.body?.state, 80);
        const sector = plain(req.body?.sector, 100);
        const valueHint = plain(req.body?.valueHint || req.body?.value_hint, 80);
        const nitRef = plain(req.body?.nitRef || req.body?.nit_ref, 80);
        const summary = sanitizeHtml(String(req.body?.summary || '').slice(0, 4000));
        const sourceUrl = safeUrl(String(req.body?.sourceUrl || req.body?.source_url || '')) || null;
        const boq = !!req.body?.boqAvailable || !!req.body?.boq_available;
        const deadlineRaw = str(req.body?.submissionDeadline || req.body?.submission_deadline, 20);
        const deadline = /^\d{4}-\d{2}-\d{2}$/.test(deadlineRaw) ? deadlineRaw : null;
        if (title.length < 8) return res.status(400).json({ error: 'Title too short' });
        const u = req.sessionUser;
        const status = isPublisher(u) ? 'open' : 'pending_review';
        const r = await pool.query(
          `INSERT INTO tenders (title, authority, city, state, sector, value_hint, submission_deadline,
                                nit_ref, boq_available, status, summary, source_url, created_by)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
           RETURNING id, title, status, created_at`,
          [title, authority, city, state, sector, valueHint, deadline, nitRef, boq, status, summary, sourceUrl, u.id]
        );
        await audit(req, 'TENDER_CREATED', r.rows[0].id);
        res.status(201).json(r.rows[0]);
      } catch (e: any) {
        console.error('Tender create error:', e.message);
        res.status(500).json({ error: 'Could not create tender' });
      }
    }
  );

  app.post('/api/tenders/:id/watch', csrfProtection, requireAuth, async (req: any, res) => {
    try {
      if (!isUuid(req.params.id)) return res.status(400).json({ error: 'Invalid id' });
      const t = await pool.query(`SELECT id, status FROM tenders WHERE id = $1`, [req.params.id]);
      if (!t.rowCount || !['open', 'awarded', 'closed'].includes(t.rows[0].status)) {
        return res.status(404).json({ error: 'Tender not found' });
      }
      await pool.query(
        `INSERT INTO tender_watchlist (user_id, tender_id) VALUES ($1,$2)
         ON CONFLICT (user_id, tender_id) DO NOTHING`,
        [req.sessionUser.id, req.params.id]
      );
      res.status(201).json({ ok: true });
    } catch (e: any) {
      res.status(500).json({ error: 'Could not add to watchlist' });
    }
  });

  app.get('/api/tenders/me/watchlist', requireAuth, async (req: any, res) => {
    try {
      const rows = await pool.query(
        `SELECT t.id, t.title, t.authority, t.city, t.submission_deadline, t.status, t.value_hint, w.created_at AS watched_at
         FROM tender_watchlist w
         JOIN tenders t ON t.id = w.tender_id
         WHERE w.user_id = $1
         ORDER BY w.created_at DESC LIMIT 100`,
        [req.sessionUser.id]
      );
      res.json({ watchlist: rows.rows });
    } catch {
      res.status(500).json({ error: 'Could not load watchlist' });
    }
  });

  app.patch(
    '/api/tenders/:id/status',
    csrfProtection,
    requireAuth,
    requireRole(...PUBLISHERS, 'editor'),
    async (req: any, res) => {
      try {
        if (!isUuid(req.params.id)) return res.status(400).json({ error: 'Invalid id' });
        const status = plain(req.body?.status, 40);
        if (!['open', 'closed', 'awarded', 'cancelled', 'hidden', 'pending_review'].includes(status)) {
          return res.status(400).json({ error: 'Invalid status' });
        }
        const r = await pool.query(
          `UPDATE tenders SET status = $1, updated_at = now() WHERE id = $2 RETURNING id, status`,
          [status, req.params.id]
        );
        if (!r.rowCount) return res.status(404).json({ error: 'Not found' });
        await audit(req, 'TENDER_STATUS_UPDATED', req.params.id);
        res.json(r.rows[0]);
      } catch {
        res.status(500).json({ error: 'Could not update status' });
      }
    }
  );
}
