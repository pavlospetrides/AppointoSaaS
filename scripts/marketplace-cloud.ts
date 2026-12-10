/** Invocation-owned synthetic fixtures on the pinned development endpoint only. */
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import console from 'node:console';
import pg from 'pg';
import {createClient} from '@supabase/supabase-js';
import {developmentCredentials,validateDatabaseUrl,assertSyntheticDatabase} from './db-cloud.ts';
import {marketplacePageSchema,marketplaceQuerySchema} from '../packages/contracts/src/marketplace.ts';
import type {Database,Json} from '../packages/contracts/src/database.types.ts';
const env=developmentCredentials(),ref='pdraombytacqqseueuvf';
if(env.SUPABASE_DEV_URL!==`https://${ref}.supabase.co`)throw Error('Pinned endpoint required');
const db=new pg.Client({connectionString:validateDatabaseUrl(env.SUPABASE_DEV_DATABASE_URL!,ref),ssl:{rejectUnauthorized:true,ca:readFileSync('supabase/certs/supabase-root-2021.crt','utf8')},statement_timeout:60000});
const admin=createClient<Database>(env.SUPABASE_DEV_URL!,env.SUPABASE_DEV_SECRET_KEY!,{auth:{persistSession:false,autoRefreshToken:false}});
const guest=createClient<Database>(env.SUPABASE_DEV_URL!,env.SUPABASE_DEV_PUBLISHABLE_KEY!,{auth:{persistSession:false,autoRefreshToken:false}});
const run=randomBytes(6).toString('hex'),ids:string[]=[];let user='';let passed=0;
const check=(condition:unknown,label:string)=>{assert.ok(condition,label);console.log(`ok ${++passed} - ${label}`);};
const search=async(q:Record<string,unknown>)=>{const filters=marketplaceQuerySchema.parse(q);const r=await guest.rpc('search_marketplace',{filters});assert.equal(r.error,null);return marketplacePageSchema.parse(r.data);};
const category='20000000-0000-4000-8000-000000000001';
const fixtures:{business:string;location:string;service:string;staff:string;price:number}[]=[];
try{
 await db.connect();await assertSyntheticDatabase(db);
 const created=await admin.auth.admin.createUser({email:`stage08-marketplace-${run}@rantelio.invalid`,password:randomBytes(24).toString('hex'),email_confirm:true,app_metadata:{rantelio_stage_0_8_synthetic:true},user_metadata:{display_name:'Fictional Stage08 Marketplace'}});assert.ok(created.data.user&&!created.error);user=created.data.user.id;
 await db.query('begin');
 for(let i=0;i<2;i++){
  const b=(await db.query("insert into public.businesses(slug,name,description,category_id,created_by) values($1,$2,'Synthetic marketplace acceptance only',$3,$4) returning id",[`stage08-marketplace-${run}-${i}`,`Fictional Stage08 Marketplace ${run} ${i}`,category,user])).rows[0].id as string;ids.push(b);
  await db.query("insert into public.business_members(business_id,user_id,role,status) values($1,$2,'owner','active')",[b,user]);
  const l=(await db.query("insert into public.locations(business_id,address,city,district) values($1,'Fictional discovery street','Limassol','Limassol') returning id",[b])).rows[0].id as string;
  const st=(await db.query("insert into public.staff(business_id,public_name) values($1,'Fictional discovery professional') returning id",[b])).rows[0].id as string;
  await db.query('insert into public.staff_locations(business_id,staff_id,location_id) values($1,$2,$3)',[b,st,l]);
  let service='';const price=i===0?1500:2500;
  for(const [name,cents] of [['Κούρεμα',price],['Unrelated colour',500]] as const){
   const s=(await db.query('insert into public.services(business_id,category_id,name,price_cents,duration_minutes,buffer_before_minutes,buffer_after_minutes) values($1,$2,$3,$4,30,15,15) returning id',[b,category,name,cents])).rows[0].id as string;
   await db.query('insert into public.service_locations(business_id,service_id,location_id) values($1,$2,$3)',[b,s,l]);await db.query('insert into public.staff_services(business_id,staff_id,service_id) values($1,$2,$3)',[b,st,s]);if(name==='Κούρεμα')service=s;
  }
  await db.query("insert into public.location_hours(business_id,location_id,weekday,local_start,local_end) select $1,$2,n,'08:00'::time,'20:00'::time from generate_series(0,6) n",[b,l]);
  await db.query("insert into public.staff_hours(business_id,staff_id,location_id,weekday,local_start,local_end) select $1,$2,$3,n,'08:00'::time,'20:00'::time from generate_series(0,6) n",[b,st,l]);
  await db.query('insert into public.booking_settings(business_id,lead_minutes,horizon_days,slot_step_minutes) values($1,60,60,15)',[b]);
  await db.query("update public.businesses set status='published' where id=$1",[b]);fixtures.push({business:b,location:l,service,staff:st,price});
 }
 await db.query('commit');
 const day=(await db.query("select ((statement_timestamp() at time zone 'Europe/Nicosia')::date+1)::text d")).rows[0].d as string;
 for(const term of ['κούρεμα','Kourema','haircut','koureio']){const p=await search({search:`${run} ${term}`,city:'Λεμεσός'});check(p.results.length===2,`${term}: deterministic business/service/Greek location match`);}
 check((await search({search:run,category:'Μαλλιά',district:'Lemeso',service:'haircut'})).results.length===2,'Combined service/category/district aliases');
 const budget=await search({search:run,service:'haircut',maxPriceCents:1500});check(budget.results.length===1&&budget.results[0]!.service.priceCents===1500,'Exact selected service budget excludes unrelated cheaper service');
 check((await search({search:run,service:'haircut',maxPriceCents:1499})).state==='no_businesses','Budget is never widened');
 const q={search:run,service:'haircut',dateFrom:day,dateTo:day,timeFrom:'17:00',timeTo:'18:00',sort:'price',limit:1};
 const first=await search(q);check(first.results.length===1&&first.results[0]!.offer?.priceCents===1500&&first.nextCursor,'Actual matching grouped page one');
 const second=await search({...q,cursor:first.nextCursor});check(second.results.length===1&&second.results[0]!.offer?.priceCents===2500&&!second.nextCursor,'Grouped page two has other business, correct price and final cursor');
 const all=await search({...q,limit:24});check(new Set(all.results.map(r=>r.business.id)).size===2,'Many slots do not crowd out unrelated providers');
 for(const r of all.results){const o=r.offer!;check(o.serviceId===r.service.id&&o.locationId===r.location.id&&o.localStart.slice(11)>='17:00'&&o.localStart.slice(11)<'18:00','Exact service/location/staff/time slot identities retained');}
 check((await search({...q,timeFrom:'23:00',timeTo:'24:00'})).state==='no_slots','Matching businesses distinguished from no appointments');
 const earliest=await search({...q,sort:'earliest',limit:24});check(earliest.results.length===2&&earliest.results.every(r=>r.offer!.startsAt===earliest.results[0]!.offer!.startsAt),'Earliest sorting uses authoritative starts');
 const catalogueFirst=await search({search:run,service:'haircut',sort:'price',limit:1});const catalogueSecond=await search({search:run,service:'haircut',sort:'price',limit:1,cursor:catalogueFirst.nextCursor});check(catalogueFirst.results[0]!.service.priceCents===1500&&catalogueSecond.results[0]!.service.priceCents===2500,'Catalogue price pagination matches selected service');
 const bad=await guest.rpc('search_marketplace',{filters:{...q,maxPriceCents:100,cursor:first.nextCursor} as Json});check(bad.error?.message==='VALIDATION','Availability cursor bound to exact discovery filters');
 const hidden=fixtures[1]!;await db.query("update public.businesses set status='suspended' where id=$1",[hidden.business]);check((await search({search:run})).results.length===1,'Suspended hidden in discovery');check((await guest.rpc('get_public_business',{business_slug:`stage08-marketplace-${run}-1`})).data===null,'Suspended direct profile hidden');
 await db.query("update public.businesses set status='published',active=false where id=$1",[hidden.business]);check((await search({search:run})).results.length===1,'Inactive hidden');
 await db.query("update public.businesses set active=true,status='draft' where id=$1",[hidden.business]);check((await search({search:run})).results.length===1,'Unpublished hidden');
 check((await guest.rpc('get_marketplace_profile',{business_slug:`stage08-marketplace-${run}-1`})).data===null,'Unpublished branch/policy details hidden');
 await db.query("update public.businesses set status='published' where id=$1",[hidden.business]);
 const groups=await guest.rpc('list_marketplace_categories');check(!groups.error&&Array.isArray(groups.data)&&groups.data.some(c=>typeof c==='object'&&c!==null&&!Array.isArray(c)&&c.slug==='hair'),'Categories come from eligible published services');
 const profile=await guest.rpc('get_marketplace_profile',{business_slug:`stage08-marketplace-${run}-0`});check(!profile.error&&profile.data!==null,'Authorized public branches and policy callable');
 const origin={originLatitude:35.17,originLongitude:33.04};
 for(let i=0;i<fixtures.length;i++)await db.query('update public.locations set latitude=$2,longitude=33.04 where id=$1',[fixtures[i]!.location,i===0?34.67:35.17]);
 const distance=await search({search:run,service:'haircut',sort:'distance',...origin,limit:1});
 check(distance.results[0]!.business.id===fixtures[1]!.business&&distance.results[0]!.distanceMeters===0&&distance.nextCursor,'Actual branch coordinates determine distance before price and pagination');
 const distanceNext=await search({search:run,service:'haircut',sort:'distance',...origin,limit:1,cursor:distance.nextCursor});check(distanceNext.results[0]!.business.id===fixtures[0]!.business&&distanceNext.results[0]!.distanceMeters!>50000,'Distance cursor advances to other grouped provider');
 const slotDistance=await search({...q,sort:'distance',...origin});check(slotDistance.results[0]!.business.id===fixtures[1]!.business&&slotDistance.results[0]!.offer?.serviceId===fixtures[1]!.service,'Distance ordering of authoritative grouped offers preserves service');
 await db.query('update public.locations set latitude=null,longitude=null where id=$1',[fixtures[1]!.location]);
 check((await search({search:run,service:'haircut',sort:'distance',...origin})).results.length===1,'Unknown branch coordinates are never fabricated');
 check((await search({search:run,service:'haircut'})).results.length===2,'Missing coordinates do not block manual discovery');
 const plans=[];
 await db.query('begin');
 try{for(const sort of ['relevance','price','earliest']){const plan=await db.query('explain (analyze,buffers,format json) select public.search_marketplace($1::jsonb)',[JSON.stringify({...q,sort,limit:24})]);plans.push({sort,plan:plan.rows[0]});}}finally{await db.query('rollback');}
 writeFileSync(`.tools/stage17-marketplace-plans-${run}.json`,JSON.stringify(plans,null,2));console.log('Hosted rollback-only query plans saved: '+plans.map(p=>`${p.sort} ${p.plan['QUERY PLAN'][0]['Execution Time']}ms`).join(', '));
 console.log(`Marketplace hosted acceptance: ${passed} checks; invocation ${run}.`);
}finally{
 await db.query('rollback');
 if(user){const owned=await admin.auth.admin.getUserById(user);assert.equal(owned.data.user?.email,`stage08-marketplace-${run}@rantelio.invalid`);assert.equal(owned.data.user?.app_metadata.rantelio_stage_0_8_synthetic,true);}
 for(const id of ids.reverse())await db.query('delete from public.businesses where id=$1 and created_by=$2',[id,user]);if(user){await db.query('delete from private.abuse_windows where subject=$1',[user]);const deleted=await admin.auth.admin.deleteUser(user);assert.equal(deleted.error,null);}await assertSyntheticDatabase(db);await db.end();console.log('Invocation-owned fixtures removed; synthetic baseline verified.');
}
