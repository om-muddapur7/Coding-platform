create table public.code_drafts (
  owner_id text not null default (auth.jwt() ->> 'sub'),
  language text not null check (language in ('js', 'py', 'c++', 'c', 'java', 'ts', 'bash', 'lua', 'ruby', 'php')),
  code text not null check (char_length(code) <= 24000),
  primary key (owner_id, language)
);

alter table public.code_drafts enable row level security;

revoke all on public.code_drafts from anon, authenticated;
grant select, insert, update on public.code_drafts to authenticated;

create policy "Read own drafts"
on public.code_drafts for select to authenticated
using (owner_id = (select auth.jwt() ->> 'sub'));

create policy "Insert own drafts"
on public.code_drafts for insert to authenticated
with check (owner_id = (select auth.jwt() ->> 'sub'));

create policy "Update own drafts"
on public.code_drafts for update to authenticated
using (owner_id = (select auth.jwt() ->> 'sub'))
with check (owner_id = (select auth.jwt() ->> 'sub'));

notify pgrst, 'reload schema';
