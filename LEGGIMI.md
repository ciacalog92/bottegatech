# BottegaTech Staff

Gestionale per il negozio: **Cassa** (vendita al banco), **Riparazioni**, **Ricondizionati**, **Impegni clienti**, **Diagnosi** iPhone/iPad.
Sito statico (GitHub Pages) + database Supabase.

## Messa in funzione

1. **Supabase**: crea un progetto, apri *SQL Editor* ed esegui `supabase/schema.sql`.
2. Sostituisci nei file i segnaposto `BOTTEGATECH_REF` (codice progetto) e `BOTTEGATECH_ANON_KEY` (chiave pubblica *anon*):
   ```bash
   grep -rl "BOTTEGATECH_REF\|BOTTEGATECH_ANON_KEY" . | xargs sed -i "s/BOTTEGATECH_REF/xxxx/g; s/BOTTEGATECH_ANON_KEY/eyJ.../g"
   ```
   poi ricrea il pacchetto Mac: `python3 strumenti/diagnosi-mac/crea-pacchetto.py`.
3. In `static/js/auth.js` imposta l'elenco `SEDI` e il dominio email.
4. Registra il primo utente dal sito, poi in Supabase rendilo amministratore (vedi il commento in fondo a `schema.sql`).
5. GitHub: *Settings → Pages → Deploy from a branch → main / (root)*.

## Note
- La cassa emette **ricevute di cortesia non fiscali**: lo scontrino fiscale resta sul registratore telematico.
- Gli importi nel database sono in euro (`numeric(10,2)`); le vendite non si cancellano, si annullano.
- Le chiavi del browser hanno il prefisso `bt_`, così non si mescolano con altri gestionali sullo stesso dominio github.io.
