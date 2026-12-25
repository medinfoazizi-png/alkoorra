-- AlKoorra automation storage.
-- This migration is additive: it does not modify existing match feeds or Markdown articles.

CREATE TABLE IF NOT EXISTS automation_posts (
  id TEXT PRIMARY KEY,
  content_type TEXT NOT NULL CHECK (content_type IN ('news', 'seo_article')),
  slug TEXT NOT NULL,
  title_ar TEXT NOT NULL,
  title_fr TEXT,
  title_en TEXT,
  excerpt_ar TEXT,
  excerpt_fr TEXT,
  excerpt_en TEXT,
  body_ar TEXT NOT NULL,
  body_fr TEXT,
  body_en TEXT,
  category TEXT,
  author TEXT NOT NULL DEFAULT 'AlKoorra Editorial',
  source_name TEXT,
  source_url TEXT,
  image_url TEXT,
  status TEXT NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'published', 'scheduled')),
  published_at TEXT,
  scheduled_at TEXT,
  metadata_json TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  UNIQUE (content_type, slug)
);

CREATE INDEX IF NOT EXISTS idx_automation_posts_status_published
  ON automation_posts (status, published_at DESC);

CREATE INDEX IF NOT EXISTS idx_automation_posts_type_status
  ON automation_posts (content_type, status, updated_at DESC);

CREATE TABLE IF NOT EXISTS automation_match_updates (
  match_id TEXT PRIMARY KEY,
  match_date TEXT NOT NULL,
  league_slug TEXT,
  home_team TEXT NOT NULL,
  away_team TEXT NOT NULL,
  home_score INTEGER,
  away_score INTEGER,
  match_status TEXT NOT NULL,
  minute INTEGER,
  source TEXT NOT NULL DEFAULT 'n8n',
  payload_json TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_automation_match_updates_date
  ON automation_match_updates (match_date DESC);

CREATE INDEX IF NOT EXISTS idx_automation_match_updates_status
  ON automation_match_updates (match_status, updated_at DESC);
