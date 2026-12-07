-- Accounts whose email is listed in platform_settings.admin_emails get the admin role
-- when their profile is first created (sign-in requires a verified email).
-- Set the list per environment, e.g.:
--   insert into platform_settings (key, value) values ('admin_emails', '["owner@example.com"]')
--   on conflict (key) do update set value = excluded.value;
create or replace function grant_admin_by_email() returns trigger language plpgsql as $$
begin
  if exists (
    select 1 from platform_settings s, jsonb_array_elements_text(s.value) e
    where s.key = 'admin_emails' and lower(e) = lower(new.email)
  ) then
    new.role := 'admin';
  end if;
  return new;
end $$;

create trigger profiles_grant_admin before insert on profiles
  for each row execute function grant_admin_by_email();
