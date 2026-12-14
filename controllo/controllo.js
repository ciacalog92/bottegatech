/* Pannello di controllo: impegni ricambi e ordini iPhone di tutte le sedi (solo amministratore). */
(function () {
  'use strict';

  var BASE = 'https://isklwlijkkhvqnigwqdo.supabase.co/rest/v1/';
  var STATI = [
    { id: 'da_ordinare', label: 'Da ordinare' }, { id: 'ordinato', label: 'Ordinato' }, { id: 'arrivato', label: 'Arrivato' },
    { id: 'avvisato', label: 'Cliente avvisato' }, { id: 'chiuso', label: 'Ritirato' }
  ];
  var LBL = {}; STATI.forEach(function (s) { LBL[s.id] = s.label; });

  var data = { impegni: [], ordini: [] };
  var ui = { sede: '', periodo: 'tutto', tab: 'impegni', stato: 'aperti', qi: '', qo: '' };

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function euro(n) { n = Number(n) || 0; return '€' + n.toLocaleString('it-IT', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 }); }
  function fmtDate(iso) { if (!iso) return ''; var d = String(iso).slice(0, 10).split('-'); return d[2] + '/' + d[1] + '/' + d[0]; }
  function todayISO() { var d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); }
  function days(iso) { if (!iso) return 0; return Math.max(0, Math.floor((new Date(todayISO()) - new Date(String(iso).slice(0, 10))) / 86400000)); }
  function isOpen(x) { return x.stato !== 'chiuso'; }
  function pezziOf(x) {
    if (x.pezzi && x.pezzi.length) return x.pezzi;
    return x.pezzo ? [{ pezzo: x.pezzo, qualita: x.qualita || '', colore: x.colore || '' }] : [];
  }
  function pezziTesto(x, sep) { return pezziOf(x).map(function (p) { return [p.pezzo, p.qualita, p.colore].filter(Boolean).join(' · '); }).join(sep); }
  function msg(t) { var m = $('msg'); m.textContent = t || ''; m.classList.toggle('show', !!t); }

  /* ---------- periodo ---------- */
  function range() {
    var t = new Date(todayISO()), from = null, to = null;
    if (ui.periodo === '30' || ui.periodo === '90') { from = new Date(t); from.setDate(from.getDate() - Number(ui.periodo) + 1); }
    if (ui.periodo === 'mese') from = new Date(t.getFullYear(), t.getMonth(), 1);
    if (ui.periodo === 'mese-1') { from = new Date(t.getFullYear(), t.getMonth() - 1, 1); to = new Date(t.getFullYear(), t.getMonth(), 0); }
    function iso(d) { if (!d) return null; var x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 10); }
    return { from: iso(from), to: iso(to) };
  }
  function inRange(iso) {
    var r = range(), d = String(iso || '').slice(0, 10);
    if (!d) return ui.periodo === 'tutto';
    return (!r.from || d >= r.from) && (!r.to || d <= r.to);
  }
  function bySede(x) { return !ui.sede || x.sede === ui.sede; }

  /* ---------- dati ---------- */
  function ordineDate(o) {
    // order_date e "28/11/2026, 10:30" (testo); created_at e ISO
    var m = String(o.order_date || '').match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
    if (m) return m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2);
    return String(o.created_at || '').slice(0, 10);
  }
  function dispositivi(o) {
    var d = o.data || {};
    return (d.items || []).map(function (it) {
      return (it.model || '') + ' ' + (it.storage || '') + (it.isNew ? ' NUOVO' : '') + ((it.qty || 1) > 1 ? ' ×' + it.qty : '');
    }).join(', ');
  }
  function nPezzi(o) { return ((o.data || {}).items || []).reduce(function (a, it) { return a + (it.qty || 1); }, 0); }

  function get(table, q) {
    return window.IGAuth.fetch(BASE + table + q, { headers: {} }).then(function (r) {
      if (!r.ok) return r.text().then(function (t) { var e = new Error(t || ('http ' + r.status)); e.status = r.status; throw e; });
      return r.json();
    });
  }

  function load() {
    $('updated').textContent = 'Aggiornamento…';
    return Promise.all([
      get('impegni', '?select=*&order=created_at.desc&limit=5000'),
      get('ordini', '?select=id,created_at,order_date,customer_nome,customer_cognome,customer_cellulare,sede,total,data&order=created_at.desc&limit=5000')
    ]).then(function (res) {
      data.impegni = res[0] || [];
      data.ordini = (res[1] || []).map(function (o) { o._date = ordineDate(o); return o; });
      loadUtenti();
      msg('');
      fillSedi();
      render();
      $('updated').textContent = 'Aggiornato alle ' + new Date().toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });
    }).catch(function (e) {
      $('updated').textContent = '';
      if (e.status === 404 || /impegni/.test(e.message) && /exist|relation/.test(e.message)) msg('La tabella degli impegni non esiste ancora nel database: esegui lo script di configurazione in Supabase.');
      else if (e.status === 401 || e.status === 403) msg('Il database ha rifiutato l\'accesso. Controlla che l\'utente amministratore sia configurato.');
      else msg('Non riesco a leggere il database: controlla la connessione e tocca Aggiorna.');
    });
  }

  function fillSedi() {
    var sel = $('f-sede'), cur = ui.sede;
    var set = {};
    (window.IGAuth.sedi || []).forEach(function (s) { set[s] = 1; });
    data.impegni.forEach(function (x) { if (x.sede) set[x.sede] = 1; });
    data.ordini.forEach(function (o) { if (o.sede) set[o.sede] = 1; });
    sel.innerHTML = '<option value="">Tutte le sedi</option>' + Object.keys(set).sort(function (a, b) { return a.localeCompare(b, 'it'); })
      .map(function (s) { return '<option' + (s === cur ? ' selected' : '') + '>' + esc(s) + '</option>'; }).join('');
  }

  /* ---------- render ---------- */
  function render() { renderKpi(); renderSedi(); renderImpegni(); renderOrdini(); }

  function renderKpi() {
    var imp = data.impegni.filter(bySede);
    var aperti = imp.filter(isOpen);
    var daOrd = aperti.filter(function (x) { return x.stato === 'da_ordinare'; });
    var arrivati = aperti.filter(function (x) { return x.stato === 'arrivato'; });
    var acconti = aperti.reduce(function (a, x) { return a + (Number(x.acconto) || 0); }, 0);
    var saldo = aperti.reduce(function (a, x) { return a + Math.max(0, (Number(x.totale) || 0) - (Number(x.acconto) || 0)); }, 0);
    var ord = data.ordini.filter(bySede).filter(function (o) { return inRange(o._date); });
    var tot = ord.reduce(function (a, o) { return a + (Number(o.total) || 0); }, 0);
    var pezzi = ord.reduce(function (a, o) { return a + nPezzi(o); }, 0);
    var k = [
      ['Impegni aperti', aperti.length, imp.filter(function (x) { return x.stato === 'chiuso'; }).length + ' ritirati in tutto', ''],
      ['Da ordinare', daOrd.length, daOrd.length ? (function (g) { return g === 0 ? 'il più vecchio è di oggi' : 'il più vecchio da ' + g + (g === 1 ? ' giorno' : ' giorni'); })(Math.max.apply(null, daOrd.map(function (x) { return days(x.data); }))) : 'nessuno in attesa', daOrd.length ? 'warn' : ''],
      ['Arrivati da avvisare', arrivati.length, 'pezzo in negozio, cliente non avvisato', arrivati.length ? 'warn' : ''],
      ['Acconti incassati', euro(acconti), 'saldo da incassare ' + euro(saldo), ''],
      ['Ordini iPhone', ord.length, pezzi + ' dispositivi · ' + euro(tot), 'good']
    ];
    $('kpis').innerHTML = k.map(function (x) {
      return '<div class="kpi ' + x[3] + '"><div class="kpi-l">' + x[0] + '</div><div class="kpi-v">' + x[1] + '</div><div class="kpi-s">' + esc(x[2]) + '</div></div>';
    }).join('');
  }

  function renderSedi() {
    var rows = {};
    function r(s) { return rows[s] || (rows[s] = { sede: s, aperti: 0, da_ordinare: 0, ordinato: 0, arrivato: 0, avvisato: 0, acconti: 0, ord: 0, tot: 0 }); }
    data.impegni.forEach(function (x) {
      if (!isOpen(x)) return;
      var o = r(x.sede || '—'); o.aperti++; o[x.stato] = (o[x.stato] || 0) + 1; o.acconti += Number(x.acconto) || 0;
    });
    data.ordini.forEach(function (o) { if (!inRange(o._date)) return; var s = r(o.sede || '—'); s.ord++; s.tot += Number(o.total) || 0; });
    var list = Object.keys(rows).map(function (k) { return rows[k]; }).sort(function (a, b) { return b.aperti - a.aperti || b.ord - a.ord || a.sede.localeCompare(b.sede, 'it'); });
    if (!list.length) { $('t-sedi').innerHTML = '<tr><td class="empty">Nessun dato ancora.</td></tr>'; return; }
    $('t-sedi').innerHTML = '<thead><tr><th>Sede</th><th class="num">Aperti</th><th class="num">Da ordinare</th><th class="num">Ordinati</th><th class="num">Arrivati</th><th class="num">Avvisati</th><th class="num">Acconti</th><th class="num">Ordini iPhone</th><th class="num">Totale iPhone</th></tr></thead><tbody>'
      + list.map(function (s) {
        return '<tr class="click' + (ui.sede === s.sede ? ' sel' : '') + '" data-sede="' + esc(s.sede) + '"><td class="cell-main">' + esc(s.sede) + '</td><td class="num">' + s.aperti + '</td><td class="num">' + (s.da_ordinare || '<span class="muted">0</span>') + '</td><td class="num">' + (s.ordinato || '<span class="muted">0</span>') + '</td><td class="num">' + (s.arrivato || '<span class="muted">0</span>') + '</td><td class="num">' + (s.avvisato || '<span class="muted">0</span>') + '</td><td class="num">' + euro(s.acconti) + '</td><td class="num">' + s.ord + '</td><td class="num">' + euro(s.tot) + '</td></tr>';
      }).join('') + '</tbody>';
  }

  function impegniFiltrati() {
    var q = ui.qi.toLowerCase();
    return data.impegni.filter(bySede).filter(function (x) {
      var okS = ui.stato === 'tutti' || (ui.stato === 'aperti' ? isOpen(x) : x.stato === ui.stato);
      var okP = ui.stato === 'aperti' || inRange(x.data);
      var hay = [pezziTesto(x, ' '), x.modello, x.codice, x.tipo, x.cliente_nome, x.cliente_cognome, x.cliente_cell, x.note, x.sede].join(' ').toLowerCase();
      return okS && okP && (!q || hay.indexOf(q) >= 0);
    });
  }

  function renderImpegni() {
    var base = data.impegni.filter(bySede);
    var cnt = { aperti: base.filter(isOpen).length, tutti: base.length };
    STATI.forEach(function (s) { cnt[s.id] = base.filter(function (x) { return x.stato === s.id; }).length; });
    var chips = [['aperti', 'Aperti']].concat(STATI.map(function (s) { return [s.id, s.label]; })).concat([['tutti', 'Tutti']]);
    $('imp-stati').innerHTML = chips.map(function (c) { return '<button type="button" class="chip' + (ui.stato === c[0] ? ' on' : '') + '" data-stato="' + c[0] + '">' + c[1] + '<i>' + (cnt[c[0]] || 0) + '</i></button>'; }).join('');
    var list = impegniFiltrati();
    if (!list.length) { $('t-imp').innerHTML = '<tr><td class="empty">Nessun impegno con questi filtri.</td></tr>'; return; }
    $('t-imp').innerHTML = '<thead><tr><th>Data</th><th>Sede</th><th>Dispositivo</th><th>Ricambio</th><th>Cliente</th><th class="num">Acconto</th><th class="num">Saldo</th><th>Stato</th><th class="num">Giorni</th></tr></thead><tbody>'
      + list.map(function (x) {
        var saldo = Number(x.totale) ? Math.max(0, x.totale - (x.acconto || 0)) : null;
        var sel = '<select class="stato s-' + esc(x.stato) + '" data-id="' + esc(x.id) + '" aria-label="Stato">' + STATI.map(function (s) { return '<option value="' + s.id + '"' + (s.id === x.stato ? ' selected' : '') + '>' + s.label + '</option>'; }).join('') + '</select>';
        return '<tr><td>' + fmtDate(x.data) + '</td><td>' + esc(x.sede) + '</td>'
          + '<td><div class="cell-main">' + esc(x.modello || x.codice || x.tipo) + '</div><div class="cell-sub">' + esc([x.modello ? x.codice : ''].filter(Boolean).join(' · ') || x.tipo) + '</div></td>'
          + '<td>' + pezziOf(x).map(function (p) { return '<div class="cell-main">' + esc(p.pezzo) + (p.qualita || p.colore ? ' <span class="cell-sub" style="display:inline">' + esc([p.qualita, p.colore].filter(Boolean).join(' · ')) + '</span>' : '') + '</div>'; }).join('') + (x.note ? '<div class="cell-sub">' + esc(x.note) + '</div>' : '') + '</td>'
          + '<td><div class="cell-main">' + esc((x.cliente_nome || '') + ' ' + (x.cliente_cognome || '')) + '</div><div class="cell-sub">' + esc(x.cliente_cell) + '</div></td>'
          + '<td class="num">' + (Number(x.acconto) ? euro(x.acconto) : '<span class="muted">—</span>') + '</td>'
          + '<td class="num">' + (saldo != null ? euro(saldo) : '<span class="muted">—</span>') + '</td>'
          + '<td>' + sel + '</td><td class="num">' + days(x.data) + '</td></tr>';
      }).join('') + '</tbody>';
  }

  function ordiniFiltrati() {
    var q = ui.qo.toLowerCase();
    return data.ordini.filter(bySede).filter(function (o) {
      var hay = [o.customer_nome, o.customer_cognome, o.customer_cellulare, o.sede, dispositivi(o)].join(' ').toLowerCase();
      return inRange(o._date) && (!q || hay.indexOf(q) >= 0);
    });
  }

  function renderOrdini() {
    var list = ordiniFiltrati();
    if (!list.length) { $('t-ord').innerHTML = '<tr><td class="empty">Nessun ordine con questi filtri.</td></tr>'; return; }
    var tot = list.reduce(function (a, o) { return a + (Number(o.total) || 0); }, 0);
    $('t-ord').innerHTML = '<thead><tr><th>Data</th><th>Sede</th><th>Cliente</th><th>Dispositivi</th><th class="num">Totale</th></tr></thead><tbody>'
      + list.map(function (o) {
        return '<tr><td>' + fmtDate(o._date) + '</td><td>' + esc(o.sede) + '</td><td><div class="cell-main">' + esc((o.customer_nome || '') + ' ' + (o.customer_cognome || '')) + '</div><div class="cell-sub">' + esc(o.customer_cellulare) + '</div></td>'
          + '<td>' + esc(dispositivi(o) || '—') + '</td><td class="num">' + euro(o.total) + '</td></tr>';
      }).join('') + '</tbody><tfoot><tr><td colspan="4" class="cell-main">' + list.length + ' ordini</td><td class="num cell-main">' + euro(tot) + '</td></tr></tfoot>';
  }

  /* ---------- utenti e ruoli ---------- */
  var RUOLI = [['', 'Nessun accesso'], ['negozio', 'Negozio'], ['admin', 'Amministratore']];
  function rpc(name, body) {
    return window.IGAuth.fetch(BASE + 'rpc/' + name, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) })
      .then(function (r) { return r.text().then(function (t) { var j = null; try { j = t ? JSON.parse(t) : null; } catch (e) {} if (!r.ok) { var e2 = new Error((j && j.message) || t || ('http ' + r.status)); throw e2; } return j; }); });
  }
  function fmtDT(iso) { if (!iso) return '—'; var d = new Date(iso); return d.toLocaleDateString('it-IT') + ' ' + d.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' }); }
  function loadUtenti() {
    return rpc('ig_utenti').then(function (rows) {
      rows = (rows || []).slice().sort(function (a, b) { return (a.ruolo ? 1 : 0) - (b.ruolo ? 1 : 0) || String(b.ultimo_accesso || '').localeCompare(String(a.ultimo_accesso || '')); });
      var pend = rows.filter(function (u) { return !u.ruolo && u.ultimo_accesso; }).length;
      $('u-pend').textContent = pend ? pend + (pend === 1 ? ' in attesa' : ' in attesa') : '';
      var me = window.IGAuth.email();
      $('t-utenti').innerHTML = '<thead><tr><th>Account</th><th>Accesso con</th><th>Ultimo accesso</th><th>Ruolo</th><th></th></tr></thead><tbody>'
        + rows.map(function (u) {
          var sel = '<select class="ruolo" data-uid="' + esc(u.id) + '" aria-label="Ruolo di ' + esc(u.email) + '"' + (String(u.email).toLowerCase() === me ? ' disabled title="Non puoi cambiare il tuo ruolo"' : '') + '>'
            + RUOLI.map(function (r) { return '<option value="' + r[0] + '"' + (r[0] === (u.ruolo || '') ? ' selected' : '') + '>' + r[1] + '</option>'; }).join('') + '</select>';
          return '<tr class="' + (!u.ruolo && u.ultimo_accesso ? 'wait' : '') + '"><td class="cell-main">' + esc(u.email) + '</td><td>' + (u.provider === 'google' ? 'Google' : 'Utente e password') + '</td><td>' + fmtDT(u.ultimo_accesso) + '</td><td>' + sel + '</td><td class="num">'
            + (String(u.email).toLowerCase() === me ? '<span class="muted">tu</span>' : '<button type="button" class="del-u" data-uid="' + esc(u.id) + '" data-mail="' + esc(u.email) + '">Elimina</button>') + '</td></tr>';
        }).join('') + '</tbody>';
    }).catch(function () { $('t-utenti').innerHTML = '<tr><td class="empty">Non riesco a leggere gli utenti.</td></tr>'; });
  }

  /* ---------- modifica stato ---------- */
  function setStato(id, st, el) {
    var x = data.impegni.filter(function (i) { return i.id === id; })[0];
    if (!x) return;
    var prev = x.stato;
    var storia = (x.storia || []).concat([{ stato: st, ts: new Date().toISOString(), da: 'pannello' }]);
    x.stato = st; x.storia = storia;
    el.className = 'stato s-' + st;
    window.IGAuth.fetch(BASE + 'impegni?id=eq.' + encodeURIComponent(id), {
      method: 'PATCH', headers: { 'Content-Type': 'application/json', Prefer: 'return=minimal' },
      body: JSON.stringify({ stato: st, storia: storia, updated_at: new Date().toISOString() })
    }).then(function (r) { if (!r.ok) throw new Error(); renderKpi(); renderSedi(); })
      .catch(function () { x.stato = prev; msg('Stato non salvato: controlla la connessione e riprova.'); renderImpegni(); });
  }

  /* ---------- Excel (.xlsx senza librerie) ---------- */
  var CRC = (function () { var t = []; for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1); t[n] = c >>> 0; } return t; })();
  function crc32(b) { var c = 0xFFFFFFFF; for (var i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
  function bytes(s) { return new TextEncoder().encode(s); }
  function zip(entries) {
    function u16(v) { return [v & 255, (v >>> 8) & 255]; }
    function u32(v) { return [v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255]; }
    var parts = [], central = [], off = 0;
    entries.forEach(function (e) {
      var nm = bytes(e.name), crc = crc32(e.bytes), sz = e.bytes.length;
      var loc = [].concat(u32(0x04034b50), u16(20), u16(0), u16(0), u16(0), u16(0), u32(crc), u32(sz), u32(sz), u16(nm.length), u16(0));
      parts.push(new Uint8Array(loc), nm, e.bytes);
      central.push(new Uint8Array([].concat(u32(0x02014b50), u16(20), u16(20), u16(0), u16(0), u16(0), u16(0), u32(crc), u32(sz), u32(sz), u16(nm.length), u16(0), u16(0), u16(0), u16(0), u32(0), u32(off))), nm);
      off += loc.length + nm.length + sz;
    });
    var csz = central.reduce(function (n, a) { return n + a.length; }, 0);
    var all = parts.concat(central).concat([new Uint8Array([].concat(u32(0x06054b50), u16(0), u16(0), u16(entries.length), u16(entries.length), u32(csz), u32(off), u16(0)))]);
    var out = new Uint8Array(all.reduce(function (n, a) { return n + a.length; }, 0)), p = 0;
    all.forEach(function (a) { out.set(a, p); p += a.length; });
    return out;
  }
  function col(n) { var s = ''; n += 1; while (n > 0) { var m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; }
  function xe(s) { return String(s == null ? '' : s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  function xlsx(name, headers, rows) {
    var all = [headers].concat(rows);
    var sd = all.map(function (cells, r) {
      return '<row r="' + (r + 1) + '">' + cells.map(function (v, c) {
        var ref = col(c) + (r + 1);
        return (typeof v === 'number') ? '<c r="' + ref + '"><v>' + v + '</v></c>' : '<c r="' + ref + '" t="inlineStr"><is><t xml:space="preserve">' + xe(v) + '</t></is></c>';
      }).join('') + '</row>';
    }).join('');
    var X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
    return zip([
      { name: '[Content_Types].xml', bytes: bytes(X + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>') },
      { name: '_rels/.rels', bytes: bytes(X + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>') },
      { name: 'xl/workbook.xml', bytes: bytes(X + '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="' + xe(name) + '" sheetId="1" r:id="rId1"/></sheets></workbook>') },
      { name: 'xl/_rels/workbook.xml.rels', bytes: bytes(X + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>') },
      { name: 'xl/worksheets/sheet1.xml', bytes: bytes(X + '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>' + sd + '</sheetData></worksheet>') }
    ]);
  }
  function download(name, data) {
    var blob = new Blob([data], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    var url = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }
  function suffix() { return (ui.sede ? '-' + ui.sede.toLowerCase().replace(/\s+/g, '-') : '') + '-' + todayISO() + '.xlsx'; }
  function exportImpegni() {
    download('impegni' + suffix(), xlsx('Impegni', ['Data', 'Sede', 'Dispositivo', 'Modello', 'Codice', 'Ricambi', 'N. ricambi', 'Nome', 'Cognome', 'Cellulare', 'Acconto (€)', 'Preventivo (€)', 'Saldo (€)', 'Stato', 'Note'],
      impegniFiltrati().map(function (x) {
        var tot = Number(x.totale) || 0, acc = Number(x.acconto) || 0;
        return [fmtDate(x.data), x.sede || '', x.tipo || '', x.modello || '', x.codice || '', pezziTesto(x, '; '), pezziOf(x).length, x.cliente_nome || '', x.cliente_cognome || '', x.cliente_cell || '', acc, tot, tot ? Math.max(0, tot - acc) : 0, LBL[x.stato] || x.stato, x.note || ''];
      })));
  }
  function exportOrdini() {
    download('ordini-iphone' + suffix(), xlsx('Ordini iPhone', ['Data', 'Sede', 'Nome', 'Cognome', 'Cellulare', 'Dispositivi', 'Totale (€)'],
      ordiniFiltrati().map(function (o) { return [fmtDate(o._date), o.sede || '', o.customer_nome || '', o.customer_cognome || '', o.customer_cellulare || '', dispositivi(o), Number(o.total) || 0]; })));
  }

  /* ---------- eventi ---------- */
  function bind() {
    $('f-sede').addEventListener('change', function (e) { ui.sede = e.target.value; render(); });
    $('f-periodo').addEventListener('change', function (e) { ui.periodo = e.target.value; render(); });
    $('t-sedi').addEventListener('click', function (e) {
      var tr = e.target.closest('tr[data-sede]'); if (!tr) return;
      var s = tr.getAttribute('data-sede'); ui.sede = ui.sede === s ? '' : s; $('f-sede').value = ui.sede; render();
    });
    $('imp-stati').addEventListener('click', function (e) { var b = e.target.closest('[data-stato]'); if (b) { ui.stato = b.getAttribute('data-stato'); renderImpegni(); } });
    $('imp-q').addEventListener('input', function (e) { ui.qi = e.target.value; renderImpegni(); });
    $('ord-q').addEventListener('input', function (e) { ui.qo = e.target.value; renderOrdini(); });
    $('t-imp').addEventListener('change', function (e) { if (e.target.matches('select.stato')) setStato(e.target.getAttribute('data-id'), e.target.value, e.target); });
    $('imp-xlsx').addEventListener('click', exportImpegni);
    $('ord-xlsx').addEventListener('click', exportOrdini);
    $('reload').addEventListener('click', load);
    $('t-utenti').addEventListener('click', function (e) {
      var b = e.target.closest('button.del-u'); if (!b) return;
      var mail = b.getAttribute('data-mail');
      if (!window.confirm('Eliminare l\'account ' + mail + '?\nNon potrà più accedere. Ordini e impegni già salvati restano.')) return;
      b.disabled = true; b.textContent = 'Elimino…';
      rpc('ig_elimina_utente', { utente: b.getAttribute('data-uid') })
        .then(function () { msg(''); loadUtenti(); })
        .catch(function (er) { msg('Account non eliminato: ' + er.message); loadUtenti(); });
    });
    $('t-utenti').addEventListener('change', function (e) {
      if (!e.target.matches('select.ruolo')) return;
      var el = e.target; el.disabled = true;
      rpc('ig_set_ruolo', { utente: el.getAttribute('data-uid'), nuovo: el.value })
        .then(function () { msg(''); loadUtenti(); })
        .catch(function (er) { msg('Ruolo non salvato: ' + er.message); loadUtenti(); });
    });
    $('logout').addEventListener('click', function () { window.IGAuth.logout(); });
    document.querySelectorAll('.tab').forEach(function (t) {
      t.addEventListener('click', function () {
        ui.tab = t.getAttribute('data-tab');
        document.querySelectorAll('.tab').forEach(function (x) { x.classList.toggle('on', x === t); });
        $('p-impegni').hidden = ui.tab !== 'impegni';
        $('p-ordini').hidden = ui.tab !== 'ordini';
      });
    });
  }

  function start() { if (window.IGAuth && window.IGAuth.isLogged() && window.IGAuth.isAdmin()) load(); }
  function init() {
    bind();
    start();
    window.addEventListener('igauth:login', start);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
