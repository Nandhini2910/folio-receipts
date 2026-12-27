-- New accounts still go through the existing single-use proof trigger.
-- Only the server issues these short-lived proofs. A fixed-size counter
-- prevents unbounded growth of registration attempts.
create table folio_private.registration_window (
  singleton boolean primary key check(singleton),
  started timestamptz not null,
  attempts integer not null
);
alter table folio_private.registration_window enable row level security;
create policy no_registration_clients on folio_private.registration_window
  for all to public using(false) with check(false);
revoke all on folio_private.registration_window from public,anon,authenticated;
insert into folio_private.registration_window values(true,now(),0);

create function public.folio_reserve_registration(fingerprint_hex text)
returns boolean language plpgsql security definer set search_path='' as $$
declare
  w folio_private.registration_window%rowtype;
begin
  select * into w from folio_private.registration_window where singleton for update;
  if w.started <= now()-interval '1 hour' then
    w.started:=now(); w.attempts:=0;
  end if;
  if w.attempts >= 120 or pg_database_size(current_database()) >= 419430400 then return false; end if;
  update folio_private.registration_window set started=w.started,attempts=w.attempts+1 where singleton;
  delete from folio_private.invitations where expires_at <= now();
  insert into folio_private.invitations values(fingerprint_hex,now()+interval '90 seconds');
  return true;
end $$;
revoke all on function public.folio_reserve_registration(text) from public,anon,authenticated;
grant execute on function public.folio_reserve_registration(text) to service_role;

-- Bound growing writes while preserving deletes, exports and smaller replacements.
create function folio_private.check_capacity() returns trigger
language plpgsql security invoker set search_path='' as $$
declare
  meta_bytes bigint;
  image_bytes bigint;
begin
  if tg_table_name='ledgers' and tg_op='UPDATE' then
    if octet_length(new.data::text)<=octet_length(old.data::text) then return new; end if;
  elsif tg_table_name='photos' and tg_op='UPDATE' then
    if octet_length(new.jpeg)<=octet_length(old.jpeg) then return new; end if;
  end if;
  select octet_length(data::text) into meta_bytes from folio_private.ledgers where owner=new.owner;
  select coalesce(sum(octet_length(jpeg)),0) into image_bytes from folio_private.photos where owner=new.owner;
  if meta_bytes+image_bytes>25165824 or pg_database_size(current_database())>=419430400 then
    raise sqlstate 'PT413' using message='Storage limit reached';
  end if;
  return new;
end $$;
revoke all on function folio_private.check_capacity() from public,anon,authenticated;
create trigger ledger_capacity after insert or update on folio_private.ledgers
  for each row execute function folio_private.check_capacity();
create trigger photo_capacity after insert or update on folio_private.photos
  for each row execute function folio_private.check_capacity();
