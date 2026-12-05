begin;
-- HTTP validation is supplementary. Direct RPC callers receive the same strict
-- primitive/null checks before entering any privileged implementation.
create function private.validate_insights_payload(payload jsonb) returns void language plpgsql immutable set search_path='' as $$
declare k text; op text=payload->>'operation';
begin
 if jsonb_typeof(payload) is distinct from 'object' or octet_length(payload::text)>8000 then raise exception 'VALIDATION' using errcode='22023';end if;
 foreach k in array array['operation','expectedActorId'] loop
  if jsonb_typeof(payload->k) is distinct from 'string' or length(payload->>k)=0 then raise exception 'VALIDATION' using errcode='22023';end if;
 end loop;
 foreach k in array array['businessId','locationId','staffId','customerId','targetId','search','status','action','dateFrom','dateTo','id','reason','requestId','expectedState'] loop
  if payload ? k and jsonb_typeof(payload->k) is distinct from 'string' then raise exception 'VALIDATION' using errcode='22023';end if;
 end loop;
 foreach k in array array['limit','offset'] loop
  if payload ? k and (jsonb_typeof(payload->k) is distinct from 'number' or payload->>k !~ '^[0-9]+$') then raise exception 'VALIDATION' using errcode='22023';end if;
 end loop;
 if op in ('businessAction','reviewAction','resolveReport','supportAction') then
  foreach k in array array['id','reason','requestId','expectedState'] loop
   if jsonb_typeof(payload->k) is distinct from 'string' or length(btrim(payload->>k))=0 then raise exception 'VALIDATION' using errcode='22023';end if;
  end loop;
 end if;
end $$;
alter function private.admin_console(jsonb) rename to admin_console_core;
alter function private.business_insights(jsonb) rename to business_insights_core;
create function private.admin_console(payload jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
begin perform private.validate_insights_payload(payload);return private.admin_console_core(payload);end $$;
create function private.business_insights(payload jsonb) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin perform private.validate_insights_payload(payload);return private.business_insights_core(payload);end $$;
revoke all on function private.validate_insights_payload(jsonb),private.admin_console_core(jsonb),private.business_insights_core(jsonb),private.admin_console(jsonb),private.business_insights(jsonb) from public,anon,authenticated,service_role;
grant execute on function private.admin_console(jsonb),private.business_insights(jsonb) to authenticated;
commit;
