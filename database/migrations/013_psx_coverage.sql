-- Supplemental display approvals only. No writes to sealed release inputs.
CREATE TABLE psx_private.coverage (
  release_id uuid REFERENCES psx_private.dataset_releases(source_id),
  asset_id uuid REFERENCES public.assets(id),
  resolution_id uuid UNIQUE NOT NULL DEFAULT gen_random_uuid(),
  symbol text NOT NULL,
  series_code text NOT NULL,
  source_identifier text NOT NULL CHECK (length(source_identifier)>0),
  valid_from date NOT NULL,
  valid_to date NOT NULL CHECK (valid_to>valid_from),
  evidence text NOT NULL CHECK (length(btrim(evidence))>0),
  PRIMARY KEY(release_id,asset_id),
  UNIQUE(release_id,series_code,source_identifier),
  CHECK ((series_code='STOCKWISE' AND symbol=source_identifier AND symbol IN ('LUCK','PSO','SYS','HBL'))
      OR (series_code IN ('KSE100','KSEALL') AND symbol=series_code))
);
REVOKE ALL ON psx_private.coverage FROM PUBLIC;

CREATE VIEW psx_private.reviewed_history WITH (security_barrier=true) AS
SELECT c.release_id,c.asset_id,c.resolution_id,c.symbol,c.series_code,o.trading_date,
       o.reported_close AS close,
       CASE WHEN c.series_code='STOCKWISE' THEN o.reported_volume END AS volume
FROM psx_private.coverage c
JOIN psx_private.dataset_releases d ON d.source_id=c.release_id
JOIN public.data_sources s ON s.id=c.release_id
JOIN public.assets a ON a.id=c.asset_id AND a.symbol=c.symbol
JOIN psx_private.historical_observations o ON o.release_id=c.release_id
  AND o.series_code=c.series_code AND o.source_identifier=c.source_identifier
WHERE d.state='ACTIVE' AND d.rights_until>clock_timestamp()
  AND current_setting('transaction_isolation')='read committed'
  AND s.config->>'scope'='psx_private' AND s.config->'isDemo'='false'::jsonb
  AND a.exchange='PSX' AND NOT a.is_active AND a.currency='PKR'
  AND a.asset_type=CASE WHEN c.series_code='STOCKWISE' THEN 'STOCK' ELSE 'INDEX' END
  AND daterange(c.valid_from,c.valid_to) @> o.trading_date
  AND o.structure_class='VALID' AND cardinality(o.quality_flags)=0
  AND o.reported_close>0 AND o.reported_close BETWEEN o.reported_low AND o.reported_high
  AND (c.series_code<>'STOCKWISE' OR o.reported_volume>0)
  AND NOT EXISTS (SELECT FROM psx_private.instrument_resolutions m
      WHERE m.release_id=c.release_id AND m.asset_id=c.asset_id)
  AND 1=(SELECT count(*) FROM psx_private.historical_observations b
      WHERE b.release_id=c.release_id AND b.series_code=c.series_code
        AND b.source_identifier=c.source_identifier AND b.trading_date=o.trading_date);
REVOKE ALL ON psx_private.reviewed_history FROM PUBLIC;

CREATE VIEW psx_private.extended_archive WITH (security_barrier=true) AS
SELECT * FROM psx_private.archive
UNION ALL SELECT asset_id,symbol,series_code,trading_date,close,volume,'false'::jsonb
FROM psx_private.reviewed_history;
CREATE VIEW psx_private.extended_reports WITH (security_barrier=true) AS
SELECT * FROM psx_private.current_reports
UNION ALL SELECT r.asset_id,r.report FROM psx_private.market_reports r WHERE EXISTS (
  SELECT FROM psx_private.reviewed_history h
  WHERE h.release_id=r.release_id AND h.asset_id=r.asset_id AND h.series_code='STOCKWISE'
    AND h.symbol=r.report->>'symbol' AND to_char(h.trading_date,'YYYY-MM-DD')=r.report->>'asOf'
);
REVOKE ALL ON psx_private.extended_archive,psx_private.extended_reports FROM PUBLIC;
