-- Atomic guest story-plan limit. The edge function used to count recent rows
-- and then insert in two separate requests, so two requests from the same IP
-- at the same moment could both see 2 and both record a plan (4 in a day).
-- Count and insert now run in one transaction behind a per-IP lock. The
-- service role alone may invoke this function.
create or replace function public.claim_guest_plan(p_ip text, p_limit integer)
returns boolean language plpgsql security definer set search_path = public
as $$
begin
  if p_ip is null or length(p_ip) < 1 or length(p_ip) > 200 then
    raise exception 'Invalid ip';
  end if;
  -- Serialize concurrent previews from the same IP. The lock is transaction-scoped.
  perform pg_advisory_xact_lock(hashtextextended(p_ip, 724391));
  if (select count(*) from public.guest_plan_usage
      where ip = p_ip and created_at >= now() - interval '24 hours') >= p_limit then
    return false;
  end if;
  insert into public.guest_plan_usage (ip) values (p_ip);
  return true;
end;
$$;
revoke all on function public.claim_guest_plan(text, integer) from public, anon, authenticated;
grant execute on function public.claim_guest_plan(text, integer) to service_role;
