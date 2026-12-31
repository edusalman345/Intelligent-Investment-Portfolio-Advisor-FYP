-- Public instrument codes only. Neither archive IDs nor prices enter this ledger.
CREATE TABLE pkr.watchlists (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  name varchar(120) NOT NULL CHECK (length(btrim(name)) > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX pkr_watch_name ON pkr.watchlists(user_id,lower(name));
CREATE TABLE pkr.watchlist_items (
  watchlist_id uuid NOT NULL REFERENCES pkr.watchlists(id) ON DELETE CASCADE,
  symbol text NOT NULL CHECK (symbol IN ('OGDC','PSO','LUCK','HBL','SYS','KSE100','KSEALL')),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (watchlist_id,symbol)
);
