create table public.workspace_entries (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind text not null check (kind in ('task','activity','note','reflection','goal','roadmap','habit','focus','folder','chat','category','notification','settings')),
  title text not null check (length(trim(title)) between 1 and 200),
  entry_date date,
  status text not null check (status in ('active','done','archived','trash','paused')),
  payload jsonb not null check (jsonb_typeof(payload) = 'object' and octet_length(payload::text) <= 1000000),
  updated_at timestamptz not null default now(),
  rev integer not null default 1 check (rev > 0),
  source_id uuid,
  goal_id uuid,
  roadmap_id uuid,
  folder_id uuid,
  unique(user_id,id),
  foreign key (user_id,goal_id) references public.workspace_entries(user_id,id) on delete set null (goal_id),
  foreign key (user_id,roadmap_id) references public.workspace_entries(user_id,id) on delete set null (roadmap_id),
  foreign key (user_id,folder_id) references public.workspace_entries(user_id,id) on delete set null (folder_id)
);
create index entries_owner_kind_date on public.workspace_entries(user_id, kind, entry_date desc);
create index entries_owner_updated on public.workspace_entries(user_id,updated_at desc,id);
create unique index one_reflection_per_day on public.workspace_entries(user_id,entry_date) where kind='reflection' and status <> 'trash';
create unique index one_settings_record on public.workspace_entries(user_id) where kind='settings';
create unique index one_activity_per_source on public.workspace_entries(user_id, source_id) where kind='activity' and status <> 'trash' and source_id is not null;

alter table public.workspace_entries enable row level security;
create policy own_entries on public.workspace_entries for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on public.workspace_entries from anon;
grant select,insert,update,delete on public.workspace_entries to authenticated;

create function public.save_entry(doc jsonb) returns public.workspace_entries
language plpgsql security invoker set search_path = '' as $$
declare saved public.workspace_entries;
declare incoming_rev integer := (doc->>'rev')::integer;
begin
  if auth.uid() is null then raise exception 'Sign in required' using errcode='42501'; end if;
  if incoming_rev = 0 then
    insert into public.workspace_entries(id,kind,title,entry_date,status,payload,source_id,goal_id,roadmap_id,folder_id)
    values ((doc->>'id')::uuid,doc->>'kind',doc->>'title',(doc->>'date')::date,doc->>'status',doc,(doc->>'sourceId')::uuid,
      (doc->>'goalId')::uuid,(doc->>'roadmapId')::uuid,(doc->>'folderId')::uuid)
    on conflict (id) do nothing returning * into saved;
  else
    update public.workspace_entries set title=doc->>'title',entry_date=(doc->>'date')::date,status=doc->>'status',
      payload=doc,source_id=(doc->>'sourceId')::uuid,goal_id=(doc->>'goalId')::uuid,roadmap_id=(doc->>'roadmapId')::uuid,
      folder_id=(doc->>'folderId')::uuid,updated_at=now(),rev=rev+1
    where id=(doc->>'id')::uuid and user_id=auth.uid() and kind=doc->>'kind' and rev=incoming_rev returning * into saved;
  end if;
  if saved.id is null then raise exception 'Record changed since it was loaded' using errcode='40001'; end if;
  return saved;
end $$;
revoke all on function public.save_entry(jsonb) from public;
grant execute on function public.save_entry(jsonb) to authenticated;

create table public.ai_daily_usage (
  user_id uuid references auth.users(id) on delete cascade,
  day date not null default current_date,
  requests integer not null default 0,
  input_tokens bigint not null default 0,
  output_tokens bigint not null default 0,
  primary key(user_id,day)
);
alter table public.ai_daily_usage enable row level security;
create policy own_usage_read on public.ai_daily_usage for select to authenticated using (user_id = (select auth.uid()));
grant select on public.ai_daily_usage to authenticated;

create function public.reserve_ai_request(owner uuid, max_calls integer) returns boolean
language plpgsql security invoker set search_path = '' as $$
declare reserved integer;
begin
  insert into public.ai_daily_usage(user_id,requests) values (owner,1)
  on conflict(user_id,day) do update set requests=public.ai_daily_usage.requests+1 where public.ai_daily_usage.requests<max_calls
  returning requests into reserved;
  return reserved is not null;
end $$;
create function public.add_ai_usage(owner uuid, usage_day date, tokens_in integer, tokens_out integer) returns void
language sql security invoker set search_path = '' as $$
  update public.ai_daily_usage set input_tokens=input_tokens+greatest(tokens_in,0),output_tokens=output_tokens+greatest(tokens_out,0)
  where user_id=owner and day=usage_day;
$$;
revoke all on function public.reserve_ai_request(uuid,integer), public.add_ai_usage(uuid,date,integer,integer) from public;
grant execute on function public.reserve_ai_request(uuid,integer), public.add_ai_usage(uuid,date,integer,integer) to service_role;
grant all on public.ai_daily_usage to service_role;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('attachments','attachments',false,10485760,array['image/png','image/jpeg','image/webp','application/pdf','text/plain'])
on conflict(id) do nothing;
create policy own_attachment_read on storage.objects for select to authenticated
using (bucket_id='attachments' and (storage.foldername(name))[1]=(select auth.uid())::text);
create policy own_attachment_write on storage.objects for insert to authenticated
with check (bucket_id='attachments' and (storage.foldername(name))[1]=(select auth.uid())::text);
create policy own_attachment_delete on storage.objects for delete to authenticated
using (bucket_id='attachments' and (storage.foldername(name))[1]=(select auth.uid())::text);