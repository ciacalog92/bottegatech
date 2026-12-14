# Checklist sito — Bottega Tech / attività locale

Da usare prima di pubblicare o aggiornare il sito pubblico.
Stack: HTML/CSS/JS statico. Spunta solo ciò che hai verificato davvero.

## Contenuti veri

- [ ] Nome attività con differenziatore città dove serve (Bottega Tech **Siena**)
- [ ] Nessun dato inventato: recensioni, anni di attività, numeri clienti, certificazioni
- [ ] Prezzi solo da listino approvato; altrimenti CTA preventivo
- [ ] Indirizzo, orari, telefono, WhatsApp, email confermati dal titolare
- [ ] Tutti i placeholder `[DA CONFERMARE]` risolti o rimossi
- [ ] Foto reali o dichiarate; niente foto altrui spacciate per proprie

## Pagine e SEO locale

- [ ] Home + pagine servizio principali + contatti + privacy/cookie
- [ ] `<title>` unico per pagina con servizio + città
- [ ] Meta description unica per pagina, con invito all'azione
- [ ] Un solo `<h1>` per pagina, heading in ordine
- [ ] Dati strutturati LocalBusiness con soli dati reali
- [ ] Open Graph (titolo, descrizione, immagine) per WhatsApp/social
- [ ] `sitemap.xml`, `robots.txt`, pagina 404 con contatti, favicon
- [ ] Nome/Indirizzo/Telefono identici a Google Business Profile

## Mobile e CTA

- [ ] Controllo a ~390px: niente scroll orizzontale, testo leggibile
- [ ] CTA chiama (`tel:`) e WhatsApp (`wa.me` con messaggio precompilato) provate
- [ ] CTA raggiungibili senza coprire contenuti; tap target ≥ 44px
- [ ] Form minimo (nome, telefono, messaggio), label visibili, conferma chiara
- [ ] Mappa/indicazioni stradali funzionanti, se presenti

## Tecnica e privacy

- [ ] Console browser senza errori; link interni/esterni provati
- [ ] Immagini WebP ridimensionate, `alt` in italiano
- [ ] Contrasto sufficiente, focus visibile da tastiera
- [ ] Tracker/analytics dichiarati; banner cookie se cookie non tecnici
- [ ] Informativa privacy collegata da form e footer
- [ ] Nessun segreto nel codice (service_role, chiavi API private)
- [ ] Se il sito legge Supabase: solo anon/publishable key + RLS corretta

## Pubblicazione

- [ ] Backup/commit pulito prima del deploy
- [ ] Deploy solo con ok del titolare
- [ ] Dopo il deploy: ricontrollo dal telefono vero su rete mobile
- [ ] Se repo reso privato: sito pubblicato da Vercel/Cloudflare Pages verificato prima
