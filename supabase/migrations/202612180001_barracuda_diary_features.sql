-- Family diary editing and campsite details.
-- Run this migration in the Supabase project before deploying the matching app.

alter table public.stop_points
  add column if not exists has_water boolean not null default false,
  add column if not exists has_electricity boolean not null default false,
  add column if not exists rv_friendly boolean not null default false,
  add column if not exists has_restrooms boolean not null default false,
  add column if not exists has_dump_station boolean not null default false;

drop policy if exists "Authenticated family can update trips" on public.trips;
create policy "Authenticated family can update trips"
  on public.trips for update to authenticated
  using (true) with check (true);

drop policy if exists "Authenticated family can update trip visits" on public.trip_visits;
create policy "Authenticated family can update trip visits"
  on public.trip_visits for update to authenticated
  using (true) with check (true);

drop policy if exists "Authenticated family can update stop points" on public.stop_points;
create policy "Authenticated family can update stop points"
  on public.stop_points for update to authenticated
  using (true) with check (true);

drop policy if exists "Authenticated family can update photos" on public.photos;
create policy "Authenticated family can update photos"
  on public.photos for update to authenticated
  using (true) with check (true);

drop policy if exists "Authenticated family can delete trips" on public.trips;
create policy "Authenticated family can delete trips"
  on public.trips for delete to authenticated using (true);

drop policy if exists "Authenticated family can delete trip visits" on public.trip_visits;
create policy "Authenticated family can delete trip visits"
  on public.trip_visits for delete to authenticated using (true);

drop policy if exists "Authenticated family can delete stop points" on public.stop_points;
create policy "Authenticated family can delete stop points"
  on public.stop_points for delete to authenticated using (true);

drop policy if exists "Authenticated family can delete photos" on public.photos;
create policy "Authenticated family can delete photos"
  on public.photos for delete to authenticated using (true);

create or replace function public.delete_barracuda_visit(p_visit_id uuid)
returns void
language plpgsql
security invoker
set search_path = public
as $$
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  delete from public.photos where trip_visit_id = p_visit_id;
  delete from public.stop_points where trip_visit_id = p_visit_id;
  delete from public.trip_visits where id = p_visit_id;
end;
$$;

create or replace function public.delete_barracuda_trip(p_trip_id uuid)
returns void
language plpgsql
security invoker
set search_path = public
as $$
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  delete from public.photos where trip_visit_id in (
    select id from public.trip_visits where trip_id = p_trip_id
  );
  delete from public.stop_points where trip_visit_id in (
    select id from public.trip_visits where trip_id = p_trip_id
  );
  delete from public.trip_visits where trip_id = p_trip_id;
  delete from public.trips where id = p_trip_id;
end;
$$;

create or replace function public.delete_barracuda_stop(p_stop_id uuid)
returns void
language plpgsql
security invoker
set search_path = public
as $$
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  delete from public.photos where stop_point_id = p_stop_id;
  delete from public.stop_points where id = p_stop_id;
end;
$$;

grant execute on function public.delete_barracuda_visit(uuid) to authenticated;
grant execute on function public.delete_barracuda_trip(uuid) to authenticated;
grant execute on function public.delete_barracuda_stop(uuid) to authenticated;
