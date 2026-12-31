import {test,expect} from '@playwright/test';
import type {Page} from '@playwright/test';
import {calendarHarness} from './calendar-harness';
import {mkdir} from 'node:fs/promises';
import {businessAppointmentSchema} from '@rantelio/contracts';
import type {ManagementIntent,ManagementRecovery,BusinessAppointment} from '@rantelio/contracts';
import {fixtureAccess,fixtureBusiness as b,fixtureOption as o,fixtureInventory,fixtureOffer,fixtureConfirmation,customerId} from './customer-booking-fixture';
const headers={'access-control-allow-origin':'*','access-control-allow-headers':'authorization, apikey, x-client-info, content-type','access-control-allow-methods':'GET, POST, OPTIONS'};
const second='60000000-0000-4000-8000-000000000098',date='2026-12-10',path='docs/evidence/business-timeline';
async function fixture(page:Page,native:boolean,role:'owner'|'staff'='owner'){
 await page.clock.install({time:new Date('2026-12-10T07:00:00Z')});
 const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));page.on('console',message=>{if(message.type()==='error'&&message.text().includes('Unexpected text node'))errors.push(message.text());});
 const access={...fixtureAccess,memberships:[{businessId:b.id,businessName:b.name,role}]},user={id:customerId,email:'fictional-calendar@rantelio.invalid',email_confirmed_at:'2026-12-01T00:00:00Z',app_metadata:{},user_metadata:{}};
 const token=[{alg:'HS256',typ:'JWT'},{sub:customerId,exp:4102444800,role:'authenticated'}].map(value=>Buffer.from(JSON.stringify(value)).toString('base64url')).join('.')+'.fictional-signature';
 await page.addInitScript(({token,user})=>sessionStorage.setItem('sb-pdraombytacqqseueuvf-auth-token',JSON.stringify({access_token:token,refresh_token:'fictional-refresh',expires_at:4102444800,expires_in:3600,token_type:'bearer',user})),{token,user});
 const workspace={role,services:[{id:o.serviceId,business_id:b.id,name:o.serviceName,description:'',category_id:b.categoryId,price_cents:1500,duration_minutes:30,buffer_before_minutes:0,buffer_after_minutes:0,active:true}],staff:[{id:o.staffId,business_id:b.id,public_name:'Maria',active:true,user_id:customerId},{id:second,business_id:b.id,public_name:'Eleni',active:true,user_id:null}],locations:[{id:o.locationId,business_id:b.id,address:o.address,city:o.city,active:true}],staffServices:[],staffLocations:[],serviceLocations:[],locationHours:[],staffHours:[],closures:[],timeOff:[],settings:{lead_minutes:0,horizon_days:60,cancellation_cutoff_minutes:0,slot_step_minutes:15,policy_version:1},members:[{userId:customerId,name:'Fictional owner',role}]};
 const first=businessAppointmentSchema.parse({...fixtureConfirmation,staffName:'Maria',address:o.address,city:o.city,customerName:'Alex',contactPhone:null,occupiedFrom:fixtureConfirmation.startsAt,occupiedUntil:fixtureConfirmation.endsAt,cancelledAt:null,cancellationReason:null});
 const rows:BusinessAppointment[]=[first,{...first,id:'70000000-0000-4000-8000-000000000098',staffId:second,staffName:'Eleni',customerName:'Anna'}];
 let recovery:ManagementRecovery={state:'empty',token:null,recoveryId:null,intent:null},intent:ManagementIntent|null=null,intentId='',conflict=false;
 const queries:Record<string,unknown>[]=[],commands:unknown[]=[];const profile={displayName:'Fictional owner',locale:'en',preferences:{appearance:'light',city:'Limassol',emailNotifications:false,pushNotifications:false}};
 const offers=[{...fixtureOffer,startsAt:`${date}T11:00:00Z`,endsAt:`${date}T11:30:00Z`,localStart:`${date}T13:00`,staffPublicName:'Maria'}];
 const dispatch=(operation:string,q:Record<string,unknown>)=>{
  if(operation==='calendar'){
   const filters=(q.query??q.filters) as Record<string,unknown>;queries.push(filters);
   const matching=rows.filter(a=>(!filters.staffId||a.staffId===filters.staffId)&&a.startsAt.slice(0,10)>=String(filters.dateFrom)&&a.startsAt.slice(0,10)<=String(filters.dateTo)&&(role!=='staff'||a.staffId===o.staffId));
   // Exercise calendar pagination: the second simultaneous appointment is on page two.
   const offset=Number(filters.offset??0),appointments=matching.slice(offset,offset+1);
   return {role,business:{name:b.name,slug:b.slug,published:true},from:`${date}T00:00:00Z`,until:`${date}T23:59:00Z`,appointments,nextOffset:offset+1<matching.length?offset+1:null,summary:{total:matching.length,confirmed:matching.length,completed:0,cancelled:0,noShow:0,upcoming:matching.length,bookedValueCents:matching.length*1500}};
  }
  if(operation==='detail')return {appointment:rows.find(a=>a.id===(q.id??q.appointment)),events:[]};
  if(operation==='inventory')return {...fixtureInventory,options:[{...o,staffName:'Maria'},{...o,staffId:second,staffName:'Eleni'}]};
  if(operation==='search'){const query=(q.query??q.filters) as Record<string,unknown>;return query.cursor?{offers,nextCursor:null}:{offers:[],nextCursor:'offers-page2'};}
  if(operation==='inspect')return recovery;
  if(operation==='prepare'){
   const input=q.input as Record<string,unknown>;intent=(input.intent??{operation:input.operation,payload:input.payload}) as ManagementIntent;intentId=String(input.intentId);commands.push(intent);
   recovery={state:'unresolved',token:null,recoveryId:intentId,intent:{id:intentId,operation:'manual',createdAt:'2026-12-10T07:00:00Z',result:null}};return intentId;
  }
  if(operation==='run'){
   if(conflict)return {error:'SLOT_TAKEN'};
   if(intent?.operation!=='manual')throw Error('Missing fixture manual intent');
   const confirmation={...fixtureConfirmation,id:'70000000-0000-4000-8000-000000000097',source:'manual' as const,startsAt:intent.payload.startsAt,endsAt:offers[0]!.endsAt,staffId:intent.payload.staffId??o.staffId};
   const saved={...first,...confirmation,customerName:intent.payload.contactName,occupiedFrom:confirmation.startsAt,occupiedUntil:confirmation.endsAt};
   if(!rows.some(a=>a.id===saved.id))rows.push(saved);recovery={...recovery,state:'recorded',intent:{...recovery.intent!,result:confirmation}};return confirmation;
  }
  if(operation==='acknowledge'){recovery={state:'empty',token:null,recoveryId:null,intent:null};return true;}
  return null;
 };
 await page.route('https://pdraombytacqqseueuvf.supabase.co/**',r=>r.abort('blockedbyclient'));
 await page.route('**/auth/session',r=>r.fulfill({json:{access}}));
 await page.route('**/auth/v1/user',r=>r.fulfill({headers,json:user}));
 await page.route('**/api/operations?**',r=>r.fulfill({json:{workspace}}));
 await page.route('**/api/business-calendar',r=>{const q=r.request().postDataJSON();const data=dispatch(q.operation,q);return r.fulfill({status:data&&typeof data==='object'&&'error' in data?409:200,json:data&&typeof data==='object'&&'error' in data?data:{data}});});
 const rpcOperations:Record<string,string>={get_business_calendar:'calendar',get_business_appointment:'detail',get_management_inventory:'inventory',search_management_availability:'search',inspect_management_recovery:'inspect',prepare_management_intent:'prepare',run_management_intent:'run',acknowledge_management_intent:'acknowledge'};
 await page.route('**/rest/v1/rpc/**',r=>{
  if(r.request().method()==='OPTIONS')return r.fulfill({headers,status:204});const name=r.request().url().split('/').pop()!,q=r.request().postDataJSON();let data:unknown=null;
  if(name==='get_my_access')data=access;if(name==='get_owner_business')data={...b,editingEnabled:true};if(name==='get_operational_workspace')data=workspace;if(name==='get_onboarding_readiness')data={profileReady:true,configurationReady:true,missing:[]};
  if(name==='customer_account')data=profile;
  if(rpcOperations[name])data=dispatch(rpcOperations[name]!,q);
  if(data&&typeof data==='object'&&'error' in data)return r.fulfill({headers,status:409,json:{message:data.error,code:'P0001'}});
  return r.fulfill({headers,json:data});
 });
 if(!native){const html=await calendarHarness();await page.route(`**/dashboard/${b.id}/calendar`,r=>r.fulfill({contentType:'text/html',body:html}));}
 await mkdir(path,{recursive:true});await page.goto(native?`/workspace/${b.id}/calendar`:`/dashboard/${b.id}/calendar`);
 return {queries,commands,rows,profile,errors,setConflict:(value:boolean)=>{conflict=value;}};
}
test('business timeline filters, paginates overlaps, navigates and renders responsive themes',async({page},info)=>{
 const native=info.project.name==='mobile-preview',state=await fixture(page,native),timeline=native?page.getByTestId('business-timeline'):page.locator('.business-timeline');
 await expect(timeline.getByRole('button',{name:/Alex.*Maria/})).toBeVisible();await expect(timeline.getByRole('button',{name:/Anna.*Eleni/})).toBeVisible();
 if(native)await expect(timeline.getByTestId('timeline-events')).toHaveCSS('opacity','1');
 await timeline.screenshot({path:`${path}/${native?'native-browser':'web'}-en-light-fixture.png`,animations:'disabled'});
 await timeline.getByRole('button',{name:'Maria',exact:true}).click();await expect(timeline.getByRole('button',{name:/Anna.*Eleni/})).toHaveCount(0);expect(state.queries.at(-1)).toMatchObject({staffId:o.staffId});
 await timeline.getByRole('button',{name:'All employees',exact:true}).click();await expect(timeline.getByRole('button',{name:/Anna.*Eleni/})).toBeVisible();
 await timeline.getByRole('button',{name:'Next week'}).click();await expect(timeline.getByText('Nothing scheduled for this day.')).toBeVisible();await timeline.getByRole('button',{name:'Today',exact:true}).click();
 await timeline.getByRole('button',{name:/Alex.*Maria/}).click();await expect(page.getByText(firstReference(),{exact:true})).toBeVisible();if(native)await page.goBack();else await page.getByRole('button',{name:'Close',exact:true}).click();
 if(!native){await page.getByRole('button',{name:'Language',exact:true}).click();await page.getByRole('button',{name:/Σκοτεινή/}).click();}else{state.profile.locale='el';state.profile.preferences.appearance='dark';await page.reload();await expect(page.locator('html')).toHaveCSS('color-scheme','dark');await expect(timeline.getByTestId('timeline-events')).toHaveCSS('opacity','1');}
 await page.setViewportSize({width:320,height:900});await timeline.screenshot({path:`${path}/${native?'native-browser-el-dark':'web-el-dark'}-320-fixture.png`,animations:'disabled'});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
 expect(state.commands).toEqual([]);expect(state.errors).toEqual([]);
});
function firstReference(){return fixtureConfirmation.reference;}
test('manual creation uses the selected employee and exact real-offer instant, refreshes and survives reload',async({page},info)=>{
 const native=info.project.name==='mobile-preview',state=await fixture(page,native),timeline=native?page.getByTestId('business-timeline'):page.locator('.business-timeline');
 await timeline.getByRole('button',{name:'Maria',exact:true}).click();await timeline.getByRole('button',{name:`New booking ${date} 13:00 GMT+2`,exact:true}).click();
 const form=native?page.locator('body'):page.getByRole('region',{name:'New booking',exact:true});
 if(native)await expect(page.getByRole('textbox',{name:'Date (YYYY-MM-DD)',exact:true})).toHaveValue(date);else await expect(form.locator('input[type=date]')).toHaveValue(date);
 await page.getByRole('textbox',{name:'Customer name',exact:true}).fill('Fictional new caller');await page.getByRole('textbox',{name:native?'Customer phone':'Phone',exact:true}).fill('+35722000009');
 if(native){await expect(page.getByRole('radio',{name:'Confirm',exact:true})).toBeVisible();await page.getByRole('radio',{name:'Confirm',exact:true}).click();await page.getByRole('button',{name:'Confirm',exact:true}).click();}
 else {await form.getByRole('checkbox').check();await form.getByRole('button',{name:'Explicitly confirm',exact:true}).click();}
 await expect.poll(()=>state.rows.length).toBe(3);expect(state.commands).toHaveLength(1);expect(state.commands[0]).toMatchObject({operation:'manual',payload:{staffId:o.staffId,startsAt:`${date}T11:00:00Z`,contactName:'Fictional new caller'}});
 await expect(page.getByText('Booking confirmation',{exact:true})).toBeVisible();await expect(page.getByText('Pay cash at the business',{exact:true})).toBeVisible();await expect(page.getByRole('link',{name:'Back to Home',exact:true})).toHaveCount(0);
 await page.evaluate(()=>window.dispatchEvent(new Event('focus')));expect(state.commands).toHaveLength(1);
 if(native){await expect(timeline.getByRole('button',{name:/Fictional new caller/})).toBeVisible();await page.getByRole('button',{name:'Close',exact:true}).click();}
 await expect(timeline.getByRole('button',{name:/Fictional new caller/})).toBeVisible();await page.reload();await expect(timeline.getByRole('button',{name:/Fictional new caller/})).toBeVisible();
 if(native)await expect(timeline.getByTestId('timeline-events')).toHaveCSS('opacity','1');await timeline.screenshot({path:`${path}/${native?'native-browser':'web'}-saved-fixture.png`,animations:'disabled'});expect(state.errors).toEqual([]);
});
test('staff scope omits manual creation controls',async({page},info)=>{
 const native=info.project.name==='mobile-preview';const state=await fixture(page,native,'staff'),timeline=native?page.getByTestId('business-timeline'):page.locator('.business-timeline');
 await expect(timeline.getByRole('button',{name:/Alex.*Maria/})).toBeVisible();await expect(timeline.getByRole('button',{name:'New manual booking',exact:true})).toHaveCount(0);await expect(timeline.getByRole('button',{name:/Anna.*Eleni/})).toHaveCount(0);expect(state.commands).toEqual([]);expect(state.errors).toEqual([]);
});
test('a concurrent reservation conflict retains recovery and cannot show a saved booking',async({page},info)=>{
 const native=info.project.name==='mobile-preview',state=await fixture(page,native),timeline=native?page.getByTestId('business-timeline'):page.locator('.business-timeline');state.setConflict(true);
 await timeline.getByRole('button',{name:'Maria',exact:true}).click();await timeline.getByRole('button',{name:`New booking ${date} 13:00 GMT+2`,exact:true}).click();
 await page.getByRole('textbox',{name:'Customer name',exact:true}).fill('Conflict fixture');await page.getByRole('textbox',{name:native?'Customer phone':'Phone',exact:true}).fill('+35722000009');
 if(native){await page.getByRole('radio',{name:'Confirm',exact:true}).click();await page.getByRole('button',{name:'Confirm',exact:true}).click();await expect(page.getByText('That appointment is no longer available. Choose another current time.',{exact:true})).toBeVisible();}
 else {const form=page.getByRole('region',{name:'New booking',exact:true});await form.getByRole('checkbox').check();await form.getByRole('button',{name:'Explicitly confirm',exact:true}).click();await expect(page.getByText('Reservation conflict or changed appointment. Refresh and review the current state.',{exact:true})).toBeVisible();}
 expect(state.rows).toHaveLength(2);expect(state.commands).toHaveLength(1);await expect(timeline.getByRole('button',{name:/Conflict fixture/})).toHaveCount(0);
 await page.reload();await expect(timeline.getByRole('button',{name:/Alex.*Maria/})).toBeVisible();await expect(timeline.getByRole('button',{name:/Conflict fixture/})).toHaveCount(0);expect(state.rows).toHaveLength(2);expect(state.errors).toEqual([]);
});
