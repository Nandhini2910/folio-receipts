-- GoTrue sets custom app metadata after insertion. Use a one-use proof in
-- the initial metadata instead. Only its digest is stored in the allowlist.
create policy no_client_invitations on folio_private.invitations
  for all to public using (false) with check(false);
create or replace function folio_private.require_invitation() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  delete from folio_private.invitations
    where fingerprint = encode(sha256(convert_to(new.raw_user_meta_data->>'folio_invitation','UTF8')),'hex')
      and expires_at > now() and new.email ~ '^[a-z0-9_]{3,32}@folio[.]invalid$';
  if not found then raise exception 'Folio invitation required'; end if;
  new.raw_user_meta_data := new.raw_user_meta_data - 'folio_invitation';
  return new;
end $$;
