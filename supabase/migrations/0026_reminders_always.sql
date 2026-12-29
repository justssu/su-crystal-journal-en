-- 0026: every dated task AND every calendar event always gets "Yarın · …" (day before 09:00)
-- and "Bugün · …" (09:00, or 30 min before an early start) reminders, plus "15 dakika sonra · …" for timed ones.
-- If a reminder time has already passed but its day is still current (task added late), it fires right away.

create or replace function gen_auto_reminders(p_owner uuid, p_task uuid, p_event uuid, p_title text, p_day date, p_start timestamptz, p_email boolean, p_active boolean)
returns void language plpgsql security definer set search_path = public as $$
declare nine timestamptz; d0 timestamptz; ch text; today date := (now() at time zone 'Europe/Istanbul')::date;
begin
  delete from reminders where sent_at is null and (auto or not p_active)
    and ((p_task is not null and task_id = p_task) or (p_event is not null and event_id = p_event));
  if not p_active or p_day is null or p_day < today then return; end if;
  ch := case when p_email then 'email' else 'in_app' end;
  nine := (p_day::timestamp + time '09:00') at time zone 'Europe/Istanbul';
  d0 := case when p_start is not null and p_start - interval '30 minutes' < nine then p_start - interval '30 minutes' else nine end;
  insert into reminders (owner_id, task_id, event_id, remind_at, channel, label, auto)
  select p_owner, p_task, p_event, greatest(x.at, now()), ch, x.lbl, true
  from (values
    -- day before: still useful until the day itself starts
    (nine - interval '1 day', 'Yarın · ' || p_title, p_day > today),
    -- on the day: until the start (or the end of the day for untimed ones)
    (d0, 'Bugün · ' || p_title, coalesce(p_start > now(), true)),
    (case when p_start is not null and p_start - interval '15 minutes' > d0 then p_start - interval '15 minutes' end,
     '15 dakika sonra · ' || p_title, p_start > now())
  ) as x(at, lbl, ok)
  where x.at is not null and x.ok
    and not exists (select 1 from reminders r where r.sent_at is null and not r.auto
                    and ((p_task is not null and r.task_id = p_task) or (p_event is not null and r.event_id = p_event))
                    and abs(extract(epoch from r.remind_at - greatest(x.at, now()))) < 600)
    -- never send the same one twice (e.g. after editing a task that is due today)
    and not exists (select 1 from reminders r where r.sent_at is not null and r.auto
                    and ((p_task is not null and r.task_id = p_task) or (p_event is not null and r.event_id = p_event))
                    and split_part(r.label, ' · ', 1) = split_part(x.lbl, ' · ', 1)
                    and r.remind_at >= x.at - interval '10 minutes');
end $$;

create or replace function gen_task_reminders(t tasks) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform gen_auto_reminders(t.owner_id, t.id, null, t.title,
    coalesce(t.due_date, (t.starts_at at time zone 'Europe/Istanbul')::date), t.starts_at, t.notify_email,
    t.status not in ('done', 'cancelled') and t.deleted_at is null);
end $$;

create or replace function events_auto_reminders() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform gen_auto_reminders(new.owner_id, null, new.id, new.title, (new.starts_at at time zone 'Europe/Istanbul')::date,
    case when new.all_day then null else new.starts_at end, false, new.deleted_at is null);
  return null;
end $$;

drop trigger if exists events_auto_reminders on events;
create trigger events_auto_reminders after insert or update of starts_at, all_day, title, deleted_at on events
  for each row execute function events_auto_reminders();

revoke execute on function gen_auto_reminders(uuid, uuid, uuid, text, date, timestamptz, boolean, boolean) from public, anon, authenticated;
revoke execute on function gen_task_reminders(tasks) from public, anon, authenticated;

-- Backfill: refresh every open task and upcoming event.
select gen_task_reminders(t) from tasks t where t.deleted_at is null and t.status not in ('done', 'cancelled')
  and coalesce(t.due_date, (t.starts_at at time zone 'Europe/Istanbul')::date) >= (now() at time zone 'Europe/Istanbul')::date;
select gen_auto_reminders(e.owner_id, null, e.id, e.title, (e.starts_at at time zone 'Europe/Istanbul')::date,
  case when e.all_day then null else e.starts_at end, false, true)
  from events e where e.deleted_at is null and (e.starts_at at time zone 'Europe/Istanbul')::date >= (now() at time zone 'Europe/Istanbul')::date;

-- Labels are Turkish (the live dispatcher is Turkish; EN mode translates them in i18n.ts EN_PATTERNS).
update reminders set label = regexp_replace(regexp_replace(regexp_replace(label, '^Tomorrow · ', 'Yarın · '), '^Today · ', 'Bugün · '), '^In 15 minutes · ', '15 dakika sonra · ')
 where auto and label ~ '^(Tomorrow|Today|In 15 minutes) · ';
