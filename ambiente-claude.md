# Ambiente cloud Claude Code — "Bottega Tech"

Impostazioni consigliate per l'ambiente cloud collegato al repo `ciacalog92/bottegatech`.
Obiettivo: Claude può lavorare sul repo statico + Supabase, senza segreti esposti e senza accesso a tutto internet senza motivo.

## 1. Repo collegato

- Repo: `ciacalog92/bottegatech`, branch di lavoro `main` (o branch dedicati per modifiche grosse, poi merge).
- In root del repo devono esserci: `CLAUDE.md` e `.claude/skills/` (da questo kit), così ogni sessione parte con le regole giuste.

## 2. Network: Limited, con domini consentiti

Imposta **Network = Limited** (non "unrestricted" di default) e consenti solo i domini che servono davvero:

```text
github.com
*.githubusercontent.com
registry.npmjs.org
*.supabase.co
supabase.com
*.vercel.app
vercel.com
*.pages.dev
```

A cosa servono:

- `github.com` / `*.githubusercontent.com`: repo, skills da GitHub, documentazione.
- `registry.npmjs.org`: `npx skills add ...` scarica il pacchetto `skills`.
- `*.supabase.co` / `supabase.com`: progetto Supabase e docs.
- `*.vercel.app` / `vercel.com` / `*.pages.dev`: anteprime del sito se pubblichi su Vercel/Cloudflare Pages.

Se una skill o un comando chiede un dominio nuovo: aggiungilo consapevolmente, non aprire tutto. Se l'interfaccia offre una lista predefinita (es. package manager), tienila e aggiungi solo i domini sopra.

## 3. Variabili d'ambiente: solo valori NON segreti

Nelle variabili dell'ambiente vanno **solo valori non segreti**, perché sono visibili in chiaro a chi accede all'ambiente.

Esempi ok (valori da confermare, non segreti):

```text
BOTTEGA_ENV=sviluppo
BOTTEGA_CITTA=Siena
```

**Mai** qui dentro:

- `SUPABASE_SERVICE_ROLE_KEY` / secret key Supabase
- chiave API Anthropic
- Stripe secret key
- password, token GitHub personali, codici di sblocco clienti

La **anon/publishable key** Supabase non è un segreto (sta nel frontend), ma non serve metterla nell'ambiente: vive nel codice/config del sito, protetta dalla RLS.

## 4. Segreti: network secrets o env del progetto

I segreti veri vanno, in ordine di preferenza:

1. **Network secrets** dell'ambiente cloud, se l'interfaccia li offre: il segreto viene iniettato solo nelle chiamate verso il dominio previsto e non è leggibile in chiaro nella sessione.
2. **Env vars del progetto** su Vercel/Cloudflare/Supabase per ciò che serve in produzione.
3. In locale: `.env.local` mai committato (vedi `gitignore-consigliato.txt`).

Regola pratica: se Claude in sessione può leggere un valore in chiaro, quel valore non deve poter fare danni (niente service_role, niente chiavi di pagamento).

## 5. Setup script minimo

Lo script di setup dell'ambiente deve fare poco e in modo prevedibile: verificare gli strumenti, non installare il mondo.

```bash
#!/usr/bin/env bash
set -e
echo "Ambiente Bottega Tech"
node --version || echo "Node non trovato: serve per npx skills"
git --version
ls -la
# Niente installazioni globali pesanti, niente segreti, niente deploy automatici.
```

Le skills si installano una volta nel repo con `./install-skills.sh` e restano versionate in `.claude/skills/`: non serve reinstallarle a ogni avvio ambiente.

## 6. Checklist di verifica ambiente

- [ ] Repo corretto collegato, branch giusto.
- [ ] `CLAUDE.md` presente in root e letto a inizio sessione (chiedi a Claude di riassumerlo in 5 righe: se parla di Next.js, sta leggendo le regole sbagliate).
- [ ] Network = Limited con i domini sopra; niente accesso libero non necessario.
- [ ] Nessun segreto nelle variabili in chiaro.
- [ ] `.gitignore` aggiornato (`.env*` esclusi) prima del primo commit dalla sessione.
- [ ] Repo reso privato **dopo** aver collegato Vercel/Cloudflare Pages, se si vuole togliere la visibilità pubblica senza perdere il sito online (GitHub Pages free da repo privato può non funzionare).
