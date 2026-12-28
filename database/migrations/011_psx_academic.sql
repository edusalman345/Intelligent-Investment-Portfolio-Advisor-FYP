-- No default runtime grant. Only provision in the restricted history database.
CREATE FUNCTION psx_private.start_academic(fp text) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,psx_private,pg_temp AS $$
DECLARE rid uuid; run uuid;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended(fp,709));
  SELECT source_id INTO rid FROM dataset_releases WHERE fingerprint=fp;
  IF FOUND THEN RETURN rid; END IF;
  INSERT INTO public.data_sources(name,source_type,is_enabled,config)
    VALUES('Academic PSX '||fp,'MARKET',false,'{"scope":"psx_private","isDemo":false}') RETURNING id INTO rid;
  INSERT INTO public.ingestion_runs(source_id,job_type,status)
    VALUES(rid,'PSX_ACADEMIC','RUNNING') RETURNING id INTO run;
  INSERT INTO dataset_releases(source_id,fingerprint,run_id) VALUES(rid,fp,run);
  UPDATE dataset_releases SET state='LOADING' WHERE source_id=rid;
  RETURN rid;
END $$;

REVOKE ALL ON FUNCTION psx_private.start_academic(text) FROM PUBLIC;

CREATE TABLE psx_private.market_reports (
    release_id uuid NOT NULL REFERENCES psx_private.dataset_releases(source_id),
    asset_id uuid NOT NULL REFERENCES public.assets(id),
    report jsonb NOT NULL CHECK (jsonb_typeof(report)='object'),
    PRIMARY KEY(release_id,asset_id)
);
REVOKE ALL ON psx_private.market_reports FROM PUBLIC;

CREATE VIEW psx_private.current_reports WITH (security_barrier=true) AS
SELECT r.asset_id,r.report FROM psx_private.market_reports r
WHERE EXISTS (SELECT FROM psx_private.discoverable d
    WHERE d.release_id=r.release_id AND d.asset_id=r.asset_id)
AND EXISTS (SELECT FROM psx_private.history h WHERE h.release_id=r.release_id
    AND h.asset_id=r.asset_id AND h.trading_date::text=r.report->>'asOf');
REVOKE ALL ON psx_private.current_reports FROM PUBLIC;
