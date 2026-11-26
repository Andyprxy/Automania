-- Run with psql -v ON_ERROR_STOP=1 on the isolated test database after schema.sql.
-- Assertions use the same sole database entry point as n8n. All changes roll back.
BEGIN;
UPDATE automania_private.settings SET allowed_origins=ARRAY['https://automania.cloud'] WHERE singleton;
CREATE TEMP TABLE api_check (unused integer);
CREATE FUNCTION pg_temp.call_api(op text, payload jsonb, token text DEFAULT '', issue jsonb DEFAULT '{}')
RETURNS jsonb LANGUAGE sql AS $$
  SELECT automania_private.handle(op,payload,CASE WHEN token='' THEN '' ELSE 'Bearer '||token END,
    'https://automania.cloud',issue);
$$;
CREATE FUNCTION pg_temp.expect(label text, passed boolean) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  IF passed IS DISTINCT FROM TRUE THEN RAISE EXCEPTION 'Check failed: %', label; END IF;
  RAISE NOTICE 'Passed: %', label;
END;
$$;
DO $checks$
DECLARE ref uuid := gen_random_uuid();
        client uuid := gen_random_uuid();
        change_id uuid := gen_random_uuid();
        staff uuid;
        fake_mail text := ref || '@example.invalid';
        fake_password text := automania_private.new_token();
        body jsonb;
        response jsonb;
        original jsonb;
        sign_in jsonb;
        snapshot jsonb;
        token text;
        event_count bigint;
BEGIN
  PERFORM pg_temp.expect('blank token',pg_temp.call_api('records','{}')->>'status' = '401');
  PERFORM pg_temp.expect('missing token before invalid save body',
    pg_temp.call_api('save','{}','','{"status":422,"message":"Check your form."}')->>'status' = '401');
  PERFORM pg_temp.expect('foreign origin',automania_private.handle('enquiry','{}','','https://example.invalid','{}')->>'status' = '403');
  staff := automania_private.set_staff(fake_mail,'Test operator',fake_password);
  PERFORM pg_temp.expect('incorrect password',
    pg_temp.call_api('login',jsonb_build_object('email',fake_mail,'password','incorrect'))->>'status' = '401');
  sign_in := pg_temp.call_api('login',jsonb_build_object('email',fake_mail,'password',fake_password));
  token := sign_in->'body'->>'token';
  PERFORM pg_temp.expect('token, future expiry, staff email',sign_in->>'status'='200' AND length(token)=64
    AND (sign_in->'body'->>'expiresAt')::timestamptz>now() AND sign_in->'body'->'user'->>'email'=fake_mail);
  PERFORM pg_temp.expect('only digest stored',EXISTS(SELECT 1 FROM automania_private.sessions WHERE token_digest=automania_private.digest_text(token) AND staff_id=staff));
  PERFORM pg_temp.expect('matching token scoped to enabled staff',
    NOT has_table_privilege('automania_api','automania_private.staff','SELECT')
    AND NOT has_table_privilege('automania_api','automania_private.records','INSERT')
    AND NOT has_function_privilege('automania_api','automania_private.set_staff(text,text,text)','EXECUTE')
    AND has_function_privilege('automania_api','automania_private.handle(text,jsonb,text,text,jsonb)','EXECUTE'));

  body := jsonb_build_object('submissionId',ref,'fullName','Test Person','businessName','Example Test Studio',
    'email',fake_mail,'phone','','industry','','service','','challenge','A test handoff',
    'currentSystems','','preferredContact','Email','budget','','additional','','consent',true,'consentVersion','2026-11-25');
  response := pg_temp.call_api('enquiry',body);
  PERFORM pg_temp.expect('new enquiry acknowledged after insert',response->>'status'='201' AND response->'body'->>'submissionId'=ref::text);
  PERFORM pg_temp.expect('same enquiry exactly once',pg_temp.call_api('enquiry',body)->>'status'='200' AND
    (SELECT count(*) FROM automania_private.activity WHERE collection='enquiries' AND record_id=ref)=1);
  PERFORM pg_temp.expect('conflicting public replay rejected',pg_temp.call_api('enquiry',body||'{"service":"Changed"}')->>'status'='409');
  snapshot := pg_temp.call_api('records','{}',token)->'body';
  PERFORM pg_temp.expect('snapshot arrays',
    (SELECT bool_and(jsonb_typeof(snapshot->v.key)='array') FROM unnest(ARRAY['enquiries','clients','projects','documents','activity']) v(key)));
  PERFORM pg_temp.expect('new enquiry visible',EXISTS(SELECT 1 FROM jsonb_array_elements(snapshot->'enquiries') e WHERE e->>'id'=ref::text AND e->>'status'='New'));
  response := pg_temp.call_api('save',jsonb_build_object('collection','enquiries','expectedVersion',1,'mutationId',gen_random_uuid(),
    'record',jsonb_build_object('id',ref,'status','Contacted','fullName','Ignored override')),token);
  PERFORM pg_temp.expect('enquiry only edits status',response->'body'->'record'->>'status'='Contacted'
    AND response->'body'->'record'->>'fullName'='Test Person' AND response->'body'->'record'->>'version'='2');
  PERFORM pg_temp.expect('retry after staff edit still safe',pg_temp.call_api('enquiry',body)->>'status'='200');

  body := jsonb_build_object('collection','clients','expectedVersion',0,'mutationId',change_id,
    'record',jsonb_build_object('id',client,'name','Fictional Test Client','contact','','email','','phone','','notes',''));
  original := pg_temp.call_api('save',body,token);
  PERFORM pg_temp.expect('new client with activity',original->'body'->'record'->>'id'=client::text AND original->'body'->'record'->>'version'='1'
    AND original->'body'->'activity'->>'recordId'=client::text);
  PERFORM pg_temp.expect('same change reproduces saved response',pg_temp.call_api('save',body,token)=original
    AND (SELECT count(*) FROM automania_private.activity WHERE record_id=client)=1);
  PERFORM pg_temp.expect('changed payload with same change ID',
    pg_temp.call_api('save',jsonb_set(body,'{record,name}','"Another name"'),token)->>'status'='409');
  PERFORM pg_temp.expect('stale expected version',pg_temp.call_api('save',body||jsonb_build_object('mutationId',gen_random_uuid()),token)->>'status'='409');
  response := pg_temp.call_api('save',body||jsonb_build_object('expectedVersion',1,'mutationId',gen_random_uuid()),token);
  PERFORM pg_temp.expect('valid revision increment',response->'body'->'record'->>'version'='2');
  body := jsonb_build_object('collection','projects','expectedVersion',0,'mutationId',gen_random_uuid(),
    'record',jsonb_build_object('id',gen_random_uuid(),'name','Example','clientId',gen_random_uuid(),'status','Active','deliverables','','actions','','milestones','[]'::jsonb));
  PERFORM pg_temp.expect('unknown linked client',pg_temp.call_api('save',body,token)->>'status'='422');
  PERFORM pg_temp.expect('referential integrity accepts existing client',
    pg_temp.call_api('save',jsonb_set(body,'{record,clientId}',to_jsonb(client)),token)->>'status'='200');
  UPDATE automania_private.staff SET enabled=false WHERE id=staff;
  PERFORM pg_temp.expect('revoked account returns 401',pg_temp.call_api('records','{}',token)->>'status'='401');
  UPDATE automania_private.staff SET enabled=true WHERE id=staff;
  PERFORM pg_temp.expect('logout returns confirmation',pg_temp.call_api('logout','{}',token)->'body'->>'loggedOut'='true');
  PERFORM pg_temp.expect('revoked token rejected',pg_temp.call_api('records','{}',token)->>'status'='401');
  sign_in := pg_temp.call_api('login',jsonb_build_object('email',fake_mail,'password',fake_password));
  token := sign_in->'body'->>'token';
  UPDATE automania_private.sessions SET expires_at=now()-interval '1 second' WHERE token_digest=automania_private.digest_text(token);
  PERFORM pg_temp.expect('expired session rejected',pg_temp.call_api('records','{}',token)->>'status'='401');
  FOR event_count IN 1..3 LOOP
    sign_in := pg_temp.call_api('login',jsonb_build_object('email',fake_mail,'password','incorrect'));
  END LOOP;
  PERFORM pg_temp.expect('per-account sign-in rate limit',pg_temp.call_api('login',jsonb_build_object('email',fake_mail,'password','incorrect'))->>'status'='429');
END;
$checks$;
ROLLBACK;
