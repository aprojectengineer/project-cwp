import type { Express } from 'express';
import type { ModuleDeps } from './types';
import { str, plain, isUuid, paging, likeTerm, audit, isPublisher, REVIEWERS, PUBLISHERS } from './util';

export function registerPhotoGalleryRoutes(app: Express, d: ModuleDeps) {
  const { pool, csrfProtection, requireAuth, requireRole, sanitizeHtml, safeUrl } = d;

  app.get('/api/photos/albums', async (req, res) => {
    try {
      const q = str(req.query.q, 80);
      const { limit, offset } = paging(req.query, 20, 50);
      const conds = [`a.status = 'published'`];
      const params: any[] = [];
      if (q) {
        params.push(likeTerm(q));
        conds.push(`(LOWER(a.title) LIKE $1 OR LOWER(COALESCE(a.city,'')) LIKE $1 OR LOWER(COALESCE(a.project_type,'')) LIKE $1)`);
      }
      const where = `WHERE ${conds.join(' AND ')}`;
      const total = await pool.query(`SELECT COUNT(*)::int AS total FROM photo_albums a ${where}`, params);
      const rows = await pool.query(
        `SELECT a.id, a.title, a.description, a.city, a.project_type, a.cover_emoji, a.tags, a.chapters,
                a.creator_name, a.creator_role, a.photos_count, a.likes_count, a.comments_count, a.published_at, a.created_at
         FROM photo_albums a ${where}
         ORDER BY a.published_at DESC NULLS LAST LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
        [...params, limit, offset]
      );
      res.json({ albums: rows.rows, total: total.rows[0].total, limit, offset });
    } catch (e: any) {
      console.error('Photo albums list error:', e.message);
      res.status(500).json({ error: 'Could not load albums' });
    }
  });

  app.get('/api/photos/albums/:id', async (req, res) => {
    try {
      if (!isUuid(req.params.id)) return res.status(400).json({ error: 'Invalid id' });
      const a = await pool.query(
        `SELECT id, title, description, city, project_type, cover_emoji, tags, chapters,
                creator_name, creator_role, photos_count, likes_count, status, published_at, created_at
         FROM photo_albums WHERE id = $1`,
        [req.params.id]
      );
      if (!a.rowCount || a.rows[0].status !== 'published') return res.status(404).json({ error: 'Album not found' });
      const photos = await pool.query(
        `SELECT id, image_url, caption, chapter, created_at
         FROM photo_items WHERE album_id = $1 AND status = 'approved' ORDER BY created_at ASC LIMIT 200`,
        [req.params.id]
      );
      res.json({ album: a.rows[0], photos: photos.rows });
    } catch (e: any) {
      res.status(500).json({ error: 'Could not load album' });
    }
  });

  app.post('/api/photos/albums', csrfProtection, requireAuth, async (req: any, res) => {
    try {
      const title = plain(req.body?.title, 200);
      const description = sanitizeHtml(String(req.body?.description || '').slice(0, 4000));
      const city = plain(req.body?.city, 80);
      const projectType = plain(req.body?.projectType || req.body?.project_type, 80);
      const cover = plain(req.body?.cover || req.body?.cover_emoji, 8) || '🏗️';
      const tags = Array.isArray(req.body?.tags)
        ? req.body.tags.map((x: any) => plain(x, 40)).filter(Boolean).slice(0, 10)
        : [];
      const chapters = Array.isArray(req.body?.chapters)
        ? req.body.chapters.map((x: any) => plain(x, 60)).filter(Boolean).slice(0, 12)
        : [];
      if (title.length < 6) return res.status(400).json({ error: 'Title too short' });
      const u = req.sessionUser;
      const status = isPublisher(u) ? 'published' : 'pending_review';
      const r = await pool.query(
        `INSERT INTO photo_albums (title, description, city, project_type, cover_emoji, tags, chapters,
                                  status, creator_id, creator_name, creator_role, published_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
         RETURNING id, title, status, created_at`,
        [
          title,
          description,
          city,
          projectType,
          cover,
          tags,
          chapters,
          status,
          u.id,
          u.username || u.email,
          u.role,
          status === 'published' ? new Date() : null,
        ]
      );
      await audit(req, 'PHOTO_ALBUM_CREATED', r.rows[0].id);
      res.status(201).json(r.rows[0]);
    } catch (e: any) {
      console.error('Photo album create error:', e.message);
      res.status(500).json({ error: 'Could not create album' });
    }
  });

  app.post('/api/photos/albums/:id/photos', csrfProtection, requireAuth, async (req: any, res) => {
    try {
      if (!isUuid(req.params.id)) return res.status(400).json({ error: 'Invalid id' });
      const url = safeUrl(String(req.body?.imageUrl || req.body?.image_url || ''));
      if (!url || !url.startsWith('https://')) return res.status(400).json({ error: 'HTTPS image URL required' });
      const caption = plain(req.body?.caption, 300);
      const chapter = plain(req.body?.chapter, 60);
      const album = await pool.query(`SELECT id, creator_id, status FROM photo_albums WHERE id = $1`, [req.params.id]);
      if (!album.rowCount) return res.status(404).json({ error: 'Album not found' });
      const u = req.sessionUser;
      const isOwner = album.rows[0].creator_id === u.id;
      if (!isOwner && !isPublisher(u) && !REVIEWERS.includes(u.role)) {
        return res.status(403).json({ error: 'Not allowed to add photos to this album' });
      }
      const photoStatus = isPublisher(u) || REVIEWERS.includes(u.role) ? 'approved' : 'pending_review';
      const r = await pool.query(
        `INSERT INTO photo_items (album_id, image_url, caption, chapter, status, added_by)
         VALUES ($1,$2,$3,$4,$5,$6) RETURNING id, status`,
        [req.params.id, url, caption, chapter, photoStatus, u.id]
      );
      if (photoStatus === 'approved') {
        await pool.query(`UPDATE photo_albums SET photos_count = photos_count + 1 WHERE id = $1`, [req.params.id]);
      }
      res.status(201).json(r.rows[0]);
    } catch (e: any) {
      res.status(500).json({ error: 'Could not add photo' });
    }
  });

  app.patch(
    '/api/photos/albums/:id/publish',
    csrfProtection,
    requireAuth,
    requireRole(...PUBLISHERS),
    async (req: any, res) => {
      try {
        if (!isUuid(req.params.id)) return res.status(400).json({ error: 'Invalid id' });
        const r = await pool.query(
          `UPDATE photo_albums SET status = 'published', published_at = now() WHERE id = $1 RETURNING id, status`,
          [req.params.id]
        );
        if (!r.rowCount) return res.status(404).json({ error: 'Not found' });
        await audit(req, 'PHOTO_ALBUM_PUBLISHED', req.params.id);
        res.json(r.rows[0]);
      } catch {
        res.status(500).json({ error: 'Could not publish album' });
      }
    }
  );

  app.patch(
    '/api/photos/items/:id/approve',
    csrfProtection,
    requireAuth,
    requireRole(...REVIEWERS),
    async (req: any, res) => {
      try {
        if (!isUuid(req.params.id)) return res.status(400).json({ error: 'Invalid id' });
        const r = await pool.query(
          `UPDATE photo_items SET status = 'approved' WHERE id = $1 RETURNING id, album_id, status`,
          [req.params.id]
        );
        if (!r.rowCount) return res.status(404).json({ error: 'Not found' });
        await pool.query(`UPDATE photo_albums SET photos_count = photos_count + 1 WHERE id = $1`, [r.rows[0].album_id]);
        res.json(r.rows[0]);
      } catch {
        res.status(500).json({ error: 'Could not approve photo' });
      }
    }
  );
}
