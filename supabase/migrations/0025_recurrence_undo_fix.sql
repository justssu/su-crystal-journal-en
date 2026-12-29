-- 0025: undoing an early "done" puts the task back on its planned day.
-- complete_task remembers the planned day (tasks.planned_due) when it moves an early-done task to today;
-- uncomplete_task restores it (and removes the next copy it created).
alter table tasks add column if not exists planned_due date;

create or replace function complete_task(p_id uuid) returns uuid
language plpgsql set search_path to 'public' as $$
declare t tasks; nxt uuid; orig date; nd date; today date := (now() at time zone 'Europe/Istanbul')::date; early int := 0;
begin
  select * into t from tasks where id = p_id and owner_id = auth.uid() and status <> 'done';
  if not found then return null; end if;
  orig := coalesce(t.due_date, (t.starts_at at time zone 'Europe/Istanbul')::date, today);
  if orig > today then early := orig - today; end if;
  update tasks set status = 'done', completed_at = now(),
         planned_due = case when early > 0 then orig else null end,
         due_date = case when early > 0 and due_date is not null then today else due_date end,
         starts_at = case when early > 0 then starts_at - make_interval(days => early) else starts_at end,
         ends_at = case when early > 0 then ends_at - make_interval(days => early) else ends_at end
   where id = p_id;
  if t.rrule is null then return null; end if;
  if t.rrule ~ 'FREQ=DAILY' then
    nd := rrule_next(t.rrule, today);
  else
    nd := rrule_next(t.rrule, orig);
    while nd is not null and nd <= today loop nd := rrule_next(t.rrule, nd); end loop;
  end if;
  if nd is null then return null; end if;
  insert into tasks (owner_id, project_id, contact_id, title, description, due_date, starts_at, ends_at, priority, category, rrule, recurrence_parent, source, notify_email, props)
  values (t.owner_id, t.project_id, t.contact_id, t.title, t.description,
          case when t.due_date is not null then nd end,
          case when t.starts_at is not null then t.starts_at + make_interval(days => nd - orig) end,
          case when t.ends_at is not null then t.ends_at + make_interval(days => nd - orig) end,
          t.priority, t.category, t.rrule, coalesce(t.recurrence_parent, t.id), 'recurrence', t.notify_email, coalesce(t.props, '{}'::jsonb))
  returning id into nxt;
  return nxt;
end $$;

create or replace function uncomplete_task(p_id uuid) returns void
language plpgsql set search_path to 'public' as $$
declare t tasks; back int := 0; cur date;
begin
  select * into t from tasks where id = p_id and owner_id = auth.uid() and status = 'done';
  if not found then return; end if;
  cur := coalesce(t.due_date, (t.starts_at at time zone 'Europe/Istanbul')::date);
  if t.planned_due is not null and cur is not null then back := t.planned_due - cur; end if;
  if t.rrule is not null then
    update tasks set deleted_at = now()
     where owner_id = t.owner_id and source = 'recurrence' and deleted_at is null and status <> 'done'
       and recurrence_parent = coalesce(t.recurrence_parent, t.id) and id <> t.id and created_at >= coalesce(t.completed_at, now()) - interval '10 seconds'
       and coalesce(due_date, (starts_at at time zone 'Europe/Istanbul')::date) >= cur;
  end if;
  update tasks set status = 'todo', completed_at = null, planned_due = null,
         due_date = case when back <> 0 and due_date is not null then t.planned_due else due_date end,
         starts_at = case when back <> 0 then starts_at + make_interval(days => back) else starts_at end,
         ends_at = case when back <> 0 then ends_at + make_interval(days => back) else ends_at end
   where id = p_id;
end $$;

grant execute on function complete_task(uuid), uncomplete_task(uuid) to authenticated;
