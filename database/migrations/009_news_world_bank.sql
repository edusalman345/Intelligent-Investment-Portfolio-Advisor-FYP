-- Bind each permitted origin to its source. No arbitrary publisher URLs.
ALTER TABLE news_sources DROP CONSTRAINT news_sources_provenance_check,
  ADD CONSTRAINT news_sources_provenance_check CHECK (
    (provenance = 'synthetic-v1' AND id <> 'world-bank-pk') OR
    (provenance = 'world-bank-pk-v1' AND id = 'world-bank-pk')
  );
ALTER TABLE news_articles DROP CONSTRAINT news_articles_canonical_url_check,
  ADD CONSTRAINT news_articles_canonical_url_check CHECK (
    (source_id <> 'world-bank-pk' AND canonical_url LIKE 'https://news.invalid/%') OR
    (source_id = 'world-bank-pk' AND canonical_url ~ '^https://projects[.]worldbank[.]org/en/projects-operations/project-detail/P[0-9]{6}$'
      AND id = 'wb-' || lower(right(canonical_url,7)) AND external_id = id
      AND cardinality(asset_ids) = 0 AND published_at IS NULL AND canonical_id IS NULL)
  );
INSERT INTO news_sources (id,name,description,provenance) VALUES
  ('world-bank-pk','World Bank Projects & Operations','Historical Pakistan project approvals. IIPA summaries of World Bank data (CC BY 4.0). Publication dates unavailable.','world-bank-pk-v1');
