-- Little Steps 0.14.0: "Suggest an idea". Run once in the Supabase SQL editor, after 20261214000002_two_parents.sql.
--
-- * Ideas, problems and kind words that parents send from the app. They are written for us to read,
--   so they are not end-to-end encrypted like family data. The app asks people not to add health details.
-- * reports.suggestions sits in the `reports` schema, which the app can't reach: phones can only add to it,
--   through send_suggestion(). Only someone signed in to this Supabase project can read or change it.
-- * Linked to the account only when there is one, so it is deleted with the account. Kept for at most 12 months.

create table reports.suggestions (
  id bigint generated always as identity primary key,
  kind text not null check (kind in ('idea', 'problem', 'love')),
  body text not null check (char_length(body) between 3 and 1000),
  -- The sender ticked "You may email me about this". Only possible when signed in.
  may_contact boolean not null default false,
  user_id uuid references auth.users (id) on delete cascade,
  app_version text check (char_length(app_version) <= 20),
  status text not null default 'new' check (status in ('new', 'planned', 'done', 'wont_do')),
  owner_note text check (char_length(owner_note) <= 500),
  sent_at timestamptz not null default now()
);
create index suggestions_sent_at on reports.suggestions (sent_at);
create index suggestions_user on reports.suggestions (user_id);

-- The one way in for phones. Works without an account (the days before signing up), with limits against floods.
create or replace function public.send_suggestion(p_kind text, p_body text, p_may_contact boolean default false, p_version text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is not null then
    if (select count(*) from reports.suggestions where user_id = uid and sent_at > now() - interval '1 day') >= 10 then
      raise exception 'That’s a lot of ideas for one day. Thank you! Please send the rest tomorrow.';
    end if;
  elsif (select count(*) from reports.suggestions where user_id is null and sent_at > now() - interval '1 hour') >= 100 then
    raise exception 'Too many suggestions right now. Please try again later.';
  end if;

  insert into reports.suggestions (kind, body, may_contact, user_id, app_version)
  values (p_kind, trim(p_body), uid is not null and coalesce(p_may_contact, false), uid, left(p_version, 20));
end;
$$;
revoke all on function public.send_suggestion(text, text, boolean, text) from public;
grant execute on function public.send_suggestion(text, text, boolean, text) to anon, authenticated;

-- For the owner, in the SQL editor:  select * from reports.suggestion_list;
-- The email address shows only when the sender said we may write back.
create or replace view reports.suggestion_list as
  select s.id, s.sent_at, s.kind, s.status, s.body,
         case when s.may_contact then u.email end as email,
         s.app_version, s.owner_note
  from reports.suggestions s
  left join auth.users u on u.id = s.user_id
  order by s.sent_at desc;

-- update reports.suggestions set status = 'planned', owner_note = 'In 0.15' where id = 12;

-- Suggestions older than 12 months are deleted, as the privacy notice promises. Returns how many.
create or replace function reports.forget_old_suggestions()
returns integer
language sql
set search_path = ''
as $$
  with gone as (
    delete from reports.suggestions where sent_at < now() - interval '12 months' returning 1
  )
  select count(*)::integer from gone;
$$;
-- Weekly, with pg_cron (see docs/ACCOUNTS-SETUP.md):
-- select cron.schedule('forget-old-suggestions', '41 3 * * 1', 'select reports.forget_old_suggestions()');
