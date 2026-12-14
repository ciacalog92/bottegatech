# Prompt iniziali — da incollare in Claude Code

Usali come primo messaggio di sessione nel repo `ciacalog92/bottegatech`,
dopo aver copiato `CLAUDE.md` e `.claude/skills/` in root.
Adatta le parti tra `[ ]`.

---

## 1. Verifica ambiente e regole (prima sessione)

```text
Leggi CLAUDE.md e LEGGIMI.md in root e riassumimi in massimo 10 righe:
stack del progetto, struttura delle cartelle, regole di sicurezza Supabase,
e cosa non devi mai fare. Poi elenca i file/cartelle che vedi nel repo e
segnalami eventuali problemi evidenti (segreti nel codice, .gitignore
incompleto, RLS mancante nello schema). Non modificare nulla in questa fase.
```

## 2. Sito pubblico Bottega Tech

```text
Usa la skill sito-attivita-locale. Voglio aggiornare la home del sito
Bottega Tech Siena (riparazioni Mac/iPhone/iPad, siti web, gestionali).
Stack statico HTML/CSS/JS: niente framework, niente build.
Brand nero/oro vintage ma leggibile, mobile-first, CTA chiama e WhatsApp.
Prima mostrami: struttura della pagina, testi proposti e elenco dei dati
che ti mancano (telefono, indirizzo, orari, prezzi) segnati [DA CONFERMARE].
Niente recensioni, prezzi o anni di attività inventati.
Dopo il mio ok sul piano, implementa e mostrami screenshot desktop e mobile.
```

## 3. Pagina servizio SEO locale

```text
Usa la skill sito-attivita-locale. Crea/aggiorna la pagina
"Riparazione iPhone a Siena" con title, meta description e H1 dedicati,
testo concreto sui guasti più comuni (display, batteria, connettore),
opzioni ricambio spiegate senza prezzi inventati, FAQ vere, CTA WhatsApp
con messaggio precompilato e dati strutturati LocalBusiness solo con
dati confermati. Segna [DA CONFERMARE] tutto ciò che non sai.
```

## 4. Gestionale riparazioni — nuova funzione

```text
Usa la skill gestionale-riparazioni. Voglio aggiungere [funzione, es.:
"la lista riordino ricambi sotto soglia con export CSV"].
Prima il piano: file toccati, tabelle/policy Supabase coinvolte, rischi,
come torniamo indietro. Stack statico + Supabase, RLS sempre attiva,
vendite e schede mai cancellate ma annullate con motivazione,
ricevute di cortesia non fiscali. Aspetta il mio ok sul piano prima
di scrivere codice. A fine lavoro prova il flusso davvero e mostrami
screenshot desktop e mobile.
```

## 5. Controllo sicurezza Supabase

```text
Controlla supabase/schema.sql e il codice frontend: elenca ogni tabella,
se la RLS è attiva, quali policy esistono per ruolo (admin/staff/anon)
e dove viene usata la anon key. Segnalami subito se trovi service_role
o altri segreti nel codice, policy troppo larghe o tabelle senza RLS.
Non modificare nulla: prima il report, poi decidiamo le correzioni.
```

## 6. Preventivo cliente

```text
Usa la skill preventivo-riparazione. Cliente: [nome]. Dispositivo:
[modello esatto]. Guasto: [descrizione]. Listino da usare: [incolla
listino o "non fornito"]. Prepara la risposta WhatsApp con opzioni
ricambio, garanzia e tempi solo se confermati. Se manca un prezzo,
lascialo [PREZZO DA LISTINO] e dimmi cosa ti serve. Sconto studenti
-15% non cumulabile con altre promozioni.
```

## 7. Sito per un cliente attività locale

```text
Usa la skill sito-attivita-locale. Nuovo sito vetrina per [tipo attività]
a [città]. Servizi: [elenco]. Contatti reali: [telefono/WhatsApp/indirizzo/orari].
Obiettivo: [chiamate/prenotazioni/preventivi]. Stack statico senza build,
mobile-first, SEO locale, CTA telefono/WhatsApp. Prima brief e struttura
pagine con [DA CONFERMARE] sui dati mancanti; niente recensioni o prezzi
inventati. Dopo il mio ok, implementa e verifica con screenshot.
```
