-- Public totals only. The existing per-rating view retains its original permissions.
create or replace view public.public_book_rating_totals
with (security_invoker = false) as
with aliases(legacy_id, canonical_id) as (
  values
    ('book-275acca99856', 'star-ticket'),
    ('book-0d3417e98698', 'hotel'),
    ('book-9ea2ceb546c7', 'gone-with-the-wind'),
    ('book-128ea9287192', 'poor-prince'),
    ('book-796a9b734d3b', 'reader'),
    ('book-a63c44b42961', 'fight-club'),
    ('book-af6fa7337ee9', 'uncle-vanya'),
    ('book-62a0bcbf4766', 'we-can-remember-it-for-you-wholesale'),
    ('book-110ec416d51e', 'burn-the-barn'),
    ('book-186c9b6e72ef', 'if-cats-disappeared'),
    ('book-c7fc6196cd2a', 'yellowface'),
    ('book-7bd1d58140f9', 'timequake'),
    ('book-4a1f5397047e', 'dancing-shiva'),
    ('book-c77447760a38', 'busy-man'),
    ('book-345963e5d031', 'necroment'),
    ('book-790ed68d8cd6', 'all-summer-in-a-day'),
    ('book-571926256b13', 'dollar-and-twenty-cents'),
    ('book-0c3e5bf169f2', 'captain-rybnikov')
), normalized as (
  select coalesce(aliases.canonical_id, ratings.book_id) as canonical_id,
         ratings.book_id as original_id, ratings.user_id, ratings.rating
  from public.book_ratings as ratings
  left join aliases on aliases.legacy_id = ratings.book_id
  where ratings.rating between 1 and 10
)
select canonical_id as book_id, sum(rating) as rating_sum, count(*) as rating_count
from (
  select distinct on (canonical_id, user_id) canonical_id, original_id, user_id, rating
  from normalized
  order by canonical_id, user_id, (original_id = canonical_id) desc, original_id
) as one_rating_per_reader
group by canonical_id;

revoke all on public.public_book_rating_totals from public, anon, authenticated;
grant select on public.public_book_rating_totals to anon, authenticated;
