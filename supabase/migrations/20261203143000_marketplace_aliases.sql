begin;
do $migration$
declare definition text;
begin
 definition=pg_get_functiondef('private.marketplace_normalize(text)'::regprocedure);
 definition=replace(definition,'then ''barber''','then ''hair''');
 definition=replace(definition,'else token end;', $aliases$
 when token in ('fitness','askhsh','askisi','askish','gym','gymnasthrio','gymnastirio','gimnastirio') then 'fitness'
 when token in ('learning','ma8hmata','mathimata','mathima','ma8hma') then 'learning'
 when token in ('pets','pet','katoikidia','katoikidio') then 'pets'
 when token in ('agglika','agglika','english') then 'english'
 when token in ('leukosia','lefkwsia') then 'nicosia'
 else token end;$aliases$);
 execute definition;
end;$migration$;
commit;
