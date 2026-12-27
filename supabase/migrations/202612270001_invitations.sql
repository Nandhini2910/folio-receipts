-- Dedicated Folio project only. No open registration or client-controlled grants.
create table folio_private.invitations (
  fingerprint text primary key check (fingerprint ~ '^[a-f0-9]{64}$'),
  expires_at timestamptz not null
);
alter table folio_private.invitations enable row level security;
revoke all on folio_private.invitations from public, anon, authenticated;

-- Supabase Auth populates raw_app_meta_data from admin requests only.
-- Consume the invitation in the same transaction that inserts the user.
create function folio_private.require_invitation() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  delete from folio_private.invitations
    where fingerprint = new.raw_app_meta_data->>'folio_invitation'
      and expires_at > now();
  if not found then raise exception 'Folio invitation required'; end if;
  new.raw_app_meta_data := new.raw_app_meta_data - 'folio_invitation';
  return new;
end $$;
revoke all on function folio_private.require_invitation() from public, anon, authenticated;
create trigger folio_registration before insert on auth.users
  for each row execute function folio_private.require_invitation();
