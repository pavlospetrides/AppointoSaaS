-- Explicit fictional demonstration. Uses the same owner request and trusted
-- approval operations; no direct publication or verification assignment.
begin;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"10000000-0000-4000-8000-000000000001","role":"authenticated"}',true);
do $$
begin
 if public.get_owner_business('30000000-0000-4000-8000-000000000001')->>'status'='draft' then
  perform public.save_business_profile('30000000-0000-4000-8000-000000000001','{"name":"Fictional Cedar Studio","slug":"fictional-cedar-studio","description":"Fictional demonstration listing for Rantelio development. This is not a real provider and appointments are unavailable.","categoryId":"20000000-0000-4000-8000-000000000001","phone":"+357 00000000","email":"","website":"","location":{"address":"Fictional Example Street 1","city":"Limassol","district":"Limassol","latitude":null,"longitude":null,"timezone":"Europe/Nicosia"}}');
  perform public.request_business_publication('30000000-0000-4000-8000-000000000001');
 end if;
end;
$$;
reset role;
do $$
begin
 if (select status from public.businesses where id='30000000-0000-4000-8000-000000000001')='pending' then
  perform private.decide_business_publication('30000000-0000-4000-8000-000000000001','approve','guarded-fictional-development-seed','Explicit fictional demo only; not verified; no real appointments.');
 end if;
end;
$$;
commit;
