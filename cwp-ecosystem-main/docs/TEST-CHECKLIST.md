# Test checklist — v7.3 demo-ready

## Auth
- [ ] Register new seeker → success, redirected to login (no OTP forced)
- [ ] Login with username or email
- [ ] Failed login 5× → temporary lock
- [ ] /api/auth/me returns user when cookie present
- [ ] Logout clears session

## Jobs
- [ ] GET /api/jobs returns seeded jobs
- [ ] Search by keyword (title/company/trade/city)
- [ ] Filter by trade chip
- [ ] Staff (data_entry+) can POST /api/jobs
- [ ] Moderator+ can verify/unverify

## Applications
- [ ] Seeker applies → receives Tracking ID
- [ ] Re-apply same job → returns existing application
- [ ] Public track by Tracking ID shows stage pipeline
- [ ] Staff can list applications and change stage

## Roles
- [ ] RoleGate blocks wrong role on /portal/upload etc.
- [ ] Chief has access to all staff pages

## Security
- [ ] CSRF required on POST/PATCH/DELETE
- [ ] Session cookie is HttpOnly
- [ ] XSS-sensitive fields sanitized on job create

## Jobs visibility fix (v8.0)
- [ ] Logged OUT: GET /api/jobs?status=all returns only published jobs
- [ ] Logged OUT: GET /api/jobs?status=pending_review returns zero rows
- [ ] Logged OUT: GET /api/jobs/<id of a hidden/pending job> returns 404
- [ ] Staff (moderator/editor/admin/chief) still see all statuses on /portal/moderate, /portal/edit, /portal/admin
- [ ] Applying to a non-published job returns 404

## Directory
- [ ] Run migration-directory.sql then seed-directory.sql: ~12 groups + ~60 categories, zero businesses
- [ ] Seeker submits listing → pending_review; not visible at /directory
- [ ] Same name + phone again → 409 with "claim" hint
- [ ] Admin publishes → visible; GSTIN/PAN never in public JSON
- [ ] Verification level 2 refused without GSTIN/PAN
- [ ] Enquiry works when logged in; 6th in an hour → 429
- [ ] Review → hidden until moderator approves; cannot review own business
- [ ] Claim → Admin approves → claimant becomes owner and sees enquiries

## News
- [ ] Data Entry / Editor story → pending_review; Admin publishes
- [ ] Seeker gets 403 on POST /api/news/articles
- [ ] Moderator can only hide (403 on publish)
- [ ] Title "L&T wins order" displays as "L&T" (not "L&amp;T")
- [ ] Sponsored flag shows label on list and article

## Events
- [ ] Any signed-in user submits → pending_review; Admin publishes
- [ ] End date before start date rejected
- [ ] Event dates display on the correct day (no off-by-one)
- [ ] Free event → visitor pass code; paid event → refused with official-site message
- [ ] Gallery photo needs https URL + moderator approval before it shows
- [ ] Non-owner cannot add exhibitors/speakers/gallery (403)
