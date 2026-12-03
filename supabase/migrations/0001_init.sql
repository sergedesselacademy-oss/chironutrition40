-- CHIRONUTRITION - Schéma complet pour Supabase (tables, clés étrangères, index, RLS et codes testeurs)
-- Ce script est idempotent et directement exécutable dans le SQL Editor de Supabase.

create table if not exists public.users (
  id serial primary key,
  uid text not null unique,
  email text not null unique,
  password_hash text not null default '',
  role text not null default 'user',
  first_name text,
  last_name text,
  age integer,
  height_cm real,
  weight_kg real,
  waist_cm real,
  activity_level text,
  sport_frequency text,
  personal_goal text,
  dietary_halal boolean not null default false,
  dietary_kosher boolean not null default false,
  dietary_vegan boolean not null default false,
  intolerance_lactose boolean not null default false,
  intolerance_gluten boolean not null default false,
  lipids_ratio real not null default 1.2,
  profile_completed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.users
  add column if not exists password_hash text not null default '';

create table if not exists public.tester_codes (
  id serial primary key,
  code text not null unique,
  is_used boolean not null default false,
  redeemed_by_user_id integer references public.users(id) on delete set null,
  activated_at timestamptz,
  expires_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.subscriptions (
  id serial primary key,
  user_id integer not null references public.users(id) on delete cascade,
  source text not null,
  status text not null,
  tester_code_id integer references public.tester_codes(id) on delete set null,
  current_period_start timestamptz not null,
  current_period_end timestamptz not null,
  cancel_at_period_end boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.hand_measurements (
  id serial primary key,
  user_id integer not null references public.users(id) on delete cascade,
  category text not null,
  estimated_surface_cm2 real not null,
  estimated_grams_ref real not null,
  manual_override_grams real,
  validated boolean not null default false,
  ai_notes text,
  photo_data_url text,
  created_at timestamptz not null default now()
);

create table if not exists public.daily_days (
  id serial primary key,
  user_id integer not null references public.users(id) on delete cascade,
  date text not null,
  is_training_day boolean not null default false,
  training_carb_bonus_claimed boolean not null default false,
  training_carb_choice text,
  protein_carryover_pending boolean not null default false,
  protein_carryover_grams real not null default 0,
  protein_carryover_note text,
  water_glasses integer not null default 0,
  updated_at timestamptz not null default now(),
  unique (user_id, date)
);

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'daily_days_user_id_date_key'
      and conrelid = 'public.daily_days'::regclass
  ) then
    alter table public.daily_days add constraint daily_days_user_id_date_key unique (user_id, date);
  end if;
end $$;

create table if not exists public.meals (
  id serial primary key,
  user_id integer not null references public.users(id) on delete cascade,
  date text not null,
  meal_type text not null,
  title text not null,
  items_json text not null,
  protein_g real not null default 0,
  carbs_g real not null default 0,
  fats_g real not null default 0,
  veggies_portions real not null default 0,
  calories real not null default 0,
  status text not null default 'conforme',
  protein_deficit_action text,
  confirmed_by_user boolean not null default true,
  is_favorite boolean not null default false,
  photo_data_url text,
  ai_confidence_note text,
  created_at timestamptz not null default now()
);

-- Index de performance
create index if not exists idx_meals_user_date on public.meals(user_id, date);
create index if not exists idx_meals_user_favorite on public.meals(user_id, is_favorite) where is_favorite = true;
create index if not exists idx_daily_days_user_date on public.daily_days(user_id, date);
create index if not exists idx_hand_measurements_user_created on public.hand_measurements(user_id, created_at desc);
create index if not exists idx_subscriptions_user_status on public.subscriptions(user_id, status);

-- Activation du Row Level Security (RLS) sur toutes les tables
alter table public.users enable row level security;
alter table public.tester_codes enable row level security;
alter table public.subscriptions enable row level security;
alter table public.hand_measurements enable row level security;
alter table public.daily_days enable row level security;
alter table public.meals enable row level security;

-- Règles de sécurité RLS (idempotentes)
drop policy if exists "users_select_own" on public.users;
create policy "users_select_own"
  on public.users for select
  using (auth.uid()::text = uid);

drop policy if exists "users_insert_own" on public.users;
create policy "users_insert_own"
  on public.users for insert
  with check (auth.uid()::text = uid);

drop policy if exists "users_update_own" on public.users;
create policy "users_update_own"
  on public.users for update
  using (auth.uid()::text = uid)
  with check (auth.uid()::text = uid);

drop policy if exists "subscriptions_select_own" on public.subscriptions;
create policy "subscriptions_select_own"
  on public.subscriptions for select
  using (
    exists (
      select 1 from public.users u
      where u.id = subscriptions.user_id and u.uid = auth.uid()::text
    )
  );

drop policy if exists "hand_measurements_all_own" on public.hand_measurements;
create policy "hand_measurements_all_own"
  on public.hand_measurements for all
  using (
    exists (
      select 1 from public.users u
      where u.id = hand_measurements.user_id and u.uid = auth.uid()::text
    )
  )
  with check (
    exists (
      select 1 from public.users u
      where u.id = hand_measurements.user_id and u.uid = auth.uid()::text
    )
  );

drop policy if exists "daily_days_all_own" on public.daily_days;
create policy "daily_days_all_own"
  on public.daily_days for all
  using (
    exists (
      select 1 from public.users u
      where u.id = daily_days.user_id and u.uid = auth.uid()::text
    )
  )
  with check (
    exists (
      select 1 from public.users u
      where u.id = daily_days.user_id and u.uid = auth.uid()::text
    )
  );

drop policy if exists "meals_all_own" on public.meals;
create policy "meals_all_own"
  on public.meals for all
  using (
    exists (
      select 1 from public.users u
      where u.id = meals.user_id and u.uid = auth.uid()::text
    )
  )
  with check (
    exists (
      select 1 from public.users u
      where u.id = meals.user_id and u.uid = auth.uid()::text
    )
  );

-- Initialisation des 5 codes testeurs
insert into public.tester_codes (code)
values
  ('SDAFREE1'),
  ('SDAFREE2'),
  ('SDAFREE3'),
  ('SDAFREE4'),
  ('SDAFREE5')
on conflict (code) do nothing;
