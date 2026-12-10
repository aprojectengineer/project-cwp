-- Articles & Blogs: long-form technical guides and case studies
CREATE TABLE IF NOT EXISTS article_topics (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  slug TEXT NOT NULL UNIQUE,
  sort_order INT NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS longform_articles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  standfirst TEXT,
  body TEXT NOT NULL,
  topic TEXT,
  tags TEXT[] DEFAULT '{}',
  cover_emoji TEXT DEFAULT '📖',
  status TEXT NOT NULL DEFAULT 'pending_review', -- pending_review | published | rejected | hidden
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  author_id UUID REFERENCES users(id) ON DELETE SET NULL,
  author_name TEXT,
  reviewed_by UUID REFERENCES users(id) ON DELETE SET NULL,
  published_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS longform_articles_status_idx ON longform_articles(status, published_at DESC NULLS LAST);

INSERT INTO article_topics (name, slug, sort_order) VALUES
  ('Dams & Hydropower', 'dams-hydropower', 1),
  ('Harbours & Ports', 'harbours-ports', 2),
  ('Airports', 'airports', 3),
  ('Housing & Real Estate', 'housing', 4),
  ('Highways & Bridges', 'highways-bridges', 5),
  ('Metro & Transit', 'metro-transit', 6),
  ('Guides & How-To', 'guides', 7),
  ('Case Studies', 'case-studies', 8),
  ('Sustainability', 'sustainability', 9)
ON CONFLICT (slug) DO NOTHING;
