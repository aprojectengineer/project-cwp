-- Photo Gallery: project albums with chapters (MVP — image URLs only, no file storage)
CREATE TABLE IF NOT EXISTS photo_albums (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  description TEXT,
  city TEXT,
  project_type TEXT,
  cover_emoji TEXT DEFAULT '🏗️',
  tags TEXT[] DEFAULT '{}',
  chapters TEXT[] DEFAULT '{}',
  status TEXT NOT NULL DEFAULT 'pending_review', -- pending_review | published | hidden | rejected
  creator_id UUID REFERENCES users(id) ON DELETE SET NULL,
  creator_name TEXT,
  creator_role TEXT,
  photos_count INT NOT NULL DEFAULT 0,
  likes_count INT NOT NULL DEFAULT 0,
  comments_count INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  published_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS photo_albums_status_idx ON photo_albums(status, published_at DESC NULLS LAST);

CREATE TABLE IF NOT EXISTS photo_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  album_id UUID NOT NULL REFERENCES photo_albums(id) ON DELETE CASCADE,
  image_url TEXT NOT NULL,
  caption TEXT,
  chapter TEXT,
  status TEXT NOT NULL DEFAULT 'pending_review', -- pending_review | approved | rejected
  added_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS photo_items_album_idx ON photo_items(album_id, status);
