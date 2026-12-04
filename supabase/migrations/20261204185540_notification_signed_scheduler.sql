begin;
-- Managed pg_net grants cannot be changed per project. Do not enqueue a server key.
create table private.notification_invocations(nonce uuid primary key,created_at timestamptz not null default clock_timestamp());
create index notification_invocations_time on private.notification_invocations(created_at);
alter table private.notification_invocations enable row level security;
alter table private.notification_invocations force row level security;
revoke all on private.notification_invocations from public,anon,authenticated,service_role;
do $migration$
declare definition text;
begin
 definition=pg_get_functiondef('private.notification_worker(jsonb)'::regprocedure);
 definition=replace(definition,'''receipts'',''receipt'')','''receipts'',''receipt'',''admit'')');
 definition=replace(definition,'''ticket'',''channels'']','''ticket'',''channels'',''nonce'']');
 definition=replace(definition,'if op=''claim'' then',
 $code$if op='admit' then
  if payload->>'nonce' is null then raise exception 'VALIDATION';end if;
  delete from private.notification_invocations where nonce in(select nonce from private.notification_invocations where created_at<clock_timestamp()-interval '1 day' order by created_at limit 20);
  insert into private.notification_invocations(nonce) values((payload->>'nonce')::uuid) on conflict do nothing;
  return to_jsonb(found);
 elsif op='claim' then$code$);
 execute definition;
end $migration$;
create or replace function private.notification_tick() returns void language plpgsql security definer set search_path='' as $$
declare secret text; stamp text; nonce text; signature text;
begin
 if not exists(select 1 from private.notification_settings where scheduler_enabled and worker_enabled) then return;end if;
 select decrypted_secret into secret from vault.decrypted_secrets where name='rantelio_notification_worker_key';
 if secret is null then return;end if;
 stamp=floor(extract(epoch from clock_timestamp()))::bigint::text;nonce=gen_random_uuid()::text;
 signature=encode(extensions.hmac('rantelio-notification-worker:'||stamp||':'||nonce,secret,'sha256'),'hex');
 perform net.http_post(url:='https://pdraombytacqqseueuvf.supabase.co/functions/v1/notification-worker',headers:=jsonb_build_object('Content-Type','application/json','x-rantelio-worker-timestamp',stamp,'x-rantelio-worker-nonce',nonce,'x-rantelio-worker-signature',signature),body:='{}'::jsonb,timeout_milliseconds:=45000);
end;$$;
revoke all on function private.notification_tick() from public,anon,authenticated,service_role;
commit;
