-- Run once: Supabase dashboard > SQL Editor > New query > paste all > Run.
create table profiles (id uuid primary key references auth.users on delete cascade,
  role text not null default 'resident' check (role in ('admin','inspector','resident')));
create table transformers (id bigint primary key, name_ar text not null, name_en text not null, lat float8, lng float8);
create table meters (id bigint primary key, transformer_id bigint not null references transformers on delete cascade,
  owner_id uuid references profiles on delete set null);
create table supply (transformer_id bigint references transformers on delete cascade, day date, kwh numeric not null check (kwh >= 0),
  primary key (transformer_id, day));
create table readings (meter_id bigint references meters on delete cascade, day date, kwh numeric not null check (kwh >= 0),
  primary key (meter_id, day));
create table inspections (id bigserial primary key, transformer_id bigint references transformers on delete cascade,
  meter_id bigint references meters on delete cascade, status text not null check (status in ('pending','confirmed','cleared')),
  note text check (char_length(note) <= 200), created_by uuid not null references profiles, created_at timestamptz default now());
create table reports (id bigserial primary key, transformer_id bigint references transformers on delete set null,
  body text not null check (char_length(body) between 1 and 500), contact text check (char_length(contact) <= 100),
  created_at timestamptz default now());
create table subscribers (email text primary key check (char_length(email) <= 200), created_at timestamptz default now());

-- every new account starts as a resident
create function new_user() returns trigger language plpgsql security definer set search_path = public as $$
begin insert into profiles (id) values (new.id); return new; end $$;
create trigger on_signup after insert on auth.users for each row execute function new_user();

create function my_role() returns text language sql stable security definer set search_path = public as
$$ select role from profiles where id = auth.uid() $$;

alter table profiles enable row level security;     alter table transformers enable row level security;
alter table meters enable row level security;       alter table supply enable row level security;
alter table readings enable row level security;     alter table inspections enable row level security;
alter table reports enable row level security;      alter table subscribers enable row level security;

create policy p_read on profiles for select using (id = auth.uid() or my_role() = 'admin');
create policy p_admin on profiles for update using (my_role() = 'admin') with check (my_role() = 'admin');

create policy t_read on transformers for select to authenticated using (true);
create policy t_admin on transformers for all using (my_role() = 'admin') with check (my_role() = 'admin');
create policy m_read on meters for select using (my_role() in ('admin','inspector') or owner_id = auth.uid());
create policy m_admin on meters for all using (my_role() = 'admin') with check (my_role() = 'admin');
create policy s_read on supply for select using (my_role() in ('admin','inspector') or
  exists (select 1 from meters m where m.transformer_id = supply.transformer_id and m.owner_id = auth.uid()));
create policy s_admin on supply for all using (my_role() = 'admin') with check (my_role() = 'admin');
create policy r_read on readings for select using (my_role() in ('admin','inspector') or
  exists (select 1 from meters m where m.id = readings.meter_id and m.owner_id = auth.uid()));
create policy r_admin on readings for all using (my_role() = 'admin') with check (my_role() = 'admin');

create policy i_read on inspections for select using (my_role() in ('admin','inspector'));
create policy i_add on inspections for insert with check (my_role() in ('admin','inspector') and created_by = auth.uid());
create policy rep_add on reports for insert to anon, authenticated with check (true);
create policy rep_read on reports for select using (my_role() in ('admin','inspector'));
create policy sub_add on subscribers for insert to anon, authenticated with check (true);

-- AFTER you sign up in the website, make yourself admin (change the email, then run):
-- update profiles set role='admin' where id=(select id from auth.users where email='you@example.com');

-- Let the website's API reach the tables. Row Level Security above still decides which rows.
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on profiles, transformers, meters, supply, readings, inspections to authenticated;
grant insert on reports, subscribers to anon, authenticated;
grant select on reports to authenticated;
grant usage on all sequences in schema public to anon, authenticated;
