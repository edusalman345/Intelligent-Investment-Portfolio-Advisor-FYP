-- Retain all previous checks, adding only named feeds and their bound URL formats.
ALTER TABLE news_sources DROP CONSTRAINT news_sources_provenance_check,
  ADD CONSTRAINT news_sources_provenance_check CHECK (
    (provenance='synthetic-v1' AND id NOT IN ('world-bank-pk','gov-uk-pk','bis-sbp','pk-references')) OR
    (provenance='world-bank-pk-v1' AND id='world-bank-pk') OR
    (provenance='gov-uk-pk-v1' AND id='gov-uk-pk') OR
    (provenance='bis-sbp-v1' AND id='bis-sbp') OR
    (provenance='pk-references-v1' AND id='pk-references')
  );
ALTER TABLE news_articles DROP CONSTRAINT news_articles_canonical_url_check,
  ADD CONSTRAINT news_articles_canonical_url_check CHECK (
    (source_id NOT IN ('world-bank-pk','gov-uk-pk','bis-sbp','pk-references') AND canonical_url LIKE 'https://news.invalid/%') OR
    (source_id='world-bank-pk' AND canonical_url ~ '^https://projects[.]worldbank[.]org/en/projects-operations/project-detail/P[0-9]{6}$'
      AND id='wb-' || lower(right(canonical_url,7)) AND external_id=id
      AND cardinality(asset_ids)=0 AND published_at IS NULL AND canonical_id IS NULL) OR
    (source_id='gov-uk-pk' AND canonical_url ~ '^https://www[.]gov[.]uk/government/news/[a-z0-9-]{1,240}$'
      AND id='uk-' || encode(sha256(convert_to(canonical_url,'UTF8')), 'hex') AND external_id=id
      AND cardinality(asset_ids)=0 AND published_at IS NULL AND canonical_id IS NULL) OR
    (source_id IN ('bis-sbp','pk-references') AND id='pk-' || encode(sha256(convert_to(canonical_url,'UTF8')), 'hex')
      AND external_id=id AND cardinality(asset_ids)=0 AND canonical_id IS NULL AND (
        (source_id='bis-sbp' AND canonical_url ~ '^https://www[.]bis[.]org/speeches/[a-z0-9-]{1,250}$' AND published_at IS NOT NULL)
        OR (source_id='pk-references' AND published_at IS NULL AND
          canonical_url ~ '^https://(ogdcl[.]com|www[.]hbl[.]com|www[.]systemsltd[.]com|assets[.]lucky-cement[.]com|psopk[.]com|appadminccp[.]cc[.]gov[.]pk|cc[.]gov[.]pk|pid[.]gov[.]pk|www[.]sbp[.]org[.]pk)/[A-Za-z0-9_./%-]+$')))
  );
INSERT INTO news_sources (id,name,description,provenance) VALUES
 ('bis-sbp','BIS central bank speeches','State Bank of Pakistan speech metadata via the BIS RSS feed.','bis-sbp-v1'),
 ('pk-references','Pakistan financial references','Manually verified company, government and SBP references. Replay checks the local catalog only.','pk-references-v1');

-- Preserve source records and the existing analytics inputs.
CREATE TABLE news_annotations (
  article_id text PRIMARY KEY REFERENCES news_articles(id) ON DELETE CASCADE,
  source_date date,
  category text NOT NULL,
  asset_ids text[] NOT NULL CHECK (asset_ids <@ ARRAY['OGDC','PSO','LUCK','HBL','SYS']),
  sectors text[] NOT NULL,
  method text NOT NULL,
  processed_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
