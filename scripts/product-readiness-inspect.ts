/** Read-only catalog audit of the explicitly pinned development project. */
import {mkdirSync,writeFileSync} from 'node:fs';
import {hostedDb,onboardingProject} from './onboarding-hosted-support.ts';
const db=hostedDb();
try{
 await db.connect();await db.query('begin read only');
 const functions=(await db.query(`select n.nspname schema,p.proname name,pg_get_function_identity_arguments(p.oid) args,pg_get_functiondef(p.oid) definition,p.proacl::text acl from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in ('public','private') and p.prokind='f' order by 1,2,3`)).rows;
 const policies=(await db.query(`select * from pg_policies where schemaname in ('public','private','storage') order by schemaname,tablename,policyname`)).rows;
 const tables=(await db.query(`select n.nspname schema,c.relname name,c.relrowsecurity rls,c.relforcerowsecurity force_rls from pg_class c join pg_namespace n on n.oid=c.relnamespace where c.relkind='r' and n.nspname in ('public','private') order by 1,2`)).rows;
 const columns=(await db.query(`select table_schema,table_name,column_name,data_type,column_default from information_schema.columns where table_schema in ('public','private') order by 1,2,ordinal_position`)).rows;
 const history=(await db.query('select version,name from supabase_migrations.schema_migrations order by version')).rows;
 const constraints=(await db.query(`select n.nspname schema,c.relname table_name,pg_get_constraintdef(k.oid) definition from pg_constraint k join pg_class c on c.oid=k.conrelid join pg_namespace n on n.oid=c.relnamespace where n.nspname in ('public','private') order by 1,2`)).rows;
 await db.query('rollback');mkdirSync('.tools',{recursive:true});writeFileSync('.tools/product-schema.json',JSON.stringify({project:onboardingProject,functions,policies,tables,columns,history,constraints},null,2));
 process.stdout.write(JSON.stringify({project:onboardingProject,functions:functions.length,tables:tables.length,publicTablesWithoutRls:tables.filter(t=>t.schema==='public'&&!t.rls).length,policies:policies.length,migrations:history.length,lastMigration:history.at(-1),catalog:'.tools/product-schema.json'})+'\n');
}finally{await db.end();}
