begin;

create unique index if not exists book_votes_dec26_choice
on public.book_votes (participant_id, category)
where voting_id = 'next-meeting-2026-12';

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
commit;
