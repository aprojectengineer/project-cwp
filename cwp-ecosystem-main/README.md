# CWP Job Portal — v7.3 Demo-ready

**Tagline:** find a job that actually fits you  
Construction-only. Cream #FAF9F6 UI. Guided flow.

## What is included

- **Jobs**: Search, trade filters, list from PostgreSQL, 20 seed jobs
- **Applications**: Apply (1-tap), Tracking ID, pizza-tracker stages (Applied → Viewed → Shortlisted → Interview → Offer / Rejected)
- **Auth**: Register / Login / Logout with HTTP-only session cookies + CSRF
- **Roles**: Seeker | Recruiter | Data Entry | Moderator | Editor | Admin | Chief Admin
- **Staff**: Upload jobs, Verify jobs, Manage application stages
- **Email OTP**: **Disabled / optional** — accounts are usable immediately after register

## Database setup (Supabase or any PostgreSQL)

1. Run in order:
   - `backend/src/db/schema.sql`
   - `backend/src/db/schema-auth.sql`
   - `backend/src/db/migration-auth-sessions.sql`
   - `backend/src/db/migration-roles-workflow.sql`  ← **required** by the Jobs API (status/created_by columns, job_reports, saved_jobs). Was missing from this list in v7.3.
   - `backend/src/db/seed-jobs.sql`  ← loads 20 construction jobs
   - *(ecosystem modules, all additive and idempotent)*
     `migration-directory.sql` → `seed-directory.sql` → `migration-news.sql` → `migration-events.sql` → `migration-forum.sql` → `migration-photo-gallery.sql` → `migration-product-gallery.sql` → `migration-tenders.sql` → `migration-articles.sql`

2. Create Chief Admin manually (bcrypt hash of your password):

```sql
INSERT INTO users (username, email, password_hash, role, is_chief_admin, email_verified)
VALUES (
  'chief',
  'you@example.com',
  '<bcrypt-hash-of-password>',
  'chief_admin',
  true,
  true
);
```

Generate hash (Node):  
`node -e "console.log(require('bcryptjs').hashSync('YourStrongPass1!', 12))"`

## Environment

**Backend** (`backend/.env`):

```
DATABASE_URL=postgresql://...
DATABASE_SSL=true
FRONTEND_URL=https://your-frontend.vercel.app
PORT=4000
NODE_ENV=production
```

**Frontend** (Vercel env):

```
VITE_API_URL=https://your-backend.onrender.com
```

## Deploy

1. Backend → Render (Root = `backend`, build `npm install && npm run build`, start `npm start`)
2. Frontend → Vercel (Root = `frontend`)
3. Set `FRONTEND_URL` on Render to the real Vercel URL and redeploy

## Local demo

```bash
# Backend
cd backend && npm install
# set DATABASE_URL in .env
npm run dev

# Frontend
cd frontend && npm install
# optional: VITE_API_URL=http://localhost:4000
npm run dev
```

## API highlights

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | /api/jobs?q=&trade= | Public | Search & filter jobs |
| POST | /api/jobs | Staff | Create job |
| PATCH | /api/jobs/:id/verify | Moderator+ | Verify job |
| POST | /api/applications | Seeker | Apply + get tracking ID |
| GET | /api/applications/me | Seeker | My applications |
| GET | /api/applications/track/:id | Public | Track by ID |
| PATCH | /api/applications/:id/stage | Staff | Update pipeline stage |
| POST | /api/auth/register | Public | Create seeker (no OTP required) |
| POST | /api/auth/login | Public | Session cookie login |

## Security notes

- HTTP-only session cookies + CSRF double-submit
- Password strength enforced
- Account lock after 5 failed logins (15 min)
- Role checks on staff endpoints
- HTML sanitization on job content
- Email OTP verification code paths removed / no-ops

## Demo checklist

- [ ] Schemas + seed-jobs.sql applied
- [ ] Chief user created
- [ ] /api/health → `{ ok: true, version: "7.3-demo-ready", otp: "disabled" }`
- [ ] Register → Login → Portal shows jobs
- [ ] Apply → receive Tracking ID → Track application
- [ ] Staff role pages respect RoleGate
- [ ] CSRF + cookies work cross-origin (credentials + FRONTEND_URL)


## Ecosystem modules (Directory, News, Events)

MVP (P1) slices from the three feature blueprints. Each lives in `backend/src/modules/<name>.ts`
and is mounted from `index.ts` with the **same** session, CSRF and role middleware as Jobs.
All tables are new (`dir_*`, `news_*`, `evt_*`); no existing table or data is modified.
Row Level Security is enabled on every new table (same posture as `auth_sessions`).

| Module | Public routes | Frontend |
|--------|---------------|----------|
| Directory | `/api/directory/categories`, `/businesses`, `/businesses/:id` | `/directory`, `/directory/add`, `/directory/:id` |
| News | `/api/news/beats`, `/articles`, `/articles/:slug` | `/news`, `/news/write`, `/news/:slug` |
| Events | `/api/events`, `/api/events/:slug` | `/events`, `/events/add`, `/events/passes`, `/events/:slug` |

Staff review queues for all three: `/portal/review` (Moderator, Editor, Admin, Chief).

Workflow (same as Jobs): new submissions are `pending_review`; Admin / Chief publish;
Moderator may hide. See `docs/MODULES-ROLE-MATRIX.md`.

### Known MVP limits (need decisions before extending)
- No file/image storage: event gallery stores https image URLs only.
- No payments: only free-entry events issue visitor passes; paid events link to the official site.
- No email / WhatsApp / OTP / KYC integrations (same as Jobs).
- Search is `LIKE`-based (no typo tolerance yet).
- UI strings for the new modules are English only (Jobs has 6 languages).
- News body limit is 12,000 characters (global JSON body limit is 20kb).
