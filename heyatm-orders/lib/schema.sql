-- طلبات الهياتم - schema
create table if not exists settings (
  key text primary key,
  value text not null default ''
);

create table if not exists restaurants (
  id text primary key,
  name text not null,
  kind text not null default '',
  tagline text not null default '',
  hours text not null default '',
  whatsapp text not null default '',
  cover text not null default '',
  is_open boolean not null default true,
  token text unique,
  sort integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists menu_sections (
  id serial primary key,
  restaurant_id text not null references restaurants(id) on delete cascade,
  title text not null,
  sort integer not null default 0
);

create table if not exists menu_items (
  id serial primary key,
  section_id integer not null references menu_sections(id) on delete cascade,
  name text not null,
  description text not null default '',
  price numeric(10,2) not null default 0,
  img text not null default '',
  is_available boolean not null default true,
  sort integer not null default 0
);

create table if not exists orders (
  id serial primary key,
  public_id text unique not null,
  restaurant_id text not null references restaurants(id),
  customer_name text not null,
  customer_phone text not null,
  address text not null,
  note text not null default '',
  payment text not null default 'cash',
  transfer_ref text not null default '',
  subtotal numeric(10,2) not null default 0,
  commission numeric(10,2) not null default 0,
  status text not null default 'new',
  driver_id integer,
  assigned_at timestamptz,
  delivered_at timestamptz,
  delivered_by text,
  received_at timestamptz,
  created_at timestamptz not null default now()
);
alter table orders add column if not exists fulfilment text not null default 'restaurant';
create index if not exists orders_restaurant_idx on orders(restaurant_id, created_at desc);
create index if not exists orders_status_idx on orders(status, created_at desc);
create index if not exists orders_driver_idx on orders(driver_id, status);

create table if not exists order_items (
  id serial primary key,
  order_id integer not null references orders(id) on delete cascade,
  name text not null,
  price numeric(10,2) not null default 0,
  qty integer not null default 1
);

create table if not exists drivers (
  id serial primary key,
  name text not null,
  age integer,
  phone text not null default '',
  ride text not null default '',
  licence text not null default '',
  area text not null default '',
  free_time text not null default '',
  is_active boolean not null default true,
  token text unique,
  created_at timestamptz not null default now()
);

create table if not exists applications (
  id serial primary key,
  kind text not null,
  status text not null default 'pending',
  name text not null default '',
  phone text not null default '',
  payload jsonb not null default '{}'::jsonb,
  id_photo bytea,
  id_photo_mime text,
  created_at timestamptz not null default now(),
  decided_at timestamptz
);
create index if not exists applications_status_idx on applications(kind, status, created_at desc);

create table if not exists discounts (
  id serial primary key,
  scope text not null,
  restaurant_id text references restaurants(id) on delete cascade,
  item_id integer references menu_items(id) on delete cascade,
  kind text not null default 'percent',
  value numeric(10,2) not null default 0,
  is_active boolean not null default false,
  created_at timestamptz not null default now()
);
