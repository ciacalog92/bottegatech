---
name: gestionale-riparazioni
description: Progetta e modifica il gestionale interno Bottega Tech (riparazioni, clienti, dispositivi, magazzino ricambi, cassa) su stack statico HTML/JS + Supabase con RLS. Usala per nuove funzioni, schema dati, policy RLS, stati scheda, codice ritiro, soglie di riordino, export e backup. Piano prima del codice, vendite mai cancellate, ricevute di cortesia non fiscali.
---

# Gestionale riparazioni — Bottega Tech

Stack vincolante: **HTML/CSS/JS statico senza build + Supabase (Postgres, Auth, RLS)**.
Niente migrazione a framework senza approvazione esplicita di Calogero.
Schema esistente: `supabase/schema.sql` nel repo — parti da lì, non da zero.

## Metodo obbligatorio

1. **Piano prima del codice**: file toccati, tabelle/policy modificate, rischi, come tornare indietro. Per modifiche allo schema o irreversibili: aspetta l'ok.
2. **Backup/export prima** di toccare tabelle con dati veri.
3. **Verifica prima di dire "finito"**: login, flusso principale, console errori, screenshot desktop/mobile. Se non puoi verificare, dillo.
4. Modifiche additive allo schema; niente `DROP` su dati veri senza conferma esplicita.

## Moduli e confini

Cartelle esistenti nel repo (non rinominare senza motivo):
`riparazioni/`, `cassa/`, `controllo/`, `diagnosi/`, `impegni/`, `ricondizionati/`, `staff/`, `strumenti/`, `static/`.

- Ogni modulo legge/scrive solo le sue tabelle; la logica condivisa sta in `static/js/` (es. `auth.js` con SEDI e dominio email, come da LEGGIMI).
- Configurazione (sedi, dominio email) in un punto solo, mai sparsa nei file.

## Schema dati di riferimento

Tabelle tipiche (confronta con lo schema reale prima di proporre cambi):

- `profiles` — utenti staff collegati ad Auth: `id`, `nome`, `ruolo` (admin/staff), `sede`, attivo.
- `customers` — clienti: nome, telefono, email (minimizzati), note privacy, consenso marketing separato.
- `devices` — dispositivi del cliente: tipo, modello esatto, seriale/IMEI solo se serve davvero.
- `repair_tickets` — schede: cliente, dispositivo, guasto dichiarato, diagnosi, stato, preventivo, codice ritiro (hash o codice non indovinabile), date, tecnico assegnato.
- `parts` — ricambi a magazzino: codice, descrizione, modello compatibile, quantità, **soglia riordino**, costo, prezzo listino.
- `stock_movements` — movimenti magazzino: carico/scarico/rettifica con motivazione, chi, quando. Mai modificare quantità senza movimento.
- `quotes` — preventivi: righe, opzioni ricambio, validità, stato (inviato/accettato/rifiutato/scaduto).
- Vendite/cassa: righe con stato (completata/**annullata** con motivazione), mai cancellate.

Ogni tabella: `id uuid`, `created_at`, `updated_at`, dove ha senso `created_by`/`updated_by`.

## Stati scheda riparazione

Flusso consigliato (adatta a quello esistente, non duplicare stati simili):

```text
ricevuta → in diagnosi → preventivo inviato → approvato → in riparazione
→ in test → pronta per il ritiro → consegnata
rami: non riparabile / preventivo rifiutato / in attesa ricambio / annullata (con motivazione)
```

- Ogni cambio stato registra chi e quando (storico stati o almeno `updated_at` + nota).
- "Pronta per il ritiro" fa scattare la comunicazione al cliente (messaggio preparato, invio solo se il canale è attivo e approvato).
- Consegna solo con **codice ritiro** o documento: registrare chi ha ritirato.

## Codice ritiro e vista cliente

- Codice non sequenziale e non indovinabile (non `1, 2, 3...`).
- L'agente clienti (sito/WhatsApp) mostra lo stato **solo** a chi fornisce il codice ritiro (eventualmente + telefono). Mai ricerca per solo nome/cognome.
- Vista cliente minimizzata: stato, preventivo approvato, data pronta. Mai note interne, costi ricambi, margini.

## Magazzino ricambi

- Ogni ricambio ha **soglia minima**: sotto soglia compare in lista riordino.
- Scarico automatico (o guidato) quando il ricambio viene usato in una scheda; carico da acquisto con riferimento fornitore.
- Rettifiche solo con motivazione (inventario, danneggiato, reso).
- Distinguere livelli ricambio (Premium/Economy/Originale) come articoli diversi: mai mescolarli.
- Export CSV magazzino e lista riordino sempre disponibili.

## Cassa

- **Vendite mai cancellate**: annullo con stato, motivazione, operatore, timestamp. Totali giornalieri calcolati escludendo gli annullati ma mostrandoli nello storico.
- **Ricevute = ricevute di cortesia, NON fiscali**: dicitura chiara su ricevuta e interfaccia finché non c'è emissione fiscale vera.
- Chiusura giornata: totale per metodo di pagamento, numero vendite, annulli elencati.

## Sicurezza Supabase / RLS

- **RLS attiva su ogni tabella** esposta, senza eccezioni.
- Policy per ruolo: staff autenticato legge/scrive i dati operativi; admin gestisce utenti, listini, annulli critici; anon **non** legge tabelle interne.
- Eventuale accesso cliente (stato riparazione) tramite funzione/view dedicata e minimizzata, mai policy anon sulla tabella schede.
- `service_role`/secret key: mai nel frontend, mai nel repo. Anon/publishable key nel frontend ok solo con RLS corretta.
- Testa le policy come utente staff e come anon: una policy non testata è una policy sbagliata finché non provi il contrario.
- Primo admin impostato in Supabase come da LEGGIMI; nessuna scorciatoia nel codice.

## Privacy / GDPR

- Minimizzazione: solo dati necessari a riparazione e contatti.
- Codici di sblocco dispositivo: solo se indispensabili, visibili solo a staff, cancellati a lavoro finito.
- Export dati cliente e cancellazione/anonimizzazione su richiesta devono essere possibili.
- Niente dati clienti veri in commit, screenshot di test o seed: usa dati finti evidenti.

## Export e backup

- Export CSV per: clienti, schede, magazzino, vendite (con filtri data/stato).
- Backup periodico database Supabase documentato in una nota operativa: chi lo fa, dove sta, come si ripristina. Un backup mai provato a ripristinare non è un backup.

## Checklist fine lavoro

- [ ] Piano mostrato e, se serviva, approvato
- [ ] RLS attiva e policy testate (staff + anon)
- [ ] Nessun segreto nel codice/commit
- [ ] Vendite/schede/movimenti: annullo con traccia, nessuna cancellazione silenziosa
- [ ] Ricevute marcate "di cortesia, non fiscale"
- [ ] Flusso principale provato davvero (login → operazione → salvataggio → rilettura)
- [ ] Export CSV funzionante per i dati toccati
- [ ] Screenshot desktop + mobile allegati/ mostrati a Calogero
