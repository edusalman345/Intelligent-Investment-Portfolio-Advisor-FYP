-- Apply discovery to the same series and day as the reported observation.
CREATE OR REPLACE VIEW psx_private.current_reports WITH (security_barrier=true) AS
SELECT r.asset_id,r.report FROM psx_private.market_reports r
WHERE EXISTS (
  SELECT FROM psx_private.history h
  JOIN psx_private.discoverable d USING (release_id,asset_id,series_code)
  WHERE h.release_id=r.release_id AND h.asset_id=r.asset_id
    AND daterange(d.valid_from,d.valid_to) @> h.trading_date
    AND to_char(h.trading_date,'YYYY-MM-DD')=r.report->>'asOf'
);
