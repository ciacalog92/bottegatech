/* BottegaTech · Schede riparazione
   - una scheda per ogni dispositivo lasciato dal cliente, salvata nel database (tabella riparazioni)
   - stampa / PDF da far firmare (firma anche sullo schermo, facoltativa)
   - stato della lavorazione modificabile, con la storia dei passaggi */
(function () {
  'use strict';
  var REST = 'https://isklwlijkkhvqnigwqdo.supabase.co/rest/v1/riparazioni';
  var LIST_COLS = 'id,numero,created_at,updated_at,sede,cliente_nome,cliente_cognome,cliente_cell,tipo,modello,codice,seriale,stato,preventivo,acconto,consegna_prevista';

  var STATI = [
    ['accettata', 'Accettata'],
    ['diagnosi', 'In diagnosi'],
    ['attesa_ricambi', 'In attesa ricambi'],
    ['in_lavorazione', 'In lavorazione'],
    ['pronta', 'Pronta per il ritiro'],
    ['consegnata', 'Consegnata'],
    ['non_riparabile', 'Non riparabile'],
    ['annullata', 'Annullata']
  ];
  var NOME_STATO = {}; STATI.forEach(function (s) { NOME_STATO[s[0]] = s[1]; });
  var CHIUSI = { consegnata: 1, annullata: 1 };

  /* Condizioni stampate sulla scheda: modificale qui se servono parole diverse. */
  var CONDIZIONI = [
    'Il cliente dichiara di essere proprietario del dispositivo o di essere autorizzato a consegnarlo per la riparazione.',
    'Il preventivo è indicativo. Se durante la lavorazione emergono altri guasti o costi, il cliente verrà contattato e nessun intervento aggiuntivo sarà eseguito senza la sua approvazione.',
    'Il cliente è responsabile del backup dei propri dati. BottegaTech non risponde della perdita di dati, foto o contenuti presenti sul dispositivo.',
    'Dispositivi con danni da liquidi, cadute o precedenti interventi di terzi possono presentare malfunzionamenti non rilevabili all\'accettazione o che si manifestano durante la riparazione.',
    'La riparazione può far decadere la garanzia del produttore e ridurre la resistenza all\'acqua e alla polvere del dispositivo.',
    'Il ricambio sostituito è garantito 12 mesi dalla data di riconsegna, esclusi danni da urti, liquidi o uso improprio.',
    'Il dispositivo va ritirato entro 90 giorni dall\'avviso di fine lavorazione, presentando questa scheda o la ricevuta. Per il ritiro è richiesto il saldo dell\'importo dovuto.',
    'I dati personali sono trattati ai sensi del Regolamento UE 2016/679 (GDPR) solo per la gestione della riparazione e per contattare il cliente.'
  ];

  var M = window.IGModelli || { MODELLI: { iPhone: [], iPad: [], Mac: [] }, CODICI: {}, NOTE: {} };
  var ui = { list: [], filtro: 'aperte', q: '', sede: '', selId: null, cur: null, mode: 'view' };

  /* ---------- utilita ---------- */
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function num(n) { return 'N° ' + String(n || 0).padStart(5, '0'); }
  function euro(n) { return '€ ' + (Number(n) || 0).toLocaleString('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function data(iso) { if (!iso) return ''; var d = new Date(iso.length === 10 ? iso + 'T12:00:00' : iso); return d.toLocaleDateString('it-IT', { day: '2-digit', month: '2-digit', year: 'numeric' }); }
  function dataOra(iso) { var d = new Date(iso); return d.toLocaleDateString('it-IT', { day: 'numeric', month: 'short' }) + ', ' + d.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' }); }
  function breve(iso) { var d = new Date(iso), oggi = new Date(); if (d.toDateString() === oggi.toDateString()) return 'oggi'; return d.toLocaleDateString('it-IT', { day: 'numeric', month: 'short' }); }
  function cliente(x) { return ((x.cliente_nome || '') + ' ' + (x.cliente_cognome || '')).trim() || 'Cliente'; }
  function disp(x) { return [x.modello || x.tipo, x.codice].filter(Boolean).join(' · ') || 'Dispositivo'; }
  function dovuto(x) { return Math.max(0, (Number(x.preventivo) || 0) - (Number(x.acconto) || 0)); }
  function A() { return window.IGAuth; }
  function pronto() { return A() && A().ready && A().ready(); }
  function toast(t) { var el = $('toast'); el.textContent = t; el.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(function () { el.classList.remove('show'); }, 2600); }
  function pill(stato) { return '<span class="pill s-' + esc(stato) + '">' + esc(NOME_STATO[stato] || stato) + '</span>'; }
  function cell(c) { var d = String(c || '').replace(/\D/g, ''); if (d.indexOf('00') === 0) d = d.slice(2); if (d.length <= 10) d = '39' + d; return d; }

  function api(path, init) {
    init = init || {};
    init.headers = Object.assign({ 'Content-Type': 'application/json' }, init.headers || {});
    return A().fetch(REST + path, init).then(function (r) {
      if (!r.ok) return r.text().then(function (t) { throw new Error(t || ('Errore ' + r.status)); });
      return r.text().then(function (t) { return t ? JSON.parse(t) : null; });
    });
  }

  /* ---------- elenco ---------- */
  function carica(selId) {
    if (!pronto()) return;
    var a = A(), f = a.isAdmin() ? '' : '&sede=eq.' + encodeURIComponent(a.sede());
    $('f-sede').hidden = !a.isAdmin();
    api('?select=' + LIST_COLS + '&order=created_at.desc&limit=500' + f, { method: 'GET' }).then(function (rows) {
      ui.list = rows || [];
      if (a.isAdmin()) {
        var sedi = {}; ui.list.forEach(function (x) { sedi[x.sede] = 1; });
        $('f-sede').innerHTML = '<option value="">Tutte le sedi</option>' + Object.keys(sedi).sort().map(function (s) { return '<option' + (s === ui.sede ? ' selected' : '') + '>' + esc(s) + '</option>'; }).join('');
      }
      disegnaLista();
      if (selId) apri(selId);
      else if (/[?&]nuova=1/.test(location.search)) { history.replaceState(null, '', location.pathname); ui.editId = null; ui.cur = null; modulo(); }
      else { var q = location.search.match(/[?&]id=([0-9a-f-]{36})/); if (q) apri(q[1]); }
    }).catch(function () {
      $('rows').innerHTML = '<li class="muted pad">Non riesco a leggere le schede: controlla la connessione e ricarica la pagina.</li>';
    });
  }

  function filtrate() {
    var q = ui.q.toLowerCase().trim();
    return ui.list.filter(function (x) {
      if (ui.sede && x.sede !== ui.sede) return false;
      if (ui.filtro === 'aperte' && CHIUSI[x.stato]) return false;
      if (ui.filtro === 'pronte' && x.stato !== 'pronta') return false;
      if (ui.filtro === 'chiuse' && !CHIUSI[x.stato]) return false;
      if (!q) return true;
      return [cliente(x), x.modello, x.codice, x.seriale, x.cliente_cell, String(x.numero), String(x.numero).padStart(5, '0')].join(' ').toLowerCase().indexOf(q) >= 0;
    });
  }

  function disegnaLista() {
    var base = ui.list.filter(function (x) { return !ui.sede || x.sede === ui.sede; });
    var ap = base.filter(function (x) { return !CHIUSI[x.stato]; }).length, pr = base.filter(function (x) { return x.stato === 'pronta'; }).length;
    $('n-aperte').textContent = ap ? ap : ''; $('n-pronte').textContent = pr ? pr : '';
    var rows = filtrate(), admin = A() && A().isAdmin();
    $('rows').innerHTML = rows.length ? rows.map(function (x) {
      return '<li><button type="button" class="row' + (x.id === ui.selId ? ' on' : '') + '" data-id="' + esc(x.id) + '">'
        + '<span class="r-n">' + num(x.numero) + (admin ? ' · ' + esc(x.sede) : '') + '</span><span class="r-d">' + esc(breve(x.created_at)) + '</span>'
        + '<span class="r-who">' + esc(cliente(x)) + '</span>' + pill(x.stato)
        + '<span class="r-dev">' + esc(disp(x)) + '</span>'
        + '</button></li>';
    }).join('') : '<li class="muted pad">' + (ui.list.length ? 'Nessuna scheda con questi filtri.' : 'Ancora nessuna scheda. Premi “Nuova scheda” quando un cliente lascia un dispositivo.') + '</li>';
  }

  /* ---------- dettaglio ---------- */
  function apri(id) {
    ui.selId = id; ui.mode = 'view';
    disegnaLista();
    $('detail').innerHTML = '<p class="muted pad">Apro la scheda…</p>';
    document.body.classList.add('open-detail');
    api('?select=*&id=eq.' + encodeURIComponent(id), { method: 'GET' }).then(function (r) {
      if (!r || !r[0]) { $('detail').innerHTML = '<p class="muted pad">Scheda non trovata.</p>'; return; }
      ui.cur = r[0]; ui.pagamenti = null; dettaglio();
      // incassi già fatti in cassa per questa scheda
      A().fetch(REST.replace(/riparazioni$/, 'vendite') + '?select=numero,created_at,totale,riparazione_tipo,pagamento&stato=eq.pagata&riparazione_id=eq.' + encodeURIComponent(id) + '&order=created_at.asc', { headers: {} })
        .then(function (r) { return r.ok ? r.json() : []; }).catch(function () { return []; })
        .then(function (v) { if (ui.cur && ui.cur.id === id) { ui.pagamenti = v || []; dettaglio(); } });
    }).catch(function () { $('detail').innerHTML = '<p class="muted pad">Non riesco ad aprire la scheda.</p>'; });
  }

  var IC = {
    print: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9V3h12v6M6 18H4a1 1 0 0 1-1-1v-6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v6a1 1 0 0 1-1 1h-2"/><path d="M6 14h12v7H6z"/></svg>',
    wa: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.8 11.9 11.9 0 0 0 4.6 4c1.7.7 2.4.8 3.2.7.5-.1 1.5-.6 1.8-1.2.2-.6.2-1.1.1-1.2l-.4-.2z"/></svg>',
    pen: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 21c3-1 5-3 7-6M14 4l6 6-9 9H5v-6z"/></svg>',
    edit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg>'
  };

  function dettaglio() {
    var x = ui.cur, admin = A().isAdmin();
    var storia = (x.storia || []).slice().reverse();
    var kv = function (k, v, wide) { return v ? '<div' + (wide ? ' class="wide"' : '') + '><dt>' + k + '</dt><dd>' + esc(v) + '</dd></div>' : ''; };
    $('detail').innerHTML = '<div class="view">'
      + '<button type="button" class="btn back" data-a="chiudi">‹ Schede</button>'
      + '<div class="d-top"><div><p class="d-n">' + num(x.numero) + ' · ' + esc(x.sede) + ' · ' + esc(data(x.created_at)) + '</p><h2>' + esc(cliente(x)) + '</h2><p class="d-dev">' + esc(disp(x)) + '</p></div>' + pill(x.stato) + '</div>'
      + '<div class="actions">'
      + '<button type="button" class="btn primary" data-a="stampa">' + IC.print + 'Stampa o salva PDF</button>'
      + (x.cliente_cell ? '<button type="button" class="btn wa" data-a="wa">' + IC.wa + 'Scrivi al cliente</button>' : '')
      + '<button type="button" class="btn" data-a="firma">' + IC.pen + (x.firma ? 'Rifai la firma' : 'Fai firmare') + '</button>'
      + '<button type="button" class="btn" data-a="modifica">' + IC.edit + 'Modifica</button>'
      + '</div>'
      + '<div class="box"><h3>Stato della lavorazione</h3><div class="states">'
      + STATI.map(function (s) { return '<button type="button" class="st-b s-' + s[0] + (s[0] === x.stato ? ' on' : '') + '" data-stato="' + s[0] + '" aria-pressed="' + (s[0] === x.stato) + '">' + s[1] + '</button>'; }).join('')
      + '</div><input class="inp st-note" id="st-note" maxlength="200" placeholder="Nota per il prossimo passaggio (facoltativa), es. ordinato schermo">'
      + (storia.length ? '<ul class="hist">' + storia.map(function (h) {
          return '<li class="s-' + esc(h.stato) + '"><b>' + esc(NOME_STATO[h.stato] || h.stato) + '</b>' + (h.nota ? '<em>' + esc(h.nota) + '</em>' : '') + '<small>' + esc(dataOra(h.ts)) + (h.da ? ' · ' + esc(h.da) : '') + '</small></li>';
        }).join('') + '</ul>' : '')
      + '</div>'
      + '<div class="box"><h3>Importi</h3><div class="money"><div><span>Preventivo</span><b>' + euro(x.preventivo) + '</b></div><div><span>Acconto</span><b>' + euro(x.acconto) + '</b></div><div class="due"><span>Da saldare</span><b>' + euro(dovuto(x)) + '</b></div></div>' + cassaHtml(x) + '</div>'
      + '<div class="box"><h3>Lavoro</h3><dl class="kv">' + kv('Difetto dichiarato', x.difetto, true) + kv('Note interne', x.note, true) + kv('Consegna prevista', data(x.consegna_prevista)) + '</dl></div>'
      + '<div class="box"><h3>Dispositivo</h3><dl class="kv">' + kv('Modello', x.modello || x.tipo) + kv('Codice modello', x.codice) + kv('IMEI o numero di serie', x.seriale) + kv('Colore', x.colore) + kv('Codice di sblocco', x.codice_sblocco) + kv('Accessori lasciati', x.accessori) + kv('Condizioni estetiche', x.condizioni, true) + '</dl></div>'
      + '<div class="box"><h3>Cliente</h3><dl class="kv">' + kv('Nome e cognome', cliente(x)) + kv('Cellulare', x.cliente_cell) + kv('Email', x.cliente_email) + '</dl></div>'
      + '<div class="box"><h3>Firma di accettazione</h3>' + (x.firma ? '<div class="sign-prev"><img src="' + esc(x.firma) + '" alt="Firma del cliente"><span class="muted">Firmata sullo schermo. Compare anche sul PDF.</span></div>' : '<p class="muted" style="margin:0">Non firmata sullo schermo: stampa la scheda e falla firmare a penna, oppure premi “Fai firmare”.</p>') + '</div>'
      + '<div class="box"><span class="muted">Creata da ' + esc(x.creato_da || '—') + '</span>' + (admin ? ' <button type="button" class="btn danger" data-a="elimina">Elimina scheda</button>' : '') + '</div>'
      + '</div>';
  }

  /* incassi in cassa: acconto alla consegna del dispositivo, saldo al ritiro */
  function cassaHtml(x) {
    var p = ui.pagamenti, cas = '../cassa/?rip=' + encodeURIComponent(x.id);
    if (p == null) return '<p class="muted cassa-l">Controllo gli incassi in cassa…</p>';
    var acc = p.some(function (v) { return v.riparazione_tipo === 'acconto'; }), sal = p.some(function (v) { return v.riparazione_tipo === 'saldo'; });
    var chiusa = x.stato === 'annullata' || x.stato === 'consegnata';
    var b = '';
    if (Number(x.acconto) > 0 && !acc && !sal && !chiusa) b += '<a class="btn" href="' + cas + '&tipo=acconto">Incassa acconto ' + euro(x.acconto) + '</a>';
    if (!sal && !chiusa && Number(x.preventivo) > 0) b += '<a class="btn primary" href="' + cas + '&tipo=saldo">Incassa il saldo in cassa</a>';
    return '<div class="cassa-l">' + (p.length ? '<ul class="pays">' + p.map(function (v) {
        return '<li><span>' + (v.riparazione_tipo === 'acconto' ? 'Acconto' : 'Saldo') + ' · ricevuta N° ' + String(v.numero).padStart(5, '0') + ' · ' + esc(dataOra(v.created_at)) + '</span><b>' + euro(v.totale) + '</b></li>';
      }).join('') + '</ul>' : '<p class="muted" style="margin:0 0 10px">Nessun incasso registrato in cassa per questa scheda.</p>')
      + (b ? '<div class="actions">' + b + '</div>' : '') + '</div>';
  }

  function cambiaStato(stato) {
    var x = ui.cur; if (!x || stato === x.stato) return;
    var nota = ($('st-note') && $('st-note').value.trim()) || '';
    var h = (x.storia || []).concat([{ stato: stato, ts: new Date().toISOString(), da: A().email(), nota: nota || undefined }]);
    var patch = { stato: stato, storia: h, updated_at: new Date().toISOString() };
    api('?id=eq.' + encodeURIComponent(x.id), { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(patch) }).then(function () {
      Object.assign(x, patch);
      var r = ui.list.find(function (y) { return y.id === x.id; }); if (r) Object.assign(r, { stato: stato, updated_at: patch.updated_at });
      dettaglio(); disegnaLista();
      toast('Stato: ' + NOME_STATO[stato]);
      if (stato === 'pronta' && x.cliente_cell && confirm('La riparazione è pronta. Vuoi avvisare il cliente su WhatsApp?')) whatsapp();
    }).catch(function () { toast('Stato non salvato: riprova'); });
  }

  function whatsapp() {
    var x = ui.cur, nome = x.cliente_nome || x.cliente_cognome || '';
    var testo;
    if (x.stato === 'pronta') testo = 'Buongiorno ' + nome + ', il suo ' + (x.modello || 'dispositivo') + ' è pronto per il ritiro presso BottegaTech ' + x.sede + ' (scheda ' + num(x.numero) + ').' + (dovuto(x) ? ' Importo da saldare: ' + euro(dovuto(x)) + '.' : '') + ' Grazie!';
    else testo = 'Buongiorno ' + nome + ', la contattiamo da BottegaTech ' + x.sede + ' per la riparazione del suo ' + (x.modello || 'dispositivo') + ' (scheda ' + num(x.numero) + '). Stato attuale: ' + (NOME_STATO[x.stato] || x.stato).toLowerCase() + '.';
    window.open('https://wa.me/' + cell(x.cliente_cell) + '?text=' + encodeURIComponent(testo), '_blank');
  }

  function elimina() {
    var x = ui.cur;
    if (!confirm('Eliminare definitivamente la scheda ' + num(x.numero) + ' di ' + cliente(x) + '?')) return;
    api('?id=eq.' + encodeURIComponent(x.id), { method: 'DELETE', headers: { Prefer: 'return=minimal' } }).then(function () {
      ui.list = ui.list.filter(function (y) { return y.id !== x.id; }); ui.cur = null; ui.selId = null; chiudi(); disegnaLista(); toast('Scheda eliminata');
    }).catch(function () { toast('Non sono riuscito a eliminarla'); });
  }

  function chiudi() {
    document.body.classList.remove('open-detail');
    ui.mode = 'view';
    if (!ui.cur || !ui.selId) $('detail').innerHTML = placeholderHtml;
  }

  /* ---------- modulo nuova / modifica ---------- */
  function modulo(x) {
    x = x || {};
    var nuovo = !x.id, a = A();
    ui.mode = 'form'; ui.formTipo = x.tipo || 'iPhone'; ui.firmaNuova = null; ui.autoModel = '';
    if (nuovo) { ui.selId = null; disegnaLista(); }
    document.body.classList.add('open-detail');
    var f = function (id, lbl, val, attrs, wide) { return '<div class="f' + (wide ? ' wide' : '') + '"><label for="' + id + '">' + lbl + '</label><input class="inp" id="' + id + '" value="' + esc(val) + '" ' + (attrs || '') + '></div>'; };
    var sedeSel = a.isAdmin() ? '<div class="f"><label for="x-sede">Sede</label><select class="inp" id="x-sede" style="width:100%">' + (a.sedi || []).map(function (s) { return '<option' + (s === (x.sede || '') ? ' selected' : '') + '>' + esc(s) + '</option>'; }).join('') + '</select></div>' : '';
    $('detail').innerHTML = '<form class="form" id="frm" novalidate>'
      + '<button type="button" class="btn back" data-a="annulla">‹ Annulla</button>'
      + '<h2>' + (nuovo ? 'Nuova scheda di riparazione' : 'Modifica ' + num(x.numero)) + '</h2>'
      + '<p class="muted" style="margin:0">' + (nuovo ? 'Compila con il cliente davanti: alla fine salvi e stampi la scheda da firmare.' : 'Le modifiche si salvano sulla stessa scheda.') + '</p>'

      + '<fieldset class="fs"><legend>Cliente</legend><div class="fg">'
      + f('x-nome', 'Nome', x.cliente_nome, 'autocomplete="off" autocapitalize="words"')
      + '<div class="f" id="f-cognome"><label for="x-cognome">Cognome</label><input class="inp" id="x-cognome" value="' + esc(x.cliente_cognome) + '" autocomplete="off" autocapitalize="words" required></div>'
      + f('x-cell', 'Cellulare', x.cliente_cell, 'type="tel" inputmode="tel" autocomplete="off" placeholder="333 1234567"')
      + f('x-email', 'Email <i>(facoltativa)</i>', x.cliente_email, 'type="email" inputmode="email" autocomplete="off"')
      + sedeSel
      + '</div></fieldset>'

      + '<fieldset class="fs"><legend>Dispositivo</legend><div class="fg">'
      + '<div class="f wide"><div class="tseg" id="x-tipo">' + ['iPhone', 'iPad', 'Mac', 'Altro'].map(function (t) { return '<button type="button" data-t="' + t + '"' + (t === ui.formTipo ? ' class="on"' : '') + '>' + t + '</button>'; }).join('') + '</div></div>'
      + '<div class="f"><label for="x-codice">Codice modello <i>(es. A2337)</i></label><input class="inp code" id="x-codice" value="' + esc(x.codice) + '" maxlength="5" autocomplete="off" autocapitalize="characters" placeholder="A0000"><div class="hint" id="h-codice"></div></div>'
      + '<div class="f"><label for="x-modello">Modello</label><input class="inp" id="x-modello" value="' + esc(x.modello) + '" list="dl-modelli" autocomplete="off" placeholder="Scegli o scrivi"><datalist id="dl-modelli"></datalist></div>'
      + f('x-seriale', 'IMEI o numero di serie', x.seriale, 'autocomplete="off" autocapitalize="characters"')
      + f('x-colore', 'Colore', x.colore, 'autocomplete="off"')
      + f('x-sblocco', 'Codice di sblocco <i>(non va in stampa)</i>', x.codice_sblocco, 'autocomplete="off"')
      + f('x-accessori', 'Accessori lasciati', x.accessori, 'autocomplete="off" placeholder="es. cover, cavo, SIM"')
      + '<div class="f wide"><label for="x-condizioni">Condizioni estetiche</label><input class="inp" id="x-condizioni" value="' + esc(x.condizioni) + '" autocomplete="off" placeholder="es. graffi sul retro, angolo ammaccato"></div>'
      + '</div></fieldset>'

      + '<fieldset class="fs"><legend>Lavoro e importi</legend><div class="fg">'
      + '<div class="f wide" id="f-difetto"><label for="x-difetto">Difetto dichiarato dal cliente</label><textarea class="inp" id="x-difetto" rows="3" required placeholder="es. schermo rotto, touch non funziona in basso">' + esc(x.difetto) + '</textarea></div>'
      + f('x-preventivo', 'Preventivo (€)', x.preventivo || '', 'inputmode="decimal" placeholder="0,00"')
      + f('x-acconto', 'Acconto (€)', x.acconto || '', 'inputmode="decimal" placeholder="0,00"')
      + f('x-consegna', 'Consegna prevista', x.consegna_prevista || '', 'type="date"')
      + '<div class="f wide"><label for="x-note">Note interne <i>(non vanno in stampa)</i></label><textarea class="inp" id="x-note" rows="2">' + esc(x.note) + '</textarea></div>'
      + '</div></fieldset>'

      + (nuovo ? '<fieldset class="fs"><legend>Accettazione</legend>'
        + '<ol class="terms">' + CONDIZIONI.map(function (c) { return '<li>' + esc(c) + '</li>'; }).join('') + '</ol>'
        + '<p class="muted" style="margin:12px 0 8px">Firma del cliente sullo schermo <i style="font-style:normal">(facoltativa: puoi anche stampare e far firmare a penna)</i></p>'
        + padHtml('pad-form')
        + '</fieldset>' : '')

      + '<div class="f-actions"><button type="button" class="btn" data-a="annulla">Annulla</button>'
      + (nuovo ? '<button type="submit" class="btn" data-print="0">Salva</button><button type="submit" class="btn primary" data-print="1">' + IC.print + 'Salva e stampa</button>' : '<button type="submit" class="btn primary" data-print="0">Salva modifiche</button>')
      + '</div></form>';
    modelli();
    if (x.codice) riconosci(true);
    if (nuovo) ui.pad = firmaPad($('pad-form'));
    var first = $('x-nome'); if (first && window.matchMedia('(hover:hover)').matches) first.focus();
  }

  function modelli() {
    var l = M.MODELLI[ui.formTipo] || [];
    $('dl-modelli').innerHTML = l.map(function (m) { return '<option value="' + esc(m) + '">'; }).join('');
  }

  function riconosci(quiet) {
    var inp = $('x-codice'), h = $('h-codice'), mm = $('x-modello');
    var c = inp.value.trim().toUpperCase(); inp.value = c;
    h.className = 'hint'; h.textContent = '';
    if (!c) return;
    if (!/^A\d{4}$/.test(c)) { if (c.length >= 5) h.textContent = 'Il codice è una A seguita da 4 cifre'; return; }
    var hit = M.CODICI[c];
    if (!hit) { h.textContent = 'Codice non in elenco: scrivi il modello a mano'; return; }
    var tipo = hit[0] === 'MacBook' ? 'Mac' : hit[0];
    h.className = 'hint ok'; h.textContent = '✓ ' + hit[1] + (M.NOTE[c] ? ' (' + M.NOTE[c] + ')' : '');
    if (quiet && mm.value) return;
    if (!mm.value || mm.value === ui.autoModel) {
      ui.formTipo = tipo; setTipo(tipo);
      mm.value = hit[1]; ui.autoModel = hit[1];
    }
  }
  function setTipo(t) {
    ui.formTipo = t;
    Array.prototype.forEach.call(document.querySelectorAll('#x-tipo button'), function (b) { b.classList.toggle('on', b.getAttribute('data-t') === t); });
    modelli();
  }

  function numero(v) { var n = parseFloat(String(v || '').replace(/\./g, '').replace(',', '.').replace(/[^\d.]/g, '')); return isFinite(n) ? Math.round(n * 100) / 100 : 0; }
  function val(id) { var el = $(id); return el ? el.value.trim() : ''; }

  function salva(stampaDopo) {
    var x = ui.mode === 'form' && ui.cur && ui.editId ? ui.cur : null;
    var ok = true;
    ['f-cognome', 'f-difetto'].forEach(function (id) {
      var bad = !$(id).querySelector('.inp').value.trim();
      $(id).classList.toggle('bad', bad); if (bad) ok = false;
    });
    if (!ok) { toast('Servono almeno il cognome del cliente e il difetto'); var b = document.querySelector('.f.bad .inp'); if (b) b.focus(); return; }
    var a = A();
    var row = {
      cliente_nome: val('x-nome'), cliente_cognome: val('x-cognome'), cliente_cell: val('x-cell'), cliente_email: val('x-email'),
      tipo: ui.formTipo, modello: val('x-modello'), codice: val('x-codice').toUpperCase(), seriale: val('x-seriale').toUpperCase(), colore: val('x-colore'),
      codice_sblocco: val('x-sblocco'), accessori: val('x-accessori'), condizioni: val('x-condizioni'),
      difetto: val('x-difetto'), preventivo: numero(val('x-preventivo')), acconto: numero(val('x-acconto')),
      consegna_prevista: val('x-consegna') || null, note: val('x-note'), updated_at: new Date().toISOString()
    };
    if (a.isAdmin()) row.sede = val('x-sede');
    var btns = document.querySelectorAll('.f-actions button'); Array.prototype.forEach.call(btns, function (b) { b.disabled = true; });
    var p;
    if (x) {
      p = api('?id=eq.' + encodeURIComponent(x.id), { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(row) }).then(function () { return x.id; });
    } else {
      if (!a.isAdmin()) row.sede = a.sede();
      if (ui.pad && !ui.pad.vuoto()) row.firma = ui.pad.png();
      row.stato = 'accettata';
      row.storia = [{ stato: 'accettata', ts: new Date().toISOString(), da: a.email() }];
      p = api('', { method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify(row) }).then(function (r) { return r && r[0] && r[0].id; });
    }
    p.then(function (id) {
      toast(x ? 'Modifiche salvate' : 'Scheda salvata');
      ui.editId = null;
      if (!id) { carica(); chiudi(); return; }
      ui.selId = id;
      carica(null);
      api('?select=*&id=eq.' + encodeURIComponent(id), { method: 'GET' }).then(function (r) {
        ui.cur = r[0]; if (!x || ui.pagamenti == null) ui.pagamenti = []; ui.mode = 'view'; dettaglio(); $('detail').scrollIntoView({ block: 'start', behavior: 'instant' }); window.scrollBy(0, -80);
        if (stampaDopo) stampa();
      });
    }).catch(function (e) {
      Array.prototype.forEach.call(btns, function (b) { b.disabled = false; });
      toast('Scheda non salvata: controlla la connessione e riprova');
      if (window.console) console.warn(e);
    });
  }

  /* ---------- firma sullo schermo ---------- */
  function padHtml(id) {
    return '<div class="pad-w" id="' + id + '"><canvas aria-label="Spazio per la firma"></canvas><span class="pad-x">✕</span><span class="pad-l"></span><span class="pad-t">Firma qui con il dito o la penna</span></div>'
      + '<div class="pad-tools"><span>Firma del cliente per accettazione</span><button type="button" data-pad="clear">Cancella</button></div>';
  }
  function firmaPad(wrap) {
    var cv = wrap.querySelector('canvas'), ctx, segni = 0, giu = false, last = null;
    function size() {
      var r = cv.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
      cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr);
      ctx = cv.getContext('2d'); ctx.scale(dpr, dpr);
      ctx.lineWidth = 2.4; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#0b1f4d';
      segni = 0; wrap.querySelector('.pad-t').hidden = false;
    }
    function pos(e) { var r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
    cv.addEventListener('pointerdown', function (e) { e.preventDefault(); giu = true; last = pos(e); cv.setPointerCapture(e.pointerId); ctx.beginPath(); ctx.arc(last.x, last.y, 1.1, 0, Math.PI * 2); ctx.fillStyle = ctx.strokeStyle; ctx.fill(); segni++; wrap.querySelector('.pad-t').hidden = true; });
    cv.addEventListener('pointermove', function (e) { if (!giu) return; var p = pos(e); ctx.beginPath(); ctx.moveTo(last.x, last.y); ctx.lineTo(p.x, p.y); ctx.stroke(); last = p; segni++; });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (ev) { cv.addEventListener(ev, function () { giu = false; }); });
    size();
    return {
      vuoto: function () { return segni < 3; },
      clear: size,
      png: function () {
        // ridotta e senza sfondo: pesa poco nel database
        var w = 600, h = Math.round(w * cv.height / cv.width), o = document.createElement('canvas');
        o.width = w; o.height = h; o.getContext('2d').drawImage(cv, 0, 0, w, h);
        return o.toDataURL('image/png');
      }
    };
  }
  function finestraFirma() {
    var x = ui.cur;
    var m = document.createElement('div');
    m.className = 'modal';
    m.innerHTML = '<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="fm-t"><h3 id="fm-t">Firma del cliente</h3><p>' + esc(cliente(x)) + ' accetta la lavorazione della scheda ' + num(x.numero) + ' e le condizioni di riparazione.</p>'
      + padHtml('pad-m') + '<div class="f-actions" style="position:static;background:none"><button type="button" class="btn" data-m="no">Annulla</button><button type="button" class="btn primary" data-m="ok">Salva firma</button></div></div>';
    document.body.appendChild(m);
    var pad = firmaPad(m.querySelector('#pad-m'));
    m.addEventListener('click', function (e) {
      var t = e.target.closest('[data-m],[data-pad]'); if (!t) { if (e.target === m) m.remove(); return; }
      if (t.getAttribute('data-pad') === 'clear') return pad.clear();
      if (t.getAttribute('data-m') === 'no') return m.remove();
      if (pad.vuoto()) return toast('Prima fai firmare il cliente');
      var firma = pad.png();
      api('?id=eq.' + encodeURIComponent(x.id), { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ firma: firma, updated_at: new Date().toISOString() }) }).then(function () {
        x.firma = firma; m.remove(); dettaglio(); toast('Firma salvata');
      }).catch(function () { toast('Firma non salvata: riprova'); });
    });
  }

  /* ---------- stampa / PDF ---------- */
  function stampa() {
    var x = ui.cur; if (!x) return;
    var base = document.body.getAttribute('data-base') || '../';
    var riga = function (k, v) { return '<tr><td>' + k + '</td><td>' + esc(v || '—') + '</td></tr>'; };
    $('print').innerHTML = ''
      + '<div class="p-head"><div class="p-brand"><img src="' + base + 'logo192.png" alt=""><div><b>BottegaTech</b><span>Sede di ' + esc(x.sede) + '</span></div></div>'
      + '<div class="p-title"><h1>Scheda di riparazione</h1><div class="p-num">' + num(x.numero) + '</div><div>Accettata il ' + esc(data(x.created_at)) + (x.consegna_prevista ? ' · consegna prevista ' + esc(data(x.consegna_prevista)) : '') + '</div></div></div>'
      + '<div class="p-grid">'
      + '<div class="p-box"><h2>Cliente</h2><table>' + riga('Nome e cognome', cliente(x)) + riga('Cellulare', x.cliente_cell) + riga('Email', x.cliente_email) + '</table></div>'
      + '<div class="p-box"><h2>Dispositivo</h2><table>' + riga('Modello', x.modello || x.tipo) + riga('Codice modello', x.codice) + riga('IMEI / seriale', x.seriale) + riga('Colore', x.colore) + riga('Codice di sblocco', x.codice_sblocco ? 'fornito' : 'non fornito') + '</table></div>'
      + '<div class="p-box"><h2>Accessori lasciati</h2><p>' + esc(x.accessori || 'Nessuno') + '</p></div>'
      + '<div class="p-box"><h2>Condizioni estetiche all\'accettazione</h2><p>' + esc(x.condizioni || '—') + '</p></div>'
      + '<div class="p-box full"><h2>Difetto dichiarato dal cliente</h2><p>' + esc(x.difetto) + '</p></div>'
      + '<div class="p-box full"><div class="p-money"><div><span>Preventivo</span><b>' + euro(x.preventivo) + '</b></div><div><span>Acconto versato</span><b>' + euro(x.acconto) + '</b></div><div><span>Da saldare al ritiro</span><b>' + euro(dovuto(x)) + '</b></div></div></div>'
      + '</div>'
      + '<ol class="p-terms">' + CONDIZIONI.map(function (c) { return '<li>' + esc(c) + '</li>'; }).join('') + '</ol>'
      + '<div class="p-sign"><div><div class="p-line">' + (x.firma ? '<img src="' + esc(x.firma) + '" alt="">' : '') + '</div><small>Firma del cliente per accettazione della lavorazione e delle condizioni · ' + esc(data(x.created_at)) + '</small></div>'
      + '<div><div class="p-line"></div><small>Timbro e firma BottegaTech</small></div></div>'
      + '<div class="p-ritiro"><p><b>Ritiro del dispositivo.</b> Dichiaro di aver ritirato il dispositivo sopra descritto, di averne verificato il funzionamento e di aver saldato l\'importo dovuto.</p>'
      + '<div class="p-sign"><div><div class="p-line"></div><small>Data del ritiro</small></div><div><div class="p-line"></div><small>Firma del cliente</small></div></div></div>'
      + '<div class="p-cut"><span>Ricevuta per il cliente · da conservare per il ritiro</span></div>'
      + '<div class="p-stub"><div><div class="p-num">' + num(x.numero) + '</div>BottegaTech · Sede di ' + esc(x.sede) + '</div>'
      + '<div><b>' + esc(cliente(x)) + '</b><br>' + esc([x.modello || x.tipo, x.seriale].filter(Boolean).join(' · ')) + '</div>'
      + '<div style="text-align:right">Accettato il ' + esc(data(x.created_at)) + '<br>Da saldare ' + euro(dovuto(x)) + '</div></div>';
    var titolo = document.title;
    document.title = 'Scheda riparazione ' + String(x.numero).padStart(5, '0') + ' ' + (x.cliente_cognome || '');
    var fine = function () { document.title = titolo; window.removeEventListener('afterprint', fine); };
    window.addEventListener('afterprint', fine);
    var img = $('print').querySelector('img');
    var go = function () { window.print(); setTimeout(fine, 1500); };
    if (img && !img.complete) { img.onload = img.onerror = go; } else go();
  }

  /* ---------- eventi ---------- */
  var placeholderHtml = '';
  function init() {
    placeholderHtml = $('detail').innerHTML;
    $('new').addEventListener('click', function () { if (!pronto()) return toast('Prima accedi'); ui.editId = null; ui.cur = null; modulo(); });
    $('filters').addEventListener('click', function (e) {
      var b = e.target.closest('button[data-f]'); if (!b) return;
      ui.filtro = b.getAttribute('data-f');
      Array.prototype.forEach.call(this.children, function (c) { c.classList.toggle('on', c === b); });
      disegnaLista();
    });
    $('q').addEventListener('input', function () { ui.q = this.value; disegnaLista(); });
    $('f-sede').addEventListener('change', function () { ui.sede = this.value; disegnaLista(); });
    $('rows').addEventListener('click', function (e) { var b = e.target.closest('.row'); if (b) apri(b.getAttribute('data-id')); });
    var d = $('detail');
    d.addEventListener('click', function (e) {
      var t = e.target.closest('[data-a],[data-stato],[data-t],[data-pad]'); if (!t) return;
      var a = t.getAttribute('data-a');
      if (t.hasAttribute('data-stato')) return cambiaStato(t.getAttribute('data-stato'));
      if (t.hasAttribute('data-t')) return setTipo(t.getAttribute('data-t'));
      if (t.getAttribute('data-pad') === 'clear') return ui.pad && ui.pad.clear();
      if (a === 'stampa') stampa();
      else if (a === 'wa') whatsapp();
      else if (a === 'firma') finestraFirma();
      else if (a === 'modifica') { ui.editId = ui.cur.id; modulo(ui.cur); }
      else if (a === 'elimina') elimina();
      else if (a === 'chiudi') chiudi();
      else if (a === 'annulla') { if (ui.editId && ui.cur) { ui.editId = null; ui.mode = 'view'; dettaglio(); } else { ui.cur = null; ui.selId = null; chiudi(); $('detail').innerHTML = placeholderHtml; } }
    });
    d.addEventListener('submit', function (e) {
      e.preventDefault();
      var b = e.submitter || document.activeElement;
      salva(b && b.getAttribute('data-print') === '1');
    });
    d.addEventListener('input', function (e) {
      if (e.target.id === 'x-codice') riconosci(false);
      if (e.target.id === 'x-cognome' || e.target.id === 'x-difetto') e.target.closest('.f').classList.remove('bad');
    });
    window.addEventListener('keydown', function (e) { if (e.key === 'Escape' && document.body.classList.contains('open-detail') && ui.mode === 'view') chiudi(); });
    ['igauth:login', 'igauth:sede'].forEach(function (ev) { window.addEventListener(ev, function () { ui.cur = null; ui.selId = null; $('detail').innerHTML = placeholderHtml; carica(); }); });
    carica();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
