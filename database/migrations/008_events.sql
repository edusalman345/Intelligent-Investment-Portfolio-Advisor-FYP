-- M6. Source ownership and retention follow the canonical M5 article.
CREATE TABLE detected_events (
  id text PRIMARY KEY,
  article_id text NOT NULL REFERENCES news_articles(id) ON DELETE CASCADE,
  version text NOT NULL,
  detected_at timestamptz NOT NULL,
  record jsonb NOT NULL CHECK (jsonb_typeof(record) = 'object' AND record->>'id' = id),
  entities jsonb NOT NULL CHECK (jsonb_typeof(entities) = 'array'),
  CHECK ((record->'significance'->>'score')::numeric BETWEEN 0 AND 1)
);
CREATE INDEX detected_events_recent ON detected_events(detected_at DESC, id);
CREATE INDEX detected_events_source ON detected_events(article_id);

-- Relationships are undirected. Storing pairs in one strict total order
-- also prevents self references, inverse duplicates and directed cycles.
CREATE TABLE event_relations (
  first_id text COLLATE "C" REFERENCES detected_events(id) ON DELETE CASCADE,
  second_id text COLLATE "C" REFERENCES detected_events(id) ON DELETE CASCADE,
  PRIMARY KEY (first_id, second_id),
  CHECK (first_id < second_id),
  relation jsonb NOT NULL CHECK (
    relation->>'fromEventId' = first_id AND relation->>'toEventId' = second_id
    AND (relation->>'confidence')::numeric BETWEEN 0 AND 1
  )
);
CREATE INDEX event_relations_second ON event_relations(second_id);
