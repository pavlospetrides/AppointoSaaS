begin;
do $migration$
declare definition text;
begin
 definition=pg_get_functiondef('private.notification_worker(jsonb)'::regprocedure);
 if strpos(definition,',attempts=x.attempts+1')=0 then raise exception 'Attempt accounting baseline mismatch';end if;
 definition=replace(definition,'''outcome'',''ticket'']','''outcome'',''ticket'',''channels'']');
 definition=replace(definition,'if op=''claimExternal'' then','if op=''claimExternal'' then');
 definition=replace(definition,'-- Once a provider call may have started,',
 $code$if jsonb_typeof(payload->'channels') is distinct from 'array' then raise exception 'VALIDATION';end if;
  if jsonb_array_length(payload->'channels') not between 1 and 2 or exists(select 1 from jsonb_array_elements_text(payload->'channels') c where c not in ('email','push')) then raise exception 'VALIDATION';end if;
  -- Once a provider call may have started,$code$);
 definition=replace(definition,'where x.status=''pending'' and x.attempts<5',
 'where x.status=''pending'' and x.channel in(select jsonb_array_elements_text(payload->''channels'')) and x.attempts<5');
 definition=replace(definition,'order by x.next_attempt_at,x.id limit 20','order by x.next_attempt_at,x.id limit 4');
 definition=replace(definition,',attempts=x.attempts+1','');
 definition=replace(definition,'if attempts>=5','if attempts>=5');
 definition=replace(definition,'set status=case when attempts>=5 then ''failed'' else ''pending'' end,next_attempt_at=clock_timestamp()+make_interval(secs=>least(3600,30*power(2,attempts-1)::integer))',
 'set attempts=attempts+1,status=case when attempts+1>=5 then ''failed'' else ''pending'' end,next_attempt_at=clock_timestamp()+make_interval(secs=>least(3600,30*power(2,attempts)::integer))');
 definition=replace(definition,'if not private.notification_current(o) then',
 'update private.notification_outbox set attempts=attempts+1 where id=job; if not private.notification_current(o) then');
 definition=replace(definition,'if d.status<>''pending'' then return null;end if;',
 'if d.status<>''pending'' or d.attempts>=5 then return null;end if;');
 definition=replace(definition,'set status=''sending'',token_snapshot=device.token',
 'set status=''sending'',attempts=attempts+1,token_snapshot=device.token');
 -- Recovery sweeps are bounded, just like ordinary claims.
 definition=replace(definition,'where status=''sending'' and lease_until<=worker_now returning id,claim_id',
 'where id in(select id from private.notification_deliveries where status=''sending'' and lease_until<=worker_now order by lease_until,id limit 20 for update skip locked) returning id,claim_id');
 definition=replace(definition,'where status=''receipt_pending'' and next_attempt_at<worker_now-interval ''24 hours'' returning id',
 'where id in(select id from private.notification_deliveries where status=''receipt_pending'' and next_attempt_at<worker_now-interval ''24 hours'' order by next_attempt_at,id limit 20 for update skip locked) returning id');
 execute definition;
end $migration$;
commit;
