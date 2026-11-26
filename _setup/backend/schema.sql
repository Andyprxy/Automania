-- Install in a dedicated database owned by a trusted operator (PostgreSQL 14+).
-- Re-running the bootstrap keeps business records, accounts and configured origins.
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE SCHEMA IF NOT EXISTS automania_private;
REVOKE ALL ON SCHEMA automania_private FROM PUBLIC;

DO $bootstrap$
DECLARE crypto_schema name;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'automania_api') THEN
    CREATE ROLE automania_api NOLOGIN;
  END IF;
  SELECT n.nspname INTO STRICT crypto_schema FROM pg_extension e
  JOIN pg_namespace n ON n.oid = e.extnamespace WHERE e.extname = 'pgcrypto';
  -- Managed databases can install pgcrypto in extensions instead of public.
  EXECUTE format($ddl$
    CREATE OR REPLACE FUNCTION automania_private.password_hash(secret text, existing_salt text)
    RETURNS text LANGUAGE sql VOLATILE SET search_path = pg_catalog, pg_temp AS $crypt$
      SELECT %1$I.crypt(secret, coalesce(existing_salt, %1$I.gen_salt('bf', 12)));
    $crypt$;
  $ddl$, crypto_schema);
  EXECUTE format($ddl$
    CREATE OR REPLACE FUNCTION automania_private.new_token() RETURNS text
    LANGUAGE sql VOLATILE SET search_path = pg_catalog, pg_temp AS $token$
      SELECT encode(%1$I.gen_random_bytes(32), 'hex');
    $token$;
  $ddl$, crypto_schema);
END;
$bootstrap$;

CREATE TABLE IF NOT EXISTS automania_private.settings (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
  allowed_origins text[] NOT NULL,
  dummy_hash text NOT NULL
);
INSERT INTO automania_private.settings (allowed_origins, dummy_hash)
VALUES (ARRAY['https://automania.cloud'],
        automania_private.password_hash(automania_private.new_token(), NULL))
ON CONFLICT (singleton) DO NOTHING;

CREATE TABLE IF NOT EXISTS automania_private.staff (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text UNIQUE NOT NULL CHECK (email = lower(email)),
  display_name text NOT NULL,
  password_hash text NOT NULL,
  enabled boolean NOT NULL DEFAULT true
);
CREATE TABLE IF NOT EXISTS automania_private.sessions (
  token_digest bytea PRIMARY KEY,
  staff_id uuid NOT NULL REFERENCES automania_private.staff(id) ON DELETE CASCADE,
  issued_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS studio_sessions_expiry ON automania_private.sessions(expires_at);
CREATE INDEX IF NOT EXISTS studio_sessions_staff ON automania_private.sessions(staff_id);

CREATE TABLE IF NOT EXISTS automania_private.records (
  collection text NOT NULL CHECK (collection IN ('enquiries','clients','projects','documents')),
  id uuid NOT NULL,
  data jsonb NOT NULL CHECK (jsonb_typeof(data) = 'object'),
  version integer NOT NULL CHECK (version > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  submission_digest bytea,  -- Immutable canonical enquiry body for public POST retries.
  PRIMARY KEY (collection, id)
);
CREATE UNIQUE INDEX IF NOT EXISTS studio_document_reference
ON automania_private.records ((data->>'type'), lower(data->>'reference')) WHERE collection = 'documents';
CREATE TABLE IF NOT EXISTS automania_private.activity (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  collection text NOT NULL,
  record_id uuid NOT NULL,
  client_id uuid,
  description text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (collection, record_id) REFERENCES automania_private.records(collection, id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS studio_activity_record ON automania_private.activity(collection, record_id, created_at);
CREATE TABLE IF NOT EXISTS automania_private.mutations (
  staff_id uuid NOT NULL REFERENCES automania_private.staff(id) ON DELETE CASCADE,
  mutation_id uuid NOT NULL,
  request_digest bytea NOT NULL,
  reply jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (staff_id, mutation_id)
);
CREATE INDEX IF NOT EXISTS studio_mutations_age ON automania_private.mutations(created_at);
CREATE TABLE IF NOT EXISTS automania_private.rate_buckets (
  category text NOT NULL,
  bucket_key bytea NOT NULL,
  slot bigint NOT NULL,
  hits integer NOT NULL,
  expires_at timestamptz NOT NULL,
  PRIMARY KEY(category, bucket_key, slot)
);
CREATE INDEX IF NOT EXISTS studio_rate_expiry ON automania_private.rate_buckets(expires_at);

CREATE OR REPLACE FUNCTION automania_private.result(code integer, body jsonb)
RETURNS jsonb LANGUAGE sql IMMUTABLE SET search_path = pg_catalog, pg_temp AS $$
  SELECT jsonb_build_object('status', code, 'body', body);
$$;
CREATE OR REPLACE FUNCTION automania_private.failure(code integer, message text)
RETURNS jsonb LANGUAGE sql IMMUTABLE SET search_path = pg_catalog, pg_temp AS $$
  SELECT automania_private.result(code, jsonb_build_object('error', message));
$$;
CREATE OR REPLACE FUNCTION automania_private.digest_text(value text)
RETURNS bytea LANGUAGE sql IMMUTABLE STRICT SET search_path = pg_catalog, pg_temp AS $$
  SELECT sha256(convert_to(value, 'UTF8'));
$$;
CREATE OR REPLACE FUNCTION automania_private.allow_request(kind text, identifier text, seconds integer, maximum integer)
RETURNS boolean LANGUAGE plpgsql SET search_path = pg_catalog, pg_temp AS $$
DECLARE current_slot bigint := floor(extract(epoch FROM clock_timestamp()) / seconds)::bigint;
        accepted boolean;
BEGIN
  INSERT INTO automania_private.rate_buckets AS b (category, bucket_key, slot, hits, expires_at)
  VALUES (kind, automania_private.digest_text(identifier), current_slot, 1, to_timestamp((current_slot + 1) * seconds))
  ON CONFLICT (category, bucket_key, slot) DO UPDATE SET hits = b.hits + 1
  WHERE b.hits < maximum RETURNING true INTO accepted;
  RETURN coalesce(accepted, false);
END;
$$;
CREATE OR REPLACE FUNCTION automania_private.public_record(r automania_private.records)
RETURNS jsonb LANGUAGE sql STABLE SET search_path = pg_catalog, pg_temp AS $$
  SELECT r.data || jsonb_build_object('id', r.id, 'version', r.version, 'createdAt', r.created_at, 'updatedAt', r.updated_at);
$$;
CREATE OR REPLACE FUNCTION automania_private.event_json(e automania_private.activity)
RETURNS jsonb LANGUAGE sql STABLE SET search_path = pg_catalog, pg_temp AS $$
  SELECT jsonb_build_object('id', e.id, 'collection', e.collection, 'recordId', e.record_id,
    'clientId', coalesce(e.client_id::text, ''), 'description', e.description, 'createdAt', e.created_at);
$$;
CREATE OR REPLACE FUNCTION automania_private.add_event(kind text, target uuid, client uuid, description text)
RETURNS jsonb LANGUAGE plpgsql SET search_path = pg_catalog, pg_temp AS $$
DECLARE e automania_private.activity;
BEGIN
  INSERT INTO automania_private.activity(collection, record_id, client_id, description)
  VALUES (kind, target, client, description) RETURNING * INTO e;
  RETURN automania_private.event_json(e);
END;
$$;
CREATE OR REPLACE FUNCTION automania_private.snapshot()
RETURNS jsonb LANGUAGE sql STABLE SET search_path = pg_catalog, pg_temp AS $$
  WITH grouped AS (
    SELECT r.collection, jsonb_agg(automania_private.public_record(r) ORDER BY r.updated_at DESC, r.id) records
    FROM automania_private.records r GROUP BY r.collection
  )
  SELECT jsonb_build_object('enquiries','[]'::jsonb,'clients','[]'::jsonb,'projects','[]'::jsonb,'documents','[]'::jsonb)
    || coalesce((SELECT jsonb_object_agg(collection, records) FROM grouped), '{}'::jsonb)
    || jsonb_build_object('activity', coalesce((SELECT jsonb_agg(automania_private.event_json(e) ORDER BY e.created_at DESC, e.id)
       FROM automania_private.activity e), '[]'::jsonb));
$$;

-- Operator-only. Replacing a staff password or re-enabling the account revokes old sessions.
CREATE OR REPLACE FUNCTION automania_private.set_staff(address text, staff_name text, new_password text)
RETURNS uuid LANGUAGE plpgsql SET search_path = pg_catalog, pg_temp AS $$
DECLARE who uuid;
BEGIN
  IF coalesce(address,'') !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' OR length(address)>254
    OR length(btrim(coalesce(staff_name,''))) NOT BETWEEN 1 AND 100
    OR length(coalesce(new_password,'')) < 12 OR octet_length(new_password)>72 THEN
    RAISE EXCEPTION 'Check email, name and password (12+ characters and maximum 72 UTF-8 bytes).';
  END IF;
  INSERT INTO automania_private.staff(email, display_name, password_hash)
  VALUES (lower(btrim(address)), btrim(staff_name), automania_private.password_hash(new_password, NULL))
  ON CONFLICT(email) DO UPDATE SET display_name = excluded.display_name, password_hash = excluded.password_hash, enabled = true
  RETURNING id INTO who;
  DELETE FROM automania_private.sessions WHERE staff_id = who;
  RETURN who;
END;
$$;
CREATE OR REPLACE FUNCTION automania_private.login(body jsonb)
RETURNS jsonb LANGUAGE plpgsql SET search_path = pg_catalog, pg_temp AS $$
DECLARE email_input text := lower(body->>'email');
        offered text := body->>'password';
        account automania_private.staff;
        fallback text;
        checked text;
        token text;
        deadline timestamptz;
BEGIN
  IF coalesce(length(email_input),0) NOT BETWEEN 3 AND 254 OR coalesce(octet_length(offered),0) NOT BETWEEN 1 AND 72 THEN
    RETURN automania_private.failure(401,'Check your sign-in details.');
  END IF;
  IF NOT automania_private.allow_request('login-total','all',60,60)
     OR NOT automania_private.allow_request('login-account',email_input,600,6) THEN
    RETURN automania_private.failure(429,'Too many sign-in attempts. Try again later.');
  END IF;
  SELECT * INTO account FROM automania_private.staff WHERE email = email_input FOR SHARE;
  SELECT dummy_hash INTO STRICT fallback FROM automania_private.settings WHERE singleton;
  checked := automania_private.password_hash(offered, coalesce(account.password_hash, fallback));
  IF account.id IS NULL OR NOT account.enabled OR account.password_hash IS DISTINCT FROM checked THEN
    RETURN automania_private.failure(401,'Check your sign-in details.');
  END IF;
  token := automania_private.new_token();
  deadline := clock_timestamp() + interval '2 hours';
  INSERT INTO automania_private.sessions(token_digest, staff_id, expires_at)
  VALUES (automania_private.digest_text(token), account.id, deadline);
  RETURN automania_private.result(200, jsonb_build_object('token', token, 'expiresAt', deadline,
    'user', jsonb_build_object('name', account.display_name, 'email', account.email)));
END;
$$;

CREATE OR REPLACE FUNCTION automania_private.accept_enquiry(body jsonb)
RETURNS jsonb LANGUAGE plpgsql SET search_path = pg_catalog, pg_temp AS $$
DECLARE ref uuid := (body->>'submissionId')::uuid;
        fingerprint bytea := automania_private.digest_text(body::text);
        prior bytea;
        response jsonb;
BEGIN
  IF ref IS NULL OR body->'consent' IS DISTINCT FROM 'true'::jsonb
    OR body->>'consentVersion' IS DISTINCT FROM '2026-11-25'
    OR nullif(btrim(body->>'email'), '') IS NULL OR nullif(btrim(body->>'challenge'), '') IS NULL THEN
    RETURN automania_private.failure(422,'Check the enquiry and privacy consent.');
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('enquiry/' || ref::text, 0));
  SELECT submission_digest INTO prior FROM automania_private.records WHERE collection = 'enquiries' AND id = ref;
  response := jsonb_build_object('saved', true, 'submissionId', ref);
  IF FOUND THEN
    IF prior IS DISTINCT FROM fingerprint THEN RETURN automania_private.failure(409, 'This submission ID already belongs to another enquiry.'); END IF;
    RETURN automania_private.result(200, response);
  END IF;
  IF NOT automania_private.allow_request('enquiry-total','all',60,100)
    OR NOT automania_private.allow_request('enquiry-email',lower(body->>'email'),900,5) THEN
    RETURN automania_private.failure(429,'Too many enquiries. Please try again later.');
  END IF;
  INSERT INTO automania_private.records(collection, id, data, version, submission_digest)
  VALUES ('enquiries', ref, body || jsonb_build_object('status','New'), 1, fingerprint);
  PERFORM automania_private.add_event('enquiries', ref, NULL, 'Enquiry received from ' || (body->>'businessName'));
  RETURN automania_private.result(201, response);
END;
$$;

CREATE OR REPLACE FUNCTION automania_private.save_record(body jsonb, who uuid)
RETURNS jsonb LANGUAGE plpgsql SET search_path = pg_catalog, pg_temp AS $$
DECLARE kind text := body->>'collection';
        incoming jsonb := body->'record';
        ref uuid := (incoming->>'id')::uuid;
        request_id uuid := (body->>'mutationId')::uuid;
        expected integer := (body->>'expectedVersion')::integer;
        incoming_digest bytea := automania_private.digest_text(body::text);
        previous_request automania_private.mutations;
        previous_record automania_private.records;
        current_record automania_private.records;
        linked_client uuid;
        linked_project uuid;
        owner_client text;
        change_note text;
        event_data jsonb;
        answer jsonb;
BEGIN
  IF ref IS NULL OR request_id IS NULL OR coalesce(expected,-1) < 0 OR
    kind IS NULL OR kind NOT IN ('enquiries','clients','projects','documents') THEN
    RETURN automania_private.failure(422,'Check the record and its revision.');
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('mutation/' || who::text || '/' || request_id::text, 0));
  SELECT * INTO previous_request FROM automania_private.mutations
  WHERE staff_id = who AND mutation_id = request_id;
  IF FOUND THEN
    IF previous_request.request_digest IS DISTINCT FROM incoming_digest THEN
      RETURN automania_private.failure(409,'This change ID was already used. Reload and try your edit again.');
    END IF;
    RETURN previous_request.reply;
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('record/' || kind || '/' || ref::text, 0));
  SELECT * INTO previous_record FROM automania_private.records WHERE collection = kind AND id = ref FOR UPDATE;
  IF expected <> coalesce(previous_record.version,0) THEN
    RETURN automania_private.failure(409,'Another edit changed this record. Refresh and review it before saving.');
  END IF;
  IF kind = 'enquiries' THEN
    IF previous_record.id IS NULL THEN RETURN automania_private.failure(404,'This enquiry is unavailable.'); END IF;
    IF coalesce(incoming->>'status','') NOT IN ('New','In review','Contacted','Closed') THEN
      RETURN automania_private.failure(422,'Check the enquiry status.');
    END IF;
    incoming := previous_record.data || jsonb_build_object('status', incoming->>'status');
    change_note := 'Enquiry status changed to ' || (incoming->>'status');
  ELSE
    incoming := incoming - ARRAY['id','version','revision','createdAt','updatedAt'];
    linked_client := nullif(incoming->>'clientId','')::uuid;
    linked_project := nullif(incoming->>'projectId','')::uuid;
    IF kind = 'projects' AND linked_client IS NULL THEN RETURN automania_private.failure(422,'Choose a client for this project.'); END IF;
    IF linked_client IS NOT NULL AND NOT EXISTS (SELECT 1 FROM automania_private.records WHERE collection='clients' AND id=linked_client) THEN
      RETURN automania_private.failure(422,'The selected client is unavailable.');
    END IF;
    IF linked_project IS NOT NULL THEN
      SELECT data->>'clientId' INTO owner_client FROM automania_private.records WHERE collection='projects' AND id=linked_project;
      IF NOT FOUND OR (linked_client IS NOT NULL AND owner_client IS DISTINCT FROM linked_client::text) THEN
        RETURN automania_private.failure(422,'Check the document’s project and client.');
      END IF;
    END IF;
    IF kind = 'clients' THEN linked_client := ref; END IF;
    change_note := CASE kind WHEN 'documents' THEN incoming->>'reference' ELSE incoming->>'name' END
      || CASE WHEN previous_record.id IS NULL THEN ' created' ELSE ' updated' END;
  END IF;
  BEGIN
    IF previous_record.id IS NULL THEN
      INSERT INTO automania_private.records(collection,id,data,version) VALUES(kind,ref,incoming,1)
      RETURNING * INTO current_record;
    ELSE
      UPDATE automania_private.records SET data=incoming, version=version+1, updated_at=clock_timestamp()
      WHERE collection=kind AND id=ref RETURNING * INTO current_record;
    END IF;
  EXCEPTION WHEN unique_violation THEN
    RETURN automania_private.failure(409,'That document reference is in use. Choose a different reference.');
  END;
  event_data := automania_private.add_event(kind,ref,linked_client,change_note);
  answer := automania_private.result(200,jsonb_build_object('saved',true,'record',automania_private.public_record(current_record),'activity',event_data));
  INSERT INTO automania_private.mutations(staff_id,mutation_id,request_digest,reply) VALUES(who,request_id,incoming_digest,answer);
  RETURN answer;
END;
$$;

-- Sole entry point for the n8n database credential. Its arguments are bound by
-- the Postgres node. The server's normaliser emits body/issue, not the visitor.
CREATE OR REPLACE FUNCTION automania_private.handle(
  operation text, body jsonb, authorization_header text, request_origin text, issue jsonb
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
DECLARE allowed text[];
        bearer_hash bytea;
        who uuid;
        validation_status integer;
BEGIN
  SELECT allowed_origins INTO STRICT allowed FROM automania_private.settings WHERE singleton;
  IF coalesce(request_origin,'') <> '' AND NOT (request_origin = ANY(allowed)) THEN
    RETURN automania_private.failure(403,'This origin is unavailable.');
  END IF;
  IF operation IS NULL OR operation NOT IN ('enquiry','login','records','save','logout') THEN
    RETURN automania_private.failure(404,'This action is unavailable.');
  END IF;
  IF operation IN ('records','save','logout') THEN
    IF coalesce(authorization_header,'') !~ '^Bearer [a-f0-9]{64}$' THEN
      RETURN automania_private.failure(401,'Sign in to Studio.');
    END IF;
    bearer_hash := automania_private.digest_text(substr(authorization_header,8));
    IF operation='logout' THEN
      DELETE FROM automania_private.sessions s USING automania_private.staff u
      WHERE u.id=s.staff_id AND s.token_digest=bearer_hash AND s.expires_at>clock_timestamp() AND u.enabled
      RETURNING s.staff_id INTO who;
      IF who IS NULL THEN RETURN automania_private.failure(401,'Your session has ended. Sign in again.'); END IF;
      RETURN automania_private.result(200,jsonb_build_object('loggedOut',true));
    END IF;
    SELECT s.staff_id INTO who FROM automania_private.sessions s JOIN automania_private.staff u ON u.id=s.staff_id
    WHERE s.token_digest=bearer_hash AND s.expires_at>clock_timestamp() AND u.enabled FOR SHARE OF s,u;
    IF who IS NULL THEN RETURN automania_private.failure(401,'Your session has ended. Sign in again.'); END IF;
  END IF;
  validation_status := coalesce((issue->>'status')::integer,0);
  IF validation_status IN (400,401,413,415,422) THEN
    RETURN automania_private.failure(validation_status, left(coalesce(issue->>'message','Check the request.'),220));
  END IF;
  IF jsonb_typeof(body) IS DISTINCT FROM 'object' OR octet_length(body::text)>450000 THEN
    RETURN automania_private.failure(413,'Check the request size and format.');
  END IF;
  CASE operation
    WHEN 'login' THEN RETURN automania_private.login(body);
    WHEN 'enquiry' THEN RETURN automania_private.accept_enquiry(body);
    WHEN 'records' THEN RETURN automania_private.result(200,automania_private.snapshot());
    WHEN 'save' THEN RETURN automania_private.save_record(body,who);
  END CASE;
EXCEPTION WHEN invalid_text_representation OR numeric_value_out_of_range THEN
  RETURN automania_private.failure(422,'Check the request format.');
END;
$$;

REVOKE ALL ON ALL TABLES IN SCHEMA automania_private FROM PUBLIC, automania_api;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA automania_private FROM PUBLIC, automania_api;
GRANT USAGE ON SCHEMA automania_private TO automania_api;
GRANT EXECUTE ON FUNCTION automania_private.handle(text,jsonb,text,text,jsonb) TO automania_api;
COMMIT;
