-- Ensure every new Auth user receives both a public profile and a profile-details row.
-- This migration is also applied to the connected production Supabase project.

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  candidate text;
  fallback_username text;
  shown_name text;
begin
  candidate := lower(coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'username'), ''),
    split_part(coalesce(new.email, ''), '@', 1),
    ''
  ));
  candidate := regexp_replace(candidate, '[^a-z0-9_]', '', 'g');

  if char_length(candidate) < 3 then
    candidate := 'user_' || left(replace(new.id::text, '-', ''), 12);
  end if;

  candidate := left(candidate, 30);
  fallback_username := left(candidate, 17) || '_' || left(replace(new.id::text, '-', ''), 12);
  shown_name := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
    candidate
  );

  begin
    insert into public.profiles (id, username, display_name)
    values (new.id, candidate, shown_name)
    on conflict (id) do nothing;
  exception when unique_violation then
    insert into public.profiles (id, username, display_name)
    values (new.id, fallback_username, shown_name)
    on conflict (id) do nothing;
  end;

  insert into public.azi_profile_details (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  return new;
end;
$function$;

insert into public.azi_profile_details (user_id)
select u.id
from auth.users u
join public.profiles p on p.id = u.id
on conflict (user_id) do nothing;
