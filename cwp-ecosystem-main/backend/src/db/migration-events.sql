-- CWP Construction Events (MVP / P1)
-- ADDITIVE + IDEMPOTENT: new evt_* tables only. Run AFTER schema-auth.sql.
-- No events are seeded: the blueprint says never invent dates.

CREATE TABLE IF NOT EXISTS evt_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  edition TEXT,
  event_type TEXT NOT NULL DEFAULT 'expo',  -- expo|trade_show|conference|summit|workshop|webinar|site_visit|award|competition
  category TEXT,
  description TEXT,
  venue TEXT,
  city TEXT,
  state TEXT,
  starts_on DATE NOT NULL,
  ends_on DATE,
  organiser_name TEXT,
  website TEXT,                              -- official event site (dates are verified there)
  is_free BOOLEAN NOT NULL DEFAULT TRUE,
  ticket_info TEXT,
  audience TEXT DEFAULT 'b2b',               -- b2b | b2c | student | trade_only
  status TEXT NOT NULL DEFAULT 'pending_review', -- pending_review | published | rejected | hidden
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  reviewed_by UUID REFERENCES users(id) ON DELETE SET NULL,
  review_note TEXT,
  published_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS evt_events_status_date_idx ON evt_events(status, starts_on);
CREATE INDEX IF NOT EXISTS evt_events_city_idx ON evt_events(lower(city));

CREATE TABLE IF NOT EXISTS evt_exhibitors (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES evt_events(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  category TEXT,
  booth TEXT,
  website TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS evt_exhibitors_event_idx ON evt_exhibitors(event_id);

CREATE TABLE IF NOT EXISTS evt_speakers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES evt_events(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  topic TEXT,
  bio TEXT,
  session_time TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS evt_speakers_event_idx ON evt_speakers(event_id);

-- Gallery stores image URLs only (no file storage exists in this project yet).
CREATE TABLE IF NOT EXISTS evt_gallery (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES evt_events(id) ON DELETE CASCADE,
  image_url TEXT NOT NULL,
  caption TEXT,
  tag TEXT,
  status TEXT NOT NULL DEFAULT 'pending_review', -- pending_review | approved | rejected
  added_by UUID REFERENCES users(id) ON DELETE SET NULL,
  moderated_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS evt_gallery_event_idx ON evt_gallery(event_id, status);

-- Free visitor pass or booth enquiry. No payments in MVP.
CREATE TABLE IF NOT EXISTS evt_registrations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES evt_events(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL DEFAULT 'visitor',      -- visitor | booth
  pass_code TEXT UNIQUE,
  message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (event_id, user_id, kind)
);

CREATE TABLE IF NOT EXISTS evt_saves (
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  event_id UUID NOT NULL REFERENCES evt_events(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, event_id)
);

ALTER TABLE evt_events        ENABLE ROW LEVEL SECURITY;
ALTER TABLE evt_exhibitors    ENABLE ROW LEVEL SECURITY;
ALTER TABLE evt_speakers      ENABLE ROW LEVEL SECURITY;
ALTER TABLE evt_gallery       ENABLE ROW LEVEL SECURITY;
ALTER TABLE evt_registrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE evt_saves         ENABLE ROW LEVEL SECURITY;
