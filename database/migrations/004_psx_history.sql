-- Synthetic-only foundation. Run as a dedicated migration owner, never the API login.
-- No runtime grants until an owner provisions the disposable database explicitly.
CREATE SCHEMA psx_private;
REVOKE ALL ON SCHEMA psx_private FROM PUBLIC;
SET LOCAL search_path = pg_catalog, psx_private, pg_temp;

CREATE UNIQUE INDEX psx_run_source_key ON public.ingestion_runs(source_id,id);

CREATE TABLE psx_private.dataset_releases (
  source_id uuid PRIMARY KEY REFERENCES public.data_sources(id),
  fingerprint text NOT NULL UNIQUE CHECK (fingerprint ~ '^[0-9a-f]{64}$'),
  run_id uuid NOT NULL UNIQUE,
  FOREIGN KEY (source_id,run_id) REFERENCES public.ingestion_runs(source_id,id),
  UNIQUE(source_id,run_id),
  state text NOT NULL DEFAULT 'REGISTERED' CHECK (state IN
    ('REGISTERED','LOADING','RECONCILED','APPROVED','ACTIVE','RETIRED','REVOKED')),
  reconciliation jsonb NOT NULL DEFAULT '{}',
  rights_reference text,
  rights_until timestamptz,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (state NOT IN ('APPROVED','ACTIVE','RETIRED') OR
    (nullif(btrim(rights_reference),'') IS NOT NULL AND rights_until IS NOT NULL
     AND isfinite(rights_until) AND reviewed_at IS NOT NULL))
);
CREATE UNIQUE INDEX psx_one_active ON psx_private.dataset_releases(state) WHERE state='ACTIVE';

CREATE TABLE psx_private.dataset_files (
  id uuid PRIMARY KEY,
  release_id uuid NOT NULL,
  ingestion_run_id uuid NOT NULL,
  FOREIGN KEY(release_id,ingestion_run_id) REFERENCES psx_private.dataset_releases(source_id,run_id),
  file_role text NOT NULL CHECK (file_role IN ('STOCKWISE','INDICES')),
  original_filename text NOT NULL CHECK (length(btrim(original_filename))>0),
  sha256 text NOT NULL CHECK (sha256 ~ '^[0-9a-f]{64}$'),
  size_bytes bigint NOT NULL CHECK (size_bytes>0),
  sheet_manifest jsonb NOT NULL CHECK (jsonb_typeof(sheet_manifest)='object'),
  observation_count integer NOT NULL CHECK (observation_count>0),
  UNIQUE(release_id,id), UNIQUE(release_id,file_role), UNIQUE(release_id,sha256)
);

CREATE TABLE psx_private.instrument_resolutions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  release_id uuid NOT NULL REFERENCES psx_private.dataset_releases(source_id),
  series_code text NOT NULL CHECK (series_code IN ('STOCKWISE','KSE100','KSEALL')),
  source_identifier text NOT NULL CHECK (length(source_identifier)>0),
  valid_from date NOT NULL, valid_to date CHECK (valid_to>valid_from),
  asset_id uuid NOT NULL REFERENCES public.assets(id),
  evidence_reference text NOT NULL CHECK (length(btrim(evidence_reference))>0),
  verified_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(release_id,id,asset_id),
  UNIQUE(release_id,series_code,source_identifier,valid_from)
);
CREATE TABLE psx_private.semantic_reviews (
  release_id uuid NOT NULL REFERENCES psx_private.dataset_releases(source_id),
  series_code text NOT NULL CHECK (series_code IN ('STOCKWISE','KSE100','KSEALL')),
  field_name text NOT NULL,
  valid_from date NOT NULL, valid_to date CHECK (valid_to>valid_from),
  meaning_code text NOT NULL,
  evidence_reference text NOT NULL CHECK (length(btrim(evidence_reference))>0),
  reviewed_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (release_id,series_code,field_name,valid_from),
  CHECK ((field_name,meaning_code) IN (
    ('OPEN','FIRST_TRADE'),('HIGH','HIGH'),('LOW','LOW'),('CLOSE','OFFICIAL_CLOSE'),
    ('VOLUME','SHARES'),('INACTIVE_CLOSE','CONFIRMED'),('INDEX_METHOD','POINTS')))
);

-- Validate before typmod rounding. Invalid lexical tokens belong in private metadata.
CREATE DOMAIN psx_private.price AS numeric
  CHECK (scale(VALUE)<=8 AND abs(VALUE)<1e16);
CREATE DOMAIN psx_private.volume AS numeric
  CHECK (scale(VALUE)<=4 AND abs(VALUE)<1e24);

CREATE TABLE psx_private.historical_observations (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  release_id uuid NOT NULL,
  file_id uuid NOT NULL,
  FOREIGN KEY(release_id,file_id) REFERENCES psx_private.dataset_files(release_id,id),
  worksheet_name text NOT NULL,
  source_row integer NOT NULL CHECK (source_row>=2),
  series_code text NOT NULL CHECK (
    (series_code='STOCKWISE' AND worksheet_name IN ('2021-2024','2025-2026'))
    OR (series_code IN ('KSE100','KSEALL') AND worksheet_name=series_code)),
  source_identifier text,
  identifier_cell_type text NOT NULL CHECK (identifier_cell_type IN ('NUMERIC','TEXT','MISSING','OTHER')),
  trading_date date CHECK (isfinite(trading_date)),
  reported_open psx_private.price, reported_high psx_private.price,
  reported_low psx_private.price, reported_close psx_private.price,
  reported_volume psx_private.volume, reported_value psx_private.price,
  cell_metadata jsonb NOT NULL DEFAULT '{}' CHECK (jsonb_typeof(cell_metadata)='object'),
  structure_class text NOT NULL,
  quality_flags text[] NOT NULL DEFAULT '{}',
  resolution_id uuid, asset_id uuid,
  FOREIGN KEY(release_id,resolution_id,asset_id)
    REFERENCES psx_private.instrument_resolutions(release_id,id,asset_id),
  selected boolean NOT NULL DEFAULT false,
  canonical_bar_id bigint UNIQUE REFERENCES public.market_price_bars(id),
  ingested_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(file_id,worksheet_name,source_row),
  CHECK (selected=(resolution_id IS NOT NULL) AND selected=(asset_id IS NOT NULL)),
  CHECK (canonical_bar_id IS NULL OR (selected AND structure_class='VALID')),
  CHECK (structure_class='INVALID' OR (trading_date IS NOT NULL AND
    nullif(source_identifier,'') IS NOT NULL AND coalesce(reported_volume,0)>=0 AND
    structure_class=CASE
      WHEN num_nulls(reported_open,reported_high,reported_low,reported_close)>0 THEN 'INCOMPLETE'
      WHEN reported_open NOT BETWEEN reported_low AND reported_high
        OR reported_close NOT BETWEEN reported_low AND reported_high THEN 'RANGE_FAILURE'
      WHEN least(reported_open,reported_high,reported_low,reported_close)<=0 THEN 'NONPOSITIVE'
      ELSE 'VALID' END))
);
CREATE UNIQUE INDEX psx_selected ON psx_private.historical_observations(release_id,asset_id,trading_date) WHERE selected;
CREATE INDEX psx_lookup ON psx_private.historical_observations(release_id,series_code,source_identifier,trading_date);

-- RLS on public surfaces keeps ordinary runtime roles (even with table DML grants)
-- away from PSX identities, sources and canonical rows. Never grant BYPASSRLS or ownership.
ALTER TABLE public.assets ENABLE ROW LEVEL SECURITY;
CREATE POLICY ordinary_assets ON public.assets USING (exchange IS DISTINCT FROM 'PSX');
ALTER TABLE public.data_sources ENABLE ROW LEVEL SECURITY;
CREATE POLICY ordinary_sources ON public.data_sources USING (config->>'scope' IS DISTINCT FROM 'psx_private');
ALTER TABLE public.market_price_bars ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.market_quotes ENABLE ROW LEVEL SECURITY;
CREATE POLICY ordinary_bars ON public.market_price_bars USING (
  EXISTS(SELECT FROM public.assets a WHERE a.id=asset_id)
  AND EXISTS(SELECT FROM public.data_sources s WHERE s.id=source_id));
CREATE POLICY ordinary_quotes ON public.market_quotes USING (
  EXISTS(SELECT FROM public.assets a WHERE a.id=asset_id)
  AND EXISTS(SELECT FROM public.data_sources s WHERE s.id=source_id));

CREATE FUNCTION psx_private.guard_release() RETURNS trigger
LANGUAGE plpgsql SET search_path=pg_catalog,psx_private,pg_temp AS $$
BEGIN
  IF TG_OP='INSERT' THEN
    IF NEW.state<>'REGISTERED' THEN RAISE EXCEPTION 'Initial state required'; END IF;
  ELSIF (OLD.state,NEW.state) NOT IN (
    ('REGISTERED','LOADING'),('LOADING','RECONCILED'),('RECONCILED','APPROVED'),
    ('APPROVED','ACTIVE'),('ACTIVE','RETIRED'),('RETIRED','ACTIVE'))
    AND NOT (NEW.state='REVOKED' AND OLD.state<>'REVOKED') THEN
    RAISE EXCEPTION 'Invalid release transition';
  ELSIF (NEW.source_id,NEW.fingerprint,NEW.run_id,NEW.created_at)
          IS DISTINCT FROM (OLD.source_id,OLD.fingerprint,OLD.run_id,OLD.created_at)
    OR (NEW.state<>'RECONCILED' AND NEW.reconciliation IS DISTINCT FROM OLD.reconciliation)
    OR (NEW.state<>'APPROVED' AND (NEW.rights_reference,NEW.rights_until,NEW.reviewed_at)
        IS DISTINCT FROM (OLD.rights_reference,OLD.rights_until,OLD.reviewed_at)) THEN
    RAISE EXCEPTION 'Immutable release';
  END IF;
  IF NOT EXISTS(SELECT FROM public.data_sources WHERE id=NEW.source_id AND NOT is_enabled
      AND source_type='MARKET' AND config->>'scope'='psx_private') THEN
    RAISE EXCEPTION 'Invalid source';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER release_guard BEFORE INSERT OR UPDATE ON psx_private.dataset_releases
  FOR EACH ROW EXECUTE FUNCTION psx_private.guard_release();

CREATE FUNCTION psx_private.guard_source() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,psx_private,pg_temp AS $$
BEGIN
  IF OLD.config->>'scope'='psx_private' THEN RAISE EXCEPTION 'Immutable PSX source'; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER source_guard BEFORE UPDATE ON public.data_sources
  FOR EACH ROW EXECUTE FUNCTION psx_private.guard_source();

CREATE FUNCTION psx_private.guard_input() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,psx_private,pg_temp AS $$
BEGIN
  IF TG_OP<>'INSERT' OR NOT EXISTS (SELECT FROM dataset_releases
       WHERE source_id=NEW.release_id AND state='LOADING' FOR SHARE) THEN
    RAISE EXCEPTION 'Input is sealed';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER immutable_files BEFORE INSERT OR UPDATE OR DELETE ON psx_private.dataset_files
  FOR EACH ROW EXECUTE FUNCTION psx_private.guard_input();
CREATE TRIGGER input_guard BEFORE INSERT ON psx_private.historical_observations
  FOR EACH ROW EXECUTE FUNCTION psx_private.guard_input();

CREATE FUNCTION psx_private.start_import(fp text) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,psx_private,pg_temp AS $$
DECLARE rid uuid; run uuid;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended(fp,709));
  SELECT source_id INTO rid FROM dataset_releases WHERE fingerprint=fp;
  IF FOUND THEN RETURN rid; END IF;
  INSERT INTO public.data_sources(name,source_type,is_enabled,config)
    VALUES('Synthetic PSX '||fp,'MARKET',false,'{"scope":"psx_private","isDemo":true}') RETURNING id INTO rid;
  INSERT INTO public.ingestion_runs(source_id,job_type,status)
    VALUES(rid,'PSX_SYNTHETIC','RUNNING') RETURNING id INTO run;
  INSERT INTO dataset_releases(source_id,fingerprint,run_id) VALUES(rid,fp,run);
  UPDATE dataset_releases SET state='LOADING' WHERE source_id=rid;
  RETURN rid;
END $$;

CREATE FUNCTION psx_private.reconcile(rid uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,psx_private,pg_temp AS $$
DECLARE run uuid; totals jsonb;
BEGIN
  SELECT run_id INTO STRICT run FROM dataset_releases WHERE source_id=rid AND state='LOADING' FOR UPDATE;
  IF (SELECT count(DISTINCT worksheet_name) FROM historical_observations WHERE release_id=rid)<>4
     OR (SELECT count(*) FROM dataset_files WHERE release_id=rid)<>2
     OR EXISTS (SELECT FROM dataset_files f WHERE release_id=rid AND
        f.observation_count<>(SELECT count(*) FROM historical_observations o WHERE o.file_id=f.id))
     OR EXISTS (SELECT FROM dataset_files f JOIN historical_observations o ON f.id=o.file_id
        WHERE f.release_id=rid AND (f.file_role='STOCKWISE')<>(o.series_code='STOCKWISE')) THEN
    RAISE EXCEPTION 'Manifest mismatch';
  END IF;
  SELECT jsonb_build_object('TOTAL',count(*),
      'VALID',count(*) FILTER (WHERE structure_class='VALID'),
      'INCOMPLETE',count(*) FILTER (WHERE structure_class='INCOMPLETE'),
      'RANGE_FAILURE',count(*) FILTER (WHERE structure_class='RANGE_FAILURE'),
      'NONPOSITIVE',count(*) FILTER (WHERE structure_class='NONPOSITIVE'),
      'INVALID',count(*) FILTER (WHERE structure_class='INVALID'))
    INTO totals FROM historical_observations WHERE release_id=rid;
  INSERT INTO public.data_quality_issues(ingestion_run_id,entity_type,external_key,issue_code,severity,details)
    SELECT run,'PSX_SUMMARY',rid::text,structure_class,'WARN',jsonb_build_object('count',count(*))
    FROM historical_observations WHERE release_id=rid AND structure_class<>'VALID' GROUP BY structure_class;
  UPDATE public.ingestion_runs SET status='COMPLETED',finished_at=clock_timestamp(),
    records_received=(totals->>'TOTAL')::int, records_written=(totals->>'TOTAL')::int WHERE id=run;
  UPDATE dataset_releases SET state='RECONCILED', reconciliation=totals WHERE source_id=rid;
  RETURN totals;
END $$;

-- Serialize review decisions on the release. Require fresh snapshots after waiting.
CREATE FUNCTION psx_private.lock_review(rid uuid) RETURNS void
LANGUAGE plpgsql SET search_path=pg_catalog,psx_private,pg_temp AS $$
BEGIN
  IF current_setting('transaction_isolation')<>'read committed' OR NOT EXISTS
    (SELECT FROM dataset_releases WHERE source_id=rid AND state='RECONCILED' FOR UPDATE) THEN
    RAISE EXCEPTION 'Review requires reconciled release and read committed';
  END IF;
END $$;

CREATE FUNCTION psx_private.map_asset(rid uuid, series text, token text, starts date, ends date,
    asset uuid, evidence text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,psx_private,pg_temp AS $$
BEGIN
  PERFORM lock_review(rid);
  IF NOT EXISTS (SELECT FROM public.assets WHERE id=asset AND exchange='PSX' AND currency='PKR'
      AND NOT is_active AND ((series='STOCKWISE' AND symbol=token AND asset_type='STOCK')
        OR (series IN ('KSE100','KSEALL') AND token=series AND symbol=series AND asset_type='INDEX'))
      FOR SHARE)
    OR EXISTS (SELECT FROM instrument_resolutions WHERE release_id=rid AND series_code=series
      AND source_identifier=token AND daterange(valid_from,valid_to) && daterange(starts,ends)) THEN
    RAISE EXCEPTION 'Ambiguous or incompatible instrument';
  END IF;
  INSERT INTO instrument_resolutions(release_id,series_code,source_identifier,valid_from,valid_to,
      asset_id,evidence_reference) VALUES (rid,series,token,starts,ends,asset,evidence);
END $$;

CREATE FUNCTION psx_private.review_field(rid uuid, series text, field text, starts date, ends date,
    meaning text, evidence text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,psx_private,pg_temp AS $$
BEGIN
  PERFORM lock_review(rid);
  IF EXISTS (SELECT FROM semantic_reviews WHERE release_id=rid AND series_code=series
        AND field_name=field AND daterange(valid_from,valid_to) && daterange(starts,ends)) THEN
    RAISE EXCEPTION 'Overlapping field decisions';
  END IF;
  INSERT INTO semantic_reviews(release_id,series_code,field_name,valid_from,valid_to,meaning_code,
    evidence_reference) VALUES(rid,series,field,starts,ends,meaning,evidence);
END $$;

CREATE FUNCTION psx_private.verified(o psx_private.historical_observations, field text) RETURNS boolean
LANGUAGE sql STABLE SET search_path=pg_catalog,psx_private,pg_temp AS $$
  SELECT EXISTS (SELECT FROM semantic_reviews r WHERE r.release_id=o.release_id
    AND r.series_code=o.series_code AND r.field_name=field
    AND daterange(r.valid_from,r.valid_to) @> o.trading_date)
$$;

CREATE FUNCTION psx_private.close_ok(o psx_private.historical_observations) RETURNS boolean
LANGUAGE sql STABLE SET search_path=pg_catalog,psx_private,pg_temp AS $$
  SELECT o.structure_class IN ('VALID','INCOMPLETE') AND o.reported_close>0
    AND (o.reported_low IS NULL OR o.reported_low<=o.reported_close)
    AND (o.reported_high IS NULL OR o.reported_high>=o.reported_close)
    AND o.quality_flags <@ ARRAY['MISSING_OPEN','MISSING_HIGH','MISSING_LOW',
      'ZERO_VOLUME','POSITIVE_VOLUME_INCOMPLETE']
    AND verified(o,'CLOSE')
    AND (o.series_code='STOCKWISE' OR verified(o,'INDEX_METHOD'))
    AND (o.reported_volume>0 OR verified(o,'INACTIVE_CLOSE'))
$$;

CREATE FUNCTION psx_private.candle_ok(o psx_private.historical_observations) RETURNS boolean
LANGUAGE sql STABLE SET search_path=pg_catalog,psx_private,pg_temp AS $$
  SELECT o.selected AND close_ok(o) AND o.structure_class='VALID'
    AND verified(o,'OPEN') AND verified(o,'HIGH') AND verified(o,'LOW')
    AND (o.reported_volume IS NULL OR verified(o,'VOLUME'))
$$;

CREATE FUNCTION psx_private.guard_observation() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,psx_private,pg_temp AS $$
BEGIN
  IF TG_OP='DELETE' OR OLD.canonical_bar_id IS NOT NULL OR
    (to_jsonb(OLD)-ARRAY['asset_id','resolution_id','selected','canonical_bar_id']) IS DISTINCT FROM
    (to_jsonb(NEW)-ARRAY['asset_id','resolution_id','selected','canonical_bar_id']) THEN
    RAISE EXCEPTION 'Observation is immutable';
  END IF;
  IF NEW.canonical_bar_id IS NULL THEN
    IF OLD.selected OR NOT NEW.selected OR NOT EXISTS (
      SELECT FROM instrument_resolutions m JOIN dataset_releases d ON m.release_id=d.source_id
      WHERE m.id=NEW.resolution_id AND m.release_id=NEW.release_id AND m.asset_id=NEW.asset_id
        AND m.series_code=NEW.series_code AND m.source_identifier=NEW.source_identifier
        AND daterange(m.valid_from,m.valid_to) @> NEW.trading_date
        AND d.state='RECONCILED' AND close_ok(NEW)) THEN
      RAISE EXCEPTION 'Invalid observation selection';
    END IF;
  ELSIF NOT OLD.selected OR (OLD.resolution_id,OLD.asset_id) IS DISTINCT FROM (NEW.resolution_id,NEW.asset_id)
    OR NOT EXISTS (
      SELECT FROM public.market_price_bars b JOIN dataset_releases d ON b.source_id=d.source_id
      WHERE b.id=NEW.canonical_bar_id AND b.asset_id=NEW.asset_id AND b.source_id=NEW.release_id
        AND d.state='APPROVED' AND d.rights_until>clock_timestamp() AND candle_ok(NEW)
        AND b.interval='1d' AND b.bar_time=(NEW.trading_date::timestamp AT TIME ZONE 'UTC')
        AND b.is_valid AND b.adjusted_close IS NULL
        AND (b.open,b.high,b.low,b.close,b.volume) IS NOT DISTINCT FROM
          (NEW.reported_open,NEW.reported_high,NEW.reported_low,NEW.reported_close,NEW.reported_volume)
      FOR SHARE OF b) THEN
    RAISE EXCEPTION 'Invalid canonical link';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER sealed_observations BEFORE UPDATE OR DELETE ON psx_private.historical_observations
  FOR EACH ROW EXECUTE FUNCTION psx_private.guard_observation();

CREATE FUNCTION psx_private.guard_linked() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,psx_private,pg_temp AS $$
BEGIN
  IF TG_TABLE_NAME='assets' THEN
    IF OLD.exchange='PSX' AND EXISTS(SELECT FROM instrument_resolutions WHERE asset_id=OLD.id) THEN
      RAISE EXCEPTION 'Immutable mapped asset';
    END IF;
  ELSIF EXISTS(SELECT FROM dataset_releases WHERE source_id IN (OLD.source_id,NEW.source_id)) THEN
    RAISE EXCEPTION 'Immutable history';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER sealed_assets BEFORE UPDATE ON public.assets
  FOR EACH ROW EXECUTE FUNCTION psx_private.guard_linked();
CREATE TRIGGER sealed_bars BEFORE UPDATE ON public.market_price_bars
  FOR EACH ROW EXECUTE FUNCTION psx_private.guard_linked();

CREATE FUNCTION psx_private.approve(rid uuid, rights text, expiry timestamptz) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,psx_private,pg_temp AS $$
BEGIN
  PERFORM lock_review(rid);
  IF expiry IS NULL OR expiry<=clock_timestamp() THEN RAISE EXCEPTION 'Expired rights'; END IF;
  UPDATE historical_observations o SET selected=true,asset_id=m.asset_id,resolution_id=m.id
    FROM instrument_resolutions m WHERE o.release_id=rid AND m.release_id=rid
      AND m.source_identifier=o.source_identifier AND m.series_code=o.series_code
      AND daterange(m.valid_from,m.valid_to) @> o.trading_date AND close_ok(o)
      AND NOT EXISTS(SELECT FROM historical_observations x WHERE x.release_id=rid
        AND x.series_code=o.series_code AND x.source_identifier=o.source_identifier
        AND x.trading_date=o.trading_date AND x.id<>o.id);
  IF NOT FOUND THEN RAISE EXCEPTION 'No verified series'; END IF;
  UPDATE dataset_releases SET rights_reference=rights,rights_until=expiry,
    reviewed_at=clock_timestamp(),state='APPROVED' WHERE source_id=rid;
END $$;

CREATE FUNCTION psx_private.promote(rid uuid) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,psx_private,pg_temp AS $$
DECLARE n integer;
BEGIN
  PERFORM FROM dataset_releases WHERE source_id=rid AND state='APPROVED'
    AND rights_until>clock_timestamp() FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Approval required'; END IF;
  INSERT INTO public.market_price_bars(asset_id,source_id,interval,bar_time,open,high,low,close,volume)
    SELECT o.asset_id,rid,'1d',o.trading_date::timestamp AT TIME ZONE 'UTC',
      o.reported_open,o.reported_high,o.reported_low,o.reported_close,o.reported_volume
    FROM historical_observations o WHERE o.release_id=rid AND o.canonical_bar_id IS NULL
      AND candle_ok(o);
  UPDATE historical_observations o SET canonical_bar_id=b.id FROM public.market_price_bars b
    WHERE o.release_id=rid AND b.source_id=rid AND o.asset_id=b.asset_id
      AND b.bar_time=(o.trading_date::timestamp AT TIME ZONE 'UTC')
      AND o.canonical_bar_id IS NULL AND candle_ok(o);
  GET DIAGNOSTICS n=ROW_COUNT;
  RETURN n;
END $$;

CREATE FUNCTION psx_private.switch_release(target uuid,expected uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,psx_private,pg_temp AS $$
DECLARE current_id uuid;
BEGIN
  PERFORM pg_advisory_xact_lock(7402302);
  SELECT source_id INTO current_id FROM dataset_releases WHERE state='ACTIVE' FOR UPDATE;
  IF current_id IS DISTINCT FROM expected THEN RAISE EXCEPTION 'Release changed'; END IF;
  UPDATE dataset_releases SET state='RETIRED' WHERE source_id=current_id;
  IF target IS NOT NULL THEN
    UPDATE dataset_releases d SET state='ACTIVE' WHERE source_id=target
      AND state IN ('APPROVED','RETIRED') AND rights_until>clock_timestamp()
      AND (SELECT count(*) FROM dataset_files WHERE release_id=target)=2
      AND (reconciliation->>'TOTAL')::int=(SELECT count(*) FROM historical_observations WHERE release_id=target)
      AND EXISTS(SELECT FROM historical_observations o WHERE o.release_id=target AND selected AND close_ok(o));
    IF NOT FOUND THEN RAISE EXCEPTION 'Unavailable release'; END IF;
  END IF;
  INSERT INTO public.audit_logs(action,entity_type,entity_id,metadata)
    VALUES('PSX_SWITCH','RELEASE',target,jsonb_build_object('previous',current_id,'operator',session_user));
END $$;

CREATE FUNCTION psx_private.revoke_release(rid uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,psx_private,pg_temp AS $$
BEGIN
  PERFORM pg_advisory_xact_lock(7402302);
  UPDATE dataset_releases SET state='REVOKED' WHERE source_id=rid AND state<>'REVOKED';
  IF NOT FOUND THEN RAISE EXCEPTION 'Unavailable release'; END IF;
  INSERT INTO public.audit_logs(action,entity_type,entity_id,metadata)
    VALUES('PSX_REVOKE','RELEASE',rid,jsonb_build_object('operator',session_user));
END $$;

-- Do not expose base observations or semantics to readers. Only reviewed display fields.
CREATE VIEW psx_private.history WITH (security_barrier=true) AS
SELECT o.release_id,o.asset_id,o.trading_date,o.series_code,o.reported_close AS close,
  CASE WHEN EXISTS (SELECT FROM psx_private.semantic_reviews s WHERE s.release_id=o.release_id
    AND s.series_code=o.series_code AND s.field_name='VOLUME'
    AND daterange(s.valid_from,s.valid_to) @> o.trading_date) THEN o.reported_volume END AS volume,
  o.canonical_bar_id, false AS valuation_eligible, false AS returns_eligible,
  false AS risk_eligible, false AS ml_eligible
FROM psx_private.historical_observations o
JOIN psx_private.dataset_releases d ON d.source_id=o.release_id
WHERE o.selected AND d.state='ACTIVE' AND d.rights_until>clock_timestamp()
  AND current_setting('transaction_isolation')='read committed';

REVOKE ALL ON ALL TABLES IN SCHEMA psx_private FROM PUBLIC;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA psx_private FROM PUBLIC;
REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA psx_private FROM PUBLIC;

ALTER TABLE public.ingestion_runs ENABLE ROW LEVEL SECURITY;
CREATE POLICY ordinary_runs ON public.ingestion_runs USING (
  EXISTS(SELECT FROM public.data_sources s WHERE s.id=source_id));
ALTER TABLE public.data_quality_issues ENABLE ROW LEVEL SECURITY;
CREATE POLICY ordinary_issues ON public.data_quality_issues USING (
  ingestion_run_id IS NULL OR EXISTS(SELECT FROM public.ingestion_runs i WHERE i.id=ingestion_run_id));

-- Only verified mappings and decisions are persisted. Absence means unknown.
-- Records are append-only even during review. Ambiguities require a new revision.
CREATE FUNCTION psx_private.seal_review() RETURNS trigger
LANGUAGE plpgsql SET search_path=pg_catalog,psx_private,pg_temp AS $$
BEGIN
  IF TG_OP<>'INSERT' THEN RAISE EXCEPTION 'Immutable review'; END IF;
  PERFORM lock_review(NEW.release_id);
  RETURN NEW;
END $$;
CREATE TRIGGER immutable_resolution BEFORE INSERT OR UPDATE OR DELETE
  ON psx_private.instrument_resolutions FOR EACH ROW EXECUTE FUNCTION psx_private.seal_review();
CREATE TRIGGER immutable_semantics BEFORE INSERT OR UPDATE OR DELETE
  ON psx_private.semantic_reviews FOR EACH ROW EXECUTE FUNCTION psx_private.seal_review();
REVOKE EXECUTE ON FUNCTION psx_private.seal_review() FROM PUBLIC;

SET LOCAL search_path TO DEFAULT;
