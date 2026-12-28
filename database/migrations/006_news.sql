-- Isolated academic inputs. No authorization for live feeds or publisher content.
CREATE TABLE news_sources (
  id text PRIMARY KEY,
  name text NOT NULL,
  description text NOT NULL,
  provenance text NOT NULL CHECK (provenance = 'synthetic-v1'),
  enabled boolean NOT NULL DEFAULT true,
  health text NOT NULL DEFAULT 'unavailable' CHECK (health IN ('ready','degraded','unavailable')),
  last_success_at timestamptz
);
INSERT INTO news_sources (id,name,description,provenance) VALUES
 ('sample-market-desk','Sample Market Desk','Fictional PSX sector and company coverage.','synthetic-v1'),
 ('sample-economy-wire','Sample Economy Wire','Fictional economic and market reporting.','synthetic-v1'),
 ('sample-company-bulletin','Sample Company Bulletin','Unavailable disclosure feed for failure testing.','synthetic-v1');

CREATE TABLE news_articles (
  id text PRIMARY KEY,
  source_id text NOT NULL REFERENCES news_sources,
  external_id text NOT NULL,
  canonical_id text REFERENCES news_articles,
  canonical_url text NOT NULL CHECK (canonical_url LIKE 'https://news.invalid/%'),
  title text NOT NULL,
  summary text NOT NULL,
  category text NOT NULL,
  category_method text NOT NULL,
  category_confidence double precision NOT NULL CHECK (category_confidence BETWEEN 0 AND 1),
  asset_ids text[] NOT NULL,
  published_at timestamptz,
  discovered_at timestamptz NOT NULL,
  ingested_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CHECK (canonical_id <> id),
  CHECK (published_at <= discovered_at),
  UNIQUE (source_id,external_id)
);
CREATE UNIQUE INDEX news_primary_url ON news_articles(canonical_url) WHERE canonical_id IS NULL;
CREATE INDEX news_aliases ON news_articles(canonical_id);
CREATE INDEX news_publication ON news_articles(published_at DESC);

CREATE TABLE news_collection_runs (
  id uuid PRIMARY KEY,
  source_id text NOT NULL REFERENCES news_sources,
  started_at timestamptz NOT NULL,
  finished_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  status text NOT NULL CHECK (status IN ('completed','failed')),
  received integer NOT NULL CHECK (received >= 0),
  accepted integer NOT NULL CHECK (accepted >= 0),
  duplicates integer NOT NULL CHECK (duplicates >= 0),
  message text,
  CHECK (received = accepted + duplicates)
);
CREATE INDEX news_runs_latest ON news_collection_runs(started_at DESC);
