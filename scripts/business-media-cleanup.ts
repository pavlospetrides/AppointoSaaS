import { createClient } from '@supabase/supabase-js';
import { developmentCredentials,validateDatabaseUrl,assertSyntheticDatabase } from './db-cloud.ts';
import type { Database } from '../packages/contracts/src/database.types.ts';
import { readFileSync } from 'node:fs';
import pg from 'pg';
import console from 'node:console';
import process from 'node:process';

async function cleanup(){
  const ref='pdraombytacqqseueuvf';
  const env=developmentCredentials();
  if(env.SUPABASE_DEV_URL!==`https://${ref}.supabase.co`||!env.SUPABASE_DEV_SECRET_KEY||!env.SUPABASE_DEV_DATABASE_URL)throw Error('Pinned development credentials required');
  const db=new pg.Client({connectionString:validateDatabaseUrl(env.SUPABASE_DEV_DATABASE_URL,ref),ssl:{rejectUnauthorized:true,ca:readFileSync('supabase/certs/supabase-root-2021.crt','utf8')},statement_timeout:20000,connectionTimeoutMillis:15000});
  await db.connect();
  try{
    await assertSyntheticDatabase(db);
    const client=createClient<Database>(env.SUPABASE_DEV_URL,env.SUPABASE_DEV_SECRET_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
    const queued=await client.rpc('list_media_cleanup',{page_limit:100});
    if(queued.error||!Array.isArray(queued.data))throw Error('Cannot read the media cleanup queue');
    let removed=0;
    for(const object_path of queued.data){
      if(typeof object_path!=='string'||!/^[a-f0-9-]{36}\/[a-f0-9-]{36}\.(jpg|png|webp)$/.test(object_path))throw Error('Unexpected queued cleanup path');
      if((await client.storage.from('business-media').remove([object_path])).error)throw Error('Storage cleanup failed');
      if((await client.rpc('acknowledge_media_cleanup',{object_path})).error)throw Error('Cannot acknowledge media cleanup');
      removed++;
    }
    console.log(`Processed ${removed} queued development media paths.`);
  }finally{await db.end();}
}
cleanup().catch(()=>{console.error('Guarded development media cleanup failed.');process.exitCode=1;});
