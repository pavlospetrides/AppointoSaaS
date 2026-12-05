begin;
do $fix$
declare definition text; signature text;
begin
 definition=pg_get_functiondef('public.finish_privacy_deletion(uuid,uuid)'::regprocedure);
 if position('return jsonb_build_object(''accepted'',true,''requestId'',request,''state'',''completed'');' in definition)=0 then raise exception 'Deletion completion anchor mismatch';end if;
 -- Cleanup can wait on device/delivery rows after the initial executor checks.
 -- Recheck after all writes; failure rolls SQL back while Auth stays safely fenced.
 execute replace(definition,
 'return jsonb_build_object(''accepted'',true,''requestId'',request,''state'',''completed'');',
 'if not private.privacy_executor_valid(d) then raise exception ''FORBIDDEN'' using errcode=''42501'';end if;
 return jsonb_build_object(''accepted'',true,''requestId'',request,''state'',''completed'');');
 definition=pg_get_functiondef('private.privacy_admin(jsonb)'::regprocedure);
 if position('return jsonb_build_object(''accepted'',true,''requestId'',target,''state'',' in definition)=0 then raise exception 'Privacy review completion anchor mismatch';end if;
 execute replace(definition,'return jsonb_build_object(''accepted'',true,''requestId'',target,''state'',',
 'perform private.require_admin(actor); return jsonb_build_object(''accepted'',true,''requestId'',target,''state'',');
 foreach signature in array array['public.search_reschedule_availability(uuid,integer,jsonb)','public.search_management_availability(uuid,uuid,jsonb,uuid,integer)'] loop
 definition=pg_get_functiondef(signature::regprocedure);
 if position('consume_abuse' in definition)>0 then raise exception 'Availability admission already present';end if;
 definition=replace(definition,' STABLE',' VOLATILE');
 execute regexp_replace(definition,E'\\mbegin\\M',
 'begin
 perform private.consume_abuse(''availability'',coalesce(auth.uid()::text,''anonymous''),240,60);','i');
 end loop;
end $fix$;
commit;
