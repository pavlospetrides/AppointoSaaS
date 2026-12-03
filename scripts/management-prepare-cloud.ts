/** Actual waiting prepare + lost response + reload + settlement race. */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import pg from 'pg';
import {expect} from '@playwright/test';
import type {Page} from '@playwright/test';
import type {CalendarAcceptanceContext} from './business-calendar-cloud.ts';
import {developmentCredentials,validateDatabaseUrl} from './db-cloud.ts';
export async function testManagementPreparationRace(c:CalendarAcceptanceContext,page:Page){
 const {db,business,owner,check}=c,config=developmentCredentials();assert.equal(config.SUPABASE_DEV_URL,'https://pdraombytacqqseueuvf.supabase.co');
 const holder=new pg.Client({connectionString:validateDatabaseUrl(config.SUPABASE_DEV_DATABASE_URL!,'pdraombytacqqseueuvf'),ssl:{rejectUnauthorized:true,ca:readFileSync('supabase/certs/supabase-root-2021.crt','utf8')},statement_timeout:60000});await holder.connect();
 let inflight:Promise<number>|null=null,identity='';
 const date=new Date(Date.now()+25*86400000).toISOString().slice(0,10),key=`rantelio.management.v1.${owner.id}`;
 try{
  await page.goto(`http://localhost:3000/dashboard/${business}/calendar`);await expect(page.getByText('No pending management request.',{exact:true})).toBeVisible();await page.getByRole('button',{name:'New booking',exact:true}).click();const form=page.getByRole('region',{name:'New booking',exact:true});await form.getByLabel('Date',{exact:true}).fill(date);await form.getByRole('button',{name:'Search actual availability',exact:true}).click();await form.locator('.slot-button').first().click();await form.getByLabel('Customer name',{exact:true}).fill('Fictional preparation caller');await form.getByLabel('Phone',{exact:true}).fill('+35722000009');await form.getByRole('checkbox',{name:'Explicitly confirm',exact:true}).check();
  const pid=(await holder.query('select pg_backend_pid() pid')).rows[0].pid;
  await holder.query('begin');await holder.query('select id from public.businesses where id=$1 for update',[business]);
  await page.route('**/api/business-calendar',async route=>{const body=route.request().postDataJSON();if(body.operation==='prepare'&&!identity){identity=body.input.intentId;inflight=route.fetch({timeout:60000}).then(response=>response.status()).catch(()=>0);await route.abort('failed');}else await route.continue();});
  await form.getByRole('button',{name:'Explicitly confirm',exact:true}).click();
  await expect.poll(async()=>Boolean((await db.query('select exists(select 1 from pg_stat_activity where $1=any(pg_blocking_pids(pid))) waiting',[pid])).rows[0].waiting)).toBe(true);
  check(Boolean(identity),'Real preparation waits before actor admission after browser response loss');
  const marker=await page.evaluate(key=>localStorage.getItem(key),key);assert.ok(marker);check(!marker.includes('Fictional preparation caller')&&!marker.includes('+35722000009')&&Object.keys(JSON.parse(marker)).sort().join(',')==='actorId,businessId,id,token,version','Durable pre-dispatch marker contains identity and scope only');
  await page.reload();await expect(page.getByRole('button',{name:'New booking',exact:true})).toBeDisabled();await expect(page.getByText('Outcome unresolved. Inspect, retry the same request, or explicitly stop older requests.',{exact:true})).toBeVisible();check(true,'Reload does not treat an absent waiting preparation as failed');
  page.once('dialog',dialog=>dialog.accept());await page.getByRole('button',{name:'Stop older requests and reconcile',exact:true}).click();await expect(page.getByText('This uncommitted request has been retired.',{exact:true})).toBeVisible();await page.getByRole('button',{name:'Acknowledge outcome and clear saved request',exact:true}).click();await expect(page.getByText('No pending management request.',{exact:true})).toBeVisible();
  await holder.query('commit');check(await inflight===409,'Retired waiting preparation cannot save after explicit settlement and clear');
  check(Number((await db.query('select count(*) from private.management_intents where id=$1',[identity])).rows[0].count)===0,'Delayed preparation leaves no orphan server payload or persistent booking effect');
  check(await page.evaluate(key=>localStorage.getItem(key),key)===null,'Explicit resolution clears only the reviewed opaque marker');
  await page.evaluate(key=>localStorage.setItem(key,'{corrupt-management-marker'),key);await page.reload();await expect(page.getByText('Saved recovery metadata is damaged. Inspect and stop older account requests before explicitly clearing it.',{exact:true})).toBeVisible();await expect(page.getByRole('button',{name:'New booking',exact:true})).toBeDisabled();page.once('dialog',dialog=>dialog.accept());await page.getByRole('button',{name:'Stop older requests and reconcile',exact:true}).click();await page.getByRole('button',{name:'Acknowledge outcome and clear saved request',exact:true}).click();await expect(page.getByText('No pending management request.',{exact:true})).toBeVisible();check(await page.evaluate(key=>localStorage.getItem(key),key)===null,'Corrupted management metadata requires explicit authenticated settlement and exact clear');
 }finally{await holder.query('rollback');await holder.end();if(inflight)await inflight;await page.unroute('**/api/business-calendar');}
}
