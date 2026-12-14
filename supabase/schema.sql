-- BottegaTech · schema completo del database (Supabase / Postgres)
-- Da eseguire una volta sola su un progetto Supabase nuovo: SQL Editor → incolla → Run.
-- Ruoli degli utenti (in app_metadata.role): 'negozio' (dipendenti) e 'admin' (titolare).

-- ---------------------------------------------------------------- ruoli
create or replace function public.ig_ruolo()
returns text language sql stable security definer set search_path = ''
as $$ select coalesce((select raw_app_meta_data->>'role' from auth.users where id = auth.uid()), '') $$;
revoke all on function public.ig_ruolo() from public, anon;
grant execute on function public.ig_ruolo() to authenticated;

create or replace function public.ig_utenti()
returns table (id uuid, email text, ruolo text, provider text, creato timestamptz, ultimo_accesso timestamptz)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if public.ig_ruolo() <> 'admin' then raise exception 'solo amministratore' using errcode = '42501'; end if;
  return query
    select u.id, u.email::text, coalesce(u.raw_app_meta_data->>'role',''),
           coalesce(u.raw_app_meta_data->>'provider',''), u.created_at, u.last_sign_in_at
    from auth.users u order by u.created_at;
end $$;
revoke all on function public.ig_utenti() from public, anon;
grant execute on function public.ig_utenti() to authenticated;

create or replace function public.ig_set_ruolo(utente uuid, nuovo text)
returns void language plpgsql volatile security definer set search_path = ''
as $$
begin
  if public.ig_ruolo() <> 'admin' then raise exception 'solo amministratore' using errcode = '42501'; end if;
  if nuovo not in ('', 'negozio', 'admin') then raise exception 'ruolo non valido'; end if;
  if utente = auth.uid() and nuovo <> 'admin' then raise exception 'non puoi togliere il ruolo amministratore a te stesso'; end if;
  update auth.users
     set raw_app_meta_data = case when nuovo = '' then coalesce(raw_app_meta_data,'{}'::jsonb) - 'role'
                                  else coalesce(raw_app_meta_data,'{}'::jsonb) || jsonb_build_object('role', nuovo) end
   where id = utente;
end $$;
revoke all on function public.ig_set_ruolo(uuid, text) from public, anon;
grant execute on function public.ig_set_ruolo(uuid, text) to authenticated;

create or replace function public.ig_elimina_utente(utente uuid)
returns void language plpgsql volatile security definer set search_path = ''
as $$
begin
  if public.ig_ruolo() <> 'admin' then raise exception 'solo amministratore' using errcode = '42501'; end if;
  if utente = auth.uid() then raise exception 'non puoi eliminare il tuo account'; end if;
  if (select raw_app_meta_data->>'role' from auth.users where id = utente) = 'admin'
     and (select count(*) from auth.users where raw_app_meta_data->>'role' = 'admin') <= 1 then
    raise exception 'deve restare almeno un amministratore';
  end if;
  delete from auth.users where id = utente;
end $$;
revoke all on function public.ig_elimina_utente(uuid) from public, anon;
grant execute on function public.ig_elimina_utente(uuid) to authenticated;

-- ---------------------------------------------------------------- ordini ricondizionati
create table if not exists public.ordini (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  order_date text, customer_nome text, customer_cognome text, customer_cellulare text, customer_email text,
  sede text, total numeric, data jsonb not null default '{}'::jsonb,
  numero bigint generated always as identity,
  stato text not null default 'ordinato' check (stato in ('ordinato','spedito','arrivato','ritirato','annullato')),
  corriere text, tracking text, tracking_url text,
  vendita_id uuid, pagato_il timestamptz,
  storia jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);
create index if not exists ordini_created_at_idx on public.ordini (created_at desc);

-- ---------------------------------------------------------------- impegni clienti
create table if not exists public.impegni (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  sede text not null,
  data date not null default current_date,
  tipo text, modello text, codice text,
  pezzo text not null, qualita text, colore text,
  pezzi jsonb not null default '[]'::jsonb,
  cliente_nome text, cliente_cognome text, cliente_cell text,
  acconto numeric(10,2) not null default 0,
  totale numeric(10,2) not null default 0,
  note text,
  stato text not null default 'da_ordinare' check (stato in ('da_ordinare','ordinato','arrivato','avvisato','chiuso')),
  storia jsonb not null default '[]'::jsonb,
  creato_da text default (auth.jwt() ->> 'email')
);
create index if not exists impegni_sede_created_idx on public.impegni (sede, created_at desc);

-- ---------------------------------------------------------------- riparazioni
create table if not exists public.riparazioni (
  id uuid primary key default gen_random_uuid(),
  numero bigint generated always as identity,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  sede text not null,
  cliente_nome text, cliente_cognome text not null, cliente_cell text, cliente_email text,
  tipo text, modello text, codice text, seriale text, colore text, codice_sblocco text,
  accessori text, condizioni text,
  difetto text not null,
  preventivo numeric(10,2) not null default 0,
  acconto numeric(10,2) not null default 0,
  consegna_prevista date,
  note text, firma text,
  stato text not null default 'accettata'
    check (stato in ('accettata','diagnosi','attesa_ricambi','in_lavorazione','pronta','consegnata','non_riparabile','annullata')),
  storia jsonb not null default '[]'::jsonb,
  creato_da text default (auth.jwt() ->> 'email')
);
create index if not exists riparazioni_sede_created_idx on public.riparazioni (sede, created_at desc);

-- ---------------------------------------------------------------- cassa
create table if not exists public.vendite (
  id uuid primary key default gen_random_uuid(),
  numero bigint generated always as identity,
  created_at timestamptz not null default now(),
  sede text not null,
  righe jsonb not null default '[]'::jsonb,          -- [{d: descrizione, q: quantità, p: prezzo unitario €}]
  subtotale numeric(10,2) not null default 0,
  sconto numeric(10,2) not null default 0,
  totale numeric(10,2) not null check (totale >= 0),
  pagamento text not null check (pagamento in ('contanti','carta','misto')),
  contanti numeric(10,2) not null default 0,
  carta numeric(10,2) not null default 0,
  ricevuto numeric(10,2) not null default 0,
  resto numeric(10,2) not null default 0,
  cliente text,
  riparazione_id uuid references public.riparazioni(id) on delete set null,
  riparazione_tipo text check (riparazione_tipo in ('acconto','saldo')),
  ordine_id uuid references public.ordini(id) on delete set null,
  stato text not null default 'pagata' check (stato in ('pagata','annullata')),
  annullata_da text, annullata_il timestamptz,
  creato_da text default (auth.jwt() ->> 'email'),
  constraint vendite_righe check (jsonb_typeof(righe) = 'array' and octet_length(righe::text) < 20000)
);
create index if not exists vendite_sede_created_idx on public.vendite (sede, created_at desc);
create index if not exists vendite_riparazione_idx on public.vendite (riparazione_id);
create index if not exists vendite_ordine_idx on public.vendite (ordine_id);
alter table public.ordini drop constraint if exists ordini_vendita_fk;
alter table public.ordini add constraint ordini_vendita_fk foreign key (vendita_id) references public.vendite(id) on delete set null;

create table if not exists public.prodotti_cassa (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  prezzo numeric(10,2) not null default 0,
  ordine int not null default 0,
  updated_at timestamptz not null default now()
);

create table if not exists public.chiusure (
  id uuid primary key default gen_random_uuid(),
  sede text not null,
  giorno date not null,
  vendite int not null default 0,
  totale numeric(10,2) not null default 0,
  contanti numeric(10,2) not null default 0,
  carta numeric(10,2) not null default 0,
  fondo numeric(10,2) not null default 0,
  contati numeric(10,2),
  differenza numeric(10,2),
  note text,
  creato_da text default (auth.jwt() ->> 'email'),
  updated_at timestamptz not null default now(),
  unique (sede, giorno)
);

-- ---------------------------------------------------------------- diagnosi: test dal telefono (pagina aperta dal QR, senza accesso)
create table if not exists public.diagnosi_test (
  id uuid primary key,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  esiti jsonb not null default '{}'::jsonb,
  info jsonb not null default '{}'::jsonb,
  constraint diagnosi_test_dimensione check (octet_length(esiti::text) < 8000 and octet_length(info::text) < 2000)
);

-- ---------------------------------------------------------------- permessi
do $$
declare t text;
begin
  foreach t in array array['ordini','impegni','riparazioni','vendite','prodotti_cassa','chiusure'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "%s: utenti autorizzati" on public.%I', t, t);
    execute format('create policy "%s: utenti autorizzati" on public.%I for all to authenticated using (public.ig_ruolo() in (''negozio'',''admin'')) with check (public.ig_ruolo() in (''negozio'',''admin''))', t, t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

-- le vendite non si cancellano: si annullano (resta traccia). Solo l'amministratore può eliminarle.
drop policy if exists "vendite: utenti autorizzati" on public.vendite;
create policy "vendite: lettura" on public.vendite for select to authenticated using (public.ig_ruolo() in ('negozio','admin'));
create policy "vendite: nuova" on public.vendite for insert to authenticated with check (public.ig_ruolo() in ('negozio','admin') and stato = 'pagata');
create policy "vendite: annullo" on public.vendite for update to authenticated using (public.ig_ruolo() in ('negozio','admin')) with check (public.ig_ruolo() in ('negozio','admin'));
create policy "vendite: elimina solo admin" on public.vendite for delete to authenticated using (public.ig_ruolo() = 'admin');

alter table public.diagnosi_test enable row level security;
drop policy if exists "diagnosi_test: lettura sessione recente" on public.diagnosi_test;
drop policy if exists "diagnosi_test: crea sessione" on public.diagnosi_test;
drop policy if exists "diagnosi_test: aggiorna sessione recente" on public.diagnosi_test;
create policy "diagnosi_test: lettura sessione recente" on public.diagnosi_test
  for select to anon, authenticated using (created_at > now() - interval '1 day');
create policy "diagnosi_test: crea sessione" on public.diagnosi_test
  for insert to anon, authenticated with check (true);
create policy "diagnosi_test: aggiorna sessione recente" on public.diagnosi_test
  for update to anon, authenticated using (created_at > now() - interval '1 day') with check (created_at > now() - interval '1 day');
revoke all on public.diagnosi_test from anon, authenticated;
grant select, insert, update on public.diagnosi_test to anon, authenticated;

-- prodotti rapidi iniziali della cassa (si cambiano dalla Cassa → Modifica)
insert into public.prodotti_cassa (nome, prezzo, ordine)
select * from (values ('Vetro temperato', 15, 0), ('Cover', 20, 1), ('Cavo di ricarica', 15, 2), ('Alimentatore', 25, 3),
                      ('Diagnosi', 20, 4), ('Trasferimento dati', 30, 5), ('Pulizia connettore', 10, 6), ('Installazione pellicola', 5, 7)) v
where not exists (select 1 from public.prodotti_cassa);

-- Primo amministratore: dopo aver creato il tuo utente (Authentication → Users → Add user),
-- esegui questa riga con la tua email:
-- update auth.users set raw_app_meta_data = coalesce(raw_app_meta_data,'{}'::jsonb) || '{"role":"admin"}' where email = 'TUA-EMAIL';

-- Primo amministratore automatico: l'utente con questa email riceve il ruolo admin appena creato
create or replace function public.bt_primo_admin()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if lower(new.email) = 'ciacciocalogero.work@gmail.com' then
    new.raw_app_meta_data := coalesce(new.raw_app_meta_data, '{}'::jsonb) || '{"role":"admin"}'::jsonb;
  end if;
  return new;
end $$;
revoke all on function public.bt_primo_admin() from public, anon, authenticated;
drop trigger if exists bt_primo_admin on auth.users;
create trigger bt_primo_admin before insert or update of email on auth.users
  for each row execute function public.bt_primo_admin();
