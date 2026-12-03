begin;
create function private.marketplace_distance(latitude double precision,longitude double precision,q jsonb) returns integer
language sql immutable set search_path='' as $$
 select case when latitude is not null and longitude is not null and q->>'originLatitude' is not null and q->>'originLongitude' is not null then
 round(6371000.0*2*asin(sqrt(least(1.0,
 power(sin(radians(latitude-(q->>'originLatitude')::double precision)/2),2)
 +cos(radians(latitude))*cos(radians((q->>'originLatitude')::double precision))*power(sin(radians(longitude-(q->>'originLongitude')::double precision)/2),2)))))::integer else null end;
$$;
do $migration$
declare definition text;
begin
 definition=pg_get_functiondef('private.marketplace_match(public.businesses,public.locations,public.services,jsonb)'::regprocedure);
 definition=replace(definition,'select private.public_eligible(b.id)',
 'select (q->>''sort'' is distinct from ''distance'' or (l.latitude is not null and l.longitude is not null)) and private.public_eligible(b.id)');
 execute definition;
 definition=pg_get_functiondef('private.search_scoped_booking_availability(jsonb,timestamptz,public.appointments,uuid,jsonb)'::regprocedure);
 if strpos(definition,'l.id location_id,l.city,l.district')=0 then raise exception 'Canonical inventory baseline mismatch';end if;
 definition=replace(definition,'l.id location_id,l.city,l.district','l.id location_id,l.city,l.district,l.latitude,l.longitude');
 definition=replace(definition,'case when discovery->>''sort''=''relevance''',
 'case when discovery->>''sort''=''distance'' then lpad(private.marketplace_distance(latitude,longitude,discovery)::text,9,''0'') when discovery->>''sort''=''relevance''');
 execute definition;
 definition=pg_get_functiondef('public.search_marketplace(jsonb)'::regprocedure);
 definition=replace(definition,'''availableOnly'',''sort'',''limit''','''availableOnly'',''originLatitude'',''originLongitude'',''sort'',''limit''');
 definition=replace(definition,'"availableOnly":false','"originLatitude":null,"originLongitude":null,"availableOnly":false');
 definition=replace(definition,'''relevance'',''price'',''earliest''','''relevance'',''price'',''earliest'',''distance''');
 definition=replace(definition,' needs_slots=', $validation$
 begin
  if (q->'originLatitude'='null'::jsonb)<>(q->'originLongitude'='null'::jsonb)
  or (q->>'sort'='distance' and q->'originLatitude'='null'::jsonb)
  or (q->'originLatitude'<>'null'::jsonb and (jsonb_typeof(q->'originLatitude')<>'number' or (q->>'originLatitude')::numeric not between -90 and 90))
  or (q->'originLongitude'<>'null'::jsonb and (jsonb_typeof(q->'originLongitude')<>'number' or (q->>'originLongitude')::numeric not between -180 and 180)) then raise exception 'invalid';end if;
 exception when others then raise exception 'VALIDATION' using errcode='22023';end;
 needs_slots=$validation$);
 definition=replace(definition,'case when q->>''sort''=''price'' then lpad',
 'case when q->>''sort''=''distance'' then lpad(private.marketplace_distance(l.latitude,l.longitude,q)::text,9,''0'') when q->>''sort''=''price'' then lpad');
 definition=replace(definition,'''offer'',o.dto)', '''offer'',o.dto,''distanceMeters'',private.marketplace_distance(l.latitude,l.longitude,q))');
 definition=replace(definition,'''offer'',null) dto','''offer'',null,''distanceMeters'',private.marketplace_distance(l.latitude,l.longitude,q)) dto');
 -- Reject incomplete forged catalogue cursors instead of repeating page one.
 definition=replace(definition,'if cursor_data->>''q'' is distinct from fingerprint',
 'if jsonb_typeof(cursor_data)<>''object'' or not (cursor_data ?& array[''q'',''key'']) or cursor_data->>''q'' is distinct from fingerprint');
 execute definition;
end;$migration$;
revoke all on function private.marketplace_distance(double precision,double precision,jsonb) from public,anon,authenticated,service_role;
commit;
