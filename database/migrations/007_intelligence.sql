-- Each batch holds an immutable synthetic input snapshot and all three model results.
CREATE TABLE intelligence_batches (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    trained_by uuid NOT NULL REFERENCES users(id),
    started_at timestamptz NOT NULL DEFAULT clock_timestamp(),
    finished_at timestamptz,
    state text NOT NULL CHECK (state IN ('running','completed','failed')),
    synthetic boolean NOT NULL DEFAULT true CHECK (synthetic),
    input_snapshot jsonb,
    result jsonb,
    eligible boolean NOT NULL DEFAULT false,
    CHECK ((state = 'running') = (finished_at IS NULL)),
    CHECK ((state = 'completed') = (result IS NOT NULL)),
    CHECK (NOT eligible OR state = 'completed'),
    UNIQUE (id, eligible)
);
CREATE UNIQUE INDEX intelligence_one_running ON intelligence_batches(state) WHERE state='running';

-- Activation is an append-only review decision. Reactivating a prior batch rolls back.
CREATE TABLE intelligence_reviews (
    revision bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    batch_id uuid NOT NULL,
    eligible boolean NOT NULL DEFAULT true CHECK (eligible),
    reviewer uuid NOT NULL REFERENCES users(id),
    reviewed_at timestamptz NOT NULL DEFAULT clock_timestamp(),
    FOREIGN KEY (batch_id, eligible) REFERENCES intelligence_batches(id, eligible)
);
