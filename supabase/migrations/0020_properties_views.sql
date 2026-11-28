-- 0020 · Custom properties + saved views (Notion-style databases).
-- Every list (tasks, artworks, opportunities, contacts, projects, ideas) gets a `props` jsonb column
-- keyed by property_defs.id. Views (table/board/calendar/gallery/list) store filters, sorts, grouping
-- and visible columns. A page block of type 'view' embeds a saved view inside any page.

alter table tasks         add column if not exists props jsonb not null default '{}'::jsonb;
alter table artworks      add column if not exists props jsonb not null default '{}'::jsonb;
alter table opportunities add column if not exists props jsonb not null default '{}'::jsonb;
alter table contacts      add column if not exists props jsonb not null default '{}'::jsonb;
alter table projects      add column if not exists props jsonb not null default '{}'::jsonb;
alter table ideas         add column if not exists props jsonb not null default '{}'::jsonb;

create table if not exists property_defs (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  entity_type text not null check (entity_type in ('task','artwork','opportunity','contact','project','idea')),
  name text not null check (length(trim(name)) between 1 and 60),
  kind text not null check (kind in ('text','number','select','multi_select','date','checkbox','url','relation')),
  options jsonb not null default '[]'::jsonb,       -- select / multi_select: [{id,label,color}]
  relation_to text check (relation_to in ('task','artwork','opportunity','contact','project','idea','page')),
  position double precision not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index if not exists property_defs_owner on property_defs (owner_id, entity_type) where deleted_at is null;

create table if not exists saved_views (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  entity_type text not null check (entity_type in ('task','artwork','opportunity','contact','project','idea')),
  name text not null check (length(trim(name)) between 1 and 60),
  icon text,
  layout text not null default 'table' check (layout in ('table','board','calendar','gallery','list')),
  config jsonb not null default '{}'::jsonb,        -- {filters, sorts, group_by, date_by, visible, widths, search}
  position double precision not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index if not exists saved_views_owner on saved_views (owner_id, entity_type) where deleted_at is null;

alter table property_defs enable row level security;
alter table saved_views enable row level security;
create policy "sahip_erisimi" on property_defs for all to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "sahip_erisimi" on saved_views for all to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create trigger property_defs_log after insert or update or delete on property_defs for each row execute function log_change();
create trigger saved_views_log after insert or update or delete on saved_views for each row execute function log_change();
create trigger property_defs_updated before update on property_defs for each row execute function set_updated_at();
create trigger saved_views_updated before update on saved_views for each row execute function set_updated_at();
alter publication supabase_realtime add table property_defs, saved_views;

-- One property value, merged atomically (two quick edits never overwrite each other).
create or replace function public.set_prop(p_table text, p_id uuid, p_key text, p_value jsonb)
returns void language plpgsql security invoker set search_path = public as $$
begin
  if p_table not in ('tasks','artworks','opportunities','contacts','projects','ideas') then
    raise exception 'table not allowed';
  end if;
  if p_value is null or p_value = 'null'::jsonb then
    execute format('update %I set props = props - $1 where id = $2 and owner_id = auth.uid()', p_table) using p_key, p_id;
  else
    execute format('update %I set props = props || jsonb_build_object($1, $3) where id = $2 and owner_id = auth.uid()', p_table) using p_key, p_id, p_value;
  end if;
end $$;
grant execute on function public.set_prop(text, uuid, text, jsonb) to authenticated;

-- Saved views can be reordered like other lists.
create or replace function public.set_positions(p_table text, p_ids uuid[])
returns void language plpgsql security invoker set search_path = public as $$
begin
  if p_table not in ('tasks','projects','ideas','contacts','opportunities','artworks','files','saved_views','property_defs') then
    raise exception 'table not allowed';
  end if;
  execute format('update %I t set position = s.ord from unnest($1) with ordinality as s(id, ord) where t.id = s.id and t.owner_id = auth.uid()', p_table)
  using p_ids;
end $$;

-- Embedded view block
alter table page_blocks drop constraint if exists page_blocks_type_check;
alter table page_blocks add constraint page_blocks_type_check check (type in ('text','h1','h2','h3','bullet','numbered','todo','quote','callout','divider','image','file','link','task','page','embed','drawing','button','view'));
