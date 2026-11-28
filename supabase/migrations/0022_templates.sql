-- 0022 · User templates: save any page (with subpages) as a reusable template usable anywhere (new page, subpage, journal day, project page), or a project / opportunity / idea.
-- content shapes (jsonb):
--   page / journal : { title?, icon?, blocks: [{type, content, file_id?}], children: [<same shape>] }
--   project        : { title?, icon, color, description, priority, pages: [<page shape>], tasks: [{title, description?, priority?, category?}] }
--   opportunity    : { kind, requirements, artwork_requirements, fee_note, notes, required_docs: [label], tasks: [{title, days_before_deadline}], page?: <page shape> }
--   task / contact / artwork / event : { fields: { <column>: value, … }  (event also duration_min) }
--   idea           : { title?, body, category }
create table if not exists templates (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  kind text not null check (kind in ('page','journal','project','opportunity','idea','task','contact','artwork','event')),
  name text not null check (length(trim(name)) between 1 and 80),
  icon text,
  description text,
  category text,                                   -- free label chosen by the user, used to group templates
  content jsonb not null default '{}'::jsonb,
  position double precision not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index if not exists templates_owner on templates (owner_id, kind) where deleted_at is null;

alter table templates enable row level security;
create policy "sahip_erisimi" on templates for all to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create trigger templates_log after insert or update or delete on templates for each row execute function log_change();
create trigger templates_updated before update on templates for each row execute function set_updated_at();
alter publication supabase_realtime add table templates;
