-- Follow-up to SUPABASE-VOTING-2026-12.sql. Apply before serving the new ballot.
-- Run only against the intended Supabase project after approval.
begin;

-- Install/retain the original round guard, even if its first migration wasn't applied.
create or replace function public.check_dec26_vote()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op <> 'INSERT' and old.voting_id = 'next-meeting-2026-12' then
    if tg_op = 'UPDATE' and new.voting_id is distinct from old.voting_id then
      raise exception 'Cannot move votes between rounds';
    end if;
  elsif tg_op = 'DELETE' or new.voting_id is distinct from 'next-meeting-2026-12' then
    if tg_op = 'DELETE' then return old; end if;
    return new;
  elsif tg_op = 'UPDATE' then
    raise exception 'Cannot move votes between rounds';
  end if;

  if clock_timestamp() < timestamptz '2026-12-18 00:00:00+03'
     or clock_timestamp() >= timestamptz '2026-12-23 23:59:00+03' then
    raise exception 'Voting is closed';
  end if;
  if tg_op = 'DELETE' then return old; end if;
  if (new.participant_id is not null and (
    (new.category = 'large' and new.book_id in ('kafka-castle','nesbo-snowman','kawabata-snow','pamuk-snow','rowling-stone'))
    or (new.category = 'small' and new.book_id in ('dickens-carol','chekhov-new-year','gaidar-chuk-gek','pushkin-blizzard','hemingway-kilimanjaro'))
  )) is not true then
    raise exception 'Invalid vote';
  end if;
  return new;
end;
$$;

drop trigger if exists check_dec26_vote on public.book_votes;
create trigger check_dec26_vote before insert or update or delete
on public.book_votes for each row execute function public.check_dec26_vote();

-- No existing votes are changed. Fail rather than silently dropping duplicate data.
create unique index if not exists book_votes_dec26_book
on public.book_votes (participant_id, category, book_id)
where voting_id = 'next-meeting-2026-12';
drop index if exists public.book_votes_dec26_choice;

-- Use the same privileges and RLS as the former browser writes. Both writes
-- occur in one transaction, so an error cannot wipe an existing ballot.
create or replace function public.save_dec26_book_choices(
  p_participant_id text,
  p_large text[],
  p_small text[]
)
returns void language plpgsql security invoker set search_path = '' as $$
begin
  if p_participant_id is null or p_participant_id !~ '^[0-9a-f]{64}$'
     or coalesce(cardinality(p_large), 0) not between 1 and 5
     or coalesce(cardinality(p_small), 0) not between 1 and 5 then
    raise exception 'Invalid ballot';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('next-meeting-2026-12:' || p_participant_id, 0)
  );

  if clock_timestamp() < timestamptz '2026-12-18 00:00:00+03'
     or clock_timestamp() >= timestamptz '2026-12-23 23:59:00+03' then
    raise exception 'Voting is closed';
  end if;

  delete from public.book_votes
  where voting_id = 'next-meeting-2026-12' and participant_id = p_participant_id;
  insert into public.book_votes (participant_id, voting_id, category, book_id)
  select p_participant_id, 'next-meeting-2026-12', 'large', book from unnest(p_large) as src(book)
  union all
  select p_participant_id, 'next-meeting-2026-12', 'small', book from unnest(p_small) as src(book);
end;
$$;

revoke all on function public.save_dec26_book_choices(text, text[], text[]) from public;
grant execute on function public.save_dec26_book_choices(text, text[], text[]) to anon, authenticated;
notify pgrst, 'reload schema';

commit;
