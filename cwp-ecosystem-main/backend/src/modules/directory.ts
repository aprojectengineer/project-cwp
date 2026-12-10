import type { Express } from 'express';
import type { ModuleDeps } from './types';
import { str, plain, isUuid, paging, likeTerm, audit, isPublisher, isReviewer, REVIEWERS, PUBLISHERS } from './util';

const BUSINESS_TYPES = ['manufacturer', 'distributor', 'dealer', 'retailer', 'contractor', 'consultant', 'freelancer'];
const GSTIN_RE = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
const PAN_RE = /^[A-Z]{5}[0-9]{4}[A-Z]$/;
const last10 = (p: string) => p.replace(/\D/g, '').slice(-10);

// Columns safe to show publicly. gstin / pan are intentionally excluded.
const PUBLIC_COLS = `b.id, b.name, b.trade_name, b.business_type, b.description, b.address, b.city, b.state,
  b.pincode, b.phone, b.whatsapp, b.email, b.website, b.year_established, b.verification_level,
  b.created_at, b.owner_id, c.name AS category, c.slug AS category_slug,
  (SELECT ROUND(AVG(r.rating)::numeric, 1) FROM dir_reviews r WHERE r.business_id = b.id AND r.status = 'approved') AS avg_rating,
  (SELECT COUNT(*)::int FROM dir_reviews r WHERE r.business_id = b.id AND r.status = 'approved') AS review_count`;

export function registerDirectoryRoutes(app: Express, d: ModuleDeps) {
  const { pool, csrfProtection, requireAuth, requireRole, sanitizeHtml, safeUrl, validateEmail, validatePhone } = d;

  const shape = (r: any) => {
    const { owner_id, ...rest } = r;
    return { ...rest, avg_rating: r.avg_rating == null ? null : Number(r.avg_rating) };
  };

  const canManage = (user: any, biz: any) =>
    !!user && (isPublisher(user) || biz.owner_id === user.id || biz.created_by === user.id);

  // ---------- Public ----------

  app.get('/api/directory/categories', async (_req, res) => {
    try {
      const r = await pool.query(
        `SELECT id, parent_id, name, slug FROM dir_categories ORDER BY COALESCE(sort_order, 0), name`
      );
      res.json({ categories: r.rows });
    } catch (e: any) {
      console.error('Directory categories error:', e.message);
      res.status(500).json({ error: 'Could not load categories' });
    }
  });

  app.get('/api/directory/businesses', async (req, res) => {
    try {
      const q = str(req.query.q, 80);
      const category = str(req.query.category, 80);
      const city = str(req.query.city, 80);
      const state = str(req.query.state, 80);
      const type = str(req.query.business_type, 30);
      const minLevel = Math.min(Math.max(Number(req.query.min_verification) || 0, 0), 5);
      const { limit, offset } = paging(req.query);

      const conds = [`b.status = 'published'`];
      const params: any[] = [];
      const add = (sql: string, val: any) => {
        params.push(val);
        conds.push(sql.replace(/\$n/g, `$${params.length}`));
      };
      if (q) add(`(LOWER(b.name) LIKE $n OR LOWER(COALESCE(b.trade_name,'')) LIKE $n OR LOWER(COALESCE(b.description,'')) LIKE $n OR LOWER(COALESCE(b.city,'')) LIKE $n OR LOWER(COALESCE(c.name,'')) LIKE $n)`, likeTerm(q));
      if (category) add(`(c.slug = $n OR p.slug = $n)`, category);
      if (city) add(`LOWER(b.city) LIKE $n`, likeTerm(city));
      if (state) add(`b.state = $n`, state);
      if (type && BUSINESS_TYPES.includes(type)) add(`b.business_type = $n`, type);
      if (minLevel > 0) add(`b.verification_level >= $n`, minLevel);

      const from = `FROM dir_businesses b
        LEFT JOIN dir_categories c ON c.id = b.category_id
        LEFT JOIN dir_categories p ON p.id = c.parent_id
        WHERE ${conds.join(' AND ')}`;

      const total = await pool.query(`SELECT COUNT(*)::int AS total ${from}`, params);
      const rows = await pool.query(
        `SELECT ${PUBLIC_COLS} ${from}
         ORDER BY b.verification_level DESC, b.created_at DESC
         LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
        [...params, limit, offset]
      );
      res.json({ businesses: rows.rows.map(shape), total: total.rows[0].total, limit, offset });
    } catch (e: any) {
      console.error('Directory list error:', e.message);
      res.status(500).json({ error: 'Could not load businesses' });
    }
  });

  // Declared before /:id so "mine" is not parsed as an id.
  app.get('/api/directory/businesses/mine', requireAuth, async (req: any, res) => {
    try {
      const r = await pool.query(
        `SELECT b.id, b.name, b.city, b.state, b.status, b.review_note, b.verification_level, b.created_at
         FROM dir_businesses b WHERE b.owner_id = $1 OR b.created_by = $1 ORDER BY b.created_at DESC`,
        [req.sessionUser.id]
      );
      res.json({ businesses: r.rows });
    } catch (e: any) {
      res.status(500).json({ error: 'Could not load your listings' });
    }
  });

  app.get('/api/directory/businesses/:id', async (req: any, res) => {
    try {
      if (!isUuid(req.params.id)) return res.status(404).json({ error: 'Business not found' });
      const r = await pool.query(
        `SELECT ${PUBLIC_COLS}, b.status, b.created_by,
                (b.gstin IS NOT NULL) AS gstin_provided, (b.pan IS NOT NULL) AS pan_provided
         FROM dir_businesses b LEFT JOIN dir_categories c ON c.id = b.category_id WHERE b.id = $1`,
        [req.params.id]
      );
      if (!r.rowCount) return res.status(404).json({ error: 'Business not found' });
      const row = r.rows[0];
      const viewer = req.sessionUser;
      const mayView = row.status === 'published' || isReviewer(viewer) || (viewer && canManage(viewer, row));
      if (!mayView) return res.status(404).json({ error: 'Business not found' });

      const reviews = await pool.query(
        `SELECT r.id, r.rating, r.body, r.created_at, u.username AS reviewer
         FROM dir_reviews r JOIN users u ON u.id = r.user_id
         WHERE r.business_id = $1 AND r.status = 'approved' ORDER BY r.created_at DESC LIMIT 50`,
        [req.params.id]
      );
      const { created_by, ...pub } = row;
      res.json({
        ...shape(pub),
        status: row.status,
        can_manage: !!viewer && canManage(viewer, row),
        reviews: reviews.rows,
      });
    } catch (e: any) {
      console.error('Directory detail error:', e.message);
      res.status(500).json({ error: 'Could not load business' });
    }
  });

  // ---------- Authenticated: create / edit / claim ----------

  app.post('/api/directory/businesses', csrfProtection, requireAuth, async (req: any, res) => {
    try {
      const b = req.body || {};
      const name = plain(b.name, 150);
      const phone = last10(str(b.phone, 20));
      if (name.length < 2) return res.status(400).json({ error: 'Business name is required' });
      if (!validatePhone(phone)) return res.status(400).json({ error: 'Enter a valid 10-digit Indian mobile number' });

      const type = str(b.business_type, 30) || 'dealer';
      if (!BUSINESS_TYPES.includes(type)) return res.status(400).json({ error: 'Invalid business type' });

      let categoryId: string | null = null;
      if (b.category_id) {
        if (!isUuid(b.category_id)) return res.status(400).json({ error: 'Invalid category' });
        const c = await pool.query(`SELECT id FROM dir_categories WHERE id = $1`, [b.category_id]);
        if (!c.rowCount) return res.status(400).json({ error: 'Category not found' });
        categoryId = b.category_id;
      }

      const email = str(b.email, 120).toLowerCase();
      if (email && !validateEmail(email)) return res.status(400).json({ error: 'Invalid email' });
      const website = b.website ? safeUrl(str(b.website, 200)) : null;
      if (b.website && !website) return res.status(400).json({ error: 'Invalid website URL' });
      const whatsapp = b.whatsapp ? last10(str(b.whatsapp, 20)) : null;
      if (whatsapp && !validatePhone(whatsapp)) return res.status(400).json({ error: 'Invalid WhatsApp number' });
      const gstin = str(b.gstin, 15).toUpperCase() || null;
      if (gstin && !GSTIN_RE.test(gstin)) return res.status(400).json({ error: 'Invalid GSTIN format' });
      const pan = str(b.pan, 10).toUpperCase() || null;
      if (pan && !PAN_RE.test(pan)) return res.status(400).json({ error: 'Invalid PAN format' });
      const year = b.year_established ? Number(b.year_established) : null;
      if (year !== null && (!Number.isInteger(year) || year < 1900 || year > new Date().getFullYear())) {
        return res.status(400).json({ error: 'Invalid year established' });
      }

      // Duplicate detection: same name + phone must be claimed, not re-created.
      const dup = await pool.query(
        `SELECT id FROM dir_businesses WHERE phone = $1 AND LOWER(name) = LOWER($2) AND status <> 'rejected' LIMIT 1`,
        [phone, name]
      );
      if (dup.rowCount) {
        return res.status(409).json({
          error: 'This business is already listed. Use "Claim this business" instead.',
          existing_id: dup.rows[0].id,
        });
      }

      const status = isPublisher(req.sessionUser) ? 'published' : 'pending_review';
      const ins = await pool.query(
        `INSERT INTO dir_businesses
           (name, trade_name, business_type, category_id, description, address, city, state, pincode,
            phone, whatsapp, email, website, year_established, gstin, pan, status, owner_id, created_by, published_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$18,
                 CASE WHEN $17 = 'published' THEN NOW() ELSE NULL END)
         RETURNING id, name, status`,
        [
          name, plain(b.trade_name, 150) || null, type, categoryId,
          plain(b.description, 2000) || null, str(b.address, 300) || null,
          str(b.city, 80) || null, str(b.state, 80) || null, str(b.pincode, 10) || null,
          phone, whatsapp, email || null, website, year, gstin, pan, status, req.sessionUser.id,
        ]
      );
      await audit(req, 'directory.create', ins.rows[0].id);
      res.status(201).json({
        ...ins.rows[0],
        message: status === 'published' ? 'Listing published.' : 'Listing submitted for review.',
      });
    } catch (e: any) {
      console.error('Directory create error:', e.message);
      res.status(500).json({ error: 'Could not create listing' });
    }
  });

  app.patch('/api/directory/businesses/:id', csrfProtection, requireAuth, async (req: any, res) => {
    try {
      if (!isUuid(req.params.id)) return res.status(404).json({ error: 'Business not found' });
      const cur = await pool.query(`SELECT id, owner_id, created_by, status FROM dir_businesses WHERE id = $1`, [req.params.id]);
      if (!cur.rowCount) return res.status(404).json({ error: 'Business not found' });
      if (!canManage(req.sessionUser, cur.rows[0])) return res.status(403).json({ error: 'You cannot edit this listing' });

      const b = req.body || {};
      const website = b.website ? safeUrl(str(b.website, 200)) : null;
      if (b.website && !website) return res.status(400).json({ error: 'Invalid website URL' });
      const phone = b.phone ? last10(str(b.phone, 20)) : null;
      if (phone && !validatePhone(phone)) return res.status(400).json({ error: 'Invalid phone' });
      const whatsapp = b.whatsapp ? last10(str(b.whatsapp, 20)) : null;
      if (whatsapp && !validatePhone(whatsapp)) return res.status(400).json({ error: 'Invalid WhatsApp number' });

      // Non-publishers re-enter review after editing a published listing.
      const backToReview = !isPublisher(req.sessionUser) && cur.rows[0].status === 'published';
      const r = await pool.query(
        `UPDATE dir_businesses SET
           description = COALESCE($1, description), address = COALESCE($2, address),
           phone = COALESCE($3, phone), whatsapp = COALESCE($4, whatsapp), website = COALESCE($5, website),
           status = CASE WHEN $6 THEN 'pending_review' ELSE status END, updated_at = NOW()
         WHERE id = $7 RETURNING id, status`,
        [
          b.description !== undefined ? plain(b.description, 2000) : null,
          b.address !== undefined ? str(b.address, 300) : null, phone, whatsapp, website, backToReview, req.params.id,
        ]
      );
      await audit(req, 'directory.edit', req.params.id);
      res.json({ ...r.rows[0], message: backToReview ? 'Saved. Changes are pending re-review.' : 'Saved.' });
    } catch (e: any) {
      console.error('Directory edit error:', e.message);
      res.status(500).json({ error: 'Could not update listing' });
    }
  });

  app.post('/api/directory/businesses/:id/claim', csrfProtection, requireAuth, async (req: any, res) => {
    try {
      if (!isUuid(req.params.id)) return res.status(404).json({ error: 'Business not found' });
      const biz = await pool.query(`SELECT id, owner_id FROM dir_businesses WHERE id = $1 AND status = 'published'`, [req.params.id]);
      if (!biz.rowCount) return res.status(404).json({ error: 'Business not found' });
      if (biz.rows[0].owner_id === req.sessionUser.id) return res.status(400).json({ error: 'You already own this listing' });
      await pool.query(
        `INSERT INTO dir_claims (business_id, user_id, note) VALUES ($1, $2, $3) ON CONFLICT (business_id, user_id) DO NOTHING`,
        [req.params.id, req.sessionUser.id, str(req.body?.note, 500) || null]
      );
      res.status(201).json({ ok: true, message: 'Claim submitted. Our team will verify and contact you.' });
    } catch (e: any) {
      res.status(500).json({ error: 'Could not submit claim' });
    }
  });

  // ---------- Enquiries & reviews ----------

  app.post('/api/directory/businesses/:id/enquiries', csrfProtection, requireAuth, async (req: any, res) => {
    try {
      if (!isUuid(req.params.id)) return res.status(404).json({ error: 'Business not found' });
      const name = str(req.body?.name, 100);
      const phone = last10(str(req.body?.phone, 20));
      const message = plain(req.body?.message, 1000);
      if (!name || !message) return res.status(400).json({ error: 'Name and message are required' });
      if (!validatePhone(phone)) return res.status(400).json({ error: 'Enter a valid 10-digit mobile number' });

      const biz = await pool.query(`SELECT id FROM dir_businesses WHERE id = $1 AND status = 'published'`, [req.params.id]);
      if (!biz.rowCount) return res.status(404).json({ error: 'Business not found' });

      // Simple abuse control: max 5 enquiries per user per hour.
      const recent = await pool.query(
        `SELECT COUNT(*)::int AS n FROM dir_enquiries WHERE user_id = $1 AND created_at > NOW() - INTERVAL '1 hour'`,
        [req.sessionUser.id]
      );
      if (recent.rows[0].n >= 5) return res.status(429).json({ error: 'Too many enquiries. Please try again later.' });

      await pool.query(
        `INSERT INTO dir_enquiries (business_id, user_id, name, phone, message) VALUES ($1,$2,$3,$4,$5)`,
        [req.params.id, req.sessionUser.id, name, phone, message]
      );
      res.status(201).json({ ok: true, message: 'Enquiry sent to the business.' });
    } catch (e: any) {
      console.error('Enquiry error:', e.message);
      res.status(500).json({ error: 'Could not send enquiry' });
    }
  });

  app.get('/api/directory/businesses/:id/enquiries', requireAuth, async (req: any, res) => {
    try {
      if (!isUuid(req.params.id)) return res.status(404).json({ error: 'Business not found' });
      const biz = await pool.query(`SELECT id, owner_id, created_by FROM dir_businesses WHERE id = $1`, [req.params.id]);
      if (!biz.rowCount) return res.status(404).json({ error: 'Business not found' });
      if (!canManage(req.sessionUser, biz.rows[0])) return res.status(403).json({ error: 'Not allowed' });
      const r = await pool.query(
        `SELECT id, name, phone, message, created_at FROM dir_enquiries WHERE business_id = $1 ORDER BY created_at DESC LIMIT 100`,
        [req.params.id]
      );
      res.json({ enquiries: r.rows });
    } catch (e: any) {
      res.status(500).json({ error: 'Could not load enquiries' });
    }
  });

  app.post('/api/directory/businesses/:id/reviews', csrfProtection, requireAuth, async (req: any, res) => {
    try {
      if (!isUuid(req.params.id)) return res.status(404).json({ error: 'Business not found' });
      const rating = Number(req.body?.rating);
      if (!Number.isInteger(rating) || rating < 1 || rating > 5) return res.status(400).json({ error: 'Rating must be 1 to 5' });
      const body = plain(req.body?.body, 1500) || null;

      const biz = await pool.query(`SELECT id, owner_id, created_by FROM dir_businesses WHERE id = $1 AND status = 'published'`, [req.params.id]);
      if (!biz.rowCount) return res.status(404).json({ error: 'Business not found' });
      if (canManage(req.sessionUser, biz.rows[0]) && !isPublisher(req.sessionUser)) {
        return res.status(403).json({ error: 'You cannot review your own business' });
      }
      const ins = await pool.query(
        `INSERT INTO dir_reviews (business_id, user_id, rating, body) VALUES ($1,$2,$3,$4)
         ON CONFLICT (business_id, user_id) DO NOTHING RETURNING id`,
        [req.params.id, req.sessionUser.id, rating, body]
      );
      if (!ins.rowCount) return res.status(409).json({ error: 'You have already reviewed this business' });
      res.status(201).json({ ok: true, message: 'Thanks! Your review will appear after moderation.' });
    } catch (e: any) {
      console.error('Review error:', e.message);
      res.status(500).json({ error: 'Could not submit review' });
    }
  });

  // ---------- Staff ----------

  app.get('/api/directory/admin/businesses', requireAuth, requireRole(...REVIEWERS), async (req, res) => {
    try {
      const status = str(req.query.status, 20) || 'pending_review';
      const r = await pool.query(
        `SELECT b.id, b.name, b.business_type, b.city, b.state, b.phone, b.status, b.verification_level,
                (b.gstin IS NOT NULL) AS has_gstin, (b.pan IS NOT NULL) AS has_pan, b.created_at, b.review_note,
                c.name AS category
         FROM dir_businesses b LEFT JOIN dir_categories c ON c.id = b.category_id
         WHERE ($1 = 'all' OR b.status = $1) ORDER BY b.created_at DESC LIMIT 100`,
        [status]
      );
      res.json({ businesses: r.rows });
    } catch (e: any) {
      res.status(500).json({ error: 'Could not load queue' });
    }
  });

  app.patch('/api/directory/businesses/:id/status', csrfProtection, requireAuth, requireRole(...PUBLISHERS), async (req: any, res) => {
    try {
      if (!isUuid(req.params.id)) return res.status(404).json({ error: 'Business not found' });
      const status = str(req.body?.status, 20);
      if (!['published', 'rejected', 'pending_review', 'hidden'].includes(status)) return res.status(400).json({ error: 'Invalid status' });
      const r = await pool.query(
        `UPDATE dir_businesses SET status = $1, reviewed_by = $2, review_note = $3,
           published_at = CASE WHEN $1 = 'published' THEN COALESCE(published_at, NOW()) ELSE published_at END, updated_at = NOW()
         WHERE id = $4 RETURNING id, name, status`,
        [status, req.sessionUser.id, str(req.body?.review_note, 500) || null, req.params.id]
      );
      if (!r.rowCount) return res.status(404).json({ error: 'Business not found' });
      await audit(req, `directory.status.${status}`, req.params.id);
      res.json(r.rows[0]);
    } catch (e: any) {
      res.status(500).json({ error: 'Could not update status' });
    }
  });

  // Moderator may hide a listing (parity with Jobs workflow).
  app.patch('/api/directory/businesses/:id/hide', csrfProtection, requireAuth, requireRole('moderator', ...PUBLISHERS), async (req: any, res) => {
    try {
      if (!isUuid(req.params.id)) return res.status(404).json({ error: 'Business not found' });
      const hide = req.body?.hide !== false;
      const r = await pool.query(
        `UPDATE dir_businesses SET status = $1, updated_at = NOW() WHERE id = $2 RETURNING id, name, status`,
        [hide ? 'hidden' : 'published', req.params.id]
      );
      if (!r.rowCount) return res.status(404).json({ error: 'Business not found' });
      await audit(req, hide ? 'directory.hide' : 'directory.unhide', req.params.id);
      res.json(r.rows[0]);
    } catch (e: any) {
      res.status(500).json({ error: 'Could not update listing' });
    }
  });

  // Verification ladder, levels 0-3 in MVP (OTP / documents / bank match).
  app.patch('/api/directory/businesses/:id/verification', csrfProtection, requireAuth, requireRole('moderator', 'editor', ...PUBLISHERS), async (req: any, res) => {
    try {
      if (!isUuid(req.params.id)) return res.status(404).json({ error: 'Business not found' });
      const level = Number(req.body?.level);
      if (!Number.isInteger(level) || level < 0 || level > 3) return res.status(400).json({ error: 'Level must be 0 to 3' });
      if (level >= 2) {
        const docs = await pool.query(`SELECT (gstin IS NOT NULL OR pan IS NOT NULL) AS ok FROM dir_businesses WHERE id = $1`, [req.params.id]);
        if (docs.rowCount && !docs.rows[0].ok) return res.status(400).json({ error: 'Level 2+ needs a GSTIN or PAN on record' });
      }
      const r = await pool.query(
        `UPDATE dir_businesses SET verification_level = $1, updated_at = NOW() WHERE id = $2 RETURNING id, name, verification_level`,
        [level, req.params.id]
      );
      if (!r.rowCount) return res.status(404).json({ error: 'Business not found' });
      await audit(req, `directory.verify.L${level}`, req.params.id);
      res.json(r.rows[0]);
    } catch (e: any) {
      res.status(500).json({ error: 'Could not update verification' });
    }
  });

  app.get('/api/directory/admin/reviews', requireAuth, requireRole('moderator', ...PUBLISHERS), async (_req, res) => {
    try {
      const r = await pool.query(
        `SELECT r.id, r.rating, r.body, r.status, r.created_at, b.name AS business, u.username AS reviewer
         FROM dir_reviews r JOIN dir_businesses b ON b.id = r.business_id JOIN users u ON u.id = r.user_id
         WHERE r.status = 'pending_review' ORDER BY r.created_at LIMIT 100`
      );
      res.json({ reviews: r.rows });
    } catch (e: any) {
      res.status(500).json({ error: 'Could not load reviews' });
    }
  });

  app.patch('/api/directory/reviews/:id', csrfProtection, requireAuth, requireRole('moderator', ...PUBLISHERS), async (req: any, res) => {
    try {
      if (!isUuid(req.params.id)) return res.status(404).json({ error: 'Review not found' });
      const status = str(req.body?.status, 20);
      if (!['approved', 'rejected'].includes(status)) return res.status(400).json({ error: 'Status must be approved or rejected' });
      const r = await pool.query(`UPDATE dir_reviews SET status = $1, moderated_by = $2 WHERE id = $3 RETURNING id, status`, [status, req.sessionUser.id, req.params.id]);
      if (!r.rowCount) return res.status(404).json({ error: 'Review not found' });
      await audit(req, `directory.review.${status}`, req.params.id);
      res.json(r.rows[0]);
    } catch (e: any) {
      res.status(500).json({ error: 'Could not moderate review' });
    }
  });

  app.get('/api/directory/admin/claims', requireAuth, requireRole(...PUBLISHERS), async (_req, res) => {
    try {
      const r = await pool.query(
        `SELECT cl.id, cl.note, cl.created_at, b.name AS business, b.id AS business_id, u.username AS claimant, u.email
         FROM dir_claims cl JOIN dir_businesses b ON b.id = cl.business_id JOIN users u ON u.id = cl.user_id
         WHERE cl.status = 'pending' ORDER BY cl.created_at LIMIT 100`
      );
      res.json({ claims: r.rows });
    } catch (e: any) {
      res.status(500).json({ error: 'Could not load claims' });
    }
  });

  app.patch('/api/directory/claims/:id', csrfProtection, requireAuth, requireRole(...PUBLISHERS), async (req: any, res) => {
    const client = await pool.connect();
    try {
      if (!isUuid(req.params.id)) return res.status(404).json({ error: 'Claim not found' });
      const status = str(req.body?.status, 20);
      if (!['approved', 'rejected'].includes(status)) return res.status(400).json({ error: 'Status must be approved or rejected' });
      await client.query('BEGIN');
      const c = await client.query(
        `UPDATE dir_claims SET status = $1, reviewed_by = $2 WHERE id = $3 AND status = 'pending' RETURNING business_id, user_id`,
        [status, req.sessionUser.id, req.params.id]
      );
      if (!c.rowCount) {
        await client.query('ROLLBACK');
        return res.status(404).json({ error: 'Pending claim not found' });
      }
      if (status === 'approved') {
        await client.query(`UPDATE dir_businesses SET owner_id = $1, updated_at = NOW() WHERE id = $2`, [c.rows[0].user_id, c.rows[0].business_id]);
      }
      await client.query('COMMIT');
      await audit(req, `directory.claim.${status}`, req.params.id);
      res.json({ ok: true, status });
    } catch (e: any) {
      await client.query('ROLLBACK').catch(() => {});
      res.status(500).json({ error: 'Could not process claim' });
    } finally {
      client.release();
    }
  });

  app.get('/api/directory/enquiries/mine', requireAuth, async (req: any, res) => {
    try {
      const r = await pool.query(
        `SELECT e.id, e.message, e.created_at, b.id AS business_id, b.name AS business
         FROM dir_enquiries e JOIN dir_businesses b ON b.id = e.business_id
         WHERE e.user_id = $1 ORDER BY e.created_at DESC LIMIT 100`,
        [req.sessionUser.id]
      );
      res.json({ enquiries: r.rows });
    } catch (e: any) {
      res.status(500).json({ error: 'Could not load enquiries' });
    }
  });
}
