-- CWP Construction News (MVP / P1)
-- ADDITIVE + IDEMPOTENT: new news_* tables only. Run AFTER schema-auth.sql.

CREATE TABLE IF NOT EXISTS news_beats (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  sort_order INT DEFAULT 0
);

CREATE TABLE IF NOT EXISTS news_articles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  standfirst TEXT,                 -- 2-3 line summary
  body TEXT NOT NULL,              -- sanitised HTML (b,i,p,ul,ol,li,br)
  beat_id UUID REFERENCES news_beats(id) ON DELETE SET NULL,
  state TEXT,
  source_name TEXT,
  source_url TEXT,
  is_sponsored BOOLEAN NOT NULL DEFAULT FALSE,   -- must be labelled in UI
  status TEXT NOT NULL DEFAULT 'pending_review', -- pending_review | published | rejected | hidden
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  reviewed_by UUID REFERENCES users(id) ON DELETE SET NULL,
  review_note TEXT,
  published_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS news_articles_status_pub_idx ON news_articles(status, published_at DESC);
CREATE INDEX IF NOT EXISTS news_articles_beat_idx ON news_articles(beat_id);

-- Public corrections log (blueprint: transparent corrections policy)
CREATE TABLE IF NOT EXISTS news_corrections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  article_id UUID NOT NULL REFERENCES news_articles(id) ON DELETE CASCADE,
  note TEXT NOT NULL,
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE news_beats       ENABLE ROW LEVEL SECURITY;
ALTER TABLE news_articles    ENABLE ROW LEVEL SECURITY;
ALTER TABLE news_corrections ENABLE ROW LEVEL SECURITY;

INSERT INTO news_beats (name, slug, sort_order) VALUES
('Infrastructure','infrastructure',1),('Railways, Metro and Transit','rail-metro',2),
('Airports, Ports and Logistics','airports-ports',3),('Power and Renewables','power-renewables',4),
('Water and Sanitation','water-sanitation',5),('Real Estate and Housing','real-estate',6),
('Building Materials','materials',7),('Equipment and Machinery','equipment',8),
('Architecture and Design','architecture-design',9),('Interiors and Workplace','interiors',10),
('Landscape and Urban Design','landscape-urban',11),('MEP, HVAC and Fire Safety','mep',12),
('Policy, Regulation and RERA','policy',13),('Finance and PPP','finance',14),
('Sustainability and Green Building','sustainability',15),('Technology (BIM, Prefab, AI)','technology',16),
('Safety, Labour and Skills','safety-labour',17),('Company News','companies',18),
('People and Appointments','people',19)
ON CONFLICT (slug) DO NOTHING;
