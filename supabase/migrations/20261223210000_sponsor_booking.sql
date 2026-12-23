-- Sponsor booking: dates, bookings and the board's private view.
create table public.sponsor_slots (
  id uuid primary key default gen_random_uuid(),
  slot_date date not null,
  kind text not null check (kind in ('practice','event')),
  event_key text check (event_key in ('saint_sava','folklorama')),
  start_time time, end_time time,
  is_open boolean not null default true,
  unique (slot_date, kind),
  check ((kind = 'event') = (event_key is not null))
);
create table public.sponsor_bookings (
  id uuid primary key default gen_random_uuid(),
  slot_id uuid not null references public.sponsor_slots(id),
  package text not null check (package in ('practice','bronze','silver','gold')),
  amount_cents integer not null check (amount_cents > 0),
  display_name text not null, contact_name text not null, email text not null,
  phone text, message text, language text,
  status text not null default 'pending' check (status in ('pending','confirmed','cancelled')),
  donation_received boolean not null default false,
  notified_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index sponsor_one_per_practice on public.sponsor_bookings (slot_id) where package = 'practice' and status <> 'cancelled';
create index sponsor_bookings_slot on public.sponsor_bookings (slot_id);
create table public.sponsor_settings (key text primary key, value text not null);

-- Nobody reads or writes these tables from the browser. Everything goes through the functions below.
alter table public.sponsor_slots enable row level security;
alter table public.sponsor_bookings enable row level security;
alter table public.sponsor_settings enable row level security;
revoke all on public.sponsor_slots, public.sponsor_bookings, public.sponsor_settings from anon, authenticated;

insert into public.sponsor_slots (slot_date, kind, start_time, end_time)
select d::date, 'practice',
  case extract(isodow from d) when 2 then time '19:30' when 4 then time '18:15' else time '17:00' end,
  case extract(isodow from d) when 7 then time '20:00' else time '21:30' end
from generate_series(date '2027-01-10', date '2027-05-30', interval '1 day') d
where extract(isodow from d) in (2,4,7)
  and d::date not in (date '2027-01-24', date '2027-04-27', date '2027-04-29', date '2027-05-02');
insert into public.sponsor_slots (slot_date, kind, event_key) values
  ('2027-01-24','event','saint_sava'), ('2027-05-15','event','folklorama');
insert into public.sponsor_settings values
  ('board_key_sha256','c9e56ae8602240d5c1bcabe0160fe6b255a13b42e4954f5f0a9b71830f166781'),
  ('board_email','saintsavaoplenac@gmail.com');

-- Public calendar: only the display name, package and status ever leave the database.
create function public.get_sponsor_calendar() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', s.id, 'date', s.slot_date, 'kind', s.kind, 'event_key', s.event_key,
    'start', to_char(s.start_time,'HH24:MI'), 'end', to_char(s.end_time,'HH24:MI'),
    'bookable', s.is_open and s.slot_date >= (now() at time zone 'America/Toronto')::date + 2
      and (s.kind = 'event' or not exists (select 1 from public.sponsor_bookings x where x.slot_id = s.id and x.status <> 'cancelled')),
    'sponsors', coalesce((select jsonb_agg(jsonb_build_object('name', b.display_name, 'package', b.package, 'status', b.status) order by b.amount_cents desc, b.created_at)
      from public.sponsor_bookings b where b.slot_id = s.id and b.status <> 'cancelled'), '[]'::jsonb)
  ) order by s.slot_date), '[]'::jsonb) from public.sponsor_slots s
$$;

create function public.book_sponsorship(
  p_package text, p_display_name text, p_contact_name text, p_email text,
  p_slot_id uuid default null, p_phone text default null, p_message text default null,
  p_language text default null, p_website text default null
) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare
  v_name text := regexp_replace(btrim(coalesce(p_display_name,'')), '\s+', ' ', 'g');
  v_contact text := regexp_replace(btrim(coalesce(p_contact_name,'')), '\s+', ' ', 'g');
  v_email text := lower(btrim(coalesce(p_email,'')));
  v_kind text; v_amount int; v_slot public.sponsor_slots; v_id uuid;
  v_first date := (now() at time zone 'America/Toronto')::date + 2;
begin
  if coalesce(p_website,'') <> '' then return jsonb_build_object('ok',false,'error','invalid'); end if;
  -- The price is set here. Nothing the browser sends can change it.
  v_amount := case p_package when 'practice' then 20000 when 'bronze' then 50000 when 'silver' then 100000 when 'gold' then 200000 end;
  if v_amount is null then return jsonb_build_object('ok',false,'error','invalid'); end if;
  v_kind := case when p_package = 'practice' then 'practice' else 'event' end;
  if length(v_name) not between 2 and 60 or v_name ~* '(https?:|www\.|[@<>])' then return jsonb_build_object('ok',false,'error','name'); end if;
  if length(v_contact) not between 2 and 80 then return jsonb_build_object('ok',false,'error','contact'); end if;
  if length(v_email) > 200 or v_email !~ '^[^@\s<>,;"]+@[^@\s<>,;"]+\.[a-z]{2,}$' then return jsonb_build_object('ok',false,'error','email'); end if;
  if length(coalesce(p_phone,'')) > 40 or length(coalesce(p_message,'')) > 500 then return jsonb_build_object('ok',false,'error','invalid'); end if;

  perform pg_advisory_xact_lock(727401);  -- one booking at a time, so limits and dates cannot race
  if (select count(*) from public.sponsor_bookings where email = v_email and created_at > now() - interval '24 hours') >= 3
    or (select count(*) from public.sponsor_bookings where created_at > now() - interval '1 hour') >= 20
  then return jsonb_build_object('ok',false,'error','limit'); end if;

  select s.* into v_slot from public.sponsor_slots s
  where s.kind = v_kind and s.is_open and s.slot_date >= v_first and (p_slot_id is null or s.id = p_slot_id)
    and (v_kind = 'event' or not exists (select 1 from public.sponsor_bookings b where b.slot_id = s.id and b.status <> 'cancelled'))
  order by s.slot_date limit 1;
  if not found then return jsonb_build_object('ok',false,'error','taken'); end if;

  begin
    insert into public.sponsor_bookings (slot_id, package, amount_cents, display_name, contact_name, email, phone, message, language)
    values (v_slot.id, p_package, v_amount, v_name, v_contact, v_email, nullif(btrim(p_phone),''), nullif(btrim(p_message),''), left(p_language,12))
    returning id into v_id;
  exception when unique_violation then return jsonb_build_object('ok',false,'error','taken');
  end;
  return jsonb_build_object('ok',true,'id',v_id,'slot_id',v_slot.id,'date',v_slot.slot_date,'package',p_package,'amount',v_amount/100,'name',v_name);
end $$;

-- The board's page. Needs the private board key.
create function public.sponsor_board(p_key text, p_action text default 'list', p_id uuid default null, p_value boolean default null)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
begin
  if encode(sha256(convert_to(coalesce(p_key,''),'UTF8')),'hex') is distinct from (select value from public.sponsor_settings where key = 'board_key_sha256') then
    perform pg_sleep(0.6); return jsonb_build_object('ok',false,'error','key');
  end if;
  if p_action = 'confirm' then update public.sponsor_bookings set status = 'confirmed' where id = p_id and status <> 'cancelled';
  elsif p_action = 'donation' then update public.sponsor_bookings set donation_received = coalesce(p_value,false) where id = p_id;
  elsif p_action = 'cancel' then update public.sponsor_bookings set status = 'cancelled' where id = p_id;
  elsif p_action = 'slot_open' then update public.sponsor_slots set is_open = coalesce(p_value,true) where id = p_id;
  elsif p_action <> 'list' then return jsonb_build_object('ok',false,'error','action'); end if;
  return jsonb_build_object('ok',true,
    'bookings', coalesce((select jsonb_agg(to_jsonb(b) || jsonb_build_object('date',s.slot_date,'event_key',s.event_key) order by s.slot_date, b.created_at)
      from public.sponsor_bookings b join public.sponsor_slots s on s.id = b.slot_id), '[]'::jsonb),
    'slots', (select jsonb_agg(jsonb_build_object('id',id,'date',slot_date,'kind',kind,'event_key',event_key,'is_open',is_open) order by slot_date) from public.sponsor_slots));
end $$;

revoke all on function public.get_sponsor_calendar(), public.book_sponsorship(text,text,text,text,uuid,text,text,text,text), public.sponsor_board(text,text,uuid,boolean) from public;
grant execute on function public.get_sponsor_calendar(), public.book_sponsorship(text,text,text,text,uuid,text,text,text,text), public.sponsor_board(text,text,uuid,boolean) to anon, authenticated, service_role;
