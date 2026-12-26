-- Only additive changes. Never apply the proposed 003 to obtain identities.
-- The migrator runs this file in one transaction. Fail closed on any existing
-- business use or incompatible identity. Resolve those cases by human review.
SET LOCAL search_path = pg_catalog, psx_private, pg_temp;
LOCK TABLE public.assets, public.portfolios, public.transactions, public.holdings,
  public.watchlist_items, public.market_quotes, public.market_price_bars IN SHARE ROW EXCLUSIVE MODE;

DO $reconcile$
BEGIN
  IF EXISTS (
    SELECT FROM public.assets a WHERE a.exchange='PSX' AND (
      EXISTS (SELECT FROM public.transactions WHERE asset_id=a.id)
      OR EXISTS (SELECT FROM public.holdings WHERE asset_id=a.id)
      OR EXISTS (SELECT FROM public.watchlist_items WHERE asset_id=a.id)
      OR EXISTS (SELECT FROM public.market_quotes WHERE asset_id=a.id)
      OR EXISTS (SELECT FROM public.market_price_bars b WHERE b.asset_id=a.id
        AND NOT EXISTS (SELECT FROM historical_observations o
          WHERE o.canonical_bar_id=b.id AND o.asset_id=a.id AND o.release_id=b.source_id))
    )
  ) THEN
    RAISE EXCEPTION 'PSX business references require manual reconciliation';
  END IF;

  IF EXISTS (SELECT FROM public.schema_migrations WHERE name='003_pakistan_market_foundation.sql') THEN
    -- Quarantine only unchanged, unused draft seeds. Preserve every UUID and
    -- any already inactive identity. Never overwrite metadata on conflict.
    UPDATE public.assets a SET is_active=false, updated_at=clock_timestamp()
    FROM (VALUES
      ('OGDC','Oil & Gas Development Company Limited','Oil & Gas Exploration Companies','STOCK'),
      ('PSO','Pakistan State Oil Company Limited','Oil & Gas Marketing Companies','STOCK'),
      ('LUCK','Lucky Cement Limited','Cement','STOCK'),
      ('HBL','Habib Bank Limited','Commercial Banks','STOCK'),
      ('SYS','Systems Limited','Technology & Communication','STOCK'),
      ('KSE100','KSE-100',NULL,'INDEX')
    ) s(symbol,name,sector,kind)
    WHERE a.exchange='PSX' AND a.is_active AND a.currency='PKR'
      AND a.symbol=s.symbol AND a.name=s.name AND a.asset_type=s.kind
      AND a.sector IS NOT DISTINCT FROM s.sector AND a.industry IS NULL
      AND a.provider_identifiers=jsonb_build_object('psx',s.symbol);

    -- 003 also widened the USD ledger. Require the original policy without
    -- modifying existing constraints or converting a single monetary amount.
    ALTER TABLE public.portfolios ADD CONSTRAINT history_usd_portfolios CHECK (base_currency='USD');
    ALTER TABLE public.transactions ADD CONSTRAINT history_usd_transactions CHECK (currency='USD');
  END IF;
END $reconcile$;

-- CHECK runs before ON CONFLICT, including a late 003 seed colliding with
-- an existing compatible inactive identity. Its entire migration rolls back.
ALTER TABLE public.assets ADD CONSTRAINT psx_internal_identity CHECK (
  exchange !~* '^[[:space:]]*psx[[:space:]]*$' OR (
    exchange='PSX' AND NOT is_active AND currency='PKR'
    AND asset_type IN ('STOCK','INDEX') AND btrim(symbol)<>''
    AND (symbol NOT IN ('KSE100','KSEALL') OR asset_type='INDEX')
    AND (symbol NOT IN ('OGDC','PSO','LUCK','HBL','SYS') OR asset_type='STOCK')
    AND (NOT (provider_identifiers ? 'psx') OR
         (provider_identifiers->'psx') IS NOT DISTINCT FROM to_jsonb(symbol))
  )
);

CREATE FUNCTION psx_private.guard_exchange() RETURNS trigger
LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp AS $$
BEGIN
  IF (OLD.exchange='PSX')<>(NEW.exchange='PSX') THEN
    RAISE EXCEPTION 'Cannot repurpose a PSX or ordinary asset';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER stable_psx_exchange BEFORE UPDATE OF exchange ON public.assets
  FOR EACH ROW EXECUTE FUNCTION psx_private.guard_exchange();

-- A foreign key alone would allow writes by UUID even when RLS hides the
-- asset. Portfolio, watchlist and current-provider eligibility stay closed.
CREATE FUNCTION psx_private.guard_financial_use() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,psx_private,pg_temp AS $$
BEGIN
  IF NEW.asset_id IS NOT NULL AND NOT EXISTS (
    SELECT FROM public.assets WHERE id=NEW.asset_id AND exchange<>'PSX'
  ) THEN
    IF TG_TABLE_NAME='market_price_bars' THEN
      IF EXISTS (SELECT FROM dataset_releases d JOIN instrument_resolutions m
                 ON m.release_id=d.source_id WHERE d.source_id=NEW.source_id
                 AND m.asset_id=NEW.asset_id AND d.state='APPROVED'
                 AND d.rights_until>clock_timestamp()) THEN
        RETURN NEW;
      END IF;
    END IF;
    RAISE EXCEPTION 'Historical asset is ineligible for ordinary financial use';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER psx_transactions BEFORE INSERT OR UPDATE OF asset_id ON public.transactions
  FOR EACH ROW EXECUTE FUNCTION psx_private.guard_financial_use();
CREATE TRIGGER psx_holdings BEFORE INSERT OR UPDATE OF asset_id ON public.holdings
  FOR EACH ROW EXECUTE FUNCTION psx_private.guard_financial_use();
CREATE TRIGGER psx_watchlist BEFORE INSERT OR UPDATE OF asset_id ON public.watchlist_items
  FOR EACH ROW EXECUTE FUNCTION psx_private.guard_financial_use();
CREATE TRIGGER psx_quotes BEFORE INSERT OR UPDATE OF asset_id ON public.market_quotes
  FOR EACH ROW EXECUTE FUNCTION psx_private.guard_financial_use();
CREATE TRIGGER psx_bars BEFORE INSERT OR UPDATE OF asset_id,source_id ON public.market_price_bars
  FOR EACH ROW EXECUTE FUNCTION psx_private.guard_financial_use();

-- Mapping alone does not authorize listing an identity. A discovery decision
-- covers one resolution interval in one release, never the whole symbol.
CREATE TABLE psx_private.discovery_approvals (
  resolution_id uuid PRIMARY KEY,
  release_id uuid NOT NULL,
  asset_id uuid NOT NULL,
  FOREIGN KEY(release_id,resolution_id,asset_id)
    REFERENCES psx_private.instrument_resolutions(release_id,id,asset_id),
  evidence_reference text NOT NULL CHECK (evidence_reference ~ '[^[:space:]]'),
  reviewed_at timestamptz NOT NULL DEFAULT now(),
  reviewed_by text NOT NULL DEFAULT session_user
);
CREATE TRIGGER immutable_discovery BEFORE INSERT OR UPDATE OR DELETE
  ON psx_private.discovery_approvals FOR EACH ROW EXECUTE FUNCTION psx_private.seal_review();

CREATE FUNCTION psx_private.approve_discovery(resolution uuid, evidence text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,psx_private,pg_temp AS $$
BEGIN
  INSERT INTO discovery_approvals(resolution_id,release_id,asset_id,evidence_reference)
    SELECT id,release_id,asset_id,evidence FROM instrument_resolutions WHERE id=resolution;
  IF NOT FOUND THEN RAISE EXCEPTION 'Verified resolution required'; END IF;
END $$;

CREATE VIEW psx_private.discoverable WITH (security_barrier=true) AS
SELECT m.release_id,m.asset_id,m.series_code,m.source_identifier,m.valid_from,m.valid_to,
       false AS portfolio_eligible,false AS quote_provider_eligible
FROM psx_private.discovery_approvals a
JOIN psx_private.instrument_resolutions m ON m.id=a.resolution_id
JOIN psx_private.dataset_releases d ON d.source_id=m.release_id
WHERE d.state='ACTIVE' AND d.rights_until>clock_timestamp()
  AND current_setting('transaction_isolation')='read committed';

REVOKE ALL ON psx_private.discovery_approvals,psx_private.discoverable FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION psx_private.guard_exchange(),psx_private.guard_financial_use(),
  psx_private.approve_discovery(uuid,text) FROM PUBLIC;
SET LOCAL search_path TO DEFAULT;
