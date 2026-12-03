begin;

-- Fixed, deterministic normalization. No extension, model or external search.
create function private.marketplace_normalize(value text) returns text
language plpgsql immutable set search_path='' as $$
declare v text; token text; result text[]='{}';
begin
 v=translate(lower(normalize(coalesce(value,''),NFD)), 'αβγδεζηθικλμνξοπρσςτυφχψω', 'abgdezh8iklmn3oprsstyfx4w');
 v=regexp_replace(v,U&'[\0300-\036f]','','g');
 v=regexp_replace(v,'[^a-z0-9]+',' ','g');
 foreach token in array regexp_split_to_array(btrim(v),' +') loop
  token=case when token in ('lemesos','lemeso','lemesou','lemesoy','limassol') then 'limassol'
   when token in ('leykosia','leykwsia','lefkosia','lefkosias','nicosia') then 'nicosia'
   when token in ('larnaka','larnaca','larnakas') then 'larnaca'
   when token in ('pafos','paphos','pafoy','pafou') then 'paphos'
   when token in ('ammoxwstos','ammoxwstoy','ammochostos','famagusta') then 'famagusta'
   when token in ('koyrema','kourema','kouremata','haircut','haircuts') then 'haircut'
   when token in ('koyreio','koureio','barber','barbers','barbershop','koyreia','koureia') then 'barber'
   when token in ('mallia','hair','hairdresser','hairdressing','kommwthrio','kommwtirio','kommotirio') then 'hair'
   when token in ('nyxia','nails','nail','manicure','manikioyr','manikiour') then 'nails'
   when token in ('massage','masaz','masas') then 'massage'
   else token end;
  if token<>'' then result=array_append(result,token);end if;
 end loop;
 return array_to_string(result,' ');
end;$$;

create function private.marketplace_contains(haystack text,needle text) returns boolean
language sql immutable set search_path='' as $$
 select not exists(select 1 from regexp_split_to_table(private.marketplace_normalize(needle),' ') t
 where t<>'' and strpos(private.marketplace_normalize(haystack),t)=0);
$$;
create function private.marketplace_match(b public.businesses,l public.locations,s public.services,q jsonb) returns boolean
language sql stable set search_path='' as $$
 select private.public_eligible(b.id) and exists(select 1 from public.staff st where st.business_id=b.id and private.booking_inventory(b.id,l.id,s.id,st.id,true))
 and private.marketplace_contains(s.name, q->>'service')
 and private.marketplace_contains(l.city,q->>'city') and private.marketplace_contains(l.district,q->>'district')
 and ((q->>'maxPriceCents') is null or s.price_cents<=(q->>'maxPriceCents')::integer)
 and exists(select 1 from public.categories c where c.id=s.category_id
  and private.marketplace_contains(c.slug||' '||(c.labels->>'en')||' '||(c.labels->>'el'),q->>'category')
  and private.marketplace_contains(b.name||' '||s.name||' '||c.slug||' '||(c.labels->>'en')||' '||(c.labels->>'el')||' '||l.city||' '||l.district,q->>'search'));
$$;
create function private.marketplace_rank(business_name text,service_name text,q jsonb) returns text
language sql immutable set search_path='' as $$
 select case when private.marketplace_normalize(q->>'search')='' then '0'
 when private.marketplace_normalize(business_name)=private.marketplace_normalize(q->>'search') then '0'
 when private.marketplace_normalize(service_name)=private.marketplace_normalize(q->>'search') then '1' else '2' end;
$$;

-- One scheduler. Extend its private implementation; legacy callers retain the
-- exact three-argument contract and cannot inject private discovery options.
do $migration$
declare definition text;
begin
 definition=pg_get_functiondef('private.search_scoped_booking_availability(jsonb,timestamptz,public.appointments,uuid)'::regprocedure);
 if strpos(definition,'), page as materialized (select * from offers')=0
 or strpos(definition,'from candidates c')=0 then raise exception 'Canonical availability definition mismatch';end if;
 definition=replace(definition,'management_business uuid)','management_business uuid, discovery jsonb)');
 definition=replace(definition,'and (business_filter is null or b.id=business_filter)',
  'and (discovery is null or private.marketplace_match(b,l,s,discovery)) and (business_filter is null or b.id=business_filter)');
 definition=replace(definition,'fingerprint=md5(', 'fingerprint=md5(coalesce(discovery::text,'''')||');
 definition=replace(definition,'), offers as (', '), raw_offers as (');
 definition=replace(definition,'case when sort_mode=''price'' then lpad(price_cents::text,9,''0'') else ''0'' end',
  'case when discovery->>''sort''=''relevance'' then private.marketplace_rank(business_name,service_name,discovery) when sort_mode=''price'' then lpad(price_cents::text,9,''0'') else ''0'' end');
 definition=replace(definition,'), page as materialized (select * from offers',
  '), ranked_offers as (select *,row_number() over(partition by dto->>''businessId'' order by key) position from raw_offers), offers as (select key,dto from ranked_offers where discovery is null or position=1), page as materialized (select * from offers');
 execute definition;
end;$migration$;
create or replace function private.search_scoped_booking_availability(filters jsonb,server_now timestamptz,snapshot public.appointments,management_business uuid) returns jsonb
language sql stable set search_path='' as $$select private.search_scoped_booking_availability(filters,server_now,snapshot,management_business,null);$$;

create function public.search_marketplace(filters jsonb default '{}') returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare q jsonb; page jsonb; result jsonb; fingerprint text; after_key text[]; cursor_data jsonb; needs_slots boolean;
begin
 if filters is null or jsonb_typeof(filters)<>'object' or exists(select 1 from jsonb_object_keys(filters) k where k<>all(array['search','service','category','city','district','dateFrom','dateTo','timeFrom','timeTo','maxPriceCents','availableOnly','sort','limit','cursor'])) then raise exception 'VALIDATION' using errcode='22023';end if;
 q='{"search":"","service":"","category":"","city":"","district":"","dateFrom":null,"dateTo":null,"timeFrom":"00:00","timeTo":"24:00","maxPriceCents":null,"availableOnly":false,"sort":"relevance","limit":24,"cursor":null}'::jsonb||filters;
 begin
  if exists(select 1 from unnest(array['search','service','category','city','district','timeFrom','timeTo','sort','limit','availableOnly']) k where q->k='null'::jsonb)
  or exists(select 1 from unnest(array['search','service','category','city','district']) k where jsonb_typeof(q->k)<>'string' or length(q->>k)>100)
  or q->>'sort' not in ('relevance','price','earliest') or jsonb_typeof(q->'sort')<>'string'
  or jsonb_typeof(q->'availableOnly')<>'boolean' or jsonb_typeof(q->'limit')<>'number' or q->>'limit' !~ '^[0-9]+$' or (q->>'limit')::int not between 1 and 24
  or (q->'maxPriceCents'<>'null'::jsonb and (jsonb_typeof(q->'maxPriceCents')<>'number' or q->>'maxPriceCents' !~ '^[0-9]+$' or (q->>'maxPriceCents')::bigint not between 0 and 100000000))
  or (q->'dateFrom'='null'::jsonb)<>(q->'dateTo'='null'::jsonb)
  or q->>'timeFrom' !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' or q->>'timeTo' !~ '^(([01][0-9]|2[0-3]):[0-5][0-9]|24:00)$'
  or (q->>'timeFrom')::time >= (q->>'timeTo')::time
  then raise exception 'invalid';end if;
  if q->'dateFrom'<>'null'::jsonb and (jsonb_typeof(q->'dateFrom')<>'string' or jsonb_typeof(q->'dateTo')<>'string' or q->>'dateFrom' !~ '^\d{4}-\d{2}-\d{2}$' or q->>'dateTo' !~ '^\d{4}-\d{2}-\d{2}$' or (q->>'dateTo')::date-(q->>'dateFrom')::date not between 0 and 6) then raise exception 'invalid';end if;
  if q->'cursor'<>'null'::jsonb and (jsonb_typeof(q->'cursor')<>'string' or length(q->>'cursor') not between 1 and 2048) then raise exception 'invalid';end if;
 exception when others then raise exception 'VALIDATION' using errcode='22023';end;
 needs_slots=(q->>'availableOnly')::boolean or q->'dateFrom'<>'null'::jsonb or q->>'sort'='earliest' or q->>'timeFrom'<>'00:00' or q->>'timeTo'<>'24:00';
 if needs_slots then
  page=private.search_scoped_booking_availability(jsonb_build_object('dateFrom',coalesce(q->>'dateFrom',(statement_timestamp() at time zone 'Europe/Nicosia')::date::text),'dateTo',coalesce(q->>'dateTo',((statement_timestamp() at time zone 'Europe/Nicosia')::date+6)::text),
  'timeFrom',q->>'timeFrom','timeTo',q->>'timeTo','sort',case when q->>'sort'='price' then 'price' else 'earliest' end,'limit',(q->>'limit')::int,'cursor',q->'cursor'),statement_timestamp(),null,null,q-'cursor'-'limit');
  select coalesce(jsonb_agg(jsonb_build_object('business',private.business_projection(b.id,true),
   'service',jsonb_build_object('id',s.id,'name',s.name,'priceCents',s.price_cents,'durationMinutes',s.duration_minutes),
   'location',jsonb_build_object('id',l.id,'address',l.address,'city',l.city,'district',l.district),'offer',o.dto) order by o.ord),'[]'::jsonb) into result
  from jsonb_array_elements(page->'offers') with ordinality o(dto,ord)
  join public.businesses b on b.id=(o.dto->>'businessId')::uuid join public.services s on s.id=(o.dto->>'serviceId')::uuid join public.locations l on l.id=(o.dto->>'locationId')::uuid;
  return jsonb_build_object('results',result,'nextCursor',page->'nextCursor','state',case when jsonb_array_length(result)>0 then 'results'
   when exists(select 1 from public.businesses b join public.locations l on l.business_id=b.id join public.services s on s.business_id=b.id where private.marketplace_match(b,l,s,q)) then 'no_slots' else 'no_businesses' end);
 end if;
 fingerprint=md5((q-'cursor'-'limit')::text);
 if q->'cursor'<>'null'::jsonb then
  begin
   cursor_data=convert_from(decode(q->>'cursor','base64'),'UTF8')::jsonb;
   if cursor_data->>'q' is distinct from fingerprint or jsonb_typeof(cursor_data->'key')<>'array' or jsonb_array_length(cursor_data->'key')<>6 or exists(select 1 from jsonb_array_elements(cursor_data->'key') v where jsonb_typeof(v)<>'string') then raise exception 'invalid';end if;
   select array_agg(value order by ordinality) into after_key from jsonb_array_elements_text(cursor_data->'key') with ordinality;
  exception when others then raise exception 'VALIDATION' using errcode='22023';end;
 end if;
 with inventory as (
  select b.id business_id,array[case when q->>'sort'='price' then lpad(s.price_cents::text,9,'0') else private.marketplace_rank(b.name,s.name,q) end,private.marketplace_normalize(b.name),b.id::text,l.id::text,s.id::text,''] key,
   jsonb_build_object('business',private.business_projection(b.id,true),'service',jsonb_build_object('id',s.id,'name',s.name,'priceCents',s.price_cents,'durationMinutes',s.duration_minutes),
   'location',jsonb_build_object('id',l.id,'address',l.address,'city',l.city,'district',l.district),'offer',null) dto
  from public.businesses b join public.locations l on l.business_id=b.id join public.services s on s.business_id=b.id where private.marketplace_match(b,l,s,q)
 ), ranked as (select *,row_number() over(partition by business_id order by key) position from inventory), visible as materialized (
  select * from ranked where position=1 and (after_key is null or key>after_key) order by key limit (q->>'limit')::int+1
 ), page as (select * from visible order by key limit (q->>'limit')::int)
 select jsonb_build_object('results',coalesce((select jsonb_agg(dto order by key) from page),'[]'::jsonb),'state',case when exists(select 1 from page) then 'results' else 'no_businesses' end,
 'nextCursor',case when (select count(*) from visible)>(q->>'limit')::int then replace(encode(convert_to(jsonb_build_object('q',fingerprint,'key',(select to_jsonb(key) from page order by key desc limit 1))::text,'UTF8'),'base64'),E'\n','') else null end) into result;
 return result;
end;$$;

create function public.get_marketplace_profile(business_slug text) returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object('policy',private.effective_booking_policy(b.id),'branches',coalesce((select jsonb_agg(jsonb_build_object('id',l.id,'address',l.address,'city',l.city,'district',l.district,
 'hours',coalesce((select jsonb_agg(jsonb_build_object('weekday',h.weekday,'opens',h.local_start::text,'closes',h.local_end::text) order by h.weekday,h.local_start) from public.location_hours h where h.location_id=l.id and h.business_id=b.id),'[]'::jsonb)) order by l.id)
 from public.locations l where l.business_id=b.id and l.active),'[]'::jsonb)) from public.businesses b where b.slug=business_slug and private.public_eligible(b.id);
$$;
revoke all on function private.marketplace_normalize(text),private.marketplace_contains(text,text),private.marketplace_match(public.businesses,public.locations,public.services,jsonb),private.marketplace_rank(text,text,jsonb),private.search_scoped_booking_availability(jsonb,timestamptz,public.appointments,uuid,jsonb),public.search_marketplace(jsonb),public.get_marketplace_profile(text) from public,anon,authenticated,service_role;
grant execute on function public.search_marketplace(jsonb),public.get_marketplace_profile(text) to anon,authenticated;
commit;
