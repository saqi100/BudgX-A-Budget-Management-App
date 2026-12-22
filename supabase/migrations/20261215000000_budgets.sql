-- Each user's budget lives in the private "budgets" bucket under a folder
-- named after their user id. RLS lets a user touch only their own folder.
insert into storage.buckets (id, name, public)
values ('budgets', 'budgets', false)
on conflict (id) do nothing;

create policy "users manage only their own budget files"
on storage.objects for all to authenticated
using (
  bucket_id = 'budgets'
  and (storage.foldername(name))[1] = (select auth.uid()::text)
)
with check (
  bucket_id = 'budgets'
  and (storage.foldername(name))[1] = (select auth.uid()::text)
);

-- In-app account deletion (required by both app stores). The app removes
-- the user's files first, then calls this to remove the login itself.
create function public.delete_my_account()
returns void
language sql
security definer
set search_path = ''
as $$
  delete from auth.users where id = auth.uid();
$$;

revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
