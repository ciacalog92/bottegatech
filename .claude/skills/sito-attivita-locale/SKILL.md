---
name: sito-attivita-locale
description: Crea e aggiorna siti vetrina per Bottega Tech Siena e per attività locali clienti (artigiani, negozi, professionisti) su HTML/CSS/JS statico. Usala per brief, struttura pagine, copy in italiano, SEO locale, CTA telefono/WhatsApp, dati strutturati LocalBusiness e checklist di pubblicazione. Niente dati, recensioni o prezzi inventati.
---

# Sito attività locale — Bottega Tech e clienti

Stack: **HTML/CSS/JS statico senza build** (GitHub Pages / Vercel / Cloudflare Pages).
Per Bottega Tech: brand nero/oro vintage, nome con differenziatore **Siena**.
Per i clienti: brand loro, metodo nostro.

## Brief minimo (prima di scrivere codice)

Raccogli o chiedi, segnando `[DA CONFERMARE]` ciò che manca:

1. **Attività**: cosa fa, per chi, in che zona (Siena e dintorni? solo città?).
2. **Servizi veri** con priorità: i 3 che portano lavoro, gli altri dopo.
3. **Contatti reali**: telefono, WhatsApp, email, indirizzo, orari. Mai inventati.
4. **Prove reali**: foto del negozio/lavori, recensioni vere (con fonte), anni di attività veri, certificazioni vere.
5. **Obiettivo del sito**: chiamate? prenotazioni? preventivi? visite in negozio? Una CTA principale.
6. **Materiali**: logo, colori, foto. Se mancano, dillo e proponi alternative oneste (niente foto stock spacciate per il negozio).

## Struttura pagine tipo

```text
Home            → chi sei, cosa fai, zona, CTA, servizi principali, prove, contatti
Servizio 1..n   → una pagina per servizio importante (SEO locale)
Chi siamo       → storia vera, persone vere, foto vere
Prezzi          → solo se listino approvato; altrimenti "preventivo gratuito" con form/WhatsApp
Contatti        → indirizzo, mappa, orari, telefono, WhatsApp, form
Privacy/Cookie  → obbligatorie se form o tracker
```

Per Bottega Tech, servizi tipo: riparazione iPhone Siena, riparazione Mac Siena, riparazione iPad, siti web per attività locali, gestionali su misura.

## Copy in italiano

- Frasi corte, concrete, da artigiano che sa il fatto suo. Niente "soluzioni innovative a 360°".
- Ogni pagina risponde a: cosa fai, per chi, dove, quanto costa (o come si chiede), come ti contatto.
- Titoli con servizio + città dove ha senso, senza ripetere "Siena" in ogni riga.
- CTA con verbo chiaro: "Chiama ora", "Scrivici su WhatsApp", "Prenota la diagnosi", "Richiedi preventivo".
- Niente promesse non mantenibili: tempi garantiti, "riparazione in 30 minuti" solo se vera e sostenibile.

## Design

- Mobile-first: controllo obbligatorio a ~390px.
- CTA telefono/WhatsApp sempre raggiungibili (header o barra fissa mobile, senza coprire i contenuti).
- Contrasto leggibile, tap target ≥ 44px, focus visibile, label sui form.
- Immagini leggere (WebP, ridimensionate), `alt` in italiano.
- Per Bottega Tech: nero/oro vintage ma leggibile; oro per accenti e titoli, non per paragrafi lunghi.

## SEO locale

- `<title>` unico per pagina: `Servizio a Siena — Nome attività`.
- Meta description unica, scritta per essere cliccata, con CTA.
- Un solo `<h1>` per pagina; heading in ordine logico.
- URL puliti e descrittivi (`/riparazione-iphone-siena/` o file equivalente nello stack statico).
- Dati strutturati **LocalBusiness** (schema.org) solo con dati reali confermati: nome, indirizzo, telefono, orari, geo se nota.
- Open Graph per condivisioni WhatsApp/social: titolo, descrizione, immagine.
- Sitemap.xml e robots.txt; pagina 404 utile con contatti.
- Coerenza NAP (nome, indirizzo, telefono) identica a Google Business Profile e social.
- Ricorda a Calogero/cliente: il sito da solo non basta, serve scheda Google Business Profile curata e recensioni vere chieste ai clienti veri.

## Form e contatti

- Chiedi il minimo: nome, telefono, messaggio/servizio. Ogni campo in più perde contatti.
- Alternativa WhatsApp con messaggio precompilato per servizio.
- Privacy: informativa collegata, consenso dove serve, niente newsletter pre-spuntata.
- Anti-spam leggero senza captcha invasivi se possibile; messaggi di conferma chiari.

## Cosa non fare mai

- Recensioni, testimonianze, loghi clienti, numeri ("500+ riparazioni") inventati.
- Prezzi non approvati dal titolare.
- "Dal 20xx", certificazioni, autorizzazioni (es. Apple) non possedute.
- Foto di altri negozi spacciate per proprie.
- Tracker/analytics senza informativa e, se serve, banner cookie.

## Checklist pubblicazione

Vedi `templates/checklist-sito.md` nel kit. Minimo indispensabile:

- [ ] Tutti i `[DA CONFERMARE]` risolti o rimossi
- [ ] Telefono/WhatsApp/email cliccabili e provati da telefono vero
- [ ] Pagine controllate desktop + mobile, console senza errori
- [ ] Title/description/H1 unici, LocalBusiness con dati veri
- [ ] Privacy/cookie a posto per form e tracker presenti
- [ ] Sitemap, robots, 404, favicon, Open Graph
- [ ] Velocità: immagini ottimizzate, niente librerie inutili
- [ ] Backup del sito/repo prima del deploy; deploy solo con ok del titolare
