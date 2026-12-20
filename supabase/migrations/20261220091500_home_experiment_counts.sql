-- Aggregate by UTC day only. No identifiers, URLs, free text, auth claims,
-- or story content. One counter per fixed edition and milestone.
create schema make_metrics;
revoke all on schema make_metrics from public, anon, authenticated;
create table make_metrics.home_daily (
  day date not null,
  edition text not null check (edition in ('A','B','C','D')),
  milestone text not null check (milestone in ('shown','start','review','plan','issue','join','editor','pdf')),
  hits bigint not null check (hits > 0),
  primary key (day, edition, milestone)
);
alter table make_metrics.home_daily enable row level security;
revoke all on make_metrics.home_daily from public, anon, authenticated;

-- Keep the definer out of exposed schemas. No dynamic SQL. Discard invalid
-- inputs without echoing them in constraint errors. The origin check is a
-- browser filter, not proof of identity. These counts never confer rights.
create function make_metrics.bump(arm text, step_name text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if (current_setting('request.headers',true)::jsonb ->> 'origin')
      is distinct from 'https://make.thechildrenslibrary.uk'
    or arm is null or arm not in ('A','B','C','D')
    or step_name is null or step_name not in ('shown','start','review','plan','issue','join','editor','pdf')
  then return; end if;
  insert into make_metrics.home_daily as d (day, edition, milestone, hits)
  values ((now() at time zone 'UTC')::date, arm, step_name, 1)
  on conflict (day, edition, milestone) do update set hits = d.hits + 1;
end;
$$;
revoke all on function make_metrics.bump(text,text) from public, anon, authenticated;
grant usage on schema make_metrics to anon;
grant execute on function make_metrics.bump(text,text) to anon;

create function public.count_home_v1(arm text, step_name text) returns void
language sql security invoker set search_path = '' as $$
  select make_metrics.bump(arm, step_name);
$$;
revoke all on function public.count_home_v1(text,text) from public, anon, authenticated;
grant execute on function public.count_home_v1(text,text) to anon;
