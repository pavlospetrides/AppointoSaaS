import {readFileSync} from 'node:fs';
import {it,expect} from 'vitest';
const migration=readFileSync(new URL('../../../supabase/migrations/20261213080000_public_availability_days.sql',import.meta.url),'utf8');
it('guards the installed elapsed-minute horizon and keeps summary preclassification identical across DST',()=>{
 expect(migration).toContain("or strpos(definition,'server_now+make_interval(mins=>i.horizon_days*1440)')=0");
 expect(migration).toContain("server_now+make_interval(mins=>(p->>'horizonDays')::integer*1440)");
 expect(migration).not.toContain('make_interval(days=>');
});
it('retains the single canonical candidate CTE and existing public seven-day projection',()=>{
 expect(migration).toContain('from candidates c where day_summary');
 expect(migration).toContain('last_day-first_day>(case when day_summary then 30 else 6 end)');
 expect(migration).toContain('private.search_scoped_booking_availability(filters,server_now,snapshot,management_business,discovery,false)');
 expect(migration).toContain("private.booking_schedule_interval(tenant,place,provider,occupied,openings,working)");
 expect(migration).toContain("perform private.consume_abuse('availability'");
});
