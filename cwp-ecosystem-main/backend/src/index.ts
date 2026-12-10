import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { pool } from './db/pool';
import { validateEmail, strongPassword, sanitizeHtml, validatePhone, safeUrl } from './security';
import { registerDirectoryRoutes } from './modules/directory';
import { registerNewsRoutes } from './modules/news';
import { registerEventsRoutes } from './modules/events';
import { registerForumRoutes } from './modules/forum';
import { registerPhotoGalleryRoutes } from './modules/photo-gallery';
import { registerProductGalleryRoutes } from './modules/product-gallery';
import { registerTendersRoutes } from './modules/tenders';
import { registerArticlesRoutes } from './modules/articles';
import { registerToolsRoutes } from './modules/tools';

const app = express();

const PORT = Number(process.env.PORT || 4000);
const IS_PRODUCTION = process.env.NODE_ENV === 'production';

const SESSION_COOKIE = 'cwp_session';
const CSRF_COOKIE = 'cwp_csrf';

const SESSION_LIFETIME = 7 * 24 * 60 * 60 * 1000;
const SHORT_SESSION_LIFETIME = 24 * 60 * 60 * 1000;

const RESERVED = ['admin', 'cwp', 'support', 'help', 'chief', 'root'];

const COOKIE_OPTIONS = {
  httpOnly: true,
  secure: IS_PRODUCTION,
  sameSite: (IS_PRODUCTION? 'none' : 'lax') as 'none' | 'lax',
  path: '/',
};

const JOB_STATUS_VIEWERS = ['data_entry', 'moderator', 'editor', 'admin', 'chief_admin'];

const STAGES = ['Applied', 'Viewed', 'Shortlisted', 'Interview', 'Offer', 'Rejected'] as const;

app.set('trust proxy', 1);
app.use(express.json({ limit: '20kb' }));
app.use(cookieParser());

const allowedOrigin = process.env.FRONTEND_URL?.trim();

app.use(
  cors({
    origin: allowedOrigin || 'http://localhost:5173',
    credentials: true,
  })
);

function issueCsrfToken(req: any, res: any) {
  let token = req.cookies?.[CSRF_COOKIE];
  if (!token) {
    token = crypto.randomBytes(32).toString('hex');
    res.cookie(CSRF_COOKIE, token, {
      ...COOKIE_OPTIONS,
      maxAge: 24 * 60 * 60 * 1000,
    });
  }
  return token;
}

function csrfProtection(req: any, res: any, next: any) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();

  const header = req.headers['x-csrf-token'];
  const cookie = req.cookies?.[CSRF_COOKIE];

  if (typeof header !== 'string' || typeof cookie !== 'string') {
    return res.status(403).json({ error: 'Invalid CSRF token' });
  }

  const headerBuffer = Buffer.from(header);
  const cookieBuffer = Buffer.from(cookie);

  if (
    headerBuffer.length !== cookieBuffer.length ||
    !crypto.timingSafeEqual(new Uint8Array(headerBuffer), new Uint8Array(cookieBuffer))
  ) {
    return res.status(403).json({ error: 'Invalid CSRF token' });
  }
  next();
}

function hashToken(token: string) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function createSessionCookie(res: any, token: string, maxAge: number) {
  res.cookie(SESSION_COOKIE, token, { ...COOKIE_OPTIONS, maxAge });
}

function clearSessionCookie(res: any) {
  res.clearCookie(SESSION_COOKIE, COOKIE_OPTIONS);
}

function clearCsrfCookie(res: any) {
  res.clearCookie(CSRF_COOKIE, COOKIE_OPTIONS);
}

function publicUser(user: any) {
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    role: user.role,
    is_chief_admin: user.is_chief_admin,
    email_verified: user.email_verified,
  };
}

function generateTrackingId() {
  const part = crypto.randomBytes(4).toString('hex').toUpperCase();
  return `CWP-${Date.now().toString(36).toUpperCase()}-${part}`;
}

async function attachUser(req: any, _res: any, next: any) {
  const token = req.cookies?.[SESSION_COOKIE];
  if (!token || typeof token !== 'string') {
    req.sessionUser = null;
    return next();
  }
  try {
    const tokenHash = hashToken(token);
    const result = await pool.query(
      `SELECT u.id, u.username, u.email, u.role, u.is_chief_admin, u.email_verified
       FROM auth_sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = $1 AND s.expires_at > NOW()
         AND COALESCE(u.suspended, FALSE) = FALSE
       LIMIT 1`,
      [tokenHash]
    );
    req.sessionUser = result.rowCount ? result.rows[0] : null;
    if (req.sessionUser) {
      await pool.query(
        `UPDATE auth_sessions SET last_seen_at = NOW() WHERE token_hash = $1`,
        [tokenHash]
      );
    }
  } catch {
    req.sessionUser = null;
  }
  next();
}

function requireAuth(req: any, res: any, next: any) {
  if (!req.sessionUser) return res.status(401).json({ error: 'Sign in required' });
  next();
}

function requireRole(...roles: string[]) {
  return (req: any, res: any, next: any) => {
    if (!req.sessionUser) return res.status(401).json({ error: 'Sign in required' });
    const role = req.sessionUser.role;
    if (role === 'chief_admin' || roles.includes(role)) return next();
    return res.status(403).json({ error: 'Role not allowed' });
  };
}

app.use(attachUser);

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    version: '7.3-demo-ready',
    database: 'configured',
    otp: 'disabled',
  });
});

app.get('/api/csrf-token', (req, res) => {
  res.json({ csrfToken: issueCsrfToken(req, res) });
});

// ---------- Auth (OTP verification REMOVED / optional) ----------

app.post('/api/auth/register', csrfProtection, async (req, res) => {
  const username = String(req.body?.username || '').trim().toLowerCase();
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');

  if (!/^[a-z0-9_.]{3,20}$/.test(username)) {
    return res.status(400).json({ error: 'Invalid username' });
  }
  if (RESERVED.includes(username)) {
    return res.status(400).json({ error: 'Username reserved' });
  }
  if (!validateEmail(email)) {
    return res.status(400).json({ error: 'Invalid email' });
  }
  if (!strongPassword(password)) {
    return res.status(400).json({ error: 'Weak password' });
  }

  const client = await pool.connect();
  try {
    const existing = await client.query(
      `SELECT id FROM users WHERE LOWER(username) = $1 OR LOWER(email) = $2 LIMIT 1`,
      [username, email]
    );
    if (existing.rowCount) {
      return res.status(409).json({ error: 'Username or email already exists' });
    }

    const passwordHash = await bcrypt.hash(password, 12);

    // Email verification is OPTIONAL — accounts are usable immediately
    const inserted = await client.query(
      `INSERT INTO users
         (username, email, password_hash, role, is_chief_admin, email_verified)
       VALUES ($1, $2, $3, 'seeker', FALSE, TRUE)
       RETURNING id, username, email, role, is_chief_admin, email_verified`,
      [username, email, passwordHash]
    );

    const user = inserted.rows[0];
    return res.status(201).json({
      ...publicUser(user),
      message: 'Account created. You can log in immediately.',
    });
  } catch (error: any) {
    if (error.code === '23505') {
      return res.status(409).json({ error: 'Username or email already exists' });
    }
    console.error('Registration error:', error.message);
    return res.status(500).json({ error: 'Registration could not be completed' });
  } finally {
    client.release();
  }
});

// Verify endpoint kept as no-op for compatibility (OTP disabled)
app.post('/api/auth/verify', csrfProtection, async (_req, res) => {
  res.json({
    ok: true,
    verified: true,
    message: 'Email verification is optional and currently disabled. You can log in.',
  });
});

app.post('/api/auth/login', csrfProtection, async (req, res) => {
  const login = String(req.body?.login || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  const remember = req.body?.remember === true;

  if (!login || !password) {
    return res.status(400).json({ error: 'Username/email and password are required' });
  }

  try {
    const result = await pool.query(
      `SELECT id, username, email, password_hash, role,
              is_chief_admin, email_verified, failed_logins,
              locked_until, suspended
       FROM users
       WHERE LOWER(username) = $1 OR LOWER(email) = $1
       LIMIT 1`,
      [login]
    );

    if (!result.rowCount) {
      return res.status(401).json({ error: 'Invalid login details' });
    }

    const user = result.rows[0];

    if (user.locked_until && new Date(user.locked_until).getTime() > Date.now()) {
      return res.status(429).json({
        error: 'Account temporarily locked. Try again later.',
      });
    }

    const validPassword =
      user.password_hash && (await bcrypt.compare(password, user.password_hash));

    if (!validPassword) {
      await pool.query(
        `UPDATE users
         SET failed_logins = COALESCE(failed_logins, 0) + 1,
             locked_until = CASE
               WHEN COALESCE(failed_logins, 0) + 1 >= 5
               THEN NOW() + INTERVAL '15 minutes'
               ELSE locked_until
             END
         WHERE id = $1`,
        [user.id]
      );
      return res.status(401).json({ error: 'Invalid login details' });
    }

    if (user.suspended) {
      return res.status(403).json({ error: 'Account suspended' });
    }

    // OTP / email verification is OPTIONAL — do not block login

    await pool.query(
      `UPDATE users SET failed_logins = 0, locked_until = NULL WHERE id = $1`,
      [user.id]
    );

    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = hashToken(rawToken);
    const maxAge = remember ? SESSION_LIFETIME : SHORT_SESSION_LIFETIME;

    await pool.query(
      `INSERT INTO auth_sessions (user_id, token_hash, expires_at)
       VALUES ($1, $2, NOW() + ($3 * INTERVAL '1 millisecond'))`,
      [user.id, tokenHash, maxAge]
    );

    createSessionCookie(res, rawToken, maxAge);
    return res.json(publicUser(user));
  } catch (error: any) {
    console.error('Login error:', error.message);
    return res.status(500).json({ error: 'Login could not be completed' });
  }
});

app.get('/api/auth/me', async (req: any, res) => {
  if (!req.sessionUser) return res.json(null);
  return res.json(publicUser(req.sessionUser));
});

app.post('/api/auth/logout', csrfProtection, async (req, res) => {
  const token = req.cookies?.[SESSION_COOKIE];
  try {
    if (typeof token === 'string') {
      await pool.query(`DELETE FROM auth_sessions WHERE token_hash = $1`, [
        hashToken(token),
      ]);
    }
    clearSessionCookie(res);
    clearCsrfCookie(res);
    return res.json({ ok: true });
  } catch (error: any) {
    console.error('Logout error:', error.message);
    return res.status(500).json({ error: 'Logout could not be completed' });
  }
});

app.post('/api/auth/forgot', csrfProtection, (_req, res) => {
  res.status(501).json({
    error: 'Password reset email delivery is not configured yet.',
  });
});

app.post('/api/auth/reset', csrfProtection, (_req, res) => {
  res.status(501).json({ error: 'Password reset is not available yet.' });
});

app.post('/api/admin/invite', csrfProtection, requireAuth, requireRole('admin', 'chief_admin'), (_req, res) => {
  res.status(501).json({ error: 'Staff invitation workflow is not implemented yet.' });
});

app.post('/api/admin/delete-website', csrfProtection, requireAuth, requireRole('chief_admin'), (_req, res) => {
  res.status(403).json({ error: 'Website deletion is disabled for safety.' });
});

app.post('/api/alerts/whatsapp', csrfProtection, (_req, res) => {
  res.status(501).json({ error: 'WhatsApp integration is not configured yet.' });
});

// ---------- Jobs (PostgreSQL) ----------

app.get('/api/jobs', async (req, res) => {
  try {
    const q = String(req.query.q || '').trim().toLowerCase();
    const trade = String(req.query.trade || '').trim();
    const city = String(req.query.city || '').trim().toLowerCase();
    const state = String(req.query.state || '').trim();
    const jobType = String(req.query.job_type || '').trim();
    const locationType = String(req.query.location_type || '').trim();
    const verifiedOnly = req.query.verified === 'true';
    // SECURITY FIX: only staff may request non-published jobs. Public callers
    // are always limited to 'published' regardless of the ?status= param.
    const requestedStatus = String(req.query.status || 'published').trim();
    const statusFilter = JOB_STATUS_VIEWERS.includes((req as any).sessionUser?.role)
      ? requestedStatus
      : 'published';
    const limit = Math.min(Number(req.query.limit) || 50, 100);
    const offset = Math.max(Number(req.query.offset) || 0, 0);

    const conditions: string[] = [];
    const params: any[] = [];
    let idx = 1;

    // Public default: only published jobs. Staff can request other statuses.
    if (statusFilter && statusFilter !== 'all') {
      conditions.push(`COALESCE(status, 'published') = $${idx}`);
      params.push(statusFilter);
      idx++;
    }

    if (q) {
      conditions.push(
        `(LOWER(title) LIKE $${idx} OR LOWER(company) LIKE $${idx} OR LOWER(trade) LIKE $${idx} OR LOWER(city) LIKE $${idx} OR LOWER(COALESCE(qualification,'')) LIKE $${idx})`
      );
      params.push(`%${q}%`);
      idx++;
    }
    if (trade) {
      conditions.push(`trade = $${idx}`);
      params.push(trade);
      idx++;
    }
    if (city) {
      conditions.push(`LOWER(city) LIKE $${idx}`);
      params.push(`%${city}%`);
      idx++;
    }
    if (state) {
      conditions.push(`state = $${idx}`);
      params.push(state);
      idx++;
    }
    if (jobType) {
      conditions.push(`job_type = $${idx}`);
      params.push(jobType);
      idx++;
    }
    if (locationType) {
      conditions.push(`location_type = $${idx}`);
      params.push(locationType);
      idx++;
    }
    if (verifiedOnly) {
      conditions.push(`verified = TRUE`);
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

    const countResult = await pool.query(
      `SELECT COUNT(*)::int AS total FROM jobs ${where}`,
      params
    );

    params.push(limit, offset);
    const result = await pool.query(
      `SELECT id, title, company, city, state, pay, trade, qualification,
              location_type, job_type, verified, benefits, created_at,
              COALESCE(status, 'published') AS status, created_by
       FROM jobs
       ${where}
       ORDER BY verified DESC, created_at DESC
       LIMIT $${idx} OFFSET $${idx + 1}`,
      params
    );

    res.json({
      jobs: result.rows.map((j: any) => ({
        ...j,
        benefits: Array.isArray(j.benefits) ? j.benefits : [],
      })),
      total: countResult.rows[0].total,
      limit,
      offset,
    });
  } catch (error: any) {
    console.error('Jobs list error:', error.message);
    res.status(500).json({ error: 'Could not load jobs' });
  }
});

app.get('/api/jobs/:id', async (req: any, res) => {
  try {
    const result = await pool.query(
      `SELECT id, title, company, city, state, pay, trade, qualification,
              location_type, job_type, verified, benefits, created_at,
              COALESCE(status, 'published') AS status, created_by
       FROM jobs WHERE id = $1`,
      [req.params.id]
    );
    if (!result.rowCount) return res.status(404).json({ error: 'Job not found' });
    const { status, created_by, ...j } = result.rows[0];
    // SECURITY FIX: unpublished jobs are visible only to staff or their creator.
    const viewer = req.sessionUser;
    const mayView =
      status === 'published' ||
      (viewer && (JOB_STATUS_VIEWERS.includes(viewer.role) || viewer.id === created_by));
    if (!mayView) return res.status(404).json({ error: 'Job not found' });
    res.json({ ...j, benefits: Array.isArray(j.benefits) ? j.benefits : [] });
  } catch (error: any) {
    console.error('Job detail error:', error.message);
    res.status(500).json({ error: 'Could not load job' });
  }
});

app.post(
  '/api/jobs',
  csrfProtection,
  requireAuth,
  requireRole('data_entry', 'admin', 'chief_admin', 'recruiter'),
  async (req: any, res) => {
    try {
      const title = sanitizeHtml(String(req.body?.title || '').trim()).slice(0, 200);
      const company = sanitizeHtml(String(req.body?.company || '').trim()).slice(0, 120);
      const city = String(req.body?.city || '').trim().slice(0, 80);
      const state = String(req.body?.state || '').trim().slice(0, 80);
      const pay = String(req.body?.pay || '').trim().slice(0, 80);
      const trade = String(req.body?.trade || '').trim().slice(0, 60);
      const qualification = String(req.body?.qualification || '').trim().slice(0, 120);
      const locationType = String(req.body?.location_type || 'Site').trim().slice(0, 40);
      const jobType = String(req.body?.job_type || 'Full-time').trim().slice(0, 40);
      const benefits = Array.isArray(req.body?.benefits)
        ? req.body.benefits.map((b: any) => String(b).slice(0, 60)).slice(0, 10)
        : [];

      if (!title || !company) {
        return res.status(400).json({ error: 'Title and company are required' });
      }

      // Data Entry cannot publish directly — goes to pending_review
      // Admin / Chief / Recruiter can publish immediately
      const role = req.sessionUser.role;
      const status =
        role === 'data_entry' ? 'pending_review' : 'published';
      const verified = role === 'admin' || role === 'chief_admin';

      const result = await pool.query(
        `INSERT INTO jobs
           (title, company, city, state, pay, trade, qualification, location_type, job_type,
            verified, benefits, status, created_by, published_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9, $10, $11, $12, $13,
                 CASE WHEN $12 = 'published' THEN NOW() ELSE NULL END)
         RETURNING id, title, company, city, state, pay, trade, qualification,
                   location_type, job_type, verified, benefits, created_at, status, created_by`,
        [
          title, company, city, state, pay, trade, qualification, locationType, jobType,
          verified, JSON.stringify(benefits), status, req.sessionUser.id,
        ]
      );

      res.status(201).json({
        ...result.rows[0],
        message:
          status === 'pending_review'
            ? 'Job submitted for review. An Admin/Editor will approve it.'
            : 'Job published.',
      });
    } catch (error: any) {
      console.error('Create job error:', error.message);
      res.status(500).json({ error: 'Could not create job' });
    }
  }
);

// Approve / publish / reject job (Admin, Chief)
app.patch(
  '/api/jobs/:id/status',
  csrfProtection,
  requireAuth,
  requireRole('admin', 'chief_admin'),
  async (req: any, res) => {
    try {
      const status = String(req.body?.status || '').trim();
      const allowed = ['published', 'rejected', 'pending_review', 'hidden', 'draft'];
      if (!allowed.includes(status)) {
        return res.status(400).json({ error: `Invalid status. Allowed: ${allowed.join(', ')}` });
      }
      const note = String(req.body?.review_note || '').trim().slice(0, 500);
      const result = await pool.query(
        `UPDATE jobs
         SET status = $1,
             reviewed_by = $2,
             review_note = $3,
             published_at = CASE WHEN $1 = 'published' THEN COALESCE(published_at, NOW()) ELSE published_at END,
             verified = CASE WHEN $1 = 'published' THEN TRUE ELSE verified END
         WHERE id = $4
         RETURNING id, title, status, verified, review_note`,
        [status, req.sessionUser.id, note || null, req.params.id]
      );
      if (!result.rowCount) return res.status(404).json({ error: 'Job not found' });
      res.json(result.rows[0]);
    } catch (error: any) {
      console.error('Job status error:', error.message);
      res.status(500).json({ error: 'Could not update job status' });
    }
  }
);

// Moderator / Admin hide or unhide
app.patch(
  '/api/jobs/:id/hide',
  csrfProtection,
  requireAuth,
  requireRole('moderator', 'admin', 'chief_admin'),
  async (req: any, res) => {
    try {
      const hide = req.body?.hide !== false;
      const result = await pool.query(
        `UPDATE jobs SET status = $1 WHERE id = $2
         RETURNING id, title, status`,
        [hide ? 'hidden' : 'published', req.params.id]
      );
      if (!result.rowCount) return res.status(404).json({ error: 'Job not found' });
      res.json(result.rows[0]);
    } catch (error: any) {
      console.error('Hide job error:', error.message);
      res.status(500).json({ error: 'Could not update job' });
    }
  }
);

// Report a job (any authenticated user; Moderator reviews)
app.post(
  '/api/jobs/:id/report',
  csrfProtection,
  requireAuth,
  async (req: any, res) => {
    try {
      const reason = String(req.body?.reason || '').trim().slice(0, 200);
      const details = String(req.body?.details || '').trim().slice(0, 1000);
      if (!reason) return res.status(400).json({ error: 'Reason is required' });
      await pool.query(
        `INSERT INTO job_reports (job_id, reporter_id, reason, details)
         VALUES ($1, $2, $3, $4)`,
        [req.params.id, req.sessionUser.id, reason, details || null]
      );
      res.status(201).json({ ok: true, message: 'Report submitted for review' });
    } catch (error: any) {
      console.error('Report error:', error.message);
      res.status(500).json({ error: 'Could not submit report' });
    }
  }
);

// List reports (Moderator+)
app.get(
  '/api/reports',
  requireAuth,
  requireRole('moderator', 'admin', 'chief_admin'),
  async (_req, res) => {
    try {
      const result = await pool.query(
        `SELECT r.id, r.reason, r.details, r.status, r.created_at,
                j.id AS job_id, j.title, j.company, j.status AS job_status,
                u.username AS reporter
         FROM job_reports r
         JOIN jobs j ON j.id = r.job_id
         LEFT JOIN users u ON u.id = r.reporter_id
         ORDER BY r.created_at DESC
         LIMIT 100`
      );
      res.json({ reports: result.rows });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  }
);

// Saved jobs
app.post(
  '/api/saved-jobs',
  csrfProtection,
  requireAuth,
  async (req: any, res) => {
    try {
      const jobId = String(req.body?.job_id || '').trim();
      if (!jobId) return res.status(400).json({ error: 'job_id required' });
      await pool.query(
        `INSERT INTO saved_jobs (user_id, job_id) VALUES ($1, $2)
         ON CONFLICT DO NOTHING`,
        [req.sessionUser.id, jobId]
      );
      res.status(201).json({ ok: true });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  }
);

app.delete(
  '/api/saved-jobs/:jobId',
  csrfProtection,
  requireAuth,
  async (req: any, res) => {
    try {
      await pool.query(
        `DELETE FROM saved_jobs WHERE user_id = $1 AND job_id = $2`,
        [req.sessionUser.id, req.params.jobId]
      );
      res.json({ ok: true });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  }
);

app.get('/api/saved-jobs', requireAuth, async (req: any, res) => {
  try {
    const result = await pool.query(
      `SELECT j.id, j.title, j.company, j.city, j.state, j.pay, j.trade, j.verified
       FROM saved_jobs s
       JOIN jobs j ON j.id = s.job_id
       WHERE s.user_id = $1
       ORDER BY s.created_at DESC`,
      [req.sessionUser.id]
    );
    res.json({ jobs: result.rows });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.patch(
  '/api/jobs/:id/verify',
  csrfProtection,
  requireAuth,
  requireRole('moderator', 'editor', 'admin', 'chief_admin'),
  async (req, res) => {
    try {
      const verified = req.body?.verified !== false;
      const result = await pool.query(
        `UPDATE jobs SET verified = $1 WHERE id = $2
         RETURNING id, title, verified`,
        [verified, req.params.id]
      );
      if (!result.rowCount) return res.status(404).json({ error: 'Job not found' });
      res.json(result.rows[0]);
    } catch (error: any) {
      console.error('Verify job error:', error.message);
      res.status(500).json({ error: 'Could not update job' });
    }
  }
);

app.delete(
  '/api/jobs/:id',
  csrfProtection,
  requireAuth,
  requireRole('admin', 'chief_admin'),
  async (req, res) => {
    try {
      const result = await pool.query(`DELETE FROM jobs WHERE id = $1 RETURNING id`, [
        req.params.id,
      ]);
      if (!result.rowCount) return res.status(404).json({ error: 'Job not found' });
      res.json({ ok: true, deleted: result.rows[0].id });
    } catch (error: any) {
      console.error('Delete job error:', error.message);
      res.status(500).json({ error: 'Could not delete job' });
    }
  }
);

// ---------- Applications & Tracking ----------

app.post(
  '/api/applications',
  csrfProtection,
  requireAuth,
  async (req: any, res) => {
    try {
      const jobId = String(req.body?.job_id || '').trim();
      if (!jobId) return res.status(400).json({ error: 'job_id is required' });

      const jobCheck = await pool.query(`SELECT id, title FROM jobs WHERE id = $1 AND COALESCE(status, 'published') = 'published'`, [jobId]);
      if (!jobCheck.rowCount) return res.status(404).json({ error: 'Job not found' });

      const existing = await pool.query(
        `SELECT id, tracking_id, stage FROM applications
         WHERE job_id = $1 AND seeker_id = $2
         ORDER BY created_at DESC LIMIT 1`,
        [jobId, req.sessionUser.id]
      );
      if (existing.rowCount) {
        return res.status(200).json({
          ...existing.rows[0],
          message: 'You already applied to this job',
          alreadyApplied: true,
        });
      }

      const trackingId = generateTrackingId();
      const result = await pool.query(
        `INSERT INTO applications (job_id, seeker_id, stage, tracking_id)
         VALUES ($1, $2, 'Applied', $3)
         RETURNING id, job_id, seeker_id, stage, tracking_id, created_at`,
        [jobId, req.sessionUser.id, trackingId]
      );

      res.status(201).json({
        ...result.rows[0],
        job_title: jobCheck.rows[0].title,
        message: 'Application submitted. Save your tracking ID.',
      });
    } catch (error: any) {
      console.error('Apply error:', error.message);
      res.status(500).json({ error: 'Could not submit application' });
    }
  }
);

app.get('/api/applications/me', requireAuth, async (req: any, res) => {
  try {
    const result = await pool.query(
      `SELECT a.id, a.stage, a.tracking_id, a.created_at,
              j.id AS job_id, j.title, j.company, j.city, j.state, j.pay, j.trade
       FROM applications a
       JOIN jobs j ON j.id = a.job_id
       WHERE a.seeker_id = $1
       ORDER BY a.created_at DESC`,
      [req.sessionUser.id]
    );
    res.json({ applications: result.rows });
  } catch (error: any) {
    console.error('My applications error:', error.message);
    res.status(500).json({ error: 'Could not load applications' });
  }
});

app.get('/api/applications/track/:trackingId', async (req, res) => {
  try {
    const trackingId = String(req.params.trackingId || '').trim().toUpperCase();
    const result = await pool.query(
      `SELECT a.stage, a.tracking_id, a.created_at,
              j.title, j.company, j.city, j.state
       FROM applications a
       JOIN jobs j ON j.id = a.job_id
       WHERE UPPER(a.tracking_id) = $1
       LIMIT 1`,
      [trackingId]
    );
    if (!result.rowCount) {
      return res.status(404).json({ error: 'Tracking ID not found' });
    }
    const row = result.rows[0];
    res.json({
      tracking_id: row.tracking_id,
      stage: row.stage,
      stages: STAGES,
      created_at: row.created_at,
      job: {
        title: row.title,
        company: row.company,
        city: row.city,
        state: row.state,
      },
    });
  } catch (error: any) {
    console.error('Track error:', error.message);
    res.status(500).json({ error: 'Could not track application' });
  }
});

app.get(
  '/api/applications',
  requireAuth,
  requireRole('moderator', 'editor', 'admin', 'chief_admin', 'recruiter'),
  async (req, res) => {
    try {
      const jobId = req.query.job_id ? String(req.query.job_id) : null;
      const stage = req.query.stage ? String(req.query.stage) : null;
      const params: any[] = [];
      const conditions: string[] = [];
      let idx = 1;

      if (jobId) {
        conditions.push(`a.job_id = $${idx++}`);
        params.push(jobId);
      }
      if (stage) {
        conditions.push(`a.stage = $${idx++}`);
        params.push(stage);
      }
      const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

      const result = await pool.query(
        `SELECT a.id, a.stage, a.tracking_id, a.created_at,
                a.seeker_id, u.username AS seeker_username, u.email AS seeker_email,
                j.id AS job_id, j.title, j.company
         FROM applications a
         JOIN jobs j ON j.id = a.job_id
         JOIN users u ON u.id = a.seeker_id
         ${where}
         ORDER BY a.created_at DESC
         LIMIT 200`,
        params
      );
      res.json({ applications: result.rows });
    } catch (error: any) {
      console.error('List applications error:', error.message);
      res.status(500).json({ error: 'Could not load applications' });
    }
  }
);

app.patch(
  '/api/applications/:id/stage',
  csrfProtection,
  requireAuth,
  requireRole('moderator', 'editor', 'admin', 'chief_admin', 'recruiter'),
  async (req, res) => {
    try {
      const stage = String(req.body?.stage || '').trim();
      if (!STAGES.includes(stage as any)) {
        return res.status(400).json({
          error: `Invalid stage. Allowed: ${STAGES.join(', ')}`,
        });
      }
      const result = await pool.query(
        `UPDATE applications SET stage = $1 WHERE id = $2
         RETURNING id, stage, tracking_id`,
        [stage, req.params.id]
      );
      if (!result.rowCount) return res.status(404).json({ error: 'Application not found' });
      res.json(result.rows[0]);
    } catch (error: any) {
      console.error('Update stage error:', error.message);
      res.status(500).json({ error: 'Could not update stage' });
    }
  }
);

// ---------- Ecosystem modules (all 10 STRATA features) ----------
// Shared security primitives are injected so every module uses the SAME
// session, CSRF and role checks as Jobs. No logic is duplicated.
const moduleDeps = {
  pool,
  csrfProtection,
  requireAuth,
  requireRole,
  sanitizeHtml,
  safeUrl,
  validateEmail,
  validatePhone,
};
registerDirectoryRoutes(app, moduleDeps);
registerNewsRoutes(app, moduleDeps);
registerEventsRoutes(app, moduleDeps);
registerForumRoutes(app, moduleDeps);
registerPhotoGalleryRoutes(app, moduleDeps);
registerProductGalleryRoutes(app, moduleDeps);
registerTendersRoutes(app, moduleDeps);
registerArticlesRoutes(app, moduleDeps);
registerToolsRoutes(app, moduleDeps);

app.listen(PORT, () => {
  console.log(`CWP backend running on port ${PORT} (OTP verification disabled)`);
});
