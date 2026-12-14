-- =====================================================================
-- Bottega Tech — schema Supabase di RIFERIMENTO per il gestionale riparazioni
-- =====================================================================
-- ATTENZIONE: nel repo ciacalog92/bottegatech esiste gia' supabase/schema.sql.
-- Questo file e' SOLO un template da confrontare con quello esistente:
-- NON eseguirlo sopra lo schema reale e NON usarlo in produzione senza
-- revisione, backup e test delle policy RLS.
--
-- Principi:
--   * RLS attiva su ogni tabella;
--   * accesso solo a staff autenticato (ruoli in public.profiles);
--   * anon non legge le tabelle interne;
--   * niente DELETE su schede/preventivi/movimenti: si annulla con traccia;
--   * service_role bypassa la RLS: mai nel frontend o nel repo.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- Profili staff (collegati a Supabase Auth)
-- Il primo admin va impostato manualmente in Supabase, come da LEGGIMI.
-- ---------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  nome text not null,
  ruolo text not null default 'staff' check (ruolo in ('admin', 'staff')),
  sede text,
  attivo boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Funzioni di controllo ruolo.
-- SECURITY DEFINER per evitare ricorsione nelle policy su profiles;
-- search_path fissato per sicurezza.
create or replace function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and attivo = true
  );
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and attivo = true and ruolo = 'admin'
  );
$$;

-- ---------------------------------------------------------------------
-- Clienti (dati minimizzati)
-- ---------------------------------------------------------------------
create table if not exists public.customers (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  telefono text,
  email text,
  note text,
  consenso_marketing boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references public.profiles (id)
);

-- ---------------------------------------------------------------------
-- Dispositivi del cliente
-- Seriale/IMEI solo se serve davvero alla riparazione.
-- ---------------------------------------------------------------------
create table if not exists public.devices (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers (id),
  tipo text not null check (tipo in ('iphone', 'ipad', 'mac', 'altro')),
  modello text not null,
  seriale text,
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Schede riparazione
-- codice ritiro: salvare un hash o un codice non indovinabile,
-- mai una sequenza prevedibile. Stato cliente solo con codice ritiro.
-- ---------------------------------------------------------------------
create table if not exists public.repair_tickets (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers (id),
  device_id uuid references public.devices (id),
  guasto_dichiarato text not null,
  diagnosi text,
  stato text not null default 'ricevuta' check (stato in (
    'ricevuta', 'in_diagnosi', 'preventivo_inviato', 'approvata',
    'in_attesa_ricambio', 'in_riparazione', 'in_test',
    'pronta_ritiro', 'consegnata',
    'preventivo_rifiutato', 'non_riparabile', 'annullata'
  )),
  motivo_annullo text,
  preventivo_euro numeric(10,2),
  codice_ritiro_hash text,
  tecnico_id uuid references public.profiles (id),
  data_pronta timestamptz,
  data_consegna timestamptz,
  ritirato_da text,
  note_interne text, -- mai visibili al cliente
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references public.profiles (id),
  constraint annullo_con_motivo check (
    stato <> 'annullata' or motivo_annullo is not null
  )
);

-- ---------------------------------------------------------------------
-- Ricambi a magazzino (livelli Premium/Economy/Originale = articoli distinti)
-- ---------------------------------------------------------------------
create table if not exists public.parts (
  id uuid primary key default gen_random_uuid(),
  codice text unique,
  descrizione text not null,
  modello_compatibile text,
  livello text check (livello in ('premium', 'economy', 'originale', 'altro')),
  quantita integer not null default 0 check (quantita >= 0),
  soglia_riordino integer not null default 1 check (soglia_riordino >= 0),
  costo_euro numeric(10,2),
  prezzo_listino_euro numeric(10,2),
  fornitore text,
  attivo boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Movimenti magazzino: la quantita' cambia solo tramite movimento motivato
-- ---------------------------------------------------------------------
create table if not exists public.stock_movements (
  id uuid primary key default gen_random_uuid(),
  part_id uuid not null references public.parts (id),
  tipo text not null check (tipo in ('carico', 'scarico', 'rettifica', 'reso')),
  quantita integer not null check (quantita <> 0),
  motivo text not null,
  repair_ticket_id uuid references public.repair_tickets (id),
  created_at timestamptz not null default now(),
  created_by uuid references public.profiles (id)
);

-- ---------------------------------------------------------------------
-- Preventivi (righe in JSONB per semplicita' nel template;
-- valutare tabella righe separata se servono report dettagliati)
-- ---------------------------------------------------------------------
create table if not exists public.quotes (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid references public.customers (id),
  repair_ticket_id uuid references public.repair_tickets (id),
  righe jsonb not null default '[]'::jsonb,
  totale_euro numeric(10,2),
  stato text not null default 'bozza' check (stato in (
    'bozza', 'inviato', 'accettato', 'rifiutato', 'scaduto', 'annullato'
  )),
  valido_fino date,
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references public.profiles (id)
);

-- Indici utili per ricerche frequenti
create index if not exists idx_tickets_customer on public.repair_tickets (customer_id);
create index if not exists idx_tickets_stato on public.repair_tickets (stato);
create index if not exists idx_devices_customer on public.devices (customer_id);
create index if not exists idx_movements_part on public.stock_movements (part_id);
create index if not exists idx_parts_soglia on public.parts (quantita, soglia_riordino);

-- =====================================================================
-- Row Level Security: attiva ovunque, accesso solo staff autenticato
-- =====================================================================
alter table public.profiles enable row level security;
alter table public.customers enable row level security;
alter table public.devices enable row level security;
alter table public.repair_tickets enable row level security;
alter table public.parts enable row level security;
alter table public.stock_movements enable row level security;
alter table public.quotes enable row level security;

-- profiles: ognuno legge il proprio profilo; admin gestisce tutti.
-- Nota: creare le policy solo se non esistono gia' (confrontare con lo schema reale).
create policy "profiles_select_proprio_o_admin"
  on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_admin());

create policy "profiles_admin_insert"
  on public.profiles for insert to authenticated
  with check (public.is_admin());

create policy "profiles_admin_update"
  on public.profiles for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- Tabelle operative: staff legge/inserisce/aggiorna. Nessuna DELETE:
-- schede, preventivi e movimenti si annullano/correggono con traccia.
create policy "customers_staff_select" on public.customers
  for select to authenticated using (public.is_staff());
create policy "customers_staff_insert" on public.customers
  for insert to authenticated with check (public.is_staff());
create policy "customers_staff_update" on public.customers
  for update to authenticated using (public.is_staff()) with check (public.is_staff());

create policy "devices_staff_select" on public.devices
  for select to authenticated using (public.is_staff());
create policy "devices_staff_insert" on public.devices
  for insert to authenticated with check (public.is_staff());
create policy "devices_staff_update" on public.devices
  for update to authenticated using (public.is_staff()) with check (public.is_staff());

create policy "tickets_staff_select" on public.repair_tickets
  for select to authenticated using (public.is_staff());
create policy "tickets_staff_insert" on public.repair_tickets
  for insert to authenticated with check (public.is_staff());
create policy "tickets_staff_update" on public.repair_tickets
  for update to authenticated using (public.is_staff()) with check (public.is_staff());

create policy "parts_staff_select" on public.parts
  for select to authenticated using (public.is_staff());
create policy "parts_staff_insert" on public.parts
  for insert to authenticated with check (public.is_staff());
create policy "parts_staff_update" on public.parts
  for update to authenticated using (public.is_staff()) with check (public.is_staff());

create policy "movements_staff_select" on public.stock_movements
  for select to authenticated using (public.is_staff());
create policy "movements_staff_insert" on public.stock_movements
  for insert to authenticated with check (public.is_staff());
-- Movimenti non modificabili: correzione con nuovo movimento di rettifica.

create policy "quotes_staff_select" on public.quotes
  for select to authenticated using (public.is_staff());
create policy "quotes_staff_insert" on public.quotes
  for insert to authenticated with check (public.is_staff());
create policy "quotes_staff_update" on public.quotes
  for update to authenticated using (public.is_staff()) with check (public.is_staff());

-- Nessuna policy per anon: le tabelle interne non sono leggibili da fuori.
-- L'eventuale stato riparazione per il cliente va esposto con una
-- funzione/view dedicata e minimizzata, verificando il codice ritiro,
-- mai con una policy anon su repair_tickets.
