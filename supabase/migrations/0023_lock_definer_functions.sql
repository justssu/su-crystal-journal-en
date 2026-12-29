-- 0023 · Security: SECURITY DEFINER helpers were callable through /rest/v1/rpc by anon (and some by signed-in users).
-- Triggers, event triggers and pg_cron (postgres) keep working; EXECUTE is not checked when a trigger fires.
-- add_enum_value stays callable by signed-in users (Settings → Personalize → Definitions).
revoke execute on function public.add_enum_value(text, text) from public, anon;
revoke execute on function public.automation_act(public.automations, text, jsonb) from public, anon, authenticated;
revoke execute on function public.month_summary_notify() from public, anon, authenticated;
revoke execute on function public.run_date_automations() from public, anon, authenticated;
revoke execute on function public.run_automations() from public, anon, authenticated;
revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
