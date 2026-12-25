-- Legacy Studio: reference library, style presets and saved projects.
-- Team members (admin, agent, intern) can read and write everything here.

create table if not exists public.studio_refs (
  id uuid primary key default gen_random_uuid(),
  post_type text not null default 'general',
  title text,
  kind text not null default 'image' check (kind in ('image','video','link','note')),
  file_path text,
  url text,
  notes text,
  tags text[] not null default '{}',
  palette jsonb,
  ai_notes text,
  created_by uuid default auth.uid() references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.studio_presets (
  id uuid primary key default gen_random_uuid(),
  post_type text not null,
  name text not null,
  kind text not null check (kind in ('graphic','carousel','short','long')),
  template_id text,
  style jsonb not null default '{}',
  notes text,
  sort int not null default 100,
  created_by uuid default auth.uid() references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now()
);

create table if not exists public.studio_projects (
  id uuid primary key default gen_random_uuid(),
  title text not null default 'Untitled',
  kind text not null check (kind in ('graphic','carousel','short','long')),
  athlete_id uuid references public.athletes(id) on delete set null,
  preset_id uuid references public.studio_presets(id) on delete set null,
  data jsonb not null default '{}',
  thumb_path text,
  status text not null default 'draft' check (status in ('draft','done')),
  created_by uuid default auth.uid() references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists studio_projects_updated on public.studio_projects(updated_at desc);
create index if not exists studio_refs_type on public.studio_refs(post_type);

drop trigger if exists studio_projects_touch on public.studio_projects;
create trigger studio_projects_touch before update on public.studio_projects for each row execute function public.touch_updated_at();
drop trigger if exists studio_presets_touch on public.studio_presets;
create trigger studio_presets_touch before update on public.studio_presets for each row execute function public.touch_updated_at();

alter table public.studio_refs enable row level security;
alter table public.studio_presets enable row level security;
alter table public.studio_projects enable row level security;

do $$ declare t text; begin
  foreach t in array array['studio_refs','studio_presets','studio_projects'] loop
    execute format('drop policy if exists "team reads %1$s" on public.%1$s', t);
    execute format('drop policy if exists "team adds %1$s" on public.%1$s', t);
    execute format('drop policy if exists "team edits %1$s" on public.%1$s', t);
    execute format('drop policy if exists "team deletes %1$s" on public.%1$s', t);
    execute format('create policy "team reads %1$s" on public.%1$s for select using (public.is_team_member())', t);
    execute format('create policy "team adds %1$s" on public.%1$s for insert with check (public.is_team_member())', t);
    execute format('create policy "team edits %1$s" on public.%1$s for update using (public.is_team_member()) with check (public.is_team_member())', t);
    execute format('create policy "team deletes %1$s" on public.%1$s for delete using (public.is_team_member())', t);
  end loop;
end $$;

-- Private bucket for references, thumbnails and saved clips (50 MB a file, the free plan limit).
insert into storage.buckets (id, name, public, file_size_limit)
values ('studio', 'studio', false, 52428800)
on conflict (id) do update set file_size_limit = excluded.file_size_limit;

drop policy if exists "team reads studio" on storage.objects;
drop policy if exists "team uploads studio" on storage.objects;
drop policy if exists "team updates studio" on storage.objects;
drop policy if exists "team deletes studio" on storage.objects;
create policy "team reads studio" on storage.objects for select using (bucket_id = 'studio' and public.is_team_member());
create policy "team uploads studio" on storage.objects for insert with check (bucket_id = 'studio' and public.is_team_member());
create policy "team updates studio" on storage.objects for update using (bucket_id = 'studio' and public.is_team_member());
create policy "team deletes studio" on storage.objects for delete using (bucket_id = 'studio' and public.is_team_member());

-- Starter presets, one per kind of post. The team edits these in the Studio.
insert into public.studio_presets (post_type, name, kind, template_id, style, notes, sort, created_by)
select * from (values
 ('commit','Commitment','graphic','commit','{"accent":"#c8ff3d","font":"barlow","motion":"full","size":"4x5"}'::jsonb,'Full photo, huge name, school underneath. Lime only on the kicker.',10,null::uuid),
 ('portal','Portal entry','graphic','portal','{"accent":"#c8ff3d","font":"anton","motion":"full","size":"4x5"}','Black slab on the left, stats and eligibility. Contact line at the bottom.',20,null),
 ('offer','Offer received','graphic','offer','{"accent":"#c8ff3d","font":"barlow","motion":"subtle","size":"4x5"}','School name is the hero. Offer count in mono.',30,null),
 ('stats','Game recap stats','graphic','stats','{"accent":"#c8ff3d","font":"anton","motion":"full","size":"4x5"}','Three to four big numbers, opponent and final score.',40,null),
 ('gameday','Gameday','graphic','gameday','{"accent":"#c8ff3d","font":"anton","motion":"full","size":"4x5"}','Matchup, kickoff time and place.',50,null),
 ('quote','Quote card','graphic','quote','{"accent":"#c8ff3d","font":"serif","motion":"subtle","size":"4x5"}','Serif italic quote, photo on the right.',60,null),
 ('deal','NIL deal','graphic','deal','{"accent":"#c8ff3d","font":"barlow","motion":"full","size":"4x5"}','Athlete x brand lockup.',70,null),
 ('news','Breaking news','graphic','news','{"accent":"#c8ff3d","font":"barlow","motion":"subtle","size":"4x5"}','Photo on top, white headline bar like a news account.',80,null),
 ('portal','Portal profile carousel','carousel','portal','{"accent":"#c8ff3d","font":"anton","motion":"none","size":"4x5","slides":["portal","stats","quote","contact"]}','Cover, numbers, a quote, then who to contact.',90,null),
 ('stats','Season recap carousel','carousel','stats','{"accent":"#c8ff3d","font":"anton","motion":"none","size":"4x5","slides":["news","stats","list","contact"]}','Cover, season numbers, best games, contact.',100,null),
 ('highlight','Highlight reel','short','title','{"accent":"#c8ff3d","font":"anton","motion":"full","size":"9x16","captions":"none","intro":"commit","cut":"fast"}','Hard cuts, big intro card, no captions unless someone talks.',110,null),
 ('interview','Interview clip','short','title','{"accent":"#c8ff3d","font":"barlow","motion":"none","size":"9x16","captions":"clean","lower":true}','Clean captions only, name lower third, no motion graphics.',120,null),
 ('hype','Hype edit','short','title','{"accent":"#c8ff3d","font":"anton","motion":"full","size":"9x16","captions":"pop","intro":"stats"}','Word-by-word pop captions, motion stat cards between clips.',130,null),
 ('recap','Long form recap','long','title','{"accent":"#c8ff3d","font":"barlow","motion":"subtle","size":"16x9","captions":"clean","chapters":true}','16:9, chapter title cards, clean captions.',140,null)
) v(post_type,name,kind,template_id,style,notes,sort,created_by)
where not exists (select 1 from public.studio_presets);
