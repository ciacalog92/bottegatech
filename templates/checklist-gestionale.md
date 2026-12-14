# Checklist gestionale — Bottega Tech

Da usare per ogni nuova funzione o modifica a cassa, riparazioni, magazzino, staff.
Stack: HTML/CSS/JS statico + Supabase. Piano prima del codice.

## Prima di iniziare

- [ ] Piano scritto: file toccati, tabelle/policy modificate, rischi, ritorno indietro
- [ ] Modifica schema o irreversibile: ok esplicito di Calogero ottenuto
- [ ] Backup/export delle tabelle toccate fatto e salvato fuori dal repo
- [ ] Dati di test finti ed evidenti; nessun dato cliente vero in seed/screenshot

## Database e sicurezza

- [ ] RLS attiva su ogni tabella nuova o modificata
- [ ] Policy per ruolo (admin/staff); anon senza accesso alle tabelle interne
- [ ] Policy testate come staff **e** come anon (lettura e scrittura)
- [ ] `service_role`/secret key assente da frontend, repo, commit, chat
- [ ] Anon/publishable key nel frontend solo con RLS corretta
- [ ] Nessun `DROP` distruttivo senza conferma + backup
- [ ] `created_at` / `updated_at` / `created_by` dove ha senso

## Integrità operativa

- [ ] Vendite: annullo con motivazione, mai cancellazione
- [ ] Schede riparazione: cambi stato tracciati (chi/quando), annullo motivato
- [ ] Magazzino: quantità cambiate solo tramite movimenti con motivazione
- [ ] Soglie riordino impostate sui ricambi principali
- [ ] Codice ritiro non sequenziale; stato cliente solo con codice
- [ ] Ricevute marcate "ricevuta di cortesia — non fiscale"
- [ ] Prezzi da listino approvato, mai inventati nel codice o nei seed

## Privacy

- [ ] Dati raccolti minimizzati; codici sblocco solo se indispensabili e poi cancellati
- [ ] Vista cliente senza note interne, costi o margini
- [ ] Export dati cliente e cancellazione/anonimizzazione possibili

## Verifica finale

- [ ] Flusso provato davvero: login → operazione → salvataggio → rilettura
- [ ] Casi limite provati: annullo, errore di rete, utente senza permessi
- [ ] Console senza errori; screenshot desktop + mobile
- [ ] Export CSV dei dati toccati funzionante
- [ ] Commit piccolo, messaggio chiaro in italiano, nessun segreto/dato vero
- [ ] Deploy solo con ok; dopo il deploy ricontrollo rapido in produzione
