-- Supabase schema for SEAWAVE coral monitoring dashboard
-- Run this in the Supabase SQL editor for your project.

-- 1. Core user storage (accounts)
create table if not exists accounts (
  username text primary key,
  password text not null,
  created_at timestamptz not null default now()
);

-- 2. Devices table: each device belongs to a user (one-to-many)
create table if not exists devices (
  id text primary key,
  owner_username text references accounts(username) on delete cascade,
  name text,
  created_at timestamptz not null default now(),
  last_lat double precision,
  last_lng double precision,
  last_seen timestamptz,
  last_buoy_temp numeric,
  last_battery int
);

-- 3. Consolidated metric readings table (one row per 10-minute sample per device)
-- Stores ph, temperature, salinity, location and buoy/battery metadata together
create table if not exists readings (
  id bigserial primary key,
  device_id text references devices(id) on delete cascade,
  timestamp timestamptz not null default now(),
  ph numeric,
  temperature numeric,
  salinity numeric,
  lat double precision,
  lng double precision,
  buoy_temp numeric,
  battery int
);

create index if not exists readings_device_ts_idx on readings (device_id, timestamp desc);

-- 4. Images: store references to photos captured with each sample
-- It's recommended to use Supabase Storage to store the binary files and keep path references here
create table if not exists images (
  id bigserial primary key,
  device_id text references devices(id) on delete cascade,
  reading_id bigint references readings(id) on delete cascade,
  slot smallint not null,
  storage_path text not null,
  created_at timestamptz not null default now()
);

create index if not exists images_device_reading_idx on images (device_id, reading_id, slot);

-- 5. Profiles (optional): convenience table to store UI preferences. Devices are canonical in `devices`.
create table if not exists profiles (
  username text primary key references accounts(username) on delete cascade,
  active_device_id text
);

-- 6. Row Level Security / Policies for anon client access (use carefully)
-- Enable RLS and add permissive policies for demo projects. For production, craft stricter policies.

alter table if exists accounts enable row level security;
DO $$ BEGIN
  CREATE POLICY "Public access to accounts" ON accounts
    FOR ALL USING (true) WITH CHECK (true);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

alter table if exists devices enable row level security;
DO $$ BEGIN
  CREATE POLICY "Public access to devices" ON devices
    FOR ALL USING (true) WITH CHECK (true);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

alter table if exists readings enable row level security;
DO $$ BEGIN
  CREATE POLICY "Public access to readings" ON readings
    FOR ALL USING (true) WITH CHECK (true);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

alter table if exists images enable row level security;
DO $$ BEGIN
  CREATE POLICY "Public access to images" ON images
    FOR ALL USING (true) WITH CHECK (true);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

alter table if exists profiles enable row level security;
DO $$ BEGIN
  CREATE POLICY "Public access to profiles" ON profiles
    FOR ALL USING (true) WITH CHECK (true);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 7. Demo data example (optional)
insert into accounts (username, password)
values ('demo', 'demo123')
on conflict do nothing;

insert into devices (id, owner_username, name, last_lat, last_lng, last_seen)
values ('DEMO0001', 'demo', 'Guardian-DEMO', 6.135090826543416, 80.09930888452736, now())
on conflict do nothing;

insert into profiles (username, active_device_id)
values ('demo', 'DEMO0001')
on conflict do nothing;

-- insert a sample reading (the device would normally insert many rows over time)
insert into readings (device_id, timestamp, ph, temperature, salinity, lat, lng, buoy_temp, battery)
values ('DEMO0001', now() - interval '1 hour', 8.2, 28.5, 33.5, 6.135090826543416, 80.09930888452736, 26.3, 87);

insert into readings (device_id, timestamp, ph, temperature, salinity, lat, lng, buoy_temp, battery)
values ('DEMO0001', now() - interval '50 minutes', 8.1, 29.1, 34.0, 6.135090826543416, 80.09930888452736, 26.4, 86);

-- Example image references (assumes you upload actual images to a storage bucket and set storage_path accordingly)
insert into images (device_id, reading_id, slot, storage_path)
values ( 'DEMO0001', 1, 1, 'device-images/DEMO0001/2026-07-30-0818-1.jpg'),
       ( 'DEMO0001', 1, 2, 'device-images/DEMO0001/2026-07-30-0818-2.jpg'),
       ( 'DEMO0001', 1, 3, 'device-images/DEMO0001/2026-07-30-0818-3.jpg'),
       ( 'DEMO0001', 1, 4, 'device-images/DEMO0001/2026-07-30-0818-4.jpg');
