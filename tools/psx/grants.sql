-- Single statement: even clients that continue after SQL errors cannot skip the guard.
DO $provision$
DECLARE
  label text;
  login_id oid;
  group_id oid;
  principal oid;
BEGIN
  SET LOCAL search_path = pg_catalog, pg_temp;
  IF current_database() !~ '^psx_[0-9a-f]{32}_test$'
      OR current_setting('cluster_name') IS DISTINCT FROM 'c1_' || substr(current_database(),5,32)
      OR host(inet_server_addr()) IS DISTINCT FROM '127.0.0.1'
      OR inet_server_port() NOT BETWEEN 10240 AND 65535
      OR session_user <> 'c1_owner' OR current_user <> session_user THEN
    RAISE EXCEPTION 'Disposable PSX owner connection required';
  END IF;

  IF EXISTS (SELECT FROM pg_database d JOIN pg_roles r ON d.datdba=r.oid
             WHERE d.datname=current_database() AND (r.rolname<>'psx_custodian' OR r.rolcanlogin))
      OR NOT EXISTS (SELECT FROM pg_roles WHERE rolname='c1_migrator'
                     AND NOT (rolcanlogin OR rolsuper OR rolbypassrls))
      OR EXISTS (SELECT FROM pg_class WHERE relnamespace='psx_private'::regnamespace
                 AND relkind IN ('r','v') AND relowner<>'c1_migrator'::regrole)
      OR EXISTS (SELECT FROM pg_class WHERE relnamespace='public'::regnamespace
                 AND relname IN ('assets','market_quotes','market_price_bars','data_sources',
                                 'ingestion_runs','data_quality_issues') AND NOT relrowsecurity)
      THEN RAISE EXCEPTION 'Unsafe database owner, migration principal or RLS';
  END IF;

  -- Only the four isolated login -> NOLOGIN memberships from check.py are safe.
  -- Reject additional direct edges, including NOINHERIT paths usable via SET ROLE.
  FOREACH label IN ARRAY ARRAY['app','importer','reviewer','reader'] LOOP
    SELECT oid INTO login_id FROM pg_roles
      WHERE rolname='c1_' || label AND rolcanlogin AND NOT rolinherit;
    SELECT oid INTO group_id FROM pg_roles
      WHERE rolname='psx_' || label AND NOT rolcanlogin;
    IF login_id IS NULL OR group_id IS NULL OR NOT EXISTS (
        SELECT FROM pg_auth_members WHERE member=login_id AND roleid=group_id
          AND NOT admin_option AND set_option AND NOT inherit_option
      ) OR EXISTS (
        SELECT FROM pg_auth_members
        WHERE (roleid IN (login_id,group_id) OR member IN (login_id,group_id))
          AND (roleid<>group_id OR member<>login_id OR admin_option OR inherit_option)
      ) THEN
      RAISE EXCEPTION 'Unsafe PSX membership';
    END IF;
    FOREACH principal IN ARRAY ARRAY[login_id,group_id] LOOP
      IF EXISTS (SELECT FROM pg_roles WHERE oid=principal AND
          (rolsuper OR rolbypassrls OR rolcreaterole OR rolcreatedb OR rolreplication))
        OR has_database_privilege(principal,current_database(),'CREATE')
        OR has_schema_privilege(principal,'public','CREATE')
        OR has_schema_privilege(principal,'psx_private','CREATE')
        OR EXISTS (SELECT FROM pg_shdepend WHERE refclassid='pg_authid'::regclass
          AND refobjid=principal AND deptype='o'
          AND dbid=(SELECT oid FROM pg_database WHERE datname=current_database()))
        THEN RAISE EXCEPTION 'Unsafe PSX owner or role attributes';
      END IF;
      -- Re-provisioning must reject inherited or direct privileges outside
      -- the same allowlist we install below, including column-only grants.
      IF label IN ('reader','importer') AND (
          EXISTS (SELECT FROM pg_proc p WHERE p.pronamespace='psx_private'::regnamespace
            AND has_function_privilege(principal,p.oid,'EXECUTE')
            AND NOT (label='importer' AND p.oid IN (
              'psx_private.start_import(text)'::regprocedure,
              'psx_private.reconcile(uuid)'::regprocedure)))
          OR EXISTS (
            SELECT FROM pg_class c JOIN pg_attribute a ON a.attrelid=c.oid
            WHERE c.relnamespace='psx_private'::regnamespace
              AND c.relkind IN ('r','v') AND a.attnum>0 AND NOT a.attisdropped AND (
                has_table_privilege(principal,c.oid,'DELETE,TRUNCATE,TRIGGER')
                OR has_column_privilege(principal,c.oid,a.attnum,'UPDATE,REFERENCES')
                OR (has_column_privilege(principal,c.oid,a.attnum,'INSERT') AND NOT (
                  label='importer' AND (c.relname='dataset_files'
                    OR (c.relname='historical_observations' AND a.attname IN (
                      'release_id','file_id','worksheet_name','source_row','series_code',
                      'source_identifier','identifier_cell_type','trading_date','reported_open',
                      'reported_high','reported_low','reported_close','reported_volume',
                      'reported_value','cell_metadata','structure_class','quality_flags')))))
                OR (has_column_privilege(principal,c.oid,a.attnum,'SELECT') AND NOT (
                  (label='reader' AND c.relkind='v' AND c.relname IN ('history','discoverable','archive','current_reports','extended_archive','extended_reports'))
                  OR (label='importer' AND (
                    (c.relname='dataset_releases' AND a.attname IN
                      ('source_id','fingerprint','state','reconciliation','run_id'))
                    OR (c.relname='dataset_files' AND a.attname IN ('id','release_id','file_role','sha256'))
                    OR (c.relname='historical_observations' AND a.attname IN
                      ('release_id','structure_class','quality_flags'))))))
              ))
        ) THEN RAISE EXCEPTION 'Unsafe review or raw access';
      END IF;
      IF label='app' AND (
          has_schema_privilege(principal,'psx_private','USAGE')
          OR EXISTS (SELECT FROM pg_proc WHERE pronamespace='psx_private'::regnamespace
            AND has_function_privilege(principal,oid,'EXECUTE'))
          OR EXISTS (SELECT FROM pg_class WHERE relnamespace='psx_private'::regnamespace
            AND relkind IN ('r','v') AND (has_table_privilege(principal,oid,
              'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
              OR has_any_column_privilege(principal,oid,'SELECT,INSERT,UPDATE,REFERENCES')))
          OR EXISTS (SELECT FROM pg_class WHERE relnamespace='psx_private'::regnamespace
            AND CASE WHEN relkind='S' THEN has_sequence_privilege(principal,oid,'USAGE,SELECT,UPDATE') ELSE false END)
          OR EXISTS (SELECT FROM pg_class WHERE relnamespace='public'::regnamespace
            AND relkind='r' AND has_table_privilege(principal,oid,'TRUNCATE,TRIGGER'))
        ) THEN RAISE EXCEPTION 'Unsafe application grants';
      END IF;
    END LOOP;
  END LOOP;
  -- Explicit post-migration provisioning for a new disposable synthetic database.
  -- Owner and API roles must be separate; no role below owns any object.
  GRANT USAGE ON SCHEMA psx_private TO psx_importer,psx_reviewer,psx_reader;
  GRANT SELECT (source_id,fingerprint,state,reconciliation,run_id)
    ON psx_private.dataset_releases TO psx_importer;
  GRANT SELECT (id,release_id,file_role,sha256) ON psx_private.dataset_files TO psx_importer;
  GRANT SELECT (release_id,structure_class,quality_flags) ON psx_private.historical_observations TO psx_importer;
  GRANT INSERT ON psx_private.dataset_files TO psx_importer;
  GRANT INSERT (release_id,file_id,worksheet_name,source_row,series_code,source_identifier,
    identifier_cell_type,trading_date,reported_open,reported_high,reported_low,reported_close,
    reported_volume,reported_value,cell_metadata,structure_class,quality_flags)
    ON psx_private.historical_observations TO psx_importer;
  GRANT EXECUTE ON FUNCTION psx_private.start_import(text),psx_private.reconcile(uuid) TO psx_importer;

  GRANT SELECT ON ALL TABLES IN SCHEMA psx_private TO psx_reviewer;
  GRANT EXECUTE ON FUNCTION
    psx_private.map_asset(uuid,text,text,date,date,uuid,text),
    psx_private.review_field(uuid,text,text,date,date,text,text),
    psx_private.approve(uuid,text,timestamptz),psx_private.promote(uuid),
    psx_private.approve_discovery(uuid,text),
    psx_private.switch_release(uuid,uuid),psx_private.revoke_release(uuid)
    TO psx_reviewer;

  GRANT SELECT ON psx_private.history,psx_private.discoverable,psx_private.archive,psx_private.current_reports,psx_private.extended_archive,psx_private.extended_reports TO psx_reader;
END $provision$;
