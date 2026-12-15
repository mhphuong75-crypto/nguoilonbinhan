-- Small private draft poster previews. No public asset URLs or new credentials.
create table public.marketing_designs(
 id uuid primary key default gen_random_uuid(),
 brief_id uuid not null references public.marketing_briefs(id),
 source_revision integer not null check(source_revision>0),
 label text not null, mime_type text not null check(mime_type in ('image/png','image/jpeg','image/webp')),
 part_count integer not null check(part_count between 1 and 200),
 ready boolean not null default false, created_at timestamptz not null default now()
);
create index marketing_designs_brief_id on public.marketing_designs(brief_id);
create table public.marketing_design_chunks(
 design_id uuid not null references public.marketing_designs(id) on delete cascade,
 part integer not null check(part>=0), payload text not null check(length(payload) between 1 and 65536 and payload ~ '^[A-Za-z0-9+/=]+$'),
 primary key(design_id,part)
);
alter table public.marketing_designs enable row level security;
alter table public.marketing_design_chunks enable row level security;
revoke all on public.marketing_designs,public.marketing_design_chunks from anon,authenticated;
grant select on public.marketing_designs,public.marketing_design_chunks to authenticated;
grant all on public.marketing_designs,public.marketing_design_chunks to service_role;
create policy marketing_designs_read on public.marketing_designs for select to authenticated using(
 ready and auth.uid() is not null and exists(select 1 from public.marketing_briefs b where b.id=brief_id and (b.created_by=auth.uid() or public.cd_vai_tro() in ('duyet','xem')))
);
create policy marketing_design_chunks_read on public.marketing_design_chunks for select to authenticated using(
 auth.uid() is not null and exists(select 1 from public.marketing_designs d where d.id=design_id)
);
