-- Restrict historical display to the exact approved identity and interval.
-- Both underlying security-barrier views enforce release state and expiry.
CREATE VIEW psx_private.archive WITH (security_barrier=true) AS
SELECT h.asset_id,d.source_identifier AS symbol,h.series_code,h.trading_date,
       h.close,h.volume,s.config->'isDemo' AS synthetic
FROM psx_private.history h
JOIN psx_private.discoverable d USING (release_id,asset_id,series_code)
JOIN public.data_sources s ON s.id=h.release_id
WHERE daterange(d.valid_from,d.valid_to) @> h.trading_date
  AND s.config->>'scope'='psx_private'
  AND s.config->'isDemo' IN ('true'::jsonb,'false'::jsonb);
REVOKE ALL ON psx_private.archive FROM PUBLIC;
