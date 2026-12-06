-- A saved client UUID identifies one operation, not one HTTP attempt. Charge,
-- create all items, and return the job in the same transaction.
alter table public.image_jobs drop constraint if exists image_jobs_status_check;
alter table public.image_jobs add constraint image_jobs_status_check check (status in ('running','done','cancelled'));

create or replace function public.start_keyed_image_job(
  p_user_id uuid, p_job_id uuid, p_story_id text, p_request jsonb,
  p_reference_url text, p_items jsonb, p_daily_limit integer
) returns text language plpgsql security definer set search_path = public as $$
declare
  previous public.image_jobs%rowtype;
  units integer := jsonb_array_length(p_items);
  used bigint;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_user_id::text, 119723));
  select * into previous from public.image_jobs where id = p_job_id;
  if found then
    if previous.user_id <> p_user_id then return 'conflict'; end if;
    if previous.status = 'cancelled' then return 'cancelled'; end if;
    if previous.request->>'storyId' is distinct from p_story_id then return 'conflict'; end if;
    return 'existing';
  end if;
  if units < 1 or units > 25 then raise exception 'Invalid illustration count'; end if;
  select coalesce(sum(g.units),0) into used from public.generation_usage g
    where g.user_id = p_user_id and g.kind = 'image' and g.created_at >= now() - interval '24 hours';
  if used + units > p_daily_limit then return 'limit'; end if;
  if not public.claim_book(p_user_id, p_story_id) then return 'payment'; end if;
  delete from public.image_jobs where user_id = p_user_id and expires_at < now();
  insert into public.image_jobs(id,user_id,request,reference_url)
    values(p_job_id,p_user_id,p_request || jsonb_build_object('storyId',p_story_id),p_reference_url);
  insert into public.image_job_items(job_id,item_key,seq,page,prompt)
    select p_job_id,i.item_key,i.seq,i.page,i.prompt
    from jsonb_to_recordset(p_items) as i(item_key text,seq integer,page integer,prompt jsonb);
  insert into public.generation_usage(user_id,kind,units) values(p_user_id,'image',units);
  return 'created';
end;
$$;

-- A cancel can beat a delayed start. Keep a tombstone so that delayed call
-- still cannot create or meter the job. Already-claimed calls can finish.
create or replace function public.cancel_keyed_image_job(p_user_id uuid, p_job_id uuid)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  perform pg_advisory_xact_lock(hashtextextended(p_user_id::text, 119723));
  insert into public.image_jobs(id,user_id,status,request)
    values(p_job_id,p_user_id,'cancelled','{}'::jsonb)
    on conflict(id) do nothing;
  update public.image_jobs set status = 'cancelled', reference_url = null
    where id = p_job_id and user_id = p_user_id and status <> 'done';
  if not found then
    return exists (select 1 from public.image_jobs where id = p_job_id and user_id = p_user_id and status = 'done');
  end if;
  return found;
end;
$$;
revoke all on function public.start_keyed_image_job(uuid,uuid,text,jsonb,text,jsonb,integer) from public, anon, authenticated;
revoke all on function public.cancel_keyed_image_job(uuid,uuid) from public, anon, authenticated;
grant execute on function public.start_keyed_image_job(uuid,uuid,text,jsonb,text,jsonb,integer) to service_role;
grant execute on function public.cancel_keyed_image_job(uuid,uuid) to service_role;
