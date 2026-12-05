begin;
do $$declare definition text;begin
 definition=pg_get_functiondef('private.privacy_export_rows(uuid,text,integer)'::regprocedure);
 if position('from private.ai_requests where actor=privacy_export_rows.actor' in definition)=0 then raise exception 'Export usage alias mismatch';end if;
 execute replace(definition,'from private.ai_requests where actor=privacy_export_rows.actor','from private.ai_requests usage_rows where usage_rows.actor=privacy_export_rows.actor');
 definition=pg_get_functiondef('private.privacy_admin(jsonb)'::regprocedure);
 if position('''expiredAbuseWindows'',0' in definition)=0 then raise exception 'Retention count anchor mismatch';end if;
 execute replace(definition,'''expiredAbuseWindows'',0','''expiredAbuseWindows'',(select count(*) from private.abuse_windows where expires_at<clock_timestamp())');
end$$;
commit;
