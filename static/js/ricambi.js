/* Ordini ricambi — impegni per pezzi di ricambio da ordinare al magazzino.
   Gli impegni sono salvati nel database (tabella "impegni", accesso con static/js/auth.js);
   il browser ne tiene una copia per mostrarli subito e per gli impegni creati senza connessione. */
(function () {
  'use strict';

  var KEY = 'bt_ricambi_impegni_v1';
  var KEY_PREFS = 'bt_ricambi_prefs_v1';
  var NUMERO_MAGAZZINO = '3471226485';

  var TIPI = {
    iPhone: {
      modelli: ['iPhone 8', 'iPhone 8 Plus', 'iPhone X', 'iPhone XR', 'iPhone XS', 'iPhone XS Max', 'iPhone SE 2020', 'iPhone SE 2022',
        'iPhone 11', 'iPhone 11 Pro', 'iPhone 11 Pro Max', 'iPhone 12 Mini', 'iPhone 12', 'iPhone 12 Pro', 'iPhone 12 Pro Max',
        'iPhone 13 Mini', 'iPhone 13', 'iPhone 13 Pro', 'iPhone 13 Pro Max', 'iPhone 14', 'iPhone 14 Plus', 'iPhone 14 Pro', 'iPhone 14 Pro Max',
        'iPhone 15', 'iPhone 15 Plus', 'iPhone 15 Pro', 'iPhone 15 Pro Max', 'iPhone 16e', 'iPhone 16', 'iPhone 16 Plus', 'iPhone 16 Pro', 'iPhone 16 Pro Max',
        'iPhone 17e', 'iPhone 17', 'iPhone Air', 'iPhone 17 Pro', 'iPhone 17 Pro Max'],
      pezzi: ['Display', 'Batteria', 'Connettore di ricarica', 'Back cover', 'Fotocamera posteriore', 'Fotocamera frontale', 'Vetro fotocamera', 'Altoparlante', 'Tasti / flex']
    },
    iPad: {
      modelli: [
        'iPad (1ª gen, 2010)', 'iPad 2 (2011)', 'iPad (3ª gen, 2012)', 'iPad (4ª gen, 2012)', 'iPad (5ª gen, 2017)', 'iPad (6ª gen, 2018)',
        'iPad (7ª gen, 2019)', 'iPad (8ª gen, 2020)', 'iPad (9ª gen, 2021)', 'iPad (10ª gen, 2022)', 'iPad A16 (11ª gen, 2025)',
        'iPad mini (1ª gen, 2012)', 'iPad mini 2 (2013)', 'iPad mini 3 (2014)', 'iPad mini 4 (2015)', 'iPad mini (5ª gen, 2019)',
        'iPad mini (6ª gen, 2021)', 'iPad mini A17 Pro (7ª gen, 2024)',
        'iPad Air (1ª gen, 2013)', 'iPad Air 2 (2014)', 'iPad Air (3ª gen, 2019)', 'iPad Air (4ª gen, 2020)', 'iPad Air (5ª gen, M1, 2022)',
        'iPad Air 11" M2 (2024)', 'iPad Air 13" M2 (2024)', 'iPad Air 11" M3 (2025)', 'iPad Air 13" M3 (2025)',
        'iPad Pro 12,9" (1ª gen, 2015)', 'iPad Pro 9,7" (2016)', 'iPad Pro 10,5" (2017)', 'iPad Pro 12,9" (2ª gen, 2017)',
        'iPad Pro 11" (1ª gen, 2018)', 'iPad Pro 12,9" (3ª gen, 2018)', 'iPad Pro 11" (2ª gen, 2020)', 'iPad Pro 12,9" (4ª gen, 2020)',
        'iPad Pro 11" (3ª gen, M1, 2021)', 'iPad Pro 12,9" (5ª gen, M1, 2021)', 'iPad Pro 11" (4ª gen, M2, 2022)', 'iPad Pro 12,9" (6ª gen, M2, 2022)',
        'iPad Pro 11" M4 (2024)', 'iPad Pro 13" M4 (2024)', 'iPad Pro 11" M5 (2025)', 'iPad Pro 13" M5 (2025)'],
      pezzi: ['Display', 'Vetro / touch', 'Batteria', 'Connettore di ricarica', 'Fotocamera', 'Tasti / flex']
    },
    MacBook: {
      modelli: [
        'MacBook 12" (2015)', 'MacBook 12" (2016)', 'MacBook 12" (2017)',
        'MacBook Air 11" (2010-2015)', 'MacBook Air 13" (2010-2017)', 'MacBook Air 13" Retina (2018)', 'MacBook Air 13" Retina (2019)',
        'MacBook Air 13" Retina (2020, Intel)', 'MacBook Air 13" M1 (2020)', 'MacBook Air 13" M2 (2022)', 'MacBook Air 15" M2 (2023)',
        'MacBook Air 13" M3 (2024)', 'MacBook Air 15" M3 (2024)', 'MacBook Air 13" M4 (2025)', 'MacBook Air 15" M4 (2025)',
        'MacBook Pro 13" Retina (2012-2015)', 'MacBook Pro 15" Retina (2012-2015)', 'MacBook Pro 13" (2016-2017, 2 porte)',
        'MacBook Pro 13" Touch Bar (2016-2019)', 'MacBook Pro 15" Touch Bar (2016-2019)', 'MacBook Pro 16" (2019, Intel)',
        'MacBook Pro 13" (2020, Intel)', 'MacBook Pro 13" M1 (2020)', 'MacBook Pro 13" M2 (2022)',
        'MacBook Pro 14" M1 Pro/Max (2021)', 'MacBook Pro 16" M1 Pro/Max (2021)', 'MacBook Pro 14" M2 Pro/Max (2023)', 'MacBook Pro 16" M2 Pro/Max (2023)',
        'MacBook Pro 14" M3 (2023)', 'MacBook Pro 14" M3 Pro/Max (2023)', 'MacBook Pro 16" M3 Pro/Max (2023)',
        'MacBook Pro 14" M4 (2024)', 'MacBook Pro 14" M4 Pro/Max (2024)', 'MacBook Pro 16" M4 Pro/Max (2024)', 'MacBook Pro 14" M5 (2025)'],
      pezzi: ['Display', 'Batteria', 'Tastiera', 'Trackpad', 'Top case', 'Scheda madre', 'Ventola', 'Caricatore']
    }
  };

  /* Codici modello Apple (A1234) -> dispositivo e modello. Se un codice non e in elenco
     il modello si scrive a mano. */
  var CODICI = {};
  [
    ['iPhone', 'iPhone 8', 'A1863 A1905 A1906'], ['iPhone', 'iPhone 8 Plus', 'A1864 A1897 A1898'],
    ['iPhone', 'iPhone X', 'A1865 A1901 A1902'], ['iPhone', 'iPhone XR', 'A1984 A2105 A2106 A2108'],
    ['iPhone', 'iPhone XS', 'A1920 A2097 A2098 A2100'], ['iPhone', 'iPhone XS Max', 'A1921 A2101 A2102 A2104'],
    ['iPhone', 'iPhone 11', 'A2111 A2221 A2223'], ['iPhone', 'iPhone 11 Pro', 'A2160 A2215 A2217'],
    ['iPhone', 'iPhone 11 Pro Max', 'A2161 A2218 A2220'], ['iPhone', 'iPhone SE 2020', 'A2275 A2296 A2298'],
    ['iPhone', 'iPhone 12 Mini', 'A2176 A2398 A2399 A2400'], ['iPhone', 'iPhone 12', 'A2172 A2402 A2403 A2404'],
    ['iPhone', 'iPhone 12 Pro', 'A2341 A2406 A2407 A2408'], ['iPhone', 'iPhone 12 Pro Max', 'A2342 A2410 A2411 A2412'],
    ['iPhone', 'iPhone 13 Mini', 'A2481 A2626 A2628 A2629 A2630'], ['iPhone', 'iPhone 13', 'A2482 A2631 A2633 A2634 A2635'],
    ['iPhone', 'iPhone 13 Pro', 'A2483 A2636 A2638 A2639 A2640'], ['iPhone', 'iPhone 13 Pro Max', 'A2484 A2641 A2643 A2644 A2645'],
    ['iPhone', 'iPhone SE 2022', 'A2595 A2782 A2783 A2784 A2785'],
    ['iPhone', 'iPhone 14', 'A2649 A2881 A2882 A2883 A2884'], ['iPhone', 'iPhone 14 Plus', 'A2632 A2885 A2886 A2887 A2888'],
    ['iPhone', 'iPhone 14 Pro', 'A2650 A2889 A2890 A2891 A2892'], ['iPhone', 'iPhone 14 Pro Max', 'A2651 A2893 A2894 A2895 A2896'],
    ['iPhone', 'iPhone 15', 'A2846 A3089 A3090 A3092'], ['iPhone', 'iPhone 15 Plus', 'A2847 A3093 A3094 A3096'],
    ['iPhone', 'iPhone 15 Pro', 'A2848 A3101 A3102 A3104'], ['iPhone', 'iPhone 15 Pro Max', 'A2849 A3105 A3106 A3108'],
    ['iPhone', 'iPhone 16', 'A3081 A3286 A3287 A3288'], ['iPhone', 'iPhone 16 Plus', 'A3082 A3289 A3290 A3291'],
    ['iPhone', 'iPhone 16 Pro', 'A3083 A3292 A3293 A3294'], ['iPhone', 'iPhone 16 Pro Max', 'A3084 A3295 A3296 A3297'],

    ['iPad', 'iPad (5ª gen, 2017)', 'A1822 A1823'], ['iPad', 'iPad (6ª gen, 2018)', 'A1893 A1954'],
    ['iPad', 'iPad (7ª gen, 2019)', 'A2197 A2198 A2200'], ['iPad', 'iPad (8ª gen, 2020)', 'A2270 A2428 A2429 A2430'],
    ['iPad', 'iPad (9ª gen, 2021)', 'A2602 A2603 A2604 A2605'], ['iPad', 'iPad (10ª gen, 2022)', 'A2696 A2757 A2777'],
    ['iPad', 'iPad mini 4 (2015)', 'A1538 A1550'], ['iPad', 'iPad mini (5ª gen, 2019)', 'A2124 A2125 A2126 A2133'],
    ['iPad', 'iPad mini (6ª gen, 2021)', 'A2567 A2568 A2569'],
    ['iPad', 'iPad Air 2 (2014)', 'A1566 A1567'], ['iPad', 'iPad Air (3ª gen, 2019)', 'A2123 A2152 A2153 A2154'],
    ['iPad', 'iPad Air (4ª gen, 2020)', 'A2072 A2316 A2324 A2325'], ['iPad', 'iPad Air (5ª gen, M1, 2022)', 'A2588 A2589 A2591'],
    ['iPad', 'iPad Air 11" M2 (2024)', 'A2902 A2903 A2904'], ['iPad', 'iPad Air 13" M2 (2024)', 'A2898 A2899 A2900'],
    ['iPad', 'iPad Pro 12,9" (1ª gen, 2015)', 'A1584 A1652'], ['iPad', 'iPad Pro 9,7" (2016)', 'A1673 A1674 A1675'],
    ['iPad', 'iPad Pro 10,5" (2017)', 'A1701 A1709 A1852'], ['iPad', 'iPad Pro 12,9" (2ª gen, 2017)', 'A1670 A1671 A1821'],
    ['iPad', 'iPad Pro 11" (1ª gen, 2018)', 'A1934 A1979 A1980 A2013'], ['iPad', 'iPad Pro 12,9" (3ª gen, 2018)', 'A1876 A1895 A1983 A2014'],
    ['iPad', 'iPad Pro 11" (2ª gen, 2020)', 'A2068 A2228 A2230 A2231'], ['iPad', 'iPad Pro 12,9" (4ª gen, 2020)', 'A2069 A2229 A2232 A2233'],
    ['iPad', 'iPad Pro 11" (3ª gen, M1, 2021)', 'A2301 A2377 A2459 A2460'], ['iPad', 'iPad Pro 12,9" (5ª gen, M1, 2021)', 'A2378 A2379 A2461 A2462'],
    ['iPad', 'iPad Pro 11" (4ª gen, M2, 2022)', 'A2435 A2759 A2761 A2762'], ['iPad', 'iPad Pro 12,9" (6ª gen, M2, 2022)', 'A2436 A2437 A2764 A2766'],
    ['iPad', 'iPad Pro 11" M4 (2024)', 'A2836 A2837 A3006'], ['iPad', 'iPad Pro 13" M4 (2024)', 'A2925 A2926 A3007'],

    ['MacBook', 'MacBook 12" (2015)', 'A1534'],
    ['MacBook', 'MacBook Air 11" (2010-2015)', 'A1370 A1465'], ['MacBook', 'MacBook Air 13" (2010-2017)', 'A1369 A1466'],
    ['MacBook', 'MacBook Air 13" Retina (2018)', 'A1932'], ['MacBook', 'MacBook Air 13" Retina (2020, Intel)', 'A2179'],
    ['MacBook', 'MacBook Air 13" M1 (2020)', 'A2337'], ['MacBook', 'MacBook Air 13" M2 (2022)', 'A2681'],
    ['MacBook', 'MacBook Air 15" M2 (2023)', 'A2941'], ['MacBook', 'MacBook Air 13" M3 (2024)', 'A3113'],
    ['MacBook', 'MacBook Air 15" M3 (2024)', 'A3114'], ['MacBook', 'MacBook Air 13" M4 (2025)', 'A3240'],
    ['MacBook', 'MacBook Air 15" M4 (2025)', 'A3241'],
    ['MacBook', 'MacBook Pro 13" Retina (2012-2015)', 'A1425 A1502'], ['MacBook', 'MacBook Pro 15" Retina (2012-2015)', 'A1398'],
    ['MacBook', 'MacBook Pro 13" (2016-2017, 2 porte)', 'A1708'], ['MacBook', 'MacBook Pro 13" Touch Bar (2016-2019)', 'A1706 A1989 A2159'],
    ['MacBook', 'MacBook Pro 15" Touch Bar (2016-2019)', 'A1707 A1990'], ['MacBook', 'MacBook Pro 16" (2019, Intel)', 'A2141'],
    ['MacBook', 'MacBook Pro 13" (2020, Intel)', 'A2251 A2289'], ['MacBook', 'MacBook Pro 13" M1 (2020)', 'A2338'],
    ['MacBook', 'MacBook Pro 14" M1 Pro/Max (2021)', 'A2442'], ['MacBook', 'MacBook Pro 16" M1 Pro/Max (2021)', 'A2485'],
    ['MacBook', 'MacBook Pro 14" M2 Pro/Max (2023)', 'A2779'], ['MacBook', 'MacBook Pro 16" M2 Pro/Max (2023)', 'A2780'],
    ['MacBook', 'MacBook Pro 14" M3 (2023)', 'A2918'], ['MacBook', 'MacBook Pro 14" M3 Pro/Max (2023)', 'A2992'],
    ['MacBook', 'MacBook Pro 16" M3 Pro/Max (2023)', 'A2991']
  ].forEach(function (r) { r[2].split(' ').forEach(function (c) { CODICI[c] = [r[0], r[1]]; }); });
  /* A1932 copre Air Retina 2018 e 2019; A2338 copre MacBook Pro 13" M1 (2020) e M2 (2022) */
  var CODICI_NOTA = { A1932: 'anche 2019', A2338: 'anche M2 (2022)' };

  var STATI = [
    { id: 'da_ordinare', label: 'Da ordinare', color: '#86868b', bg: '#f0f0f2' },
    { id: 'ordinato', label: 'Ordinato', color: '#0071e3', bg: '#e8f1fc' },
    { id: 'arrivato', label: 'Arrivato', color: '#0a7d32', bg: '#e8f6ec' },
    { id: 'avvisato', label: 'Cliente avvisato', color: '#8944ab', bg: '#f4ebf9' },
    { id: 'chiuso', label: 'Ritirato', color: '#6e6e73', bg: '#f5f5f7' }
  ];
  function stato(id) { for (var i = 0; i < STATI.length; i++) if (STATI[i].id === id) return STATI[i]; return STATI[0]; }

  /* ---------- storage ---------- */
  function load() { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { return []; } }
  function save(list) { try { localStorage.setItem(KEY, JSON.stringify(list)); } catch (e) {} }
  function prefs() { try { return JSON.parse(localStorage.getItem(KEY_PREFS)) || {}; } catch (e) { return {}; } }
  function savePrefs(p) { try { localStorage.setItem(KEY_PREFS, JSON.stringify(p)); } catch (e) {} }

  /* ---------- database ---------- */
  var REST = 'https://isklwlijkkhvqnigwqdo.supabase.co/rest/v1/impegni';
  function isUuid(id) { return typeof id === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id); }
  function canSync() { return !!window.IGAuth && window.IGAuth.isLogged() && window.IGAuth.authorized() && typeof window.fetch === 'function'; }
  function mySede() { var A = window.IGAuth; return A ? (A.isAdmin() ? (A.sede() || 'Amministrazione') : A.sede()) : ''; }

  function toRow(x) {
    return {
      sede: x.sede || mySede() || '—', data: x.data, tipo: x.tipo, modello: x.modello || '', codice: x.codice || '',
      pezzo: pezziNomi(x), pezzi: pezziOf(x),
      qualita: pezziOf(x).length === 1 ? pezziOf(x)[0].qualita || '' : '', colore: pezziOf(x).length === 1 ? pezziOf(x)[0].colore || '' : '',
      cliente_nome: x.cliente.nome || '', cliente_cognome: x.cliente.cognome || '', cliente_cell: x.cliente.cell || '',
      acconto: x.acconto || 0, totale: x.totale || 0, note: x.note || '', stato: x.stato, storia: x.storia || []
    };
  }
  function fromRow(r) {
    return {
      id: r.id, created: r.created_at, sede: r.sede || '', data: r.data, tipo: r.tipo || '', modello: r.modello || '', codice: r.codice || '',
      pezzo: r.pezzo || '', qualita: r.qualita || '', colore: r.colore || '',
      pezzi: (r.pezzi && r.pezzi.length) ? r.pezzi : (r.pezzo ? [{ pezzo: r.pezzo, qualita: r.qualita || '', colore: r.colore || '' }] : []),
      cliente: { nome: r.cliente_nome || '', cognome: r.cliente_cognome || '', cell: r.cliente_cell || '' },
      acconto: Number(r.acconto) || 0, totale: Number(r.totale) || 0, note: r.note || '', stato: r.stato || 'da_ordinare', storia: r.storia || []
    };
  }

  var syncState = 'idle';   // idle | ok | offline
  function setSyncState(st) {
    syncState = st;
    var el = document.getElementById('rc-sync');
    if (el) syncLabel(el);
  }
  function syncLabel(el) {
    var pend = load().filter(function (x) { return !isUuid(x.id); }).length;
    if (syncState === 'offline' || pend) {
      el.className = 'rc-sync warn';
      el.textContent = pend ? pend + (pend === 1 ? ' impegno non ancora salvato' : ' impegni non ancora salvati') + ' nel database: riprovo appena c\'è connessione' : 'Database non raggiungibile: mostro l\'ultima copia';
    } else if (syncState === 'ok') {
      el.className = 'rc-sync'; el.textContent = 'Salvati nel database' + (window.IGAuth && !window.IGAuth.isAdmin() ? ' · sede ' + window.IGAuth.sede() : '');
    } else { el.className = 'rc-sync'; el.textContent = ''; }
  }

  var syncing = false, syncQueued = false;
  function pull(pushedIds) {
    var q = '?select=*&order=created_at.desc&limit=2000';
    var A = window.IGAuth;
    if (!A.isAdmin() && A.sede()) q += '&sede=eq.' + encodeURIComponent(A.sede());
    return A.fetch(REST + q, { headers: {} })
      .then(function (r) { return r.ok ? r.json() : Promise.reject(new Error('http ' + r.status)); })
      .then(function (rows) {
        var extra = load().filter(function (x) { return !isUuid(x.id) && pushedIds.indexOf(x.id) === -1; });
        save(extra.concat((rows || []).map(fromRow)));
      });
  }
  function sync() {
    if (!canSync()) return;
    if (syncing) { syncQueued = true; return; }
    syncing = true;
    var pend = load().filter(function (x) { return !isUuid(x.id); });
    var ids = pend.map(function (x) { return x.id; });
    var step = pend.length
      ? window.IGAuth.fetch(REST, { method: 'POST', headers: { 'Content-Type': 'application/json', Prefer: 'return=minimal' }, body: JSON.stringify(pend.map(toRow)) })
          .then(function (r) { if (!r.ok) throw new Error('http ' + r.status); })
      : Promise.resolve();
    step.then(function () { return pull(ids); })
      .then(function () { setSyncState('ok'); refreshUI(); })
      .catch(function () { setSyncState('offline'); refreshUI(); })
      .then(function () { syncing = false; if (syncQueued) { syncQueued = false; sync(); } });
  }
  function remote(method, id, body) {
    if (!canSync() || !isUuid(id)) return Promise.resolve(true);
    var init = { method: method, headers: { 'Content-Type': 'application/json', Prefer: 'return=minimal' } };
    if (body) init.body = JSON.stringify(body);
    return window.IGAuth.fetch(REST + '?id=eq.' + encodeURIComponent(id), init)
      .then(function (r) { if (!r.ok) throw new Error('http ' + r.status); return true; })
      .catch(function () { toast('Modifica non salvata nel database: controlla la connessione'); setSyncState('offline'); sync(); return false; });
  }
  function refreshUI() { if (root && root.classList.contains('open')) renderList(); }

  window.RicambiCount = function () {
    return load().filter(function (x) { return x.stato !== 'chiuso'; }).length;
  };

  /* ---------- utils ---------- */
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function today() { var d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); }
  function fmtDate(iso) { if (!iso) return ''; var p = iso.split('-'); return p[2] + '/' + p[1] + '/' + p[0]; }
  function euro(n) { n = parseFloat(n); return isNaN(n) ? '' : '€' + (Math.round(n * 100) / 100).toFixed(n % 1 ? 2 : 0); }
  function daysSince(iso) { if (!iso) return 0; return Math.floor((new Date(today()) - new Date(iso)) / 86400000); }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function phoneIntl(cell) {
    var d = String(cell || '').replace(/[^\d+]/g, '');
    if (!d) return '';
    if (d.indexOf('+') === 0) return d.slice(1);
    if (d.indexOf('00') === 0) return d.slice(2);
    return '39' + d;
  }

  function pezziOf(x) {
    if (x.pezzi && x.pezzi.length) return x.pezzi;
    return x.pezzo ? [{ pezzo: x.pezzo, qualita: x.qualita || '', colore: x.colore || '' }] : [];
  }
  function pezziNomi(x) { return pezziOf(x).map(function (p) { return p.pezzo; }).join(' + '); }
  function pezzoLinea(p) { return '*' + p.pezzo + '*' + (p.qualita ? ' (' + p.qualita + ')' : '') + (p.colore ? ' · ' + p.colore : ''); }

  function msgMagazzino(x) {
    return [
      '🔧 *ORDINE RICAMBIO*',
      'Data: ' + fmtDate(x.data),
      '',
      (function () {
        var ps = pezziOf(x);
        if (ps.length <= 1) return 'Ricambio: ' + (ps.length ? pezzoLinea(ps[0]) : '…');
        return 'Ricambi (' + ps.length + '):\n' + ps.map(function (p) { return '• ' + pezzoLinea(p); }).join('\n');
      })(),
      'Dispositivo: ' + [x.modello, x.codice, x.pezzi ? '' : x.colore].filter(Boolean).join(' · '),
      'Cliente: ' + x.cliente.cognome,
      x.note ? 'Note: ' + x.note : ''
    ].filter(function (l, i, a) { return l !== '' || (i > 0 && a[i - 1] !== ''); }).join('\n').trim();
  }
  function msgCliente(x) {
    return 'Buongiorno ' + x.cliente.nome + ', la informiamo che ' + (pezziOf(x).length > 1 ? 'i ricambi' : 'il ricambio') + ' per il suo ' + (x.modello || 'dispositivo') +
      ' (' + pezziOf(x).map(function (p) { return p.pezzo.toLowerCase(); }).join(', ') + ') ' + (pezziOf(x).length > 1 ? 'sono arrivati' : 'è arrivato') + ' in negozio. Può passare per la riparazione. Grazie!';
  }
  function openWa(number, text) {
    var url = 'https://wa.me/' + (number ? phoneIntl(number) : '') + '?text=' + encodeURIComponent(text);
    window.open(url, '_blank', 'noopener');
  }

  /* ---------- stile ---------- */
  function injectStyle() {
    if (document.getElementById('rc-style')) return;
    var css = ''
      + '#rc-root{position:fixed;inset:0;z-index:99990;background:#f5f5f7;overflow-y:auto;-webkit-overflow-scrolling:touch;display:none;color:#1d1d1f;font-family:-apple-system,BlinkMacSystemFont,"SF Pro Text","Inter",system-ui,sans-serif;-webkit-font-smoothing:antialiased}'
      + '#rc-root.open{display:block}'
      + '.rc-top{position:sticky;top:0;z-index:2;background:rgba(251,251,253,.8);backdrop-filter:saturate(180%) blur(20px);-webkit-backdrop-filter:saturate(180%) blur(20px);border-bottom:1px solid rgba(0,0,0,.08)}'
      + '.rc-top-in{max-width:1280px;margin:0 auto;height:56px;padding:0 24px;display:flex;align-items:center;justify-content:space-between;gap:12px}'
      + '.rc-back{border:0;background:none;color:#0071e3;font:inherit;font-size:15px;cursor:pointer;padding:6px 0;display:flex;align-items:center;gap:4px}'
      + '.rc-top-title{font-size:17px;font-weight:600;letter-spacing:-.02em}'
      + '.rc-gear{border:0;background:#fff;border-radius:980px;padding:7px 14px;font:inherit;font-size:13px;cursor:pointer;box-shadow:0 1px 3px rgba(0,0,0,.06)}'
      + '.rc-wrap{max-width:1280px;margin:0 auto;padding:28px 24px 80px}'
      + '.rc-h1{font-size:40px;font-weight:600;letter-spacing:-.03em;line-height:1.1;margin:0 0 6px}.rc-h1 span{color:#86868b}'
      + '.rc-lead{color:#6e6e73;font-size:15px;margin:0 0 24px}'
      + '.rc-tabs{display:none;gap:4px;background:#e8e8ed;border-radius:12px;padding:3px;margin-bottom:18px}'
      + '.rc-tab{flex:1;border:0;background:none;border-radius:10px;padding:9px;font:inherit;font-size:14px;font-weight:500;color:#1d1d1f;cursor:pointer}'
      + '.rc-tab.on{background:#fff;box-shadow:0 1px 4px rgba(0,0,0,.1)}'
      + '.rc-grid{display:grid;grid-template-columns:minmax(0,440px) minmax(0,1fr);gap:24px;align-items:start}'
      + '.rc-card{background:#fff;border-radius:24px;padding:24px;box-shadow:0 2px 12px rgba(0,0,0,.04)}'
      + '.rc-form{position:sticky;top:76px}'
      + '.rc-card h2{font-size:22px;font-weight:600;letter-spacing:-.02em;margin:0 0 18px}'
      + '.rc-sec{font-size:12px;font-weight:600;color:#86868b;text-transform:uppercase;letter-spacing:.04em;margin:20px 0 8px}'
      + '.rc-sec:first-of-type{margin-top:0}'
      + '.rc-row{display:grid;grid-template-columns:1fr 1fr;gap:10px}'
      + '.rc-f{display:flex;flex-direction:column;gap:5px;margin-bottom:10px;min-width:0}'
      + '.rc-f label{font-size:12px;color:#6e6e73}'
      + '.rc-f input,.rc-f select,.rc-f textarea{width:100%;box-sizing:border-box;border:1px solid #d2d2d7;border-radius:12px;padding:11px 13px;font:inherit;font-size:15px;background:#fff;color:#1d1d1f;outline:none;transition:border-color .15s,box-shadow .15s}'
      + '.rc-f textarea{resize:vertical;min-height:62px}'
      + '.rc-f input:focus,.rc-f select:focus,.rc-f textarea:focus{border-color:#0071e3;box-shadow:0 0 0 3px rgba(0,113,227,.18)}'
      + '.rc-f.err input{border-color:#e30000;box-shadow:0 0 0 3px rgba(227,0,0,.12)}'
      + '.rc-seg{display:flex;gap:4px;background:#f0f0f2;border-radius:12px;padding:3px;margin-bottom:12px}'
      + '.rc-seg button{flex:1;border:0;background:none;border-radius:10px;padding:9px 6px;font:inherit;font-size:14px;font-weight:500;cursor:pointer;color:#1d1d1f}'
      + '.rc-seg button.on{background:#fff;box-shadow:0 1px 4px rgba(0,0,0,.1)}'
      + '.rc-hint{font-size:12px;color:#86868b;min-height:0}.rc-hint:empty{display:none}.rc-hint.ok{color:#0a7d32;font-weight:500}'
      + '.rc-sync{font-size:12px;color:#86868b;margin:-4px 0 12px}.rc-sync:empty{display:none}.rc-sync.warn{color:#b64400}'
      + '.rc-add{display:flex;gap:8px;margin:0 0 10px}.rc-add input{flex:1;min-width:0;border:1px solid #d2d2d7;border-radius:12px;padding:10px 12px;font:inherit;font-size:14px;outline:none}.rc-add input:focus{border-color:#0071e3;box-shadow:0 0 0 3px rgba(0,113,227,.18)}'
      + '.rc-pz{display:flex;flex-direction:column;gap:8px;margin:0 0 12px;border-radius:14px}.rc-pz.err{box-shadow:0 0 0 2px rgba(227,0,0,.35)}'
      + '.rc-pz-empty{font-size:13px;color:#86868b;background:#f5f5f7;border-radius:12px;padding:12px;text-align:center}'
      + '.rc-pz-row{display:grid;grid-template-columns:1fr 30px;gap:6px 8px;align-items:center;background:#f5f5f7;border-radius:14px;padding:10px 8px 10px 12px}'
      + '.rc-pz-name{grid-column:1;font-size:15px;font-weight:600}.rc-pz-name i{font-style:normal;color:#86868b;font-weight:500;margin-right:6px}'
      + '.rc-pz-row input{grid-column:1/-1;width:100%;min-width:0;box-sizing:border-box;border:1px solid #d2d2d7;border-radius:10px;padding:8px 10px;font:inherit;font-size:14px;background:#fff;color:#1d1d1f;outline:none}'
      + '.rc-pz-del{grid-column:2;grid-row:1;border:0;background:none;color:#86868b;font-size:15px;cursor:pointer;padding:4px}'
      + '.rc-parts{font-size:12px;color:#6e6e73;line-height:1.5;margin-top:4px}'
      + '.rc-chips{display:flex;flex-wrap:wrap;gap:6px;margin:-2px 0 10px}'
      + '.rc-chip{border:1px solid #d2d2d7;background:#fff;border-radius:980px;padding:6px 12px;font:inherit;font-size:13px;cursor:pointer;color:#1d1d1f}'
      + '.rc-chip.on{background:#1d1d1f;border-color:#1d1d1f;color:#fff}'
      + '.rc-money{display:flex;justify-content:space-between;align-items:center;background:#f5f5f7;border-radius:12px;padding:10px 14px;font-size:13px;color:#6e6e73;margin:2px 0 6px}'
      + '.rc-money b{color:#1d1d1f;font-size:15px}'
      + '.rc-btn{width:100%;border:0;border-radius:980px;padding:13px 18px;font:inherit;font-size:15px;font-weight:500;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:8px}'
      + '.rc-btn-wa{background:#25d366;color:#fff;margin-top:14px}.rc-btn-wa:hover{background:#1ebe5a}'
      + '.rc-btn-sec{background:none;color:#0071e3;margin-top:4px}'
      + '.rc-preview{white-space:pre-wrap;background:#e7ffdb;border-radius:14px 14px 14px 4px;padding:10px 12px;font-size:13px;line-height:1.4;color:#111;margin-top:8px;font-family:inherit}'
      + '.rc-preview-lbl{font-size:12px;color:#86868b;margin-top:16px}'
      + '.rc-list-head{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:12px;flex-wrap:wrap}'
      + '.rc-list-head h2{margin:0;font-size:28px;font-weight:600;letter-spacing:-.02em}'
      + '.rc-search{border:0;background:#fff;border-radius:12px;padding:10px 14px;font:inherit;font-size:14px;box-shadow:0 1px 3px rgba(0,0,0,.06);flex:0 1 260px;min-width:0;outline:none}'
      + '.rc-filters{display:flex;gap:8px;overflow-x:auto;scrollbar-width:none;margin-bottom:16px;padding-bottom:2px}.rc-filters::-webkit-scrollbar{display:none}'
      + '.rc-filter{flex:0 0 auto;border:0;background:#fff;border-radius:980px;padding:8px 14px;font:inherit;font-size:13px;font-weight:500;cursor:pointer;box-shadow:0 1px 3px rgba(0,0,0,.06);color:#1d1d1f}'
      + '.rc-filter.on{background:#1d1d1f;color:#fff}'
      + '.rc-filter i{font-style:normal;opacity:.6;margin-left:4px}'
      + '.rc-items{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(300px,100%),1fr));gap:14px}.rc-formcol,.rc-listcol{min-width:0}'
      + '.rc-item{background:#fff;border-radius:22px;padding:18px 18px 14px;box-shadow:0 2px 12px rgba(0,0,0,.04);display:flex;flex-direction:column;gap:10px}'
      + '.rc-item.closed{opacity:.6}'
      + '.rc-item-top{display:flex;justify-content:space-between;align-items:flex-start;gap:8px}'
      + '.rc-badge{font-size:11px;font-weight:600;border-radius:980px;padding:3px 10px;white-space:nowrap}'
      + '.rc-age{font-size:11px;color:#86868b;margin-top:4px}'
      + '.rc-pezzo{font-size:18px;font-weight:600;letter-spacing:-.01em;line-height:1.2}'
      + '.rc-modello{font-size:13px;color:#6e6e73;margin-top:2px}'
      + '.rc-meta{display:grid;grid-template-columns:1fr 1fr;gap:6px 12px;font-size:13px;border-top:1px solid #f0f0f2;padding-top:10px}'
      + '.rc-meta dt{font-size:11px;color:#86868b}.rc-meta dd{margin:1px 0 0;color:#1d1d1f}'
      + '.rc-meta a{color:#0071e3;text-decoration:none}'
      + '.rc-note{font-size:12px;color:#6e6e73;background:#f5f5f7;border-radius:10px;padding:8px 10px}'
      + '.rc-steps{display:flex;gap:4px}'
      + '.rc-step{flex:1;height:4px;border-radius:2px;background:#e8e8ed}.rc-step.on{background:var(--c)}'
      + '.rc-actions{display:flex;gap:6px;flex-wrap:wrap}'
      + '.rc-act{flex:1 1 auto;border:0;border-radius:980px;padding:9px 12px;font:inherit;font-size:13px;font-weight:500;cursor:pointer;background:#f0f0f2;color:#1d1d1f;white-space:nowrap}'
      + '.rc-act.pri{background:#0071e3;color:#fff}.rc-act.wa{background:#25d366;color:#fff}'
      + '.rc-act.ghost{flex:0 0 auto;background:none;color:#86868b;padding:9px 8px}'
      + '.rc-empty{background:#fff;border-radius:24px;padding:48px 24px;text-align:center;color:#6e6e73;box-shadow:0 2px 12px rgba(0,0,0,.04)}'
      + '.rc-empty b{display:block;color:#1d1d1f;font-size:17px;margin-bottom:4px}'
      + '.rc-toast{position:fixed;left:50%;bottom:24px;transform:translateX(-50%) translateY(20px);background:rgba(29,29,31,.92);color:#fff;border-radius:14px;padding:12px 18px;font-size:14px;opacity:0;transition:all .3s;z-index:99999;pointer-events:none}'
      + '.rc-toast.show{opacity:1;transform:translateX(-50%) translateY(0)}'
      + '@media (max-width:900px){.rc-grid{grid-template-columns:1fr}.rc-form{position:static}.rc-tabs{display:flex}'
      + '#rc-root[data-tab="nuovo"] .rc-listcol{display:none}#rc-root[data-tab="lista"] .rc-formcol{display:none}}'
      + '@media (max-width:600px){.rc-top-in{padding:0 16px}.rc-gear{display:none}.rc-wrap{padding:20px 16px 60px}.rc-h1{font-size:30px}.rc-card{padding:20px 18px}'
      + '.rc-search{flex:1 1 100%}.rc-items{grid-template-columns:1fr}.rc-list-head h2{font-size:24px}}';
    var st = document.createElement('style');
    st.id = 'rc-style';
    st.textContent = css;
    document.head.appendChild(st);
  }

  /* ---------- stato UI ---------- */
  var ui = { tipo: 'iPhone', filtro: 'aperti', q: '', tab: 'nuovo', pezzi: [] };
  var root;

  function toast(t) {
    var el = document.createElement('div');
    el.className = 'rc-toast';
    el.textContent = t;
    document.body.appendChild(el);
    requestAnimationFrame(function () { el.classList.add('show'); });
    setTimeout(function () { el.classList.remove('show'); setTimeout(function () { el.remove(); }, 300); }, 2200);
  }

  function build() {
    injectStyle();
    root = document.createElement('div');
    root.id = 'rc-root';
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-label', 'Ordini ricambi');
    document.body.appendChild(root);
    render();
  }

  function formHtml() {
    var p = prefs();
    var t = TIPI[ui.tipo];
    return ''
      + '<div class="rc-card rc-form"><h2>Nuovo impegno</h2>'
      + '<div class="rc-sec">Dispositivo</div>'
      + '<div class="rc-seg" data-seg="tipo">' + Object.keys(TIPI).map(function (k) { return '<button type="button" data-tipo="' + k + '" class="' + (k === ui.tipo ? 'on' : '') + '">' + k + '</button>'; }).join('') + '</div>'
      + '<div class="rc-f"><label for="rc-modello">Modello</label><input id="rc-modello" list="rc-modelli" placeholder="Scrivi o scegli dall\'elenco" autocomplete="off">'
      + '<datalist id="rc-modelli">' + t.modelli.map(function (m) { return '<option value="' + esc(m) + '">'; }).join('') + '</datalist></div>'
      + '<div class="rc-f"><label for="rc-codice">Codice modello <span style="color:#86868b">(sul retro o nelle impostazioni, es. A2337)</span></label><input id="rc-codice" placeholder="A0000" maxlength="5" autocapitalize="characters" autocomplete="off" style="text-transform:uppercase;letter-spacing:.06em"><div class="rc-hint" id="rc-codice-hint"></div></div>'
      + '<div class="rc-sec">Ricambi da ordinare</div>'
      + '<div class="rc-chips" id="rc-pezzi">' + t.pezzi.map(function (pz) { return '<button type="button" class="rc-chip" data-pezzo="' + esc(pz) + '">' + esc(pz) + '</button>'; }).join('') + '</div>'
      + '<div class="rc-add"><input id="rc-pezzo-altro" placeholder="Altro ricambio, es. Flex tasto power" autocomplete="off" aria-label="Altro ricambio"><button type="button" class="rc-chip" data-act="add-pezzo">+ Aggiungi</button></div>'
      + '<div class="rc-pz" id="rc-pz-list"></div>'
      + '<div class="rc-sec">Cliente</div>'
      + '<div class="rc-row"><div class="rc-f"><label for="rc-nome">Nome</label><input id="rc-nome" autocomplete="off"></div>'
      + '<div class="rc-f"><label for="rc-cognome">Cognome</label><input id="rc-cognome" autocomplete="off"></div></div>'
      + '<div class="rc-f"><label for="rc-cell">Cellulare</label><input id="rc-cell" type="tel" inputmode="tel" placeholder="333 123 4567" autocomplete="off"></div>'
      + '<div class="rc-sec">Pagamento</div>'
      + '<div class="rc-row"><div class="rc-f"><label for="rc-acconto">Acconto (€)</label><input id="rc-acconto" type="number" inputmode="decimal" min="0" step="1" placeholder="0"></div>'
      + '<div class="rc-f"><label for="rc-totale">Preventivo totale (€)</label><input id="rc-totale" type="number" inputmode="decimal" min="0" step="1" placeholder="facoltativo"></div></div>'
      + '<div class="rc-money" id="rc-saldo" style="display:none"><span>Saldo al ritiro</span><b></b></div>'
      + '<div class="rc-sec">Altro</div>'
      + '<div class="rc-f"><label for="rc-data">Data</label><input id="rc-data" type="date" value="' + today() + '"></div>'
      + '<div class="rc-f"><label for="rc-note">Note</label><textarea id="rc-note" placeholder="Es. riparazione urgente, cliente richiama"></textarea></div>'
      + '<div class="rc-preview-lbl">Messaggio per il magazzino</div><div class="rc-preview" id="rc-preview"></div>'
      + '<button type="button" class="rc-btn rc-btn-wa" data-act="save-wa">' + waIcon() + 'Salva e invia al magazzino</button>'
      + '<button type="button" class="rc-btn rc-btn-sec" data-act="save">Salva senza inviare</button>'
      + '</div>';
  }

  function waIcon() {
    return '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.5-.3z"/></svg>';
  }

  function itemHtml(x) {
    var s = stato(x.stato);
    var idx = STATI.indexOf(s);
    var age = daysSince(x.data);
    var saldo = x.totale ? Math.max(0, x.totale - (x.acconto || 0)) : null;
    var next = { da_ordinare: ['ordinato', 'Segna ordinato'], ordinato: ['arrivato', 'Segna arrivato'], avvisato: ['chiuso', 'Segna ritirato'] }[x.stato];
    var actions = '';
    if (x.stato === 'da_ordinare') actions += '<button class="rc-act wa" data-act="wa-mag" data-id="' + x.id + '">Invia al magazzino</button>';
    if (x.stato === 'arrivato') actions += '<button class="rc-act wa" data-act="wa-cli" data-id="' + x.id + '">Avvisa cliente</button>';
    if (next) actions += '<button class="rc-act pri" data-act="next" data-next="' + next[0] + '" data-id="' + x.id + '">' + next[1] + '</button>';
    actions += '<button class="rc-act ghost" data-act="del" data-id="' + x.id + '" title="Elimina" aria-label="Elimina">✕</button>';
    return ''
      + '<article class="rc-item' + (x.stato === 'chiuso' ? ' closed' : '') + '">'
      + '<div class="rc-item-top"><div><div class="rc-pezzo">' + esc(pezziOf(x).length > 1 ? pezziOf(x).length + ' ricambi' : pezziNomi(x)) + (pezziOf(x).length === 1 && pezziOf(x)[0].qualita ? ' <span style="font-weight:400;color:#86868b;font-size:14px">· ' + esc(pezziOf(x)[0].qualita) + '</span>' : '') + '</div>'
      + '<div class="rc-modello">' + esc([x.modello, x.codice, pezziOf(x).length === 1 ? pezziOf(x)[0].colore : ''].filter(Boolean).join(' · ')) + '</div>'
      + (pezziOf(x).length > 1 ? '<div class="rc-parts">' + pezziOf(x).map(function (p) { return esc([p.pezzo, p.qualita, p.colore].filter(Boolean).join(' · ')); }).join('<br>') + '</div>' : '')
      + '</div>'
      + '<div style="text-align:right"><span class="rc-badge" style="color:' + s.color + ';background:' + s.bg + '">' + s.label + '</span>'
      + '<div class="rc-age">' + (age === 0 ? 'oggi' : age === 1 ? 'ieri' : age + ' giorni fa') + '</div></div></div>'
      + '<div class="rc-steps">' + STATI.slice(0, 5).map(function (st, i) { return '<span class="rc-step' + (i <= idx ? ' on' : '') + '" style="--c:' + s.color + '"></span>'; }).join('') + '</div>'
      + '<dl class="rc-meta">'
      + '<div><dt>Cliente</dt><dd>' + esc(x.cliente.nome + ' ' + x.cliente.cognome) + '</dd></div>'
      + '<div><dt>Cellulare</dt><dd>' + (x.cliente.cell ? '<a href="tel:' + esc(x.cliente.cell.replace(/\s/g, '')) + '">' + esc(x.cliente.cell) + '</a>' : '—') + '</dd></div>'
      + '<div><dt>Acconto</dt><dd>' + (x.acconto ? euro(x.acconto) : '—') + '</dd></div>'
      + '<div><dt>Saldo al ritiro</dt><dd>' + (saldo != null ? euro(saldo) : '—') + '</dd></div>'
      + '<div><dt>Data</dt><dd>' + fmtDate(x.data) + '</dd></div>'
      + '<div><dt>Dispositivo</dt><dd>' + esc(x.tipo) + '</dd></div>'
      + '</dl>'
      + (x.note ? '<div class="rc-note">' + esc(x.note) + '</div>' : '')
      + '<div class="rc-actions">' + actions + '</div>'
      + '</article>';
  }

  function listHtml() {
    var all = load();
    var counts = { aperti: 0, tutti: all.length };
    STATI.forEach(function (s) { counts[s.id] = 0; });
    all.forEach(function (x) { counts[x.stato] = (counts[x.stato] || 0) + 1; if (x.stato !== 'chiuso') counts.aperti++; });
    var q = ui.q.toLowerCase();
    var list = all.filter(function (x) {
      var okF = ui.filtro === 'tutti' || (ui.filtro === 'aperti' ? x.stato !== 'chiuso' : x.stato === ui.filtro);
      var hay = [pezziNomi(x), x.modello, x.codice, x.cliente.nome, x.cliente.cognome, x.cliente.cell, x.note].join(' ').toLowerCase();
      return okF && (!q || hay.indexOf(q) >= 0);
    }).sort(function (a, b) { return (b.data + b.created).localeCompare(a.data + a.created); });
    var filters = [['aperti', 'Aperti'], ['da_ordinare', 'Da ordinare'], ['ordinato', 'Ordinati'], ['arrivato', 'Arrivati'], ['avvisato', 'Avvisati'], ['chiuso', 'Ritirati'], ['tutti', 'Tutti']];
    return ''
      + '<div class="rc-list-head"><h2>Impegni</h2><input class="rc-search" id="rc-q" type="search" placeholder="Cerca cliente, pezzo, modello…" value="' + esc(ui.q) + '"></div>'
      + '<div class="rc-sync" id="rc-sync"></div>'
      + '<div class="rc-filters">' + filters.map(function (f) { return '<button class="rc-filter' + (ui.filtro === f[0] ? ' on' : '') + '" data-filtro="' + f[0] + '">' + f[1] + '<i>' + (counts[f[0]] || 0) + '</i></button>'; }).join('') + '</div>'
      + (list.length ? '<div class="rc-items">' + list.map(itemHtml).join('') + '</div>'
        : '<div class="rc-empty"><b>' + (all.length ? 'Nessun impegno trovato' : 'Nessun impegno ancora') + '</b>' + (all.length ? 'Prova a cambiare filtro o ricerca.' : 'Compila il modulo per registrare il primo ricambio da ordinare.') + '</div>');
  }

  function render() {
    var open = window.RicambiCount();
    root.setAttribute('data-tab', ui.tab);
    root.innerHTML = ''
      + '<div class="rc-top"><div class="rc-top-in"><button class="rc-back" data-act="close">‹ Listino</button>'
      + '<span class="rc-top-title">Ordini ricambi</span><span class="rc-gear" style="cursor:default">Magazzino 347 122 6485</span></div></div>'
      + '<div class="rc-wrap">'
      + '<h1 class="rc-h1">Impegni clienti. <span>Ricambi da ordinare per le riparazioni.</span></h1>'
      + '<p class="rc-lead">Registra il pezzo da ordinare, invialo al magazzino su WhatsApp e segui lo stato fino al ritiro del cliente.</p>'
      + '<div class="rc-tabs"><button class="rc-tab' + (ui.tab === 'nuovo' ? ' on' : '') + '" data-tab="nuovo">Nuovo impegno</button><button class="rc-tab' + (ui.tab === 'lista' ? ' on' : '') + '" data-tab="lista">Impegni (' + open + ')</button></div>'
      + '<div class="rc-grid"><div class="rc-formcol">' + formHtml() + '</div><div class="rc-listcol" id="rc-listcol">' + listHtml() + '</div></div>'
      + '</div>';
    renderPezzi();
    updatePreview();
  }

  var QUALITA = ['', 'Originale', 'Compatibile', 'Rigenerato'];
  function renderPezzi() {
    var box = document.getElementById('rc-pz-list');
    if (!box) return;
    box.classList.remove('err');
    box.innerHTML = ui.pezzi.length ? ui.pezzi.map(function (p, i) {
      return '<div class="rc-pz-row">'
        + '<div class="rc-pz-name">' + (ui.pezzi.length > 1 ? '<i>' + (i + 1) + '</i>' : '') + esc(p.pezzo) + '</div>'
        + '<button type="button" class="rc-pz-del" data-act="del-pezzo" data-i="' + i + '" aria-label="Togli ' + esc(p.pezzo) + '">✕</button>'
        + '<input data-pc="' + i + '" value="' + esc(p.colore || '') + '" placeholder="Colore (se serve)" aria-label="Colore ' + esc(p.pezzo) + '">'
        + '</div>';
    }).join('') : '<div class="rc-pz-empty">Tocca uno o più ricambi qui sopra, oppure scrivine uno.</div>';
    var names = ui.pezzi.map(function (p) { return p.pezzo; });
    root.querySelectorAll('#rc-pezzi .rc-chip').forEach(function (c) { c.classList.toggle('on', names.indexOf(c.getAttribute('data-pezzo')) >= 0); });
  }
  function togglePezzo(name) {
    name = String(name || '').trim();
    if (!name) return;
    var i = -1;
    ui.pezzi.forEach(function (p, j) { if (p.pezzo.toLowerCase() === name.toLowerCase()) i = j; });
    if (i >= 0) ui.pezzi.splice(i, 1); else ui.pezzi.push({ pezzo: name, qualita: '', colore: '' });
    renderPezzi();
    updatePreview();
  }
  function addAltro() {
    var el = document.getElementById('rc-pezzo-altro');
    var v = el.value.trim();
    if (!v) { el.focus(); return; }
    var exists = ui.pezzi.some(function (p) { return p.pezzo.toLowerCase() === v.toLowerCase(); });
    if (!exists) togglePezzo(v);
    el.value = '';
    el.focus();
  }

  function renderList() {
    var col = document.getElementById('rc-listcol');
    if (col) col.innerHTML = listHtml();
    var se = document.getElementById('rc-sync'); if (se) syncLabel(se);
    var tab = root.querySelector('.rc-tab[data-tab="lista"]');
    if (tab) tab.textContent = 'Impegni (' + window.RicambiCount() + ')';
  }

  function val(id) { var el = document.getElementById(id); return el ? el.value.trim() : ''; }

  function readForm() {
    return {
      id: uid(),
      created: new Date().toISOString(),
      data: val('rc-data') || today(),
      tipo: ui.tipo,
      modello: val('rc-modello'),
      codice: val('rc-codice').toUpperCase(),
      pezzi: ui.pezzi.map(function (p) { return { pezzo: p.pezzo, qualita: p.qualita || '', colore: p.colore || '' }; }),
      pezzo: ui.pezzi.map(function (p) { return p.pezzo; }).join(' + '),
      cliente: { nome: val('rc-nome'), cognome: val('rc-cognome'), cell: val('rc-cell') },
      acconto: parseFloat(val('rc-acconto')) || 0,
      totale: parseFloat(val('rc-totale')) || 0,
      note: val('rc-note'),
      stato: 'da_ordinare'
    };
  }

  function updatePreview() {
    var x = readForm();
    var pv = document.getElementById('rc-preview');
    if (pv) pv.textContent = msgMagazzino({
      data: x.data, pezzi: x.pezzi, modello: x.modello || (x.codice ? '' : '…'), codice: x.codice,
      cliente: { nome: x.cliente.nome, cognome: x.cliente.cognome || '…' }, note: x.note
    });
    var sb = document.getElementById('rc-saldo');
    if (sb) {
      if (x.totale) { sb.style.display = 'flex'; sb.querySelector('b').textContent = euro(Math.max(0, x.totale - x.acconto)); }
      else sb.style.display = 'none';
    }
  }

  function validate() {
    var ok = true;
    var codiceEl = document.getElementById('rc-codice');
    var codice = codiceEl.value.trim().toUpperCase();
    var noPz = !ui.pezzi.length;
    document.getElementById('rc-pz-list').classList.toggle('err', noPz);
    if (noPz) ok = false;
    ['rc-nome', 'rc-cell'].forEach(function (id) {
      var el = document.getElementById(id);
      var bad = !el.value.trim();
      el.parentNode.classList.toggle('err', bad);
      if (bad) ok = false;
    });
    var noModel = !val('rc-modello') && !codice;
    document.getElementById('rc-modello').parentNode.classList.toggle('err', noModel);
    if (noModel) ok = false;
    var badCodice = codice && !/^A\d{4}$/.test(codice);
    codiceEl.parentNode.classList.toggle('err', !!badCodice);
    if (!ok) toast('Compila modello (o codice), almeno un ricambio, nome e cellulare');
    else if (badCodice) { ok = false; toast('Il codice modello è una A seguita da 4 cifre, es. A2337'); }
    return ok;
  }

  function onSave(sendWa) {
    if (!validate()) return;
    var x = readForm();
    if (sendWa) {
      x.stato = 'ordinato';
      openWa(NUMERO_MAGAZZINO, msgMagazzino(x));
    }
    x.sede = mySede();
    ui.pezzi = [];
    var list = load(); list.unshift(x); save(list);
    sync();
    toast(sendWa ? 'Impegno salvato e inviato al magazzino' : 'Impegno salvato');
    var keepTipo = ui.tipo;
    ui.filtro = 'aperti';
    if (window.matchMedia('(max-width:900px)').matches) ui.tab = 'lista';
    render();
    ui.tipo = keepTipo;
  }

  function setStato(id, st) {
    var list = load(), changed = null;
    list.forEach(function (x) { if (x.id === id) { x.stato = st; (x.storia = x.storia || []).push({ stato: st, ts: new Date().toISOString() }); changed = x; } });
    save(list);
    renderList();
    if (changed) remote('PATCH', id, { stato: st, storia: changed.storia, updated_at: new Date().toISOString() });
  }

  function find(id) { return load().filter(function (x) { return x.id === id; })[0]; }

  function onClick(e) {
    var b = e.target.closest('button');
    if (!b || !root.contains(b)) return;
    var act = b.getAttribute('data-act');
    if (b.hasAttribute('data-tipo')) {
      var nt = b.getAttribute('data-tipo');
      if (nt !== ui.tipo) setTipo(nt, true);
      return;
    }
    if (b.hasAttribute('data-pezzo')) { togglePezzo(b.getAttribute('data-pezzo')); return; }
    if (act === 'add-pezzo') { addAltro(); return; }
    if (act === 'del-pezzo') { ui.pezzi.splice(Number(b.getAttribute('data-i')), 1); renderPezzi(); updatePreview(); return; }
    if (b.hasAttribute('data-filtro')) { ui.filtro = b.getAttribute('data-filtro'); renderList(); return; }
    if (b.hasAttribute('data-tab')) { ui.tab = b.getAttribute('data-tab'); root.setAttribute('data-tab', ui.tab); root.querySelectorAll('.rc-tab').forEach(function (t) { t.classList.toggle('on', t === b); }); return; }
    var id = b.getAttribute('data-id');
    if (act === 'close') return close();
    if (act === 'save') return onSave(false);
    if (act === 'save-wa') return onSave(true);
    if (act === 'next') return setStato(id, b.getAttribute('data-next'));
    if (act === 'wa-mag') { var x = find(id); if (x) { openWa(NUMERO_MAGAZZINO, msgMagazzino(x)); setStato(id, 'ordinato'); } return; }
    if (act === 'wa-cli') { var y = find(id); if (y) { openWa(y.cliente.cell, msgCliente(y)); setStato(id, 'avvisato'); } return; }
    if (act === 'del') {
      if (window.confirm('Eliminare questo impegno?')) { save(load().filter(function (x) { return x.id !== id; })); renderList(); remote('DELETE', id).then(function (ok) { if (ok) toast('Impegno eliminato'); }); }
    }
  }

  var FIELDS = ['modello', 'codice', 'nome', 'cognome', 'cell', 'acconto', 'totale', 'note', 'data'];
  function setTipo(t, manual) {
    var keep = {};
    FIELDS.forEach(function (k) { keep[k] = val('rc-' + k); });
    if (manual) { keep.modello = ''; ui.pezzi = []; ui.autoModel = ''; }
    ui.tipo = t;
    render();
    FIELDS.forEach(function (k) { var el = document.getElementById('rc-' + k); if (el && keep[k]) el.value = keep[k]; });
    renderPezzi();
    if (!manual) riconosci(); else updatePreview();
  }

  function riconosci() {
    var el = document.getElementById('rc-codice');
    var h = document.getElementById('rc-codice-hint');
    var c = el.value.trim().toUpperCase();
    var mm = document.getElementById('rc-modello');
    if (ui.autoModel && mm.value.trim() === ui.autoModel && !CODICI[c]) { mm.value = ''; ui.autoModel = ''; }
    if (!/^A\d{4}$/.test(c)) { h.textContent = ''; h.className = 'rc-hint'; updatePreview(); return; }
    var hit = CODICI[c];
    if (!hit) { h.textContent = 'Codice non in elenco: scrivi il modello a mano'; h.className = 'rc-hint'; updatePreview(); return; }
    if (hit[0] !== ui.tipo) {
      setTipo(hit[0], false);
      var ce = document.getElementById('rc-codice'); ce.focus(); try { ce.setSelectionRange(ce.value.length, ce.value.length); } catch (er) {}
      return;
    }
    var m = document.getElementById('rc-modello');
    var cur = m.value.trim();
    if (!cur || cur === ui.autoModel) { m.value = hit[1]; ui.autoModel = hit[1]; m.parentNode.classList.remove('err'); }
    h.textContent = '✓ ' + hit[0] + ' · ' + hit[1] + (CODICI_NOTA[c] ? ' (' + CODICI_NOTA[c] + ')' : '');
    h.className = 'rc-hint ok';
    updatePreview();
  }

  function onInput(e) {
    if (e.target.id === 'rc-codice' && e.type === 'input') { riconosci(); return; }
    if (e.target.id === 'rc-q') { ui.q = e.target.value; var pos = e.target.selectionStart; renderList(); var q = document.getElementById('rc-q'); q.focus(); try { q.setSelectionRange(pos, pos); } catch (er) {} return; }
    if (e.target.closest('.rc-form')) {
      if (e.target.parentNode.classList.contains('err') && e.target.value.trim()) e.target.parentNode.classList.remove('err');
      if (e.target.hasAttribute('data-pq')) ui.pezzi[Number(e.target.getAttribute('data-pq'))].qualita = e.target.value;
      if (e.target.hasAttribute('data-pc')) ui.pezzi[Number(e.target.getAttribute('data-pc'))].colore = e.target.value.trim();
      if (e.target.id === 'rc-pezzo-altro') return;
      updatePreview();
    }
  }

  function open() {
    if (!root) build(); else render();
    root.classList.add('open');
    root.scrollTop = 0;
    sync();
    if (STANDALONE) { document.documentElement.style.overflow = ''; return; }
    document.documentElement.style.overflow = 'hidden';
  }
  function close() {
    root.classList.remove('open');
    document.documentElement.style.overflow = '';
  }
  window.RicambiOpen = open;

  var STANDALONE = !!(window.RicambiOptions && window.RicambiOptions.standalone);
  function init() {
    build();
    if (STANDALONE) { root.classList.add('standalone'); setTimeout(open, 0); }
    root.addEventListener('click', onClick);
    root.addEventListener('input', onInput);
    root.addEventListener('change', onInput);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && root.classList.contains('open')) close(); });
    root.addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target.id === 'rc-pezzo-altro') { e.preventDefault(); addAltro(); } });
    // accesso: carica (e invia gli impegni creati prima del database, con la sede del dispositivo)
    window.addEventListener('igauth:login', function () { sync(); });
    window.addEventListener('igauth:sede', function () { save(load().filter(function (x) { return !isUuid(x.id); })); sync(); });
    window.addEventListener('igauth:logout', function () { save(load().filter(function (x) { return !isUuid(x.id); })); setSyncState('idle'); refreshUI(); });
    window.addEventListener('online', function () { sync(); });
    if (window.IGAuth && window.IGAuth.ready()) sync();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
