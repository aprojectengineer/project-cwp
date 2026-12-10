import type { Express } from 'express';
import type { ModuleDeps } from './types';
import { str, plain, isUuid, paging, likeTerm, audit, isPublisher, REVIEWERS, PUBLISHERS } from './util';

export function registerProductGalleryRoutes(app: Express, d: ModuleDeps) {
  const { pool, csrfProtection, requireAuth, requireRole, sanitizeHtml, safeUrl, validateEmail } = d;

  app.get('/api/products', async (req, res) => {
    try {
      const q = str(req.query.q, 80);
      const category = str(req.query.category, 80);
      const { limit, offset } = paging(req.query, 20, 50);
      const conds = [`p.status = 'published'`];
      const params: any[] = [];
      const add = (sql: string, v: any) => {
        params.push(v);
        conds.push(sql.replace(/\$n/g, `$${params.length}`));
      };
      if (q) add(`(LOWER(p.name) LIKE $n OR LOWER(COALESCE(p.brand,'')) LIKE $n OR LOWER(COALESCE(p.description,'')) LIKE $n)`, likeTerm(q));
      if (category) add(`LOWER(p.category) = LOWER($n)`, category);
      const where = `WHERE ${conds.join(' AND ')}`;
      const total = await pool.query(`SELECT COUNT(*)::int AS total FROM product_items p ${where}`, params);
      const rows = await pool.query(
        `SELECT p.id, p.name, p.brand, p.category, p.city, p.price_hint, p.tags, p.image_urls,
                p.verified, p.women_led, p.enquiries_count, p.creator_name, p.published_at, p.created_at
         FROM product_items p ${where}
         ORDER BY p.published_at DESC NULLS LAST LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
        [...params, limit, offset]
      );
      res.json({ products: rows.rows, total: total.rows[0].total, limit, offset });
    } catch (e: any) {
      console.error('Products list error:', e.message);
      res.status(500).json({ error: 'Could not load products' });
    }
  });

  app.get('/api/products/:id', async (req, res) => {
    try {
      if (!isUuid(req.params.id)) return res.status(400).json({ error: 'Invalid id' });
      const r = await pool.query(
        `SELECT id, name, brand, category, city, price_hint, description, tags, image_urls,
                verified, women_led, enquiries_count, creator_name, status, published_at, created_at
         FROM product_items WHERE id = $1`,
        [req.params.id]
      );
      if (!r.rowCount || r.rows[0].status !== 'published') return res.status(404).json({ error: 'Product not found' });
      res.json({ product: r.rows[0] });
    } catch {
      res.status(500).json({ error: 'Could not load product' });
    }
  });

  app.post('/api/products', csrfProtection, requireAuth, async (req: any, res) => {
    try {
      const name = plain(req.body?.name, 160);
      const brand = plain(req.body?.brand, 120);
      const category = plain(req.body?.category, 80) || 'General';
      const city = plain(req.body?.city, 80);
      const priceHint = plain(req.body?.priceHint || req.body?.price_hint, 80);
      const description = sanitizeHtml(String(req.body?.description || '').slice(0, 4000));
      const womenLed = !!req.body?.womenLed || !!req.body?.women_led;
      const tags = Array.isArray(req.body?.tags)
        ? req.body.tags.map((x: any) => plain(x, 40)).filter(Boolean).slice(0, 10)
        : [];
      const imageUrls = Array.isArray(req.body?.imageUrls || req.body?.image_urls)
        ? (req.body.imageUrls || req.body.image_urls)
            .map((u: any) => safeUrl(String(u)))
            .filter((u: string | null): u is string => !!u && u.startsWith('https://'))
            .slice(0, 8)
        : [];
      if (name.length < 3) return res.status(400).json({ error: 'Name too short' });
      const u = req.sessionUser;
      const status = isPublisher(u) ? 'published' : 'pending_review';
      const r = await pool.query(
        `INSERT INTO product_items (name, brand, category, city, price_hint, description, tags, image_urls,
                                    women_led, status, created_by, creator_name, published_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
         RETURNING id, name, status, created_at`,
        [
          name,
          brand,
          category,
          city,
          priceHint,
          description,
          tags,
          imageUrls,
          womenLed,
          status,
          u.id,
          u.username || u.email,
          status === 'published' ? new Date() : null,
        ]
      );
      await audit(req, 'PRODUCT_CREATED', r.rows[0].id);
      res.status(201).json(r.rows[0]);
    } catch (e: any) {
      console.error('Product create error:', e.message);
      res.status(500).json({ error: 'Could not create product' });
    }
  });

  app.post('/api/products/:id/enquiries', csrfProtection, requireAuth, async (req: any, res) => {
    try {
      if (!isUuid(req.params.id)) return res.status(400).json({ error: 'Invalid id' });
      const message = plain(req.body?.message, 1000);
      if (message.length < 10) return res.status(400).json({ error: 'Message too short' });
      const email = str(req.body?.email, 120);
      if (email && !validateEmail(email)) return res.status(400).json({ error: 'Invalid email' });
      const p = await pool.query(`SELECT id, status FROM product_items WHERE id = $1`, [req.params.id]);
      if (!p.rowCount || p.rows[0].status !== 'published') return res.status(404).json({ error: 'Product not found' });
      const u = req.sessionUser;
      const r = await pool.query(
        `INSERT INTO product_enquiries (product_id, from_user_id, message, contact_email)
         VALUES ($1,$2,$3,$4) RETURNING id, created_at`,
        [req.params.id, u.id, message, email || u.email || null]
      );
      await pool.query(`UPDATE product_items SET enquiries_count = enquiries_count + 1 WHERE id = $1`, [req.params.id]);
      res.status(201).json(r.rows[0]);
    } catch (e: any) {
      res.status(500).json({ error: 'Could not send enquiry' });
    }
  });

  app.patch(
    '/api/products/:id/publish',
    csrfProtection,
    requireAuth,
    requireRole(...PUBLISHERS),
    async (req: any, res) => {
      try {
        if (!isUuid(req.params.id)) return res.status(400).json({ error: 'Invalid id' });
        const r = await pool.query(
          `UPDATE product_items SET status = 'published', published_at = now() WHERE id = $1 RETURNING id, status`,
          [req.params.id]
        );
        if (!r.rowCount) return res.status(404).json({ error: 'Not found' });
        await audit(req, 'PRODUCT_PUBLISHED', req.params.id);
        res.json(r.rows[0]);
      } catch {
        res.status(500).json({ error: 'Could not publish product' });
      }
    }
  );

  app.patch(
    '/api/products/:id/hide',
    csrfProtection,
    requireAuth,
    requireRole(...REVIEWERS),
    async (req: any, res) => {
      try {
        if (!isUuid(req.params.id)) return res.status(400).json({ error: 'Invalid id' });
        const r = await pool.query(
          `UPDATE product_items SET status = 'hidden' WHERE id = $1 RETURNING id, status`,
          [req.params.id]
        );
        if (!r.rowCount) return res.status(404).json({ error: 'Not found' });
        res.json(r.rows[0]);
      } catch {
        res.status(500).json({ error: 'Could not hide product' });
      }
    }
  );
}
