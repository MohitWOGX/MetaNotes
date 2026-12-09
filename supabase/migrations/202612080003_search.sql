alter table public.workspace_entries
  add column search_document tsvector generated always as (
    setweight(to_tsvector('simple'::regconfig, coalesce(title,'')),'A') ||
    setweight(to_tsvector('simple'::regconfig, coalesce(payload->>'description','')),'B') ||
    setweight(to_tsvector('simple'::regconfig, coalesce(payload->>'tags','')),'B') ||
    setweight(to_tsvector('simple'::regconfig, coalesce(payload->'data'->>'milestones','')),'C') ||
    setweight(to_tsvector('simple'::regconfig, coalesce(payload->'data'->>'messages','')),'D')
  ) stored;
create index entries_search on public.workspace_entries using gin(search_document);