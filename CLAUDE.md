# CLAUDE.md — Bottega Tech (Siena)

Regole di progetto per Claude Code. Valgono per sito pubblico e gestionale interno.
Se una richiesta contraddice queste regole, fermati e segnalalo a Calogero prima di procedere.

## Chi siamo

- Attività proposta a Siena: **riparazioni Mac, iPhone, iPad** + **siti web** + **gestionali** per piccole attività.
- Nome in bozza: **BOTTEGA • TECH** (non ancora definitivo). Online usare sempre il differenziatore: **Bottega Tech Siena**.
- Titolare: Calogero Ciaccio. Lingua di lavoro e dei testi: **italiano**, diretto e concreto, senza frasi da brochure.
- Il negozio **non è ancora aperto**: niente "dal 20xx", niente recensioni, niente numeri di clienti inventati.

## Brand

- Nero e oro vintage, stile vecchia insegna italiana: fondo nero, oro invecchiato, bordi sottili dorati.
- Minimalista: il nome è il protagonista, niente decorazioni inutili.
- **Leggibilità prima dell'effetto**: contrasto sufficiente, testo mai oro chiaro su bianco, dimensioni leggibili da telefono.
- Font con carattere da insegna solo per titoli/logo; testo corrente in un sans pulito e leggibile.

## Stack — regola madre

- Sito **statico HTML/CSS/JS senza build**, pubblicato (GitHub Pages oggi; Vercel/Cloudflare Pages possibili).
- Backend: **Supabase** (Postgres + Auth + RLS). Schema esistente in `supabase/schema.sql`.
- **Non migrare a Next.js/React/TypeScript/bundler senza approvazione esplicita di Calogero.** Se pensi che serva, proponilo con pro/contro e costi, poi aspetta la decisione.
- Niente dipendenze nuove senza dirlo prima: ogni libreria aggiunta va giustificata (peso, manutenzione, alternativa in vanilla JS).
- Modifiche piccole e mirate: non riscrivere file interi se basta toccare una funzione. Mantieni stile e nomi esistenti nel repo.

Struttura del repo (non rinominare cartelle senza motivo):

```text
cassa/ controllo/ diagnosi/ impegni/ ricondizionati/ riparazioni/ staff/ static/ strumenti/ supabase/
index.html home.js LEGGIMI.md
```

## Regole sito pubblico

- **Mobile-first**: la maggior parte dei clienti arriva da telefono. Ogni pagina va controllata a ~390px di larghezza.
- **CTA sempre visibili**: chiama (link `tel:`), WhatsApp (link `wa.me` con messaggio precompilato), indicazioni stradali. Numero e indirizzo solo se confermati da Calogero: mai inventati.
- **SEO locale**: title e description unici per pagina con servizio + Siena (es. "Riparazione iPhone a Siena — Bottega Tech"); un solo H1 per pagina; testi veri sui servizi, niente keyword stuffing.
- Dati strutturati `LocalBusiness` (schema.org) solo con dati reali e confermati.
- **Niente dati inventati**: recensioni, garanzie, tempi, prezzi, certificazioni Apple/IRP, anni di esperienza. Se un dato manca, lascia un placeholder evidente `[DA CONFERMARE]` e segnalalo.
- Prezzi sul sito solo dal listino ufficiale approvato. Se il listino non è fornito nella sessione, non scrivere prezzi.
- Immagini leggere (WebP, dimensioni giuste), `alt` descrittivi in italiano.
- Accessibilità base: contrasto, focus visibile, label sui form, tap target ≥ 44px.
- Privacy: niente tracker/analytics senza dirlo; se ci sono cookie non tecnici, serve banner e informativa. Form contatti: chiedi solo i dati necessari.

## Regole gestionale (cassa, riparazioni, staff, ecc.)

### Sicurezza e dati

- **RLS sempre attiva** su ogni tabella Supabase esposta. Tabella nuova senza RLS = lavoro non finito.
- La **anon/publishable key** nel frontend è ok **solo** con RLS corretta. La **service_role/secret key non deve mai** stare nel browser, nel repo o in chat: bypassa la RLS.
- **Ruoli chiari**: admin / staff / (eventuale) cliente. Ogni policy deve dire chi può fare cosa; niente policy "tutti possono tutto" in produzione.
- Il primo utente admin si imposta in Supabase come da `LEGGIMI.md`; non creare scorciatoie di login nel codice.
- Segreti solo in env del progetto (Vercel/Cloudflare/Supabase) o `.env.local` mai committato. Mai nelle variabili in chiaro dell'ambiente Claude.

### Integrità operativa

- **Vendite mai cancellate**: una vendita sbagliata si **annulla** con stato + motivazione + chi/quando. La riga resta per lo storico.
- Stesso principio per schede riparazione e movimenti di magazzino: annulla/correggi con traccia, non eliminare in silenzio.
- **Audit minimo**: ogni record importante ha `created_at`, `updated_at`, e dove ha senso `created_by` / `updated_by`.
- **Ricevute di cassa = ricevute di cortesia, NON fiscali.** Scriverlo sulla ricevuta e nell'interfaccia finché non c'è emissione fiscale vera. Non presentare mai una ricevuta di cortesia come scontrino/fattura.
- **Backup/export**: ogni modulo che contiene dati veri deve permettere export (CSV) e va previsto un backup periodico del database Supabase. Prima di modifiche allo schema: backup o almeno export delle tabelle toccate.
- Modifiche a `supabase/schema.sql`: mai distruttive senza piano (niente `DROP` su tabelle con dati senza conferma esplicita e backup). Preferire migrazioni additive.

### Privacy / GDPR

- Dati clienti minimizzati: nome, telefono, dispositivo, guasto. Niente dati non necessari (es. codici di sblocco salvati in chiaro senza necessità e consenso: se servono per la riparazione, trattarli come dato sensibile, visibilità solo staff, cancellazione a fine lavoro).
- Foto/documenti dei clienti: solo se servono, in storage con accesso protetto, mai link pubblici permanenti.
- L'agente clienti (sito/WhatsApp) può mostrare stato riparazione solo con **codice ritiro** o verifica equivalente: mai cercare schede per solo nome.
- Prevedere cancellazione/anonimizzazione dati cliente su richiesta.

## Prezzi e preventivi

- **Mai inventare prezzi.** Preventivo solo da listino ufficiale fornito o da conferma di Calogero nella sessione.
- Distinguere sempre le opzioni di ricambio (es. display Premium / Economy / Originale) con differenze chiare: qualità, garanzia, tempi, eventuale reso del pezzo sostituito.
- Sconto studenti **-15%** con tessera valida, **non cumulabile** con altre promozioni (es. scratch card €10).
- Se manca un prezzo: dillo, chiedi il listino, non stimare "a occhio".

## Workflow di lavoro

1. **Gestionale o modifiche allo schema: piano prima del codice.** Riassumi cosa cambierai (file, tabelle, policy), rischi e come si torna indietro. Aspetta l'ok per le modifiche grandi o irreversibili.
2. Sito vetrina / testi / CSS: puoi procedere diretto, ma mostra cosa hai cambiato.
3. **Prima di dire "finito": verifica.** Apri la pagina (screenshot desktop + mobile), controlla console errori, prova il flusso principale (login, salvataggio, ricerca). Se non puoi verificare, dillo esplicitamente.
4. Commit piccoli con messaggi chiari in italiano (es. `cassa: annullo vendita con motivazione`). Niente commit con segreti, `.env` o dati clienti veri.
5. Se trovi un problema di sicurezza (RLS mancante, chiave esposta, policy troppo larga): segnalalo subito, anche se non era il compito.
6. Non pubblicare/deployare in produzione senza conferma, se l'ambiente lo permette di distinguere.

## Cosa non fare mai

- Inventare prezzi, recensioni, indirizzi, orari, certificazioni.
- Cancellare vendite/schede/movimenti per "pulire".
- Mettere service_role/secret key nel frontend o nel repo.
- Disattivare RLS "per far funzionare" una query: correggi la policy.
- Riscrivere lo stack senza approvazione.
- Presentare ricevute di cortesia come documenti fiscali.
