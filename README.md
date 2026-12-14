# Bottega Tech — Starter Kit per Claude Code

Kit pronto da copiare nel repo **`ciacalog92/bottegatech`** per lavorare con Claude Code su:

- **sito pubblico** Bottega Tech (Siena): riparazioni Mac / iPhone / iPad, siti web, gestionali;
- **gestionale interno**: riparazioni, cassa, controllo, diagnosi, impegni, ricondizionati, staff, strumenti;
- **preventivi e risposte ai clienti** coerenti, senza prezzi inventati.

> Nome e brand sono ancora in bozza: **BOTTEGA • TECH**, nero e oro vintage, stile vecchia insegna italiana. Non dare per definitivo il nome in testi pubblici senza conferma di Calogero: online va sempre usato con il differenziatore **Siena** (es. "Bottega Tech Siena"), perché esistono già attività simili in Italia.

## Stack reale — non riscrivere senza approvazione

Il repo attuale **non è Next.js**: è un sito **statico HTML/CSS/JS senza build**, pubblicato con GitHub Pages, con **Supabase** come backend.

Struttura nota del repo:

```text
cassa/  controllo/  diagnosi/  impegni/  ricondizionati/
riparazioni/  staff/  static/  strumenti/  supabase/
index.html  home.js  LEGGIMI.md
```

Regola madre: **mantenere HTML/CSS/JS statico senza build finché Calogero non decide esplicitamente di migrare** (es. a Next.js). Niente framework, bundler o TypeScript introdotti di nascosto "perché è meglio".

Nel repo esiste già `supabase/schema.sql`: il template SQL di questo kit (`templates/schema-supabase-riparazioni.sql`) è **solo un riferimento da confrontare**, non va eseguito sopra lo schema esistente.

## ⚠️ Repo pubblico: da sistemare

Al momento il repo risulta **pubblico**: codice, nome Bottega Tech, struttura del gestionale e logica interna sono visibili a chiunque. Consigliato renderlo **privato**.

Attenzione al rovescio della medaglia: con GitHub piano free, **GitHub Pages da repo privato può non funzionare**. Alternative gratuite che pubblicano da repo privato:

- **Vercel** (colleghi il repo privato, deploy automatico a ogni push);
- **Cloudflare Pages** (idem).

Ordine consigliato: prima collega Vercel o Cloudflare Pages e verifica che il sito si veda, poi rendi il repo privato.

## Come si usa

### Opzione A — Ambiente cloud Claude Code ("Bottega Tech")

1. Collega l'ambiente al repo GitHub `ciacalog92/bottegatech`.
2. Imposta network, variabili e setup come in [`ambiente-claude.md`](ambiente-claude.md).
3. Copia in root del repo: `CLAUDE.md`, `.claude/skills/`, `.gitignore` (da `gitignore-consigliato.txt`, rinominato).
4. Apri una sessione e incolla uno dei prompt di `templates/prompt-iniziali.md`.

### Opzione B — Claude Code in locale

1. Clona il repo sul tuo computer.
2. Copia gli stessi file in root.
3. Esegui `./install-skills.sh` dalla root del repo (funziona anche in un repo statico: installa solo skills in `.claude/skills/`, non tocca il sito).
4. Avvia `claude` nella cartella del repo.

## Ordine di installazione consigliato

1. **Prima le regole**: `CLAUDE.md` + `.gitignore` aggiornato. Senza, Claude improvvisa.
2. **Poi le skills tue** (già in `.claude/skills/` in questo kit): `preventivo-riparazione`, `gestionale-riparazioni`, `sito-attivita-locale`.
3. **Poi le skills esterne** con `install-skills.sh`: frontend-design, impeccable, web-design-guidelines, supabase, supabase-postgres-best-practices, webapp-testing, skill-creator, seo-audit/copywriting/cro.
   - `shadcn` e `vercel-react-best-practices` servono **solo se un domani si passa a React/Next.js**: nello script sono commentate, decommentale solo in quel caso.
4. **Infine i plugin** dentro Claude Code (non da terminale):
   - Superpowers: `/plugin install superpowers@claude-plugins-official` — metodo di lavoro per il gestionale (piano, test, revisione).
   - Stripe (solo se servono pagamenti/abbonamenti online): `/plugin install stripe@claude-plugins-official`.

## Sicurezza — skills di terzi

- Una skill è un file di istruzioni che può anche contenere **script che Claude esegue sul tuo computer / nell'ambiente**. Prima di installare una skill nuova: apri il suo `SKILL.md`, leggi cosa chiede di fare, controlla chi è l'autore.
- Preferisci fonti ufficiali o molto reputate (Anthropic, Vercel, Supabase, Stripe).
- Non installare insieme più skills di design che si pestano i piedi (frontend-design + taste + ui-ux-pro-max + impeccable tutte insieme = indicazioni in conflitto). In questo kit: **frontend-design** come base, **impeccable** per rifinire, **web-design-guidelines** come controllo finale.

## Sicurezza — segreti e chiavi

- **Mai** chiavi segrete nel repo, nel codice, nei commit o nelle **variabili d'ambiente dell'ambiente Claude** (sono visibili in chiaro a chi ha accesso all'ambiente).
- I segreti veri (service_role/secret key Supabase, chiave API Anthropic, Stripe secret) vanno solo in:
  - **network secrets** dell'ambiente cloud (se disponibili), oppure
  - **env vars del progetto** su Vercel/Cloudflare/Supabase, oppure
  - file `.env.local` in locale, **mai committato** (vedi `.gitignore` consigliato).
- La **anon / publishable key** di Supabase nel frontend è normale **solo se la RLS è attiva e corretta su ogni tabella**: è la RLS che protegge i dati, non il nascondere la chiave.
- La **service_role / secret key** bypassa la RLS: mai nel browser, mai nel repo, mai incollata in chat.
- Nel `LEGGIMI.md` del repo i placeholder `BOTTEGATECH_REF` e `BOTTEGATECH_ANON_KEY` vanno sostituiti con i valori del progetto Supabase: la anon key può stare nel frontend, la service_role no.

## Cosa contiene il kit

```text
bottega-tech-starter-kit/
├── README.md                  ← questo file
├── CLAUDE.md                  ← regole del progetto (da copiare in root del repo)
├── ambiente-claude.md         ← impostazioni ambiente cloud "Bottega Tech"
├── install-skills.sh          ← installa le skills esterne (repo statico ok)
├── gitignore-consigliato.txt  ← da rinominare in .gitignore nella root del repo
├── .claude/skills/
│   ├── preventivo-riparazione/SKILL.md
│   ├── gestionale-riparazioni/SKILL.md
│   └── sito-attivita-locale/SKILL.md
└── templates/
    ├── checklist-sito.md
    ├── checklist-gestionale.md
    ├── schema-supabase-riparazioni.sql   ← riferimento, NON eseguire sopra lo schema esistente
    ├── env.example                       ← solo nomi variabili, nessun valore
    └── prompt-iniziali.md                ← prompt pronti da incollare
```

## Regole che valgono sempre

- **Prezzi mai inventati**: preventivi solo dal listino ufficiale o da conferma di Calogero.
- **Vendite mai cancellate**: in cassa si annulla con motivazione, non si elimina la riga.
- **Ricevute di cassa = ricevute di cortesia, non fiscali**: va scritto chiaramente dove serve, finché non c'è un registratore telematico / fatturazione vera.
- **Niente dati inventati sul sito**: niente recensioni false, anni di attività inventati ("Dal 2024" va tolto finché il negozio non è aperto), certificazioni non possedute.
