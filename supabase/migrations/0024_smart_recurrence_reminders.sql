-- 0024: smart recurrence + automatic reminders + per-task email flag.
-- * Completing a recurring task early moves the done copy to the day it was really done
--   (no struck-through task on a future day).
-- * "Every N days" (FREQ=DAILY) counts from the day it was done; other rules keep their
--   calendar pattern but never schedule the next one in the past.
-- * Every open dated task gets in-app reminders automatically: the day before 09:00,
--   on the day 09:00 (or 30 min before an early start) and 15 min before a timed start.
--   Done/deleted tasks lose their pending reminders. Undoing "done" removes the copy it made.
-- * tasks.notify_email: reminders of that task use channel 'email' (delivery wired later).

alter table tasks add column if not exists notify_email boolean not null default false;
alter table reminders add column if not exists auto boolean not null default false;

create or replace function gen_task_reminders(t tasks) returns void
language plpgsql security definer set search_path = public as $$
declare d0 timestamptz; nine timestamptz; ch text;
begin
  delete from reminders where task_id = t.id and sent_at is null
    and (auto or t.status = 'done' or t.deleted_at is not null);
  if t.status = 'done' or t.deleted_at is not null or t.due_date is null then return; end if;
  ch := case when t.notify_email then 'email' else 'in_app' end;
  nine := (t.due_date::timestamp + time '09:00') at time zone 'Europe/Istanbul';
  d0 := case when t.starts_at is not null and t.starts_at - interval '30 minutes' < nine then t.starts_at - interval '30 minutes' else nine end;
  insert into reminders (owner_id, task_id, remind_at, channel, label, auto)
  select t.owner_id, t.id, x.at, ch, x.lbl, true
  from (values
    (nine - interval '1 day', 'Tomorrow · ' || t.title),
    (d0, 'Today · ' || t.title),
    (case when t.starts_at is not null and t.starts_at - interval '15 minutes' > d0 then t.starts_at - interval '15 minutes' end,
     'In 15 minutes · ' || t.title)
  ) as x(at, lbl)
  where x.at is not null and x.at > now()
    and not exists (select 1 from reminders r where r.task_id = t.id and r.sent_at is null and not r.auto
                    and abs(extract(epoch from r.remind_at - x.at)) < 600);
end $$;

create or replace function tasks_auto_reminders() returns trigger
language plpgsql security definer set search_path = public as $$
begin perform gen_task_reminders(new); return null; end $$;

drop trigger if exists tasks_auto_reminders on tasks;
create trigger tasks_auto_reminders after insert or update of due_date, starts_at, status, deleted_at, title, notify_email on tasks
  for each row execute function tasks_auto_reminders();

create or replace function complete_task(p_id uuid) returns uuid
language plpgsql set search_path to 'public' as $$
declare t tasks; nxt uuid; orig date; nd date; today date := (now() at time zone 'Europe/Istanbul')::date; early int := 0;
begin
  select * into t from tasks where id = p_id and owner_id = auth.uid() and status <> 'done';
  if not found then return null; end if;
  orig := coalesce(t.due_date, (t.starts_at at time zone 'Europe/Istanbul')::date, today);
  if orig > today then early := orig - today; end if;
  update tasks set status = 'done', completed_at = now(),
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

-- Undo "done": reopen it and remove the untouched next copy it created.
create or replace function uncomplete_task(p_id uuid) returns void
language plpgsql set search_path to 'public' as $$
declare t tasks;
begin
  select * into t from tasks where id = p_id and owner_id = auth.uid() and status = 'done';
  if not found then return; end if;
  update tasks set status = 'todo', completed_at = null where id = p_id;
  if t.rrule is not null then
    update tasks set deleted_at = now()
     where owner_id = t.owner_id and source = 'recurrence' and deleted_at is null and status <> 'done'
       and recurrence_parent = coalesce(t.recurrence_parent, t.id) and id <> t.id and created_at >= coalesce(t.completed_at, now()) - interval '10 seconds'
       and coalesce(due_date, (starts_at at time zone 'Europe/Istanbul')::date) >= coalesce(t.due_date, (t.starts_at at time zone 'Europe/Istanbul')::date);
  end if;
end $$;

grant execute on function complete_task(uuid), uncomplete_task(uuid) to authenticated;
revoke execute on function gen_task_reminders(tasks) from anon, authenticated;

-- Backfill: clean reminders of finished tasks, give every open dated task its reminders.
delete from reminders r using tasks t where r.task_id = t.id and r.sent_at is null and (t.status = 'done' or t.deleted_at is not null);
select gen_task_reminders(t) from tasks t where t.deleted_at is null and t.status <> 'done' and t.due_date >= (now() at time zone 'Europe/Istanbul')::date - 1;
