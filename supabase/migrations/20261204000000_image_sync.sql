-- Image sync: run history, per-image results, and an atomic gallery URL swap.
-- Safe to run more than once. Run in the Supabase SQL editor.
begin;

create table if not exists public.image_sync_runs (
  id uuid primary key default gen_random_uuid(),
  trigger text not null default 'manual',
  dry_run boolean not null default false,
  status text not null default 'running'
    check (status in ('running', 'completed', 'completed_with_errors', 'failed')),
  fonts_processed integer not null default 0,
  uploaded_count integer not null default 0,
  reused_count integer not null default 0,
  failed_count integer not null default 0,
  skipped_count integer not null default 0,
  planned_count integer not null default 0,
  error_message text,
  github_run_url text,
  started_at timestamptz not null default now(),
  finished_at timestamptz
);

create table if not exists public.image_sync_items (
  id uuid primary key default gen_random_uuid(),
  run_id uuid not null references public.image_sync_runs(id) on delete cascade,
  -- no foreign key: the history must survive a font being deleted
  font_id uuid not null,
  font_name text,
  font_slug text,
  source_url text not null,
  new_url text,
  status text not null check (status in ('uploaded', 'reused', 'failed', 'skipped', 'planned')),
  reason text,
  bytes bigint,
  created_at timestamptz not null default now()
);

create index if not exists image_sync_items_run_idx on public.image_sync_items (run_id);
create index if not exists image_sync_items_font_url_idx on public.image_sync_items (font_id, md5(source_url));

alter table public.image_sync_runs enable row level security;
alter table public.image_sync_items enable row level security;

drop policy if exists "Admins read image sync runs" on public.image_sync_runs;
create policy "Admins read image sync runs" on public.image_sync_runs for select to authenticated
  using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin'));

drop policy if exists "Admins read image sync items" on public.image_sync_items;
create policy "Admins read image sync items" on public.image_sync_items for select to authenticated
  using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin'));

revoke all on public.image_sync_runs, public.image_sync_items from anon, authenticated;
grant select on public.image_sync_runs, public.image_sync_items to authenticated;
grant all on public.image_sync_runs, public.image_sync_items to service_role;

-- "resolution" is computed live, so it also reflects manual fixes in the gallery editor.
create or replace view public.image_sync_items_view with (security_invoker = true) as
select i.*,
  case
    when i.status not in ('failed', 'skipped') then null
    when f.id is null then 'font_deleted'
    when i.source_url = any (coalesce(f.gallery_images, '{}'))
      or i.source_url = f.preview_image_url then 'unresolved'
    when exists (
      select 1 from public.image_sync_items l
      where l.font_id = i.font_id and md5(l.source_url) = md5(i.source_url)
        and l.status in ('uploaded', 'reused') and l.created_at > i.created_at
    ) then 'fixed_by_sync'
    else 'link_changed_or_removed'
  end as resolution
from public.image_sync_items i
left join public.fonts f on f.id = i.font_id;

create or replace view public.image_sync_runs_view with (security_invoker = true) as
select r.*,
  (select count(*) from public.image_sync_items_view v
    where v.run_id = r.id and v.resolution = 'unresolved') as unresolved_count
from public.image_sync_runs r;

revoke all on public.image_sync_items_view, public.image_sync_runs_view from anon, authenticated;
grant select on public.image_sync_items_view, public.image_sync_runs_view to authenticated, service_role;

-- Swap external URLs for storage URLs under a row lock, so edits made while the
-- sync is downloading are never overwritten. Only exact matches are replaced;
-- order is kept and nothing is removed.
-- p_replacements: { "<old url>": { "url": "<new url>", "size": 123 }, ... }
-- Returns the old URLs that were actually found and replaced.
create or replace function public.image_sync_replace_urls(p_font_id uuid, p_replacements jsonb)
returns text[]
language plpgsql
security invoker
set search_path = public
as $$
declare
  f record;
  urls text[];
  sizes bigint[];
  preview text;
  preview_size bigint;
  replaced text[] := '{}';
  i integer;
begin
  select gallery_images, gallery_image_sizes, preview_image_url, file_size_image_preview
    into f from public.fonts where id = p_font_id for update;
  if not found then
    return replaced;
  end if;

  urls := f.gallery_images;
  sizes := coalesce(f.gallery_image_sizes, '{}')::bigint[];
  preview := f.preview_image_url;
  preview_size := f.file_size_image_preview;

  for i in 1 .. coalesce(array_length(urls, 1), 0) loop
    while coalesce(array_length(sizes, 1), 0) < i loop
      sizes := array_append(sizes, 0::bigint);
    end loop;
    if p_replacements ? urls[i] then
      replaced := array_append(replaced, urls[i]);
      sizes[i] := (p_replacements -> urls[i] ->> 'size')::bigint;
      urls[i] := p_replacements -> urls[i] ->> 'url';
    end if;
  end loop;

  if preview is not null and p_replacements ? preview then
    replaced := array_append(replaced, preview);
    preview_size := (p_replacements -> preview ->> 'size')::bigint;
    preview := p_replacements -> preview ->> 'url';
  end if;

  if array_length(replaced, 1) is null then
    return replaced;
  end if;

  update public.fonts
     set gallery_images = urls,
         gallery_image_sizes = sizes,
         preview_image_url = preview,
         file_size_image_preview = preview_size,
         updated_at = now()
   where id = p_font_id;

  return array(select distinct unnest(replaced));
end;
$$;

revoke all on function public.image_sync_replace_urls(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.image_sync_replace_urls(uuid, jsonb) to service_role;

commit;
