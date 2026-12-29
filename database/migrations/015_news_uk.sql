-- Keep each public provider isolated from fixtures and from the other origin.
ALTER TABLE news_sources DROP CONSTRAINT news_sources_provenance_check,
  ADD CONSTRAINT news_sources_provenance_check CHECK (
    (provenance = 'synthetic-v1' AND id NOT IN ('world-bank-pk','gov-uk-pk')) OR
    (provenance = 'world-bank-pk-v1' AND id = 'world-bank-pk') OR
    (provenance = 'gov-uk-pk-v1' AND id = 'gov-uk-pk')
  );
ALTER TABLE news_articles DROP CONSTRAINT news_articles_canonical_url_check,
  ADD CONSTRAINT news_articles_canonical_url_check CHECK (
    (source_id NOT IN ('world-bank-pk','gov-uk-pk') AND canonical_url LIKE 'https://news.invalid/%') OR
    (source_id = 'world-bank-pk' AND canonical_url ~ '^https://projects[.]worldbank[.]org/en/projects-operations/project-detail/P[0-9]{6}$'
      AND id = 'wb-' || lower(right(canonical_url,7)) AND external_id = id
      AND cardinality(asset_ids) = 0 AND published_at IS NULL AND canonical_id IS NULL) OR
    (source_id = 'gov-uk-pk' AND canonical_url ~ '^https://www[.]gov[.]uk/government/news/[a-z0-9-]{1,240}$'
      AND id = 'uk-' || encode(sha256(convert_to(canonical_url,'UTF8')), 'hex') AND external_id = id
      AND cardinality(asset_ids) = 0 AND published_at IS NULL AND canonical_id IS NULL)
  );
INSERT INTO news_sources (id,name,description,provenance) VALUES
  ('gov-uk-pk','GOV.UK Pakistan news','Pakistan trade, finance and aid announcements. Contains public sector information licensed under the Open Government Licence v3.0.','gov-uk-pk-v1');
