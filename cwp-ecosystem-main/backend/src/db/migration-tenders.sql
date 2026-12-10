-- Tenders & Projects: live tenders, BOQ/NIT tracking, awards
CREATE TABLE IF NOT EXISTS tenders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  authority TEXT,
  city TEXT,
  state TEXT,
  sector TEXT,
  value_hint TEXT,
  submission_deadline DATE,
  nit_ref TEXT,
  boq_available BOOLEAN NOT NULL DEFAULT FALSE,
  status TEXT NOT NULL DEFAULT 'open', -- open | closed | awarded | cancelled | pending_review | hidden
  pipeline_stage TEXT DEFAULT 'Announced',
  summary TEXT,
  source_url TEXT,
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS tenders_status_idx ON tenders(status, submission_deadline);

CREATE TABLE IF NOT EXISTS tender_watchlist (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  tender_id UUID NOT NULL REFERENCES tenders(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, tender_id)
);
