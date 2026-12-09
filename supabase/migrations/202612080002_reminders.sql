create function public.deliver_workspace_reminders(at_time timestamptz default now()) returns integer
language plpgsql security invoker set search_path = '' as $$
declare delivered integer;
begin
  with preferences as (
    select e.user_id, e.payload->'data' as settings,
      at_time at time zone coalesce(t.name,'UTC') as wall_time
    from public.workspace_entries e
    left join pg_catalog.pg_timezone_names t on t.name=e.payload->'data'->>'timezone'
    where kind='settings' and e.payload->'data'->>'reminder'='true'
  ), awake as (
    select user_id, wall_time::date as day, extract(hour from wall_time)::integer as hour,
      case when settings->>'quietStart' ~ '^([01]?[0-9]|2[0-3])$' then (settings->>'quietStart')::integer else 22 end as quiet_start,
      case when settings->>'quietEnd' ~ '^([01]?[0-9]|2[0-3])$' then (settings->>'quietEnd')::integer else 7 end as quiet_end
    from preferences
  ), eligible as (
    select * from awake where case when quiet_start<quiet_end then hour<quiet_start or hour>=quiet_end
      when quiet_start>quiet_end then hour<quiet_start and hour>=quiet_end else true end
  ), candidates as (
    select a.user_id,a.day,e.id::text as source,'Upcoming '||e.kind||': '||e.title as title,
      'Scheduled '||e.entry_date::text as detail,e.entry_date as related_day
    from eligible a join public.workspace_entries e on e.user_id=a.user_id
    where e.kind in ('task','goal') and e.status='active' and e.entry_date between a.day and a.day+1
    union all
    select a.user_id,a.day, m.value->>'id','Milestone: '||coalesce(m.value->>'title','Upcoming milestone'),
      e.title,a.day
    from eligible a join public.workspace_entries e on e.user_id=a.user_id
    cross join lateral jsonb_array_elements(case when jsonb_typeof(e.payload->'data'->'milestones')='array'
      then e.payload->'data'->'milestones' else '[]'::jsonb end) m
    where e.kind='roadmap' and e.status='active' and m.value->>'completedAt' is null and m.value->>'id' is not null
      and m.value->>'date' in (a.day::text,(a.day+1)::text)
    union all
    select a.user_id,a.day,e.id::text,'Habit: '||e.title,'Mark your habit when you finish it.',a.day
    from eligible a join public.workspace_entries e on e.user_id=a.user_id
    where e.kind='habit' and e.status='active' and a.hour>=9
      and coalesce(e.payload->'data'->'frequency','[0,1,2,3,4,5,6]'::jsonb) @> jsonb_build_array(extract(dow from a.day)::integer)
      and not coalesce(e.payload->'data'->'logs','[]'::jsonb) ? a.day::text
    union all
    select a.user_id,a.day,'reflection','Take a moment to reflect','Write about how today went.',a.day
    from eligible a where a.hour>=18 and not exists (
      select 1 from public.workspace_entries e where e.user_id=a.user_id and e.kind='reflection' and e.entry_date=a.day and e.status='active'
    )
    union all
    select a.user_id,a.day,'weekly','Your weekly review','Open the calendar to review this week’s work.',a.day
    from eligible a where extract(dow from a.day)=0 and a.hour>=16
  ), prepared as (
    select distinct on (notification_id) notification_id,user_id,related_day,left(title,200) as title,left(detail,4000) as detail
    from (select md5(user_id::text||':'||day::text||':'||source)::uuid as notification_id,* from candidates) c
    order by notification_id
  )
  insert into public.workspace_entries(id,user_id,kind,title,entry_date,status,payload)
  select notification_id,user_id,'notification',title,related_day,'active',
    jsonb_build_object('id',notification_id,'kind','notification','title',title,'date',related_day,'description',detail,
      'status','active','createdAt',to_char(at_time at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
      'updatedAt',to_char(at_time at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),'data','{}'::jsonb)
  from prepared on conflict(id) do nothing;
  get diagnostics delivered = row_count;
  return delivered;
end $$;
grant select,insert,update,delete on public.workspace_entries to service_role;
revoke all on function public.deliver_workspace_reminders(timestamptz) from public;
grant execute on function public.deliver_workspace_reminders(timestamptz) to service_role;