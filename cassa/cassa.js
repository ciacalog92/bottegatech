/* BottegaTech · Cassa
   - vendita al banco: prodotti rapidi o voce libera, quantità, sconto, contanti / carta / misto, resto
   - ricevuta di cortesia stampabile (non fiscale)
   - incasso di acconto o saldo di una riparazione (cassa/?rip=<id>&tipo=saldo|acconto)
   - incasso di un ordine di ricondizionati (cassa/?ordine=<id>)
   - vendite di oggi, annullo, chiusura di fine giornata con conta dei contanti
   Gli importi si calcolano in centesimi per evitare errori di arrotondamento. */
(function () {
  'use strict';
  var REST = 'https://isklwlijkkhvqnigwqdo.supabase.co/rest/v1/';
  var NOME = 'BottegaTech';

  var ui = { righe: [], sconto: 0, pag: 'contanti', tab: 'vendita', prodotti: [], oggi: [], rip: null, ord: null, invio: false };

  /* ---------- utilità ---------- */
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function cent(v) {
    if (v == null) return 0;
    var s = String(v).trim().replace(/[€\s]/g, '');
    if (/,\d{1,2}$/.test(s)) s = s.replace(/\./g, '').replace(',', '.'); else s = s.replace(/,/g, '');
    var n = parseFloat(s);
    return isFinite(n) ? Math.round(n * 100) : 0;
  }
  function eur(c) { return '€ ' + migliaia((Math.abs(c) / 100).toFixed(2).replace('.', ','), c < 0); }
  function migliaia(s, neg) { var p = s.split(','); return (neg ? '−' : '') + p[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ',' + p[1]; }
  function num(n) { return 'N° ' + String(n || 0).padStart(5, '0'); }
  function ora(iso) { return new Date(iso).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' }); }
  function giorno(d) { return d.toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' }); }
  function isoGiorno(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function inizioOggi() { var d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).toISOString(); }
  function A() { return window.IGAuth; }
  function pronto() { return A() && A().ready && A().ready(); }
  function toast(t) { var el = $('toast'); el.textContent = t; el.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(function () { el.classList.remove('show'); }, 2600); }
  function load(k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }
  function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }

  function api(path, init) {
    init = init || {};
    init.headers = Object.assign({ 'Content-Type': 'application/json' }, init.headers || {});
    return A().fetch(REST + path, init).then(function (r) {
      if (!r.ok) return r.text().then(function (t) { var e = new Error(t || ('Errore ' + r.status)); e.status = r.status; throw e; });
      return r.text().then(function (t) { return t ? JSON.parse(t) : null; });
    });
  }
  function sede() { var a = A(); return a.isAdmin() ? ($('sede-sel').value || '') : (a.sede() || ''); }
  function filtroSede() { var s = sede(); return s ? '&sede=eq.' + encodeURIComponent(s) : ''; }

  /* ---------- conti ---------- */
  function subtotale() { return ui.righe.reduce(function (a, r) { return a + r.p * r.q; }, 0); }
  function totale() { return Math.max(0, subtotale() - ui.sconto); }
  function parti() {
    var t = totale(), carta = 0, contanti = t;
    if (ui.pag === 'carta') { carta = t; contanti = 0; }
    if (ui.pag === 'misto') { carta = Math.min(t, cent($('carta').value)); contanti = t - carta; }
    var ric = $('ricevuto').value.trim() === '' ? contanti : cent($('ricevuto').value);
    return { totale: t, carta: carta, contanti: contanti, ricevuto: contanti ? ric : 0, resto: contanti ? ric - contanti : 0 };
  }

  /* ---------- vendita in corso ---------- */
  function aggiungi(d, p, extra) {
    d = String(d || '').trim(); if (!d) return;
    var r = !extra && ui.righe.find(function (x) { return x.d === d && x.p === p && !x.rip; });
    if (r) r.q++; else ui.righe.push(Object.assign({ d: d, p: p, q: 1 }, extra || {}));
    disegna(); bozza();
  }
  function disegna() {
    var L = $('lines');
    L.innerHTML = ui.righe.length ? ui.righe.map(function (r, i) {
      return '<li class="line" data-i="' + i + '"><span class="d">' + esc(r.d) + (r.q > 1 ? '<small>' + eur(r.p) + ' cad.</small>' : '') + '</span>'
        + (r.rip ? '<span></span>' : '<span class="qty"><button type="button" data-q="-1" aria-label="Uno in meno">−</button><span>' + r.q + '</span><button type="button" data-q="1" aria-label="Uno in più">+</button></span>')
        + '<button type="button" class="p" data-edit="1" title="Cambia prezzo">' + eur(r.p * r.q) + '</button>'
        + (r.rip ? '' : '<button type="button" class="x" data-rm="1">Togli</button>') + '</li>';
    }).join('') : '<li class="empty">Tocca un prodotto rapido o aggiungi una voce.</li>';
    $('svuota').hidden = !ui.righe.length;
    $('sub').textContent = eur(subtotale());
    $('tot').textContent = eur(totale());
    pagamento();
  }
  function pagamento() {
    var p = parti(), t = p.totale;
    $('f-carta').hidden = ui.pag !== 'misto';
    $('f-ric').hidden = ui.pag === 'carta' || (ui.pag === 'misto' && !p.contanti);
    $('carta-h').textContent = ui.pag === 'misto' ? 'In contanti: ' + eur(p.contanti) : '';
    $('dovuti').textContent = p.contanti ? '· da pagare ' + eur(p.contanti) : '';
    // banconote utili: importo esatto e tagli sopra il dovuto
    var tagli = [500, 1000, 2000, 5000, 10000, 20000].filter(function (b) { return b > p.contanti; }).slice(0, 4);
    $('chips').innerHTML = p.contanti ? '<button type="button" data-ric="' + p.contanti + '">Esatto</button>' + tagli.map(function (b) { return '<button type="button" data-ric="' + b + '">' + eur(b).replace(',00', '') + '</button>'; }).join('') : '';
    var mostraResto = $('ricevuto').value.trim() !== '' && p.contanti > 0;
    $('resto-box').hidden = !mostraResto || p.resto < 0;
    $('resto').textContent = eur(p.resto);
    var err = '';
    if (mostraResto && p.resto < 0) err = 'Mancano ' + eur(-p.resto) + ': i contanti ricevuti sono meno del dovuto.';
    if (ui.pag === 'misto' && cent($('carta').value) > t) err = 'La parte con carta è più del totale.';
    $('err').hidden = !err; $('err').textContent = err;
    $('incassa').disabled = !ui.righe.length || t <= 0 || !!err || ui.invio;
    $('incassa').textContent = t > 0 ? 'Incassa ' + eur(t) : 'Incassa';
  }
  // la vendita in corso resta se si ricarica la pagina per sbaglio
  function bozza() { save('bt_cassa_bozza_v1', { righe: ui.righe, sconto: ui.sconto, rip: ui.rip, ord: ui.ord }); }
  function svuota() {
    ui.righe = []; ui.sconto = 0; ui.rip = null; ui.ord = null;
    $('sconto').value = ''; $('ricevuto').value = ''; $('carta').value = ''; $('cliente').value = '';
    $('rip-box').hidden = true; setPag('contanti'); disegna(); bozza();
  }
  function setPag(p) {
    ui.pag = p;
    Array.prototype.forEach.call($('pay-seg').children, function (b) { b.classList.toggle('on', b.getAttribute('data-p') === p); });
    pagamento();
  }

  /* ---------- incasso ---------- */
  function incassa() {
    if (!pronto()) return toast('Prima accedi');
    var s = sede(); if (!s) return toast(A().isAdmin() ? 'Scegli la sede in alto' : 'Scegli la sede');
    var p = parti(); if (!ui.righe.length || p.totale <= 0) return;
    ui.invio = true; pagamento(); $('incassa').textContent = 'Salvo…';
    var v = {
      sede: s,
      righe: ui.righe.map(function (r) { return { d: r.d, q: r.q, p: r.p / 100 }; }),
      subtotale: subtotale() / 100, sconto: ui.sconto / 100, totale: p.totale / 100,
      pagamento: ui.pag, contanti: p.contanti / 100, carta: p.carta / 100,
      ricevuto: p.ricevuto / 100, resto: Math.max(0, p.resto) / 100,
      cliente: $('cliente').value.trim() || null,
      riparazione_id: ui.rip ? ui.rip.id : null, riparazione_tipo: ui.rip ? ui.rip.tipo : null,
      ordine_id: ui.ord ? ui.ord.id : null
    };
    var ord = ui.ord;
    var rip = ui.rip, consegna = rip && $('rip-consegna') && $('rip-consegna').checked;
    api('vendite', { method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify(v) }).then(function (rows) {
      var fatta = rows && rows[0] || v;
      var dopo = Promise.resolve();
      if (rip && consegna) dopo = aggiornaRiparazione(rip, 'consegnata', 'Saldo incassato in cassa (' + num(fatta.numero) + ')');
      if (ord) dopo = segnaOrdinePagato(ord, fatta);
      return dopo.catch(function () { toast(ord ? 'Vendita salvata, ma l’ordine non risulta pagato: riprova dallo storico' : 'Vendita salvata, ma lo stato della riparazione non è cambiato'); }).then(function () {
        ui.invio = false; save('bt_cassa_bozza_v1', null);
        fatto(fatta, rip && consegna, ord);
        ui.righe = []; ui.sconto = 0; ui.rip = null; ui.ord = null;
        $('sconto').value = ''; $('ricevuto').value = ''; $('carta').value = ''; $('cliente').value = ''; $('rip-box').hidden = true;
        setPag('contanti'); disegna();
        if (location.search) history.replaceState(null, '', location.pathname);
      });
    }).catch(function (e) {
      ui.invio = false; pagamento();
      toast(e && e.status === 401 ? 'Sessione scaduta: accedi di nuovo' : 'Vendita non salvata: controlla la connessione e riprova');
    });
  }
  function fatto(v, consegnata, ord) {
    var p = v.pagamento === 'carta' ? 'Pagato con carta' : v.pagamento === 'misto' ? 'Carta ' + eur(cent(v.carta)) + ' + contanti ' + eur(cent(v.contanti)) : 'Contanti';
    $('t-vendita').hidden = true; $('t-fatto').hidden = false;
    $('t-fatto').innerHTML = '<div class="paper"><span class="stamp">Pagata</span><p class="ok" style="margin-top:14px">' + eur(cent(v.totale)) + '</p>'
      + '<p class="muted">' + esc(num(v.numero)) + ' · ' + esc(p) + '</p>'
      + (cent(v.resto) > 0 ? '<div class="resto" style="margin-top:14px"><span>Resto da dare</span><b>' + eur(cent(v.resto)) + '</b></div>' : '')
      + (consegnata ? '<p class="muted">La riparazione è segnata come consegnata.</p>' : '')
      + (ord ? '<p class="muted">Ordine ' + esc(num(ord.numero)) + ' segnato come pagato.</p>'
        + (ord.email ? '<p style="margin-top:12px"><a class="btn" href="' + esc(mailConferma(ord, v)) + '">Invia al cliente la conferma d’ordine</a></p>'
                     : '<p class="muted">Il cliente non ha lasciato un’email: la conferma si può mandare dallo storico ordini dopo averla aggiunta.</p>') : '')
      + '<div class="acts"><button type="button" class="btn dark" data-act="nuova">Nuova vendita</button><button type="button" class="btn" data-act="stampa">Stampa ricevuta</button></div></div>'
      + '<div>' + '<div class="receipt">' + ricevutaHtml(v, true) + '</div></div>';
    ui.ultima = v;
    caricaOggi();
  }

  /* ---------- riparazioni ---------- */
  function apriRiparazione(id, tipo) {
    api('riparazioni?select=id,numero,sede,cliente_nome,cliente_cognome,cliente_cell,modello,tipo,preventivo,acconto,stato,storia&id=eq.' + encodeURIComponent(id), { method: 'GET' }).then(function (r) {
      var x = r && r[0]; if (!x) return toast('Riparazione non trovata');
      return api('vendite?select=riparazione_tipo,totale&stato=eq.pagata&riparazione_id=eq.' + encodeURIComponent(id), { method: 'GET' }).then(function (pagate) {
        var gia = (pagate || []).reduce(function (a, v) { return a + cent(v.totale); }, 0);
        var prev = cent(x.preventivo), acc = cent(x.acconto);
        tipo = tipo === 'acconto' ? 'acconto' : 'saldo';
        var importo = tipo === 'acconto' ? acc : Math.max(0, prev - Math.max(gia, acc));
        var chi = ((x.cliente_nome || '') + ' ' + (x.cliente_cognome || '')).trim();
        ui.righe = ui.righe.filter(function (r) { return !r.rip; });
        ui.rip = { id: x.id, numero: x.numero, tipo: tipo, stato: x.stato, storia: x.storia || [] }; ui.ord = null;
        ui.righe.unshift({ d: 'Riparazione ' + num(x.numero) + ' · ' + (x.modello || x.tipo || 'dispositivo') + (tipo === 'acconto' ? ' (acconto)' : ' (saldo)'), p: importo, q: 1, rip: x.id });
        if (chi) $('cliente').value = chi;
        if (A().isAdmin() && x.sede) { $('sede-sel').value = x.sede; }
        $('rip-box').hidden = false;
        $('rip-box').innerHTML = '<p class="lbl">Incasso riparazione</p><b>' + esc(num(x.numero)) + ' · ' + esc(chi || 'Cliente') + '</b>'
          + '<span class="muted">Preventivo ' + eur(prev) + (acc ? ' · acconto ' + eur(acc) : '') + (gia ? ' · già incassato in cassa ' + eur(gia) : '') + '</span>'
          + (tipo === 'saldo' ? '<label><input type="checkbox" id="rip-consegna" checked> Dopo l’incasso segna la riparazione come consegnata</label>' : '')
          + (importo === 0 ? '<p class="err" style="margin-top:10px">Non risulta niente da incassare: se serve, tocca il prezzo per cambiarlo.</p>' : '');
        disegna(); bozza();
      });
    }).catch(function () { toast('Non riesco a leggere la riparazione'); });
  }
  /* ---------- ordini ricondizionati ---------- */
  function apriOrdine(id) {
    api('ordini?select=id,numero,sede,total,customer_nome,customer_cognome,customer_email,data,stato,storia,vendita_id&id=eq.' + encodeURIComponent(id), { method: 'GET' }).then(function (r) {
      var x = r && r[0]; if (!x) return toast('Ordine non trovato');
      var d = x.data || {}, chi = ((x.customer_nome || '') + ' ' + (x.customer_cognome || '')).trim();
      var tag = 'o:' + x.id, righe = [], somma = 0;
      (d.items || []).forEach(function (it) {
        var q = it.qty || 1, tot = cent(it.lineTotal);
        righe.push({ d: ((it.model || 'iPhone') + ' ' + (it.storage || '')).trim() + (it.isNew ? ' (nuovo)' : ' ricondizionato') + (it.colors ? ' · ' + it.colors : ''), p: Math.round(tot / q), q: q, rip: tag });
        somma += tot;
      });
      (d.singles || []).forEach(function (it) {
        var q = it.qty || 1, tot = cent(it.lineTotal);
        righe.push({ d: it.name || 'Accessorio', p: Math.round(tot / q), q: q, rip: tag }); somma += tot;
      });
      var resto = cent(x.total) - somma;
      if (resto > 0) righe.push({ d: d.bundle ? 'Bundle accessori' + (d.bundle.items && d.bundle.items.length ? ' · ' + d.bundle.items.join(', ') : '') : 'Altro', p: resto, q: 1, rip: tag });
      if (!righe.length) righe.push({ d: 'Ordine ricondizionati', p: cent(x.total), q: 1, rip: tag });
      ui.righe = righe.concat(ui.righe.filter(function (r) { return !r.rip; }));
      ui.rip = null;
      ui.ord = { id: x.id, numero: x.numero, email: x.customer_email || (d.customer || {}).email || '', nome: x.customer_nome || chi, storia: x.storia || [], righe: righe.map(function (r) { return { d: r.d, q: r.q, p: r.p / 100 }; }), totale: cent(x.total) / 100, sede: x.sede || '' };
      if (chi) $('cliente').value = chi;
      if (A().isAdmin() && x.sede) { $('sede-sel').value = x.sede; }
      $('rip-box').hidden = false;
      $('rip-box').innerHTML = '<p class="lbl">Incasso ordine ricondizionati</p><b>' + esc(num(x.numero)) + ' · ' + esc(chi || 'Cliente') + '</b>'
        + '<span class="muted">Totale ordine ' + eur(cent(x.total)) + (ui.ord.email ? ' · ' + esc(ui.ord.email) : ' · nessuna email cliente') + '</span>'
        + (x.vendita_id ? '<p class="err" style="margin-top:10px">Questo ordine risulta già pagato: controlla prima di incassare di nuovo.</p>' : '');
      disegna(); bozza();
    }).catch(function () { toast('Non riesco a leggere l’ordine'); });
  }
  function segnaOrdinePagato(ord, v) {
    var ts = new Date().toISOString();
    var h = (ord.storia || []).concat([{ evento: 'pagato', ts: ts, da: A().email(), nota: 'Incassato in cassa (' + num(v.numero) + ', ' + eur(cent(v.totale)) + ')' }]);
    return api('ordini?id=eq.' + encodeURIComponent(ord.id), { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ vendita_id: v.id || null, pagato_il: ts, storia: h, updated_at: ts }) });
  }
  function mailConferma(ord, v) {
    var righe = (ord.righe || []).map(function (r) { return '• ' + (r.q > 1 ? r.q + ' × ' : '') + r.d + ' — ' + eur(Math.round(r.p * 100) * r.q); }).join('\n');
    var corpo = 'Ciao ' + (ord.nome || '') + ',\n\n'
      + 'grazie per il tuo acquisto da BottegaTech! Abbiamo ricevuto il tuo ordine ' + num(ord.numero) + '.\n\n'
      + righe + '\n\nTotale: ' + eur(cent(v.totale)) + ' — pagato il ' + new Date().toLocaleDateString('it-IT') + ' (ricevuta ' + num(v.numero) + ').\n\n'
      + 'Ti scriveremo appena l’ordine viene spedito, con il numero di tracking per seguirlo, e quando sarà pronto per il ritiro'
      + (ord.sede ? ' presso BottegaTech ' + ord.sede : ' in negozio') + '.\n\nA presto,\nBottegaTech';
    return 'mailto:' + ord.email + '?subject=' + encodeURIComponent('Conferma ordine ' + num(ord.numero) + ' — BottegaTech') + '&body=' + encodeURIComponent(corpo);
  }
  function aggiornaRiparazione(rip, stato, nota) {
    var h = (rip.storia || []).concat([{ stato: stato, ts: new Date().toISOString(), da: A().email(), nota: nota }]);
    return api('riparazioni?id=eq.' + encodeURIComponent(rip.id), { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ stato: stato, storia: h, updated_at: new Date().toISOString() }) });
  }

  /* ---------- prodotti rapidi ---------- */
  var PRODOTTI_BASE = [
    ['Vetro temperato', 15], ['Cover', 20], ['Cavo di ricarica', 15], ['Alimentatore', 25],
    ['Diagnosi', 20], ['Trasferimento dati', 30], ['Pulizia connettore', 10], ['Installazione pellicola', 5]
  ];
  function caricaProdotti() {
    api('prodotti_cassa?select=id,nome,prezzo,ordine&order=ordine.asc,nome.asc', { method: 'GET' }).then(function (r) {
      ui.prodotti = r || []; quick();
    }).catch(function () { $('quick').innerHTML = '<span class="muted">Prodotti non disponibili: puoi comunque scrivere la voce qui sopra.</span>'; });
  }
  function quick() {
    $('quick').innerHTML = ui.prodotti.length ? ui.prodotti.map(function (p, i) { return '<button type="button" class="q" data-pi="' + i + '"><b>' + esc(p.nome) + '</b><span>' + eur(cent(p.prezzo)) + '</span></button>'; }).join('')
      : '<span class="muted">Nessun prodotto rapido. Tocca “Modifica” per aggiungere quelli che vendi più spesso.</span>';
  }
  function foglioProdotti() {
    var lista = ui.prodotti.length ? ui.prodotti.map(function (p) { return { id: p.id, nome: p.nome, prezzo: p.prezzo }; })
      : PRODOTTI_BASE.map(function (p) { return { nome: p[0], prezzo: p[1] }; });
    ui.foglio = { lista: lista, tolti: [] };
    disegnaFoglio(); $('sheet').hidden = false;
    var first = $('plist').querySelector('input'); if (first) first.focus();
  }
  function disegnaFoglio() {
    $('plist').innerHTML = ui.foglio.lista.map(function (p, i) {
      return '<li data-i="' + i + '"><input class="inp" data-k="nome" value="' + esc(p.nome) + '" maxlength="60" aria-label="Nome prodotto"><input class="inp money" data-k="prezzo" inputmode="decimal" value="' + esc(String(p.prezzo == null ? '' : p.prezzo).replace('.', ',')) + '" aria-label="Prezzo"><button type="button" class="rm" data-rm="1" aria-label="Togli">✕</button></li>';
    }).join('');
  }
  function leggiFoglio() {
    Array.prototype.forEach.call($('plist').children, function (li) {
      var p = ui.foglio.lista[+li.getAttribute('data-i')];
      p.nome = li.querySelector('[data-k="nome"]').value.trim();
      p.prezzo = cent(li.querySelector('[data-k="prezzo"]').value) / 100;
    });
  }
  function salvaProdotti() {
    leggiFoglio();
    var righe = ui.foglio.lista.filter(function (p) { return p.nome; }).map(function (p, i) { var o = { nome: p.nome, prezzo: p.prezzo, ordine: i }; if (p.id) o.id = p.id; return o; });
    var nuovi = righe.filter(function (r) { return !r.id; }), vecchi = righe.filter(function (r) { return r.id; });
    var ops = [];
    if (ui.foglio.tolti.length) ops.push(api('prodotti_cassa?id=in.(' + ui.foglio.tolti.join(',') + ')', { method: 'DELETE', headers: { Prefer: 'return=minimal' } }));
    if (vecchi.length) ops.push(api('prodotti_cassa?on_conflict=id', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify(vecchi) }));
    if (nuovi.length) ops.push(api('prodotti_cassa', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(nuovi) }));
    $('p-save').disabled = true;
    Promise.all(ops).then(function () { $('sheet').hidden = true; toast('Prodotti salvati'); caricaProdotti(); })
      .catch(function () { toast('Prodotti non salvati: riprova'); })
      .then(function () { $('p-save').disabled = false; });
  }

  /* ---------- oggi ---------- */
  function caricaOggi() {
    if (!pronto()) return;
    return api('vendite?select=*&created_at=gte.' + encodeURIComponent(inizioOggi()) + filtroSede() + '&order=created_at.desc', { method: 'GET' }).then(function (r) {
      ui.oggi = r || []; disegnaOggi(); disegnaChiusura();
    }).catch(function () { $('sales').innerHTML = '<li class="muted">Non riesco a leggere le vendite di oggi.</li>'; });
  }
  function conti(list) {
    var c = { tot: 0, contanti: 0, carta: 0, n: 0, annullate: 0 };
    list.forEach(function (v) {
      if (v.stato === 'annullata') { c.annullate++; return; }
      c.n++; c.tot += cent(v.totale); c.contanti += cent(v.contanti); c.carta += cent(v.carta);
    });
    return c;
  }
  function disegnaOggi() {
    var c = conti(ui.oggi), admin = A().isAdmin() && !sede();
    $('n-oggi').textContent = c.n ? c.n : '';
    $('figs').innerHTML = [[eur(c.tot), 'incassato oggi'], [eur(c.contanti), 'in contanti'], [eur(c.carta), 'con carta / POS'], [c.n, c.n === 1 ? 'vendita' : 'vendite']]
      .map(function (f) { return '<div class="fig"><b>' + f[0] + '</b><span>' + f[1] + '</span></div>'; }).join('');
    $('sales').innerHTML = ui.oggi.length ? ui.oggi.map(function (v) {
      var righe = (v.righe || []).map(function (r) { return (r.q > 1 ? r.q + ' × ' : '') + r.d; }).join(', ');
      var pag = v.pagamento === 'carta' ? 'Carta' : v.pagamento === 'misto' ? 'Misto' : 'Contanti';
      return '<li class="sale' + (v.stato === 'annullata' ? ' annullata' : '') + '"><span class="h">' + ora(v.created_at) + '</span>'
        + '<span class="w">' + esc(righe) + '<small>' + esc(num(v.numero)) + ' · ' + pag + (admin ? ' · ' + esc(v.sede) : '') + (v.cliente ? ' · ' + esc(v.cliente) : '') + (v.stato === 'annullata' ? ' · annullata' : '') + '</small></span>'
        + '<span class="t">' + eur(cent(v.totale)) + '</span>'
        + '<span class="a"><button type="button" data-ristampa="' + esc(v.id) + '">Ricevuta</button>' + (v.stato === 'annullata' ? '' : '<button type="button" class="rm" data-annulla="' + esc(v.id) + '">Annulla</button>') + '</span></li>';
    }).join('') : '<li class="muted">Ancora nessuna vendita oggi.</li>';
  }
  function annulla(id) {
    var v = ui.oggi.find(function (x) { return x.id === id; }); if (!v) return;
    if (!confirm('Annullare la vendita ' + num(v.numero) + ' da ' + eur(cent(v.totale)) + '? Resta nell’elenco come annullata e non conta negli incassi.')) return;
    api('vendite?id=eq.' + encodeURIComponent(id), { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ stato: 'annullata', annullata_da: A().email(), annullata_il: new Date().toISOString() }) })
      .then(function () { toast('Vendita annullata'); caricaOggi(); })
      .catch(function () { toast('Non sono riuscito ad annullarla'); });
  }

  /* ---------- chiusura ---------- */
  function disegnaChiusura() {
    var c = conti(ui.oggi);
    $('c-giorno').textContent = giorno(new Date()).replace(/^./, function (x) { return x.toUpperCase(); }) + (sede() ? ' · ' + sede() : '');
    $('c-ledger').innerHTML = [['Vendite', c.n + (c.annullate ? ' (' + c.annullate + ' annullate)' : '')], ['Incassato con carta / POS', eur(c.carta)], ['Incassato in contanti', eur(c.contanti)]]
      .map(function (r) { return '<div><dt>' + r[0] + '</dt><dd>' + r[1] + '</dd></div>'; }).join('')
      + '<div class="tot"><dt>Totale del giorno</dt><dd>' + eur(c.tot) + '</dd></div>';
    differenza();
  }
  function differenza() {
    var c = conti(ui.oggi), fondo = cent($('fondo').value), contati = $('contati').value.trim();
    var el = $('diff');
    if (contati === '') { el.hidden = true; return; }
    var atteso = fondo + c.contanti, d = cent(contati) - atteso;
    el.hidden = false; el.className = 'diff ' + (d === 0 ? 'ok' : 'ko');
    el.innerHTML = '<span>' + (d === 0 ? 'Cassa giusta' : d > 0 ? 'In più rispetto all’atteso (' + eur(atteso) + ')' : 'Mancano rispetto all’atteso (' + eur(atteso) + ')') + '</span><b>' + (d === 0 ? '✓' : eur(Math.abs(d))) + '</b>';
  }
  function salvaChiusura() {
    var s = sede(); if (!s) return toast('Scegli la sede in alto');
    var c = conti(ui.oggi), fondo = cent($('fondo').value), contati = $('contati').value.trim() === '' ? null : cent($('contati').value);
    var atteso = fondo + c.contanti;
    var row = { sede: s, giorno: isoGiorno(new Date()), vendite: c.n, totale: c.tot / 100, contanti: c.contanti / 100, carta: c.carta / 100,
      fondo: fondo / 100, contati: contati == null ? null : contati / 100, differenza: contati == null ? null : (contati - atteso) / 100,
      note: $('c-note').value.trim() || null, updated_at: new Date().toISOString() };
    save('bt_cassa_fondo_v1', $('fondo').value);
    api('chiusure?on_conflict=sede,giorno', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=representation' }, body: JSON.stringify(row) })
      .then(function (r) { toast('Chiusura salvata'); caricaChiusure(); stampa(chiusuraHtml(r && r[0] || row)); })
      .catch(function () { toast('Chiusura non salvata: riprova'); });
  }
  function caricaChiusure() {
    api('chiusure?select=*&order=giorno.desc&limit=30' + filtroSede(), { method: 'GET' }).then(function (r) {
      var admin = A().isAdmin() && !sede();
      $('closes').innerHTML = (r && r.length) ? r.map(function (c) {
        var d = c.differenza == null ? '' : cent(c.differenza) === 0 ? ' · cassa giusta' : ' · differenza ' + (cent(c.differenza) > 0 ? '+' : '−') + eur(Math.abs(cent(c.differenza)));
        return '<li><span>' + esc(new Date(c.giorno + 'T12:00:00').toLocaleDateString('it-IT', { weekday: 'short', day: 'numeric', month: 'short' })) + (admin ? ' · ' + esc(c.sede) : '') + '</span><b>' + eur(cent(c.totale)) + '</b>'
          + '<small>' + c.vendite + ' vendite · contanti ' + eur(cent(c.contanti)) + ' · carta ' + eur(cent(c.carta)) + esc(d) + '</small></li>';
      }).join('') : '<li class="muted">Nessuna chiusura salvata.</li>';
    }).catch(function () { $('closes').innerHTML = '<li class="muted">Non riesco a leggere le chiusure.</li>'; });
  }

  /* ---------- stampa ---------- */
  function testata(sotto) {
    return '<div class="c"><img src="../logo192.png" alt=""><h3>' + NOME + '</h3><div class="s">' + esc(sotto) + '</div></div>';
  }
  function ricevutaHtml(v, schermo) {
    var dt = v.created_at ? new Date(v.created_at) : new Date();
    var righe = (v.righe || []).map(function (r) { return '<tr><td>' + (r.q > 1 ? r.q + ' × ' : '') + esc(r.d) + '</td><td class="r">' + eur(Math.round(r.p * 100) * r.q) + '</td></tr>'; }).join('');
    var pag = v.pagamento === 'carta' ? [['Carta / POS', v.carta]] : v.pagamento === 'misto' ? [['Carta / POS', v.carta], ['Contanti', v.contanti]] : [['Contanti', v.contanti]];
    var html = '<div class="rc">' + testata('Sede di ' + (v.sede || '')) + '<hr>'
      + '<div class="s">Ricevuta ' + esc(num(v.numero)) + ' · ' + dt.toLocaleDateString('it-IT') + ' ' + dt.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' }) + '</div>'
      + (v.cliente ? '<div class="s">Cliente: ' + esc(v.cliente) + '</div>' : '') + '<hr>'
      + '<table>' + righe
      + (cent(v.sconto) ? '<tr><td>Sconto</td><td class="r">−' + eur(cent(v.sconto)) + '</td></tr>' : '')
      + '<tr class="tot"><td>Totale</td><td class="r">' + eur(cent(v.totale)) + '</td></tr>'
      + pag.map(function (p) { return '<tr><td>' + p[0] + '</td><td class="r">' + eur(cent(p[1])) + '</td></tr>'; }).join('')
      + (cent(v.ricevuto) ? '<tr><td>Contanti ricevuti</td><td class="r">' + eur(cent(v.ricevuto)) + '</td></tr><tr><td>Resto</td><td class="r">' + eur(cent(v.resto)) + '</td></tr>' : '')
      + '</table><hr><div class="nf">Ricevuta di cortesia, documento non fiscale.<br>Grazie e a presto!</div></div>';
    return schermo ? html.replace('<div class="rc">', '<div class="rc rc-screen">') : html;
  }
  function chiusuraHtml(c) {
    var r = [['Vendite', c.vendite], ['Carta / POS', eur(cent(c.carta))], ['Contanti', eur(cent(c.contanti))], ['Fondo cassa', eur(cent(c.fondo))]];
    if (c.contati != null) r.push(['Contanti contati', eur(cent(c.contati))], ['Differenza', (cent(c.differenza) > 0 ? '+' : cent(c.differenza) < 0 ? '−' : '') + eur(Math.abs(cent(c.differenza)))]);
    return '<div class="rc">' + testata('Chiusura di cassa · ' + (c.sede || '')) + '<hr><div class="s">' + esc(new Date(c.giorno + 'T12:00:00').toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })) + '</div><hr>'
      + '<table>' + r.map(function (x) { return '<tr><td>' + x[0] + '</td><td class="r">' + x[1] + '</td></tr>'; }).join('')
      + '<tr class="tot"><td>Totale</td><td class="r">' + eur(cent(c.totale)) + '</td></tr></table>'
      + (c.note ? '<hr><div class="s">Note: ' + esc(c.note) + '</div>' : '') + '<hr><div class="nf">Firma ______________________</div></div>';
  }
  function stampa(html) {
    $('print').innerHTML = html;
    var img = $('print').querySelector('img');
    var go = function () { window.print(); };
    if (img && !img.complete) { img.onload = img.onerror = go; } else go();
  }

  /* ---------- schede ---------- */
  function vai(tab) {
    ui.tab = tab;
    Array.prototype.forEach.call($('tabs').children, function (b) { var on = b.getAttribute('data-tab') === tab; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); });
    $('t-vendita').hidden = tab !== 'vendita'; $('t-fatto').hidden = true;
    $('t-oggi').hidden = tab !== 'oggi'; $('t-chiusura').hidden = tab !== 'chiusura';
    if (tab === 'oggi' || tab === 'chiusura') caricaOggi();
    if (tab === 'chiusura') caricaChiusure();
  }

  function testataSede() {
    var a = A(); if (!pronto()) return;
    if (a.isAdmin()) {
      var sel = $('sede-sel'), prima = sel.value || load('bt_cassa_sede_admin_v1', '');
      sel.innerHTML = '<option value="">Tutte le sedi</option>' + (a.sedi || []).map(function (s) { return '<option' + (s === prima ? ' selected' : '') + '>' + esc(s) + '</option>'; }).join('');
      sel.hidden = false; $('sede-l').textContent = 'Sede';
    } else { $('sede-sel').hidden = true; $('sede-l').textContent = 'Cassa · ' + (a.sede() || 'sede da scegliere'); }
  }
  function avvia() {
    if (!pronto()) return;
    testataSede(); caricaProdotti(); caricaOggi();
    var q = new URLSearchParams(location.search);
    var oid = q.get('ordine') || (!q.get('rip') && ui.ord && ui.ord.id);
    var rid = q.get('rip') || (ui.rip && ui.rip.id);
    if (oid) apriOrdine(oid);
    else if (rid) apriRiparazione(rid, q.get('rip') ? q.get('tipo') : ui.rip.tipo);
  }

  function init() {
    var b = load('bt_cassa_bozza_v1', null);
    if (b && b.righe && b.righe.length) { ui.righe = b.righe; ui.sconto = b.sconto || 0; ui.rip = b.rip || null; ui.ord = b.ord || null; if (ui.sconto) $('sconto').value = (ui.sconto / 100).toFixed(2).replace('.', ','); }
    $('fondo').value = load('bt_cassa_fondo_v1', '') || '';
    disegna();

    $('add').addEventListener('submit', function (e) {
      e.preventDefault();
      var d = $('a-d').value.trim(), p = cent($('a-p').value);
      if (!d) { $('a-d').focus(); return; }
      if (!p) { $('a-p').focus(); return toast('Scrivi il prezzo'); }
      aggiungi(d, p); $('a-d').value = ''; $('a-p').value = ''; $('a-d').focus();
    });
    $('quick').addEventListener('click', function (e) { var b = e.target.closest('[data-pi]'); if (!b) return; var p = ui.prodotti[+b.getAttribute('data-pi')]; aggiungi(p.nome, cent(p.prezzo)); });
    $('lines').addEventListener('click', function (e) {
      var li = e.target.closest('.line'); if (!li) return;
      var i = +li.getAttribute('data-i'), r = ui.righe[i];
      var q = e.target.closest('[data-q]');
      if (q) { r.q += +q.getAttribute('data-q'); if (r.q <= 0) ui.righe.splice(i, 1); disegna(); bozza(); return; }
      if (e.target.closest('[data-rm]')) { ui.righe.splice(i, 1); disegna(); bozza(); return; }
      var ed = e.target.closest('[data-edit]');
      if (ed) {
        var inp = document.createElement('input');
        inp.className = 'inp money sm p-in'; inp.inputMode = 'decimal'; inp.value = (r.p / 100).toFixed(2).replace('.', ',');
        inp.setAttribute('aria-label', 'Prezzo unitario');
        ed.replaceWith(inp); inp.focus(); inp.select();
        var fine = function () { var v = cent(inp.value); if (v >= 0) r.p = v; disegna(); bozza(); };
        inp.addEventListener('blur', fine);
        inp.addEventListener('keydown', function (k) { if (k.key === 'Enter') inp.blur(); if (k.key === 'Escape') { inp.value = (r.p / 100).toFixed(2); inp.blur(); } });
      }
    });
    $('svuota').addEventListener('click', function () { if (confirm('Svuotare la vendita in corso?')) { svuota(); if (location.search) history.replaceState(null, '', location.pathname); } });
    $('sconto').addEventListener('input', function () { ui.sconto = Math.min(cent(this.value), subtotale()); disegna(); bozza(); });
    $('pay-seg').addEventListener('click', function (e) { var b = e.target.closest('[data-p]'); if (b) setPag(b.getAttribute('data-p')); });
    $('ricevuto').addEventListener('input', pagamento);
    $('carta').addEventListener('input', pagamento);
    $('chips').addEventListener('click', function (e) { var b = e.target.closest('[data-ric]'); if (!b) return; $('ricevuto').value = (+b.getAttribute('data-ric') / 100).toFixed(2).replace('.', ','); pagamento(); });
    $('incassa').addEventListener('click', incassa);
    $('t-fatto').addEventListener('click', function (e) {
      var a = e.target.closest('[data-act]'); if (!a) return;
      if (a.getAttribute('data-act') === 'stampa') stampa(ricevutaHtml(ui.ultima));
      else { $('t-fatto').hidden = true; $('t-vendita').hidden = false; $('a-d').focus(); }
    });
    $('tabs').addEventListener('click', function (e) { var b = e.target.closest('[data-tab]'); if (b) vai(b.getAttribute('data-tab')); });
    $('ricarica').addEventListener('click', caricaOggi);
    $('sales').addEventListener('click', function (e) {
      var r = e.target.closest('[data-ristampa]'), x = e.target.closest('[data-annulla]');
      if (r) { var v = ui.oggi.find(function (y) { return y.id === r.getAttribute('data-ristampa'); }); if (v) stampa(ricevutaHtml(v)); }
      if (x) annulla(x.getAttribute('data-annulla'));
    });
    $('fondo').addEventListener('input', differenza);
    $('contati').addEventListener('input', differenza);
    $('chiudi').addEventListener('click', salvaChiusura);
    $('sede-sel').addEventListener('change', function () { save('bt_cassa_sede_admin_v1', this.value); caricaOggi(); if (ui.tab === 'chiusura') caricaChiusure(); });
    $('p-edit').addEventListener('click', function () { if (!pronto()) return toast('Prima accedi'); foglioProdotti(); });
    $('p-add').addEventListener('click', function () { leggiFoglio(); ui.foglio.lista.push({ nome: '', prezzo: '' }); disegnaFoglio(); var l = $('plist').lastElementChild; if (l) l.querySelector('input').focus(); });
    $('p-save').addEventListener('click', salvaProdotti);
    $('plist').addEventListener('click', function (e) {
      if (!e.target.closest('[data-rm]')) return;
      leggiFoglio(); var i = +e.target.closest('li').getAttribute('data-i'), p = ui.foglio.lista[i];
      if (p.id) ui.foglio.tolti.push(p.id); ui.foglio.lista.splice(i, 1); disegnaFoglio();
    });
    $('sheet').addEventListener('click', function (e) { if (e.target === this || e.target.closest('[data-x="close"]')) this.hidden = true; });
    window.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !$('sheet').hidden) $('sheet').hidden = true; });
    ['igauth:login', 'igauth:sede'].forEach(function (ev) { window.addEventListener(ev, avvia); });
    avvia();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
