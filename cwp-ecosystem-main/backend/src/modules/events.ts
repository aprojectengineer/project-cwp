import crypto from 'crypto';
import type { Express } from 'express';
import type { ModuleDeps } from './types';
import { str, plain, isUuid, paging, likeTerm, slugify, audit, isPublisher, REVIEWERS, PUBLISHERS } from './util';

const EVENT_TYPES = ['expo', 'trade_show', 'conference', 'summit', 'workshop', 'webinar', 'site_visit', 'award', 'competition'];
const AUDIENCES = ['b2b', 'b2c', 'student', 'trade_only'];
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const validDate = (s: string) => DATE_RE.test(s) && !Number.isNaN(Date.parse(s));

export function registerEventsRoutes(app: Express, d: ModuleDeps) {
  const { pool, csrfProtection, requireAuth, requireRole, sanitizeHtml, safeUrl } = d;

  // Gallery images render in <img>; require https to avoid mixed content.
  const httpsUrl = (s: string) => {
    const u = safeUrl(s);
    return u && u.startsWith('https://') ? u : null;
  };

  async function loadEvent(idOrSlug: string) {
    const r = await pool.query(
      isUuid(idOrSlug)
        ? `SELECT * FROM evt_events WHERE id = $1`
        : `SELECT * FROM evt_events WHERE slug = $1`,
      [idOrSlug]
    );
    return r.rows[0] || null;
  }

  const isOwner = (u: any, ev: any) => !!u && (isPublisher(u) || ev.created_by === u.id);

  // ---------- Public discovery ----------

  app.get('/api/events', async (req, res) => {
    try {
      const q = str(req.query.q, 80);
      const type = str(req.query.type, 30);
      const city = str(req.query.city, 80);
      const state = str(req.query.state, 80);
      const category = str(req.query.category, 60);
      const when = str(req.query.when, 10) || 'upcoming'; // upcoming | past | all
      const free = req.query.free === 'true';
      const { limit, offset } = paging(req.query, 20, 50);

      const conds = [`e.status = 'published'`];
      const params: any[] = [];
      const add = (sql: string, v: any) => {
        params.push(v);
        conds.push(sql.replace(/\$n/g, `$${params.length}`));
      };
      if (when === 'upcoming') conds.push(`COALESCE(e.ends_on, e.starts_on) >= CURRENT_DATE`);
      if (when === 'past') conds.push(`COALESCE(e.ends_on, e.starts_on) < CURRENT_DATE`);
      if (q) add(`(LOWER(e.title) LIKE $n OR LOWER(COALESCE(e.description,'')) LIKE $n OR LOWER(COALESCE(e.venue,'')) LIKE $n OR LOWER(COALESCE(e.organiser_name,'')) LIKE $n)`, likeTerm(q));
      if (type && EVENT_TYPES.includes(type)) add(`e.event_type = $n`, type);
      if (city) add(`LOWER(e.city) LIKE $n`, likeTerm(city));
      if (state) add(`e.state = $n`, state);
      if (category) add(`LOWER(COALESCE(e.category,'')) LIKE $n`, likeTerm(category));
      if (free) conds.push(`e.is_free = TRUE`);

      const where = `WHERE ${conds.join(' AND ')}`;
      const total = await pool.query(`SELECT COUNT(*)::int AS total FROM evt_events e ${where}`, params);
      const order = when === 'past' ? 'e.starts_on DESC' : 'e.starts_on ASC';
      const rows = await pool.query(
        `SELECT e.id, e.slug, e.title, e.edition, e.event_type, e.category, e.venue, e.city, e.state,
                to_char(e.starts_on,'YYYY-MM-DD') AS starts_on, to_char(e.ends_on,'YYYY-MM-DD') AS ends_on, e.organiser_name, e.is_free, e.audience,
                (SELECT COUNT(*)::int FROM evt_exhibitors x WHERE x.event_id = e.id) AS exhibitor_count,
                (SELECT COUNT(*)::int FROM evt_gallery g WHERE g.event_id = e.id AND g.status = 'approved') AS gallery_count
         FROM evt_events e ${where} ORDER BY ${order}
         LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
        [...params, limit, offset]
      );
      res.json({ events: rows.rows, total: total.rows[0].total, limit, offset });
    } catch (e: any) {
      console.error('Events list error:', e.message);
      res.status(500).json({ error: 'Could not load events' });
    }
  });

  // Fixed-path routes first so they are not captured by /:slug.
  app.get('/api/events/mine/list', requireAuth, async (req: any, res) => {
    try {
      const r = await pool.query(
        `SELECT id, slug, title, status, to_char(starts_on,'YYYY-MM-DD') AS starts_on, review_note FROM evt_events WHERE created_by = $1 ORDER BY created_at DESC LIMIT 100`,
        [req.sessionUser.id]
      );
      res.json({ events: r.rows });
    } catch (e: any) {
      res.status(500).json({ error: 'Could not load your events' });
    }
  });

  app.get('/api/events/saved/list', requireAuth, async (req: any, res) => {
    try {
      const r = await pool.query(
        `SELECT e.id, e.slug, e.title, e.city, to_char(e.starts_on,'YYYY-MM-DD') AS starts_on FROM evt_saves s JOIN evt_events e ON e.id = s.event_id
         WHERE s.user_id = $1 AND e.status = 'published' ORDER BY e.starts_on`,
        [req.sessionUser.id]
      );
      res.json({ events: r.rows });
    } catch (e: any) {
      res.status(500).json({ error: 'Could not load saved events' });
    }
  });

  app.get('/api/events/registrations/mine', requireAuth, async (req: any, res) => {
    try {
      const r = await pool.query(
        `SELECT r.id, r.kind, r.pass_code, r.created_at, e.title, e.slug, to_char(e.starts_on,'YYYY-MM-DD') AS starts_on, e.city
         FROM evt_registrations r JOIN evt_events e ON e.id = r.event_id
         WHERE r.user_id = $1 ORDER BY r.created_at DESC`,
        [req.sessionUser.id]
      );
      res.json({ registrations: r.rows });
    } catch (e: any) {
      res.status(500).json({ error: 'Could not load registrations' });
    }
  });

  app.get('/api/events/admin/queue', requireAuth, requireRole(...REVIEWERS), async (req, res) => {
    try {
      const status = str(req.query.status, 20) || 'pending_review';
      const r = await pool.query(
        `SELECT e.id, e.slug, e.title, e.event_type, e.city, to_char(e.starts_on,'YYYY-MM-DD') AS starts_on, e.status, e.website, e.review_note, u.username AS submitted_by
         FROM evt_events e LEFT JOIN users u ON u.id = e.created_by
         WHERE ($1 = 'all' OR e.status = $1) ORDER BY e.created_at DESC LIMIT 100`,
        [status]
      );
      res.json({ events: r.rows });
    } catch (e: any) {
      res.status(500).json({ error: 'Could not load queue' });
    }
  });

  app.get('/api/events/admin/gallery', requireAuth, requireRole('moderator', ...PUBLISHERS), async (_req, res) => {
    try {
      const r = await pool.query(
        `SELECT g.id, g.image_url, g.caption, g.tag, g.created_at, e.title AS event
         FROM evt_gallery g JOIN evt_events e ON e.id = g.event_id
         WHERE g.status = 'pending_review' ORDER BY g.created_at LIMIT 100`
      );
      res.json({ items: r.rows });
    } catch (e: any) {
      res.status(500).json({ error: 'Could not load gallery queue' });
    }
  });

  app.get('/api/events/:slug', async (req: any, res) => {
    try {
      const ev = await loadEvent(str(req.params.slug, 120));
      if (!ev) return res.status(404).json({ error: 'Event not found' });
      const v = req.sessionUser;
      const mayView = ev.status === 'published' || (v && (REVIEWERS.includes(v.role) || ev.created_by === v.id));
      if (!mayView) return res.status(404).json({ error: 'Event not found' });

      const [ex, sp, ga] = await Promise.all([
        pool.query(`SELECT id, name, category, booth, website FROM evt_exhibitors WHERE event_id = $1 ORDER BY name`, [ev.id]),
        pool.query(`SELECT id, name, topic, bio, session_time FROM evt_speakers WHERE event_id = $1 ORDER BY created_at`, [ev.id]),
        pool.query(`SELECT id, image_url, caption, tag FROM evt_gallery WHERE event_id = $1 AND status = 'approved' ORDER BY created_at DESC LIMIT 200`, [ev.id]),
      ]);

      let saved = false;
      let registrations: string[] = [];
      if (v) {
        saved = !!(await pool.query(`SELECT 1 FROM evt_saves WHERE user_id = $1 AND event_id = $2`, [v.id, ev.id])).rowCount;
        registrations = (await pool.query(`SELECT kind FROM evt_registrations WHERE user_id = $1 AND event_id = $2`, [v.id, ev.id])).rows.map((r: any) => r.kind);
      }
      const ymd = (d: any) =>
        d instanceof Date
          ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
          : d;
      const { created_by, reviewed_by, ...pub } = ev;
      pub.starts_on = ymd(pub.starts_on);
      pub.ends_on = ymd(pub.ends_on);
      res.json({
        ...pub,
        exhibitors: ex.rows,
        speakers: sp.rows,
        gallery: ga.rows,
        saved,
        my_registrations: registrations,
        can_manage: isOwner(v, ev),
        verify_notice: 'Dates and prices can change. Always confirm on the official event website.',
      });
    } catch (e: any) {
      console.error('Event detail error:', e.message);
      res.status(500).json({ error: 'Could not load event' });
    }
  });

  // ---------- Create / manage ----------

  app.post('/api/events', csrfProtection, requireAuth, async (req: any, res) => {
    try {
      const b = req.body || {};
      const title = plain(b.title, 200);
      const startsOn = str(b.starts_on, 10);
      const endsOn = str(b.ends_on, 10);
      if (title.length < 3) return res.status(400).json({ error: 'Event name is required' });
      if (!validDate(startsOn)) return res.status(400).json({ error: 'Start date is required (YYYY-MM-DD)' });
      if (endsOn && (!validDate(endsOn) || endsOn < startsOn)) return res.status(400).json({ error: 'End date must be on or after the start date' });
      const type = str(b.event_type, 30) || 'expo';
      if (!EVENT_TYPES.includes(type)) return res.status(400).json({ error: 'Invalid event type' });
      const audience = str(b.audience, 20) || 'b2b';
      if (!AUDIENCES.includes(audience)) return res.status(400).json({ error: 'Invalid audience' });
      const website = b.website ? safeUrl(str(b.website, 300)) : null;
      if (b.website && !website) return res.status(400).json({ error: 'Invalid website URL' });

      const status = isPublisher(req.sessionUser) ? 'published' : 'pending_review';
      const r = await pool.query(
        `INSERT INTO evt_events
           (slug, title, edition, event_type, category, description, venue, city, state, starts_on, ends_on,
            organiser_name, website, is_free, ticket_info, audience, status, created_by, published_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,
                 CASE WHEN $17 = 'published' THEN NOW() ELSE NULL END)
         RETURNING id, slug, title, status`,
        [
          slugify(title), title, str(b.edition, 40) || null, type, str(b.category, 60) || null,
          plain(b.description, 4000) || null, str(b.venue, 200) || null,
          str(b.city, 80) || null, str(b.state, 80) || null, startsOn, endsOn || null,
          plain(b.organiser_name, 150) || null, website, b.is_free !== false,
          plain(b.ticket_info, 300) || null, audience, status, req.sessionUser.id,
        ]
      );
      await audit(req, 'events.create', r.rows[0].id);
      res.status(201).json({
        ...r.rows[0],
        message: status === 'published' ? 'Event published.' : 'Event submitted for review.',
      });
    } catch (e: any) {
      console.error('Event create error:', e.message);
      res.status(500).json({ error: 'Could not create event' });
    }
  });

  app.patch('/api/events/:id/status', csrfProtection, requireAuth, requireRole('moderator', ...PUBLISHERS), async (req: any, res) => {
    try {
      if (!isUuid(req.params.id)) return res.status(404).json({ error: 'Event not found' });
      const status = str(req.body?.status, 20);
      if (!['published', 'rejected', 'pending_review', 'hidden'].includes(status)) return res.status(400).json({ error: 'Invalid status' });
      if (req.sessionUser.role === 'moderator' && status !== 'hidden') {
        return res.status(403).json({ error: 'Moderators can only hide events' });
      }
      const r = await pool.query(
        `UPDATE evt_events SET status = $1, reviewed_by = $2, review_note = $3,
           published_at = CASE WHEN $1 = 'published' THEN COALESCE(published_at, NOW()) ELSE published_at END, updated_at = NOW()
         WHERE id = $4 RETURNING id, slug, title, status`,
        [status, req.sessionUser.id, str(req.body?.review_note, 500) || null, req.params.id]
      );
      if (!r.rowCount) return res.status(404).json({ error: 'Event not found' });
      await audit(req, `events.status.${status}`, req.params.id);
      res.json(r.rows[0]);
    } catch (e: any) {
      res.status(500).json({ error: 'Could not update status' });
    }
  });

  // Exhibitors, speakers and gallery items: event owner or Admin/Chief.
  async function ownedEvent(req: any, res: any) {
    if (!isUuid(req.params.id)) {
      res.status(404).json({ error: 'Event not found' });
      return null;
    }
    const ev = await loadEvent(req.params.id);
    if (!ev) {
      res.status(404).json({ error: 'Event not found' });
      return null;
    }
    if (!isOwner(req.sessionUser, ev)) {
      res.status(403).json({ error: 'Only the event owner can do this' });
      return null;
    }
    return ev;
  }

  app.post('/api/events/:id/exhibitors', csrfProtection, requireAuth, async (req: any, res) => {
    try {
      const ev = await ownedEvent(req, res);
      if (!ev) return;
      const name = plain(req.body?.name, 150);
      if (!name) return res.status(400).json({ error: 'Exhibitor name is required' });
      const website = req.body?.website ? safeUrl(str(req.body.website, 300)) : null;
      if (req.body?.website && !website) return res.status(400).json({ error: 'Invalid website URL' });
      const r = await pool.query(
        `INSERT INTO evt_exhibitors (event_id, name, category, booth, website) VALUES ($1,$2,$3,$4,$5) RETURNING id, name`,
        [ev.id, name, str(req.body?.category, 60) || null, str(req.body?.booth, 30) || null, website]
      );
      res.status(201).json(r.rows[0]);
    } catch (e: any) {
      res.status(500).json({ error: 'Could not add exhibitor' });
    }
  });

  app.post('/api/events/:id/speakers', csrfProtection, requireAuth, async (req: any, res) => {
    try {
      const ev = await ownedEvent(req, res);
      if (!ev) return;
      const name = plain(req.body?.name, 120);
      if (!name) return res.status(400).json({ error: 'Speaker name is required' });
      const r = await pool.query(
        `INSERT INTO evt_speakers (event_id, name, topic, bio, session_time) VALUES ($1,$2,$3,$4,$5) RETURNING id, name`,
        [ev.id, name, plain(req.body?.topic, 200) || null, plain(req.body?.bio, 600) || null, str(req.body?.session_time, 60) || null]
      );
      res.status(201).json(r.rows[0]);
    } catch (e: any) {
      res.status(500).json({ error: 'Could not add speaker' });
    }
  });

  // Gallery: image URL only (no file storage yet). Needs moderation before display.
  app.post('/api/events/:id/gallery', csrfProtection, requireAuth, async (req: any, res) => {
    try {
      const ev = await ownedEvent(req, res);
      if (!ev) return;
      const url = httpsUrl(str(req.body?.image_url, 500));
      if (!url) return res.status(400).json({ error: 'A valid https image URL is required' });
      const status = isPublisher(req.sessionUser) ? 'approved' : 'pending_review';
      const r = await pool.query(
        `INSERT INTO evt_gallery (event_id, image_url, caption, tag, status, added_by) VALUES ($1,$2,$3,$4,$5,$6) RETURNING id, status`,
        [ev.id, url, plain(req.body?.caption, 200) || null, str(req.body?.tag, 40) || null, status, req.sessionUser.id]
      );
      res.status(201).json({ ...r.rows[0], message: status === 'approved' ? 'Photo added.' : 'Photo submitted for moderation.' });
    } catch (e: any) {
      res.status(500).json({ error: 'Could not add photo' });
    }
  });

  app.patch('/api/events/gallery/:itemId', csrfProtection, requireAuth, requireRole('moderator', ...PUBLISHERS), async (req: any, res) => {
    try {
      if (!isUuid(req.params.itemId)) return res.status(404).json({ error: 'Photo not found' });
      const status = str(req.body?.status, 20);
      if (!['approved', 'rejected'].includes(status)) return res.status(400).json({ error: 'Status must be approved or rejected' });
      const r = await pool.query(`UPDATE evt_gallery SET status = $1, moderated_by = $2 WHERE id = $3 RETURNING id, status`, [status, req.sessionUser.id, req.params.itemId]);
      if (!r.rowCount) return res.status(404).json({ error: 'Photo not found' });
      await audit(req, `events.gallery.${status}`, req.params.itemId);
      res.json(r.rows[0]);
    } catch (e: any) {
      res.status(500).json({ error: 'Could not moderate photo' });
    }
  });

  // ---------- Visitors ----------

  app.post('/api/events/:id/register', csrfProtection, requireAuth, async (req: any, res) => {
    try {
      if (!isUuid(req.params.id)) return res.status(404).json({ error: 'Event not found' });
      const ev = await pool.query(`SELECT id, is_free FROM evt_events WHERE id = $1 AND status = 'published'`, [req.params.id]);
      if (!ev.rowCount) return res.status(404).json({ error: 'Event not found' });
      const kind = str(req.body?.kind, 10) || 'visitor';
      if (!['visitor', 'booth'].includes(kind)) return res.status(400).json({ error: 'Invalid registration type' });
      // MVP has no payment gateway: only free events can issue passes.
      if (kind === 'visitor' && !ev.rows[0].is_free) {
        return res.status(400).json({ error: 'This is a paid event. Please book on the official event website.' });
      }
      const passCode = kind === 'visitor' ? `EVT-${crypto.randomBytes(4).toString('hex').toUpperCase()}` : null;
      const r = await pool.query(
        `INSERT INTO evt_registrations (event_id, user_id, kind, pass_code, message) VALUES ($1,$2,$3,$4,$5)
         ON CONFLICT (event_id, user_id, kind) DO NOTHING RETURNING id, kind, pass_code`,
        [req.params.id, req.sessionUser.id, kind, passCode, plain(req.body?.message, 500) || null]
      );
      if (!r.rowCount) return res.status(409).json({ error: 'You have already registered' });
      res.status(201).json({
        ...r.rows[0],
        message: kind === 'visitor' ? 'You are registered. Keep your pass code.' : 'Booth enquiry sent to the organiser.',
      });
    } catch (e: any) {
      console.error('Register error:', e.message);
      res.status(500).json({ error: 'Could not register' });
    }
  });

  app.post('/api/events/:id/save', csrfProtection, requireAuth, async (req: any, res) => {
    try {
      if (!isUuid(req.params.id)) return res.status(404).json({ error: 'Event not found' });
      const ev = await pool.query(`SELECT id FROM evt_events WHERE id = $1 AND status = 'published'`, [req.params.id]);
      if (!ev.rowCount) return res.status(404).json({ error: 'Event not found' });
      await pool.query(`INSERT INTO evt_saves (user_id, event_id) VALUES ($1,$2) ON CONFLICT DO NOTHING`, [req.sessionUser.id, req.params.id]);
      res.status(201).json({ ok: true });
    } catch (e: any) {
      res.status(500).json({ error: 'Could not save event' });
    }
  });

  app.delete('/api/events/:id/save', csrfProtection, requireAuth, async (req: any, res) => {
    try {
      if (!isUuid(req.params.id)) return res.status(404).json({ error: 'Event not found' });
      await pool.query(`DELETE FROM evt_saves WHERE user_id = $1 AND event_id = $2`, [req.sessionUser.id, req.params.id]);
      res.json({ ok: true });
    } catch (e: any) {
      res.status(500).json({ error: 'Could not remove saved event' });
    }
  });
}
