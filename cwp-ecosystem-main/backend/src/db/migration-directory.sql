-- CWP Business Directory (MVP / P1)
-- ADDITIVE + IDEMPOTENT: creates new dir_* tables only. Never alters or drops
-- existing tables (users, jobs, applications, ...). Safe to re-run.
-- Run AFTER schema.sql + schema-auth.sql (needs users table).

CREATE TABLE IF NOT EXISTS dir_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  parent_id UUID REFERENCES dir_categories(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  sort_order INT DEFAULT 0
);

CREATE TABLE IF NOT EXISTS dir_businesses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  trade_name TEXT,
  business_type TEXT NOT NULL DEFAULT 'dealer',
  category_id UUID REFERENCES dir_categories(id) ON DELETE SET NULL,
  description TEXT,
  address TEXT,
  city TEXT,
  state TEXT,
  pincode TEXT,
  phone TEXT NOT NULL,
  whatsapp TEXT,
  email TEXT,
  website TEXT,
  year_established INT,
  gstin TEXT,                       -- private: never returned by public endpoints
  pan TEXT,                         -- private
  verification_level SMALLINT NOT NULL DEFAULT 0 CHECK (verification_level BETWEEN 0 AND 5),
  status TEXT NOT NULL DEFAULT 'pending_review', -- pending_review | published | rejected | hidden
  owner_id UUID REFERENCES users(id) ON DELETE SET NULL,
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  reviewed_by UUID REFERENCES users(id) ON DELETE SET NULL,
  review_note TEXT,
  published_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS dir_businesses_status_idx ON dir_businesses(status);
CREATE INDEX IF NOT EXISTS dir_businesses_city_idx ON dir_businesses(lower(city));
CREATE INDEX IF NOT EXISTS dir_businesses_category_idx ON dir_businesses(category_id);
CREATE INDEX IF NOT EXISTS dir_businesses_phone_idx ON dir_businesses(phone);

CREATE TABLE IF NOT EXISTS dir_claims (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES dir_businesses(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  note TEXT,
  status TEXT NOT NULL DEFAULT 'pending', -- pending | approved | rejected
  reviewed_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (business_id, user_id)
);

CREATE TABLE IF NOT EXISTS dir_enquiries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES dir_businesses(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  message TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS dir_enquiries_business_idx ON dir_enquiries(business_id);
CREATE INDEX IF NOT EXISTS dir_enquiries_user_idx ON dir_enquiries(user_id, created_at);

CREATE TABLE IF NOT EXISTS dir_reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES dir_businesses(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  rating SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  body TEXT,
  status TEXT NOT NULL DEFAULT 'pending_review', -- pending_review | approved | rejected
  moderated_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (business_id, user_id)
);
CREATE INDEX IF NOT EXISTS dir_reviews_business_idx ON dir_reviews(business_id, status);

-- Same posture as auth_sessions: block direct PostgREST/anon access; the
-- backend connects as the table owner and is unaffected.
ALTER TABLE dir_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE dir_businesses ENABLE ROW LEVEL SECURITY;
ALTER TABLE dir_claims     ENABLE ROW LEVEL SECURITY;
ALTER TABLE dir_enquiries  ENABLE ROW LEVEL SECURITY;
ALTER TABLE dir_reviews    ENABLE ROW LEVEL SECURITY;
