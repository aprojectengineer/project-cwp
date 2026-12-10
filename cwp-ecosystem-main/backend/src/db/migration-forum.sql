-- Forum: technical Q&A threads (MVP)
CREATE TABLE IF NOT EXISTS forum_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  slug TEXT NOT NULL UNIQUE,
  sort_order INT NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS forum_threads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'General',
  tags TEXT[] DEFAULT '{}',
  status TEXT NOT NULL DEFAULT 'published', -- published | hidden | pending_review
  safety_disclaimer BOOLEAN NOT NULL DEFAULT FALSE,
  author_id UUID REFERENCES users(id) ON DELETE SET NULL,
  author_name TEXT,
  author_role TEXT,
  replies_count INT NOT NULL DEFAULT 0,
  likes_count INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS forum_threads_status_idx ON forum_threads(status, created_at DESC);
CREATE INDEX IF NOT EXISTS forum_threads_category_idx ON forum_threads(category);

CREATE TABLE IF NOT EXISTS forum_replies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  thread_id UUID NOT NULL REFERENCES forum_threads(id) ON DELETE CASCADE,
  body TEXT NOT NULL,
  author_id UUID REFERENCES users(id) ON DELETE SET NULL,
  author_name TEXT,
  author_role TEXT,
  status TEXT NOT NULL DEFAULT 'published',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS forum_replies_thread_idx ON forum_replies(thread_id, created_at);

INSERT INTO forum_categories (name, slug, sort_order) VALUES
  ('Materials', 'materials', 1),
  ('Codes', 'codes', 2),
  ('Structural', 'structural', 3),
  ('MEP', 'mep', 4),
  ('Site Problem', 'site-problem', 5),
  ('General', 'general', 6)
ON CONFLICT (slug) DO NOTHING;
