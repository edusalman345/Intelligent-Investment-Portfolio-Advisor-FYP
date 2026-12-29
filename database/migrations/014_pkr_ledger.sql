-- Independent manual stock ledger. No archive IDs, provider access or quotes.
CREATE SCHEMA pkr;
REVOKE ALL ON SCHEMA pkr FROM PUBLIC;
CREATE TABLE pkr.assets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), symbol text UNIQUE NOT NULL, name text NOT NULL,
  asset_type text NOT NULL DEFAULT 'STOCK' CHECK(asset_type='STOCK'),
  exchange text NOT NULL DEFAULT 'PSX' CHECK(exchange='PSX'),
  currency char(3) NOT NULL DEFAULT 'PKR' CHECK(currency='PKR'),
  is_active boolean NOT NULL DEFAULT true
);
INSERT INTO pkr.assets(symbol,name) VALUES
  ('OGDC','Oil and Gas Development Company Limited'), ('SYS','Systems Limited'),
  ('PSO','Pakistan State Oil Company Limited'), ('LUCK','Lucky Cement Limited'), ('HBL','Habib Bank Limited');
CREATE TABLE pkr.portfolios (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  name varchar(120) NOT NULL, description text, base_currency char(3) NOT NULL DEFAULT 'PKR' CHECK (base_currency='PKR'),
  status text NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE','ARCHIVED')),
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), archived_at timestamptz
);
CREATE UNIQUE INDEX active_portfolio_name ON pkr.portfolios(user_id,lower(name)) WHERE status='ACTIVE';
CREATE INDEX portfolio_owner_status ON pkr.portfolios(user_id,status);
CREATE TABLE pkr.transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), portfolio_id uuid NOT NULL REFERENCES pkr.portfolios(id) ON DELETE RESTRICT,
  asset_id uuid REFERENCES pkr.assets(id), transaction_type text NOT NULL CHECK (transaction_type IN ('BUY','SELL','DIVIDEND','FEE','DEPOSIT','WITHDRAWAL','REVERSAL')),
  quantity numeric(24,8), price numeric(24,8), amount numeric(24,8), currency char(3) NOT NULL DEFAULT 'PKR' CHECK (currency='PKR'),
  fees numeric(24,8) NOT NULL DEFAULT 0 CHECK (fees>=0), occurred_at timestamptz NOT NULL,
  notes varchar(1000), source text NOT NULL DEFAULT 'MANUAL', idempotency_key uuid NOT NULL, request_fingerprint text NOT NULL,
  reverses_transaction_id uuid UNIQUE REFERENCES pkr.transactions(id), created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(portfolio_id,idempotency_key), CHECK(quantity IS NULL OR quantity>0), CHECK(price IS NULL OR price>0), CHECK(amount IS NULL OR amount>0),
  CHECK((transaction_type IN ('BUY','SELL') AND asset_id IS NOT NULL AND quantity IS NOT NULL AND price IS NOT NULL AND amount IS NULL AND reverses_transaction_id IS NULL)
    OR (transaction_type IN ('DIVIDEND','FEE','DEPOSIT','WITHDRAWAL') AND amount IS NOT NULL AND quantity IS NULL AND price IS NULL AND reverses_transaction_id IS NULL)
    OR (transaction_type='REVERSAL' AND reverses_transaction_id IS NOT NULL AND asset_id IS NULL AND quantity IS NULL AND price IS NULL AND amount IS NULL))
);
CREATE INDEX transactions_portfolio_time ON pkr.transactions(portfolio_id,occurred_at,created_at,id);
CREATE TABLE pkr.holdings (
  portfolio_id uuid NOT NULL REFERENCES pkr.portfolios(id) ON DELETE CASCADE, asset_id uuid NOT NULL REFERENCES pkr.assets(id),
  quantity numeric(24,8) NOT NULL CHECK(quantity>=0), average_cost numeric(24,8) NOT NULL CHECK(average_cost>=0),
  cost_currency char(3) NOT NULL DEFAULT 'PKR' CHECK(cost_currency='PKR'), updated_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(portfolio_id,asset_id)
);
CREATE TABLE pkr.portfolio_valuation_snapshots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), portfolio_id uuid NOT NULL REFERENCES pkr.portfolios(id) ON DELETE CASCADE,
  as_of timestamptz NOT NULL, total_market_value numeric(24,8) NOT NULL, cash_value numeric(24,8) NOT NULL DEFAULT 0,
  unpriced_position_count integer NOT NULL DEFAULT 0, base_currency char(3) NOT NULL, source_cutoff timestamptz,
  details jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(portfolio_id,as_of)
);
CREATE INDEX valuations_portfolio_time ON pkr.portfolio_valuation_snapshots(portfolio_id,as_of DESC);
REVOKE ALL ON ALL TABLES IN SCHEMA pkr FROM PUBLIC;
