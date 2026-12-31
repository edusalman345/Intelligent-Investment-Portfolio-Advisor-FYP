-- Public-news inference only. No publisher text, market values or model coefficients.
CREATE TABLE headline_scores (
  article_id text NOT NULL REFERENCES news_articles(id) ON DELETE CASCADE,
  model_version text NOT NULL CHECK (model_version='fpb-v1'),
  title_digest text NOT NULL CHECK (title_digest ~ '^[a-f0-9]{64}$'),
  label text CHECK (label IN ('negative','neutral','positive')),
  score double precision CHECK (score BETWEEN 0 AND 1),
  classified_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (article_id,model_version,title_digest),
  CHECK ((label IS NULL) = (score IS NULL))
);
-- The reader rechecks the archive and the restricted artifact before use.
CREATE TABLE local_model_runs (
  id uuid PRIMARY KEY,
  operator_id uuid NOT NULL REFERENCES users(id),
  version text NOT NULL CHECK (version='volume-tail-v1'),
  dataset text NOT NULL CHECK (dataset='reviewed-equities-2026'),
  digest text NOT NULL CHECK (digest ~ '^[a-f0-9]{64}$'),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE TABLE local_model_reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  run_id uuid REFERENCES local_model_runs(id),
  reviewer uuid NOT NULL REFERENCES users(id),
  reviewed_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
