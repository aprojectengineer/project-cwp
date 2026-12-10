-- Job workflow + ownership for role-based review
-- Run after schema.sql + schema-auth.sql

ALTER TABLE jobs ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'published';
-- status values: draft | pending_review | published | rejected | hidden

ALTER TABLE jobs ADD COLUMN IF NOT EXISTS created_by UUID REFERENCES users(id);
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS reviewed_by UUID REFERENCES users(id);
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS review_note TEXT;
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS published_at TIMESTAMPTZ;

-- Ensure existing seeded jobs are published
UPDATE jobs SET status = 'published', published_at = COALESCE(published_at, created_at)
WHERE status IS NULL OR status = 'published';

-- Reports / flags for Moderator
CREATE TABLE IF NOT EXISTS job_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id UUID REFERENCES jobs(id) ON DELETE CASCADE,
  reporter_id UUID REFERENCES users(id),
  reason TEXT NOT NULL,
  details TEXT,
  status TEXT DEFAULT 'open', -- open | reviewed | dismissed
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Saved jobs for seekers
CREATE TABLE IF NOT EXISTS saved_jobs (
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  job_id UUID REFERENCES jobs(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT now(),
  PRIMARY KEY (user_id, job_id)
);

CREATE INDEX IF NOT EXISTS jobs_status_idx ON jobs(status);
CREATE INDEX IF NOT EXISTS jobs_created_by_idx ON jobs(created_by);
