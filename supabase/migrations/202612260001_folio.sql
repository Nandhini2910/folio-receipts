-- Expose only the three RPCs. Keep folio_private outside PostgREST's exposed schemas.
create schema folio_private;
revoke all on schema folio_private from public, anon;
grant usage on schema folio_private to authenticated;

create table folio_private.ledgers (
  owner uuid primary key references auth.users(id) on delete cascade,
  revision bigint not null check (revision >= 1),
  data jsonb not null check (jsonb_typeof(data) = 'object'
    and data->>'version' = '1' and jsonb_typeof(data->'entries') = 'array'
    and jsonb_typeof(data->'budgets') = 'object')
);
create table folio_private.photos (
  owner uuid references folio_private.ledgers(owner) on delete cascade,
  receipt text check (length(receipt) between 1 and 80),
  jpeg bytea not null check (octet_length(jpeg) between 9 and 6000000
    and left(encode(substring(jpeg from 1 for 3),'hex'),6) = 'ffd8ff'
    and encode(substring(jpeg from octet_length(jpeg)-1),'hex') = 'ffd9'),
  primary key(owner, receipt)
);
alter table folio_private.ledgers enable row level security;
alter table folio_private.photos enable row level security;
create policy own_ledger on folio_private.ledgers to authenticated
  using (owner = (select auth.uid())) with check (owner = (select auth.uid()));
create policy own_photo on folio_private.photos to authenticated
  using (owner = (select auth.uid())) with check (owner = (select auth.uid()));
grant select, insert, update on folio_private.ledgers to authenticated;
grant select, insert, update, delete on folio_private.photos to authenticated;

create function public.folio_read() returns jsonb
language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object('revision',l.revision,'data',l.data,'photos',
    coalesce((select jsonb_agg(p.receipt) from folio_private.photos p where p.owner=l.owner),'[]'))
  from folio_private.ledgers l where l.owner=auth.uid()
$$;

create function public.folio_photo(receipt_id text, expected bigint) returns text
language sql stable security invoker set search_path = '' as $$
  select replace(encode(p.jpeg,'base64'),chr(10),'')
  from folio_private.photos p join folio_private.ledgers l using(owner)
  where p.owner=auth.uid() and p.receipt=receipt_id and l.revision=expected
$$;

-- A save either advances the revision and all its photos together or rolls back.
create function public.folio_save(expected bigint, snapshot jsonb, uploads jsonb, retained jsonb)
returns bigint language plpgsql security invoker set search_path = '' as $$
declare
  me uuid := auth.uid();
  rev bigint;
  ids text[];
begin
  if me is null or expected is null or expected < 0
    or jsonb_typeof(snapshot->'entries') is distinct from 'array'
    or jsonb_typeof(snapshot->'budgets') is distinct from 'object'
    or snapshot->'version' is distinct from '1'::jsonb
    or snapshot->>'currency' is null or snapshot->>'currency' not in ('USD','GBP','EUR','INR','CAD','AUD')
    or jsonb_typeof(uploads) is distinct from 'object'
    or jsonb_typeof(retained) is distinct from 'array'
  then raise exception 'Invalid ledger'; end if;
  select array(select item->>'id' from jsonb_array_elements(snapshot->'entries') item) into ids;
  if cardinality(ids) <> (select count(distinct id) from unnest(ids) id)
    or exists(select from jsonb_array_elements(snapshot->'entries') item
      where item->>'image' is distinct from '' or length(item->>'id') not between 1 and 80)
    or exists(select from jsonb_object_keys(uploads) k where not (k=any(ids)))
  then raise exception 'Invalid receipt'; end if;
  if expected=0 then
    insert into folio_private.ledgers values(me,1,snapshot)
      on conflict do nothing returning revision into rev;
  else
    update folio_private.ledgers set data=snapshot, revision=revision+1
      where owner=me and revision=expected returning revision into rev;
  end if;
  if rev is null then raise sqlstate 'PT409' using message='Stale revision'; end if;
  delete from folio_private.photos where owner=me
    and (not (receipt=any(ids)) or not (retained ? receipt));
  insert into folio_private.photos(owner, receipt, jpeg)
    select me,key,decode(value,'base64') from jsonb_each_text(uploads)
    on conflict(owner,receipt) do update set jpeg=excluded.jpeg;
  return rev;
end $$;

revoke execute on function public.folio_read(), public.folio_photo(text,bigint),
  public.folio_save(bigint,jsonb,jsonb,jsonb) from public,anon;
grant execute on function public.folio_read(), public.folio_photo(text,bigint),
  public.folio_save(bigint,jsonb,jsonb,jsonb) to authenticated;
