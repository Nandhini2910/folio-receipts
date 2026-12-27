-- GoTrue can reapply metadata after the initial insert. Keep single-use
-- proofs out of later updates and access tokens as well.
create function folio_private.strip_invitation() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
  new.raw_user_meta_data := new.raw_user_meta_data - 'folio_invitation';
  return new;
end $$;
revoke all on function folio_private.strip_invitation() from public, anon, authenticated;
create trigger folio_strip_proof before update of raw_user_meta_data on auth.users
  for each row when (new.raw_user_meta_data ? 'folio_invitation')
  execute function folio_private.strip_invitation();
