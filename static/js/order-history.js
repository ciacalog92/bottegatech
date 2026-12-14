(function () {
  'use strict';

  var STORAGE_KEY = 'bt_orders_v1';

  function loadOrders() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      var arr = JSON.parse(raw);
      return Array.isArray(arr) ? arr : [];
    } catch (e) {
      return [];
    }
  }

  function saveOrders(orders) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(orders));
    } catch (e) {}
  }

  /* ---------- Supabase (fonte dati condivisa; localStorage = cache offline) ---------- */

  // Accesso e token: static/js/auth.js (window.IGAuth)
  var SB_REST = 'https://isklwlijkkhvqnigwqdo.supabase.co/rest/v1/ordini';

  function sbEnabled() { return typeof window.fetch === 'function' && !!window.IGAuth && window.IGAuth.isLogged() && window.IGAuth.authorized(); }

  function sbHeaders(extra) {
    var h = { 'Content-Type': 'application/json' };
    if (extra) for (var k in extra) h[k] = extra[k];
    return h;
  }

  function isUuid(id) {
    return typeof id === 'string' &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
  }

  function orderToRow(o) {
    var c = o.customer || {};
    return {
      order_date: o.date || '',
      customer_nome: c.nome || '',
      customer_cognome: c.cognome || '',
      customer_cellulare: c.cellulare || '',
      customer_email: c.email || '',
      sede: c.sede || '',
      total: (o.total != null ? o.total : 0),
      data: o
    };
  }

  function rowToOrder(r) {
    var o = {};
    var d = r.data || {};
    for (var k in d) if (Object.prototype.hasOwnProperty.call(d, k)) o[k] = d[k];
    o.id = r.id;                       // uuid del DB, usato per elimina/sync
    o.date = r.order_date || o.date || '';
    o.total = (r.total != null ? r.total : o.total);
    o.savedAt = r.created_at || o.savedAt;
    return o;
  }

  // Sincronizzazione unificata: prima carica sul DB gli ordini locali non ancora
  // sincronizzati (id non-uuid: cache pre-esistente o ordini creati offline),
  // poi scarica la lista autorevole e aggiorna cache + UI.
  // Un lock evita run concorrenti; gli ordini aggiunti durante un sync in corso
  // vengono preservati e ripresi al giro successivo.
  var _syncing = false, _syncQueued = false;

  function pullRemote(pushedIds, cb) {
    window.IGAuth.fetch(SB_REST + '?select=*&order=created_at.desc&limit=1000', { headers: sbHeaders() })
      .then(function (r) { return r.ok ? r.json() : Promise.reject(new Error('http ' + r.status)); })
      .then(function (rows) {
        var remote = (rows || []).map(rowToOrder);
        // Preserva gli ordini locali non-uuid non ancora inviati (aggiunti dopo lo snapshot).
        var extra = loadOrders().filter(function (o) {
          return !isUuid(o.id) && pushedIds.indexOf(o.id) === -1;
        });
        saveOrders(extra.concat(remote));
        renderOrders();
        cb(true);
      })
      .catch(function () { cb(false); });
  }

  function syncNow(cb) {
    if (!sbEnabled()) { if (cb) cb(false); return; }
    if (_syncing) { _syncQueued = true; if (cb) cb(false); return; }
    _syncing = true;

    var pending = loadOrders().filter(function (o) { return !isUuid(o.id); });
    var pushedIds = pending.map(function (o) { return o.id; });

    var done = function (ok) {
      _syncing = false;
      if (_syncQueued) { _syncQueued = false; syncNow(); }
      if (cb) cb(ok);
    };

    if (pending.length) {
      // Invio in blocco (dal più vecchio) così l'ordine cronologico si conserva.
      var payload = pending.slice().reverse().map(orderToRow);
      window.IGAuth.fetch(SB_REST, {
        method: 'POST', headers: sbHeaders({ Prefer: 'return=minimal' }), body: JSON.stringify(payload)
      })
        .then(function (r) {
          if (r.ok) pullRemote(pushedIds, done);
          else done(false);          // errore server: tieni gli ordini in sospeso, riprova dopo
        })
        .catch(function () { done(false); });   // offline: idem
    } else {
      pullRemote([], done);
    }
  }

  function sbDelete(id, cb) {
    if (!sbEnabled()) { if (cb) cb(false); return; }
    window.IGAuth.fetch(SB_REST + '?id=eq.' + encodeURIComponent(id), {
      method: 'DELETE', headers: sbHeaders({ Prefer: 'return=minimal' })
    })
      .then(function (r) { if (cb) cb(r.ok); })
      .catch(function () { if (cb) cb(false); });
  }

  function sbClear(cb) {
    if (!sbEnabled()) { if (cb) cb(false); return; }
    window.IGAuth.fetch(SB_REST + '?id=not.is.null', {
      method: 'DELETE', headers: sbHeaders({ Prefer: 'return=minimal' })
    })
      .then(function (r) { if (cb) cb(r.ok); })
      .catch(function () { if (cb) cb(false); });
  }

  function parseOrderBody(text) {
    var lines = text.split('\n');
    var order = {
      id: Date.now() + '-' + Math.random().toString(36).slice(2, 8),
      savedAt: new Date().toISOString(),
      date: '',
      customer: { nome: '', cognome: '', cellulare: '', email: '', sede: '' },
      items: [],
      singles: [],
      bundle: null,
      notes: '',
      total: 0
    };
    var noteLines = [];

    var section = '';
    var currentItem = null;
    var bundleItems = null;

    function pushItem() {
      if (currentItem) order.items.push(currentItem);
      currentItem = null;
    }

    for (var i = 0; i < lines.length; i++) {
      var line = lines[i];
      var trimmed = line.trim();

      if (line.indexOf('Data: ') === 0) {
        order.date = line.slice(6).trim();
        continue;
      }
      if (trimmed === 'DATI CLIENTE') { section = 'customer'; continue; }
      if (trimmed === 'PRODOTTI ORDINATI') { section = 'items'; continue; }
      if (trimmed.indexOf('BUNDLE ACCESSORI') === 0) {
        pushItem();
        section = 'bundle';
        order.bundle = { label: trimmed, items: [], saving: '' };
        continue;
      }
      if (trimmed === 'PRODOTTI SINGOLI SCONTATI') { pushItem(); section = 'singles'; continue; }
      if (trimmed === 'NOTE ORDINE') { pushItem(); section = 'notes'; continue; }
      if (trimmed.indexOf('TOTALE:') === 0) {
        pushItem();
        var m = trimmed.match(/€\s*([\d.,]+)/);
        if (m) order.total = parseFloat(m[1].replace(',', '.')) || 0;
        section = '';
        continue;
      }

      if (section === 'customer') {
        if (line.indexOf('Nome e Cognome: ') === 0) {
          var full = line.slice(16).trim().split(' ');
          order.customer.nome = full.shift() || '';
          order.customer.cognome = full.join(' ');
        } else if (line.indexOf('Cellulare: ') === 0) {
          order.customer.cellulare = line.slice(11).trim();
        } else if (line.indexOf('Email cliente: ') === 0) {
          order.customer.email = line.slice(15).trim();
        } else if (line.indexOf('Sede: ') === 0) {
          order.customer.sede = line.slice(6).trim();
        }
      } else if (section === 'items') {
        var itemMatch = line.match(/^(\d+)\.\s+(.+?)\s{2}(\S+)(\s+\(NUOVO\))?\s{2}x(\d+)\s{2}→\s{2}€([\d.]+)\s*$/);
        if (itemMatch) {
          pushItem();
          currentItem = {
            model: itemMatch[2].trim(),
            storage: itemMatch[3],
            isNew: !!itemMatch[4],
            qty: parseInt(itemMatch[5], 10),
            lineTotal: parseFloat(itemMatch[6]),
            colors: ''
          };
        } else if (currentItem && line.indexOf('   Colori: ') === 0) {
          currentItem.colors = line.slice(11).trim();
        }
      } else if (section === 'bundle' && order.bundle) {
        if (line.indexOf('   Risparmio:') === 0) {
          order.bundle.saving = line.slice(3).trim();
        } else if (line.indexOf('   ') === 0 && trimmed) {
          order.bundle.items.push(trimmed);
        }
      } else if (section === 'singles') {
        var sm = trimmed.match(/^(?:\d+\.\s+)?(.+?)\s+x(\d+)\s+→\s+€([\d.,]+)$/);
        if (sm) {
          order.singles.push({
            name: sm[1].trim(),
            qty: parseInt(sm[2], 10),
            lineTotal: parseFloat(sm[3].replace(',', '.'))
          });
        } else {
          var sm2 = trimmed.match(/^(.+?)\s+→\s+€([\d.,]+)$/);
          if (sm2) {
            order.singles.push({
              name: sm2[1].trim(),
              qty: 1,
              lineTotal: parseFloat(sm2[2].replace(',', '.'))
            });
          }
        }
      } else if (section === 'notes') {
        if (line.indexOf('   ') === 0 && trimmed) noteLines.push(trimmed);
      }
    }
    pushItem();
    order.notes = noteLines.join('\n');
    return order;
  }

  var origEncode = window.encodeURIComponent;
  window.encodeURIComponent = function (input) {
    try {
      if (typeof input === 'string' && input.indexOf('NUOVO ORDINE') === 0 && input.indexOf('DATI CLIENTE') !== -1) {
        var order = parseOrderBody(input);
        var orders = loadOrders();
        orders.unshift(order);
        if (orders.length > 500) orders.length = 500;
        saveOrders(orders);        // cache locale immediata (feedback istantaneo / offline)
        syncNow();                 // invia al DB condiviso, poi ri-sincronizza
      }
    } catch (e) {}
    return origEncode.apply(this, arguments);
  };

  /* Grafica in stile Home BottegaTech: tappetino a griglia, carta, inchiostro, timbri */
  var STYLE = [
    '#oh-fab{position:fixed;right:16px;bottom:16px;z-index:99998;background:#1B2A36;color:#fff;border:none;border-radius:999px;padding:12px 16px;font:600 14px/1 "Archivo",-apple-system,system-ui,sans-serif;box-shadow:0 6px 20px rgba(27,42,54,.35);cursor:pointer;display:flex;align-items:center;gap:8px}',
    '#oh-fab .oh-badge{background:#FFC83D;color:#1B2A36;border-radius:999px;padding:2px 8px;font-size:12px;font-weight:800;min-width:16px;text-align:center}',
    '#oh-overlay{--mat:#E6ECEF;--mat-line:#D3DCE1;--ink:#1B2A36;--ink-2:#4E5D69;--paper:#fff;--blue:#1561D6;--tape:#FFC83D;--done:#1E8A57;--red:#C4291C;--f:"Archivo",-apple-system,BlinkMacSystemFont,"Segoe UI",system-ui,sans-serif;',
    '  position:fixed;inset:0;z-index:99999;display:none;align-items:flex-start;justify-content:center;padding:32px 16px;overflow:auto;background:rgba(27,42,54,.55);-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px);font-family:var(--f);font-variation-settings:"wdth" 100;color:var(--ink);-webkit-font-smoothing:antialiased}',
    '#oh-overlay.oh-open{display:flex}',
    '#oh-overlay *{box-sizing:border-box}',
    '#oh-modal{width:100%;max-width:860px;border-radius:20px;overflow:hidden;background-color:var(--mat);background-image:linear-gradient(var(--mat-line) 1px,transparent 1px),linear-gradient(90deg,var(--mat-line) 1px,transparent 1px);background-size:28px 28px;background-position:-1px -1px;box-shadow:0 30px 80px rgba(27,42,54,.35)}',
    /* intestazione */
    '.oh-head{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:18px 24px;align-items:start;padding:28px 28px 0}',
    '.oh-kicker{margin:0 0 6px;font-size:15px;font-weight:500;color:var(--ink-2)}',
    '.oh-head h2{margin:0;font-weight:800;font-stretch:125%;font-size:clamp(30px,5vw,48px);line-height:.95;letter-spacing:-.02em;text-transform:uppercase}',
    '.oh-head-actions{display:flex;gap:8px;align-items:center}',
    '.oh-btn{font:600 14px/1 var(--f);font-stretch:90%;border:2px solid var(--ink);background:var(--paper);color:var(--ink);border-radius:999px;padding:10px 15px;cursor:pointer;display:inline-flex;align-items:center;gap:7px;transition:background .15s,color .15s;white-space:nowrap}',
    '.oh-btn svg{width:16px;height:16px}',
    '.oh-btn:hover{background:var(--ink);color:#fff}',
    '.oh-btn:focus-visible,.oh-t-head:focus-visible,.oh-search:focus-visible{outline:none;box-shadow:0 0 0 4px rgba(21,97,214,.3)}',
    '.oh-btn.oh-danger{border-color:transparent;background:transparent;color:var(--red)}',
    '.oh-btn.oh-danger:hover{background:#FBE7E5;color:var(--red)}',
    '.oh-btn.oh-close{width:42px;height:42px;padding:0;justify-content:center;border:0;background:var(--paper);font-size:0}',
    '.oh-btn.oh-close::before{content:"";width:16px;height:16px;background:currentColor;-webkit-mask:url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 16 16%27%3E%3Cpath d=%27M3 3l10 10M13 3L3 13%27 stroke=%27black%27 stroke-width=%272.2%27 stroke-linecap=%27round%27/%3E%3C/svg%3E") center/contain no-repeat;mask:url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 16 16%27%3E%3Cpath d=%27M3 3l10 10M13 3L3 13%27 stroke=%27black%27 stroke-width=%272.2%27 stroke-linecap=%27round%27/%3E%3C/svg%3E") center/contain no-repeat}',
    /* numeri riassuntivi */
    '.oh-figs{grid-column:1/-1;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}',
    '.oh-fig{background:var(--paper);border-radius:14px;padding:14px 16px}',
    '.oh-fig b{display:block;font-weight:800;font-stretch:118%;font-size:30px;line-height:1;font-variant-numeric:tabular-nums;letter-spacing:-.01em}',
    '.oh-fig span{display:block;font-size:13px;color:var(--ink-2);margin-top:6px}',
    '.oh-tools{grid-column:1/-1}',
    '.oh-search{width:100%;font:500 16px var(--f);color:var(--ink);background:var(--paper);border:2px solid transparent;border-radius:12px;padding:12px 14px 12px 42px;outline:none;background-image:url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 24 24%27 fill=%27none%27 stroke=%27%234E5D69%27 stroke-width=%272%27 stroke-linecap=%27round%27%3E%3Ccircle cx=%2711%27 cy=%2711%27 r=%276.5%27/%3E%3Cpath d=%27m20 20-4.2-4.2%27/%3E%3C/svg%3E");background-repeat:no-repeat;background-position:14px center;background-size:18px}',
    '.oh-search:focus{border-color:var(--ink)}',
    '.oh-search::placeholder{color:#8896A1}',
    /* elenco */
    '.oh-body{padding:22px 28px 32px}',
    '.oh-day{display:flex;justify-content:space-between;align-items:baseline;gap:12px;margin:26px 0 12px;padding-bottom:8px;border-bottom:2px solid var(--ink)}',
    '.oh-day:first-child{margin-top:4px}',
    '.oh-day h3{margin:0;font-weight:800;font-stretch:118%;font-size:20px;letter-spacing:-.01em;text-transform:capitalize}',
    '.oh-day span{font-size:14px;font-weight:600;color:var(--ink-2);font-variant-numeric:tabular-nums;font-stretch:90%}',
    '.oh-list{display:grid;gap:14px}',
    '.oh-ticket{--tilt:0deg;position:relative;background:var(--paper);transform:rotate(var(--tilt));',
    '  -webkit-mask:radial-gradient(circle at 6px 0,transparent 4px,#000 4.5px) top left/12px 100% repeat-x;mask:radial-gradient(circle at 6px 0,transparent 4px,#000 4.5px) top left/12px 100% repeat-x;',
    '  filter:drop-shadow(0 1px 0 rgba(27,42,54,.10)) drop-shadow(0 6px 10px rgba(27,42,54,.08))}',
    '.oh-list .oh-ticket:nth-child(3n+1){--tilt:-.25deg}.oh-list .oh-ticket:nth-child(3n+2){--tilt:.2deg}',
    '.oh-list .oh-ticket.oh-expanded{--tilt:0deg}',
    '.oh-t-head{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:4px 16px;align-items:end;padding:20px 20px 18px;cursor:pointer;border-radius:4px}',
    '.oh-t-top{grid-column:1/-1;display:flex;justify-content:space-between;gap:10px;font-stretch:72%;font-weight:600;font-size:13px;color:var(--ink-2);font-variant-numeric:tabular-nums;border-bottom:1.5px dashed var(--mat-line);padding-bottom:10px;margin-bottom:8px}',
    '.oh-t-name{margin:0;font-weight:800;font-stretch:110%;font-size:21px;line-height:1.1;overflow-wrap:anywhere}',
    '.oh-t-items{margin:4px 0 0;font-size:14.5px;color:var(--ink-2);line-height:1.4}',
    '.oh-t-total{font-weight:800;font-stretch:115%;font-size:28px;line-height:1;font-variant-numeric:tabular-nums;white-space:nowrap;text-align:right}',
    '.oh-t-total small{display:block;font-size:12px;font-weight:600;font-stretch:80%;color:var(--ink-2);margin-top:6px;letter-spacing:.02em}',
    '.oh-chev{display:inline-block;width:8px;height:8px;border-right:2px solid currentColor;border-bottom:2px solid currentColor;transform:translateY(-3px) rotate(45deg);margin-left:6px;transition:transform .2s}',
    '.oh-expanded .oh-chev{transform:translateY(1px) rotate(-135deg)}',
    '.oh-stamp{display:inline-block;margin-left:8px;transform:rotate(-6deg);font:800 11px/1 var(--f);font-stretch:70%;letter-spacing:.06em;text-transform:uppercase;padding:4px 6px;border:2px solid currentColor;border-radius:4px;color:var(--done);vertical-align:3px}',
    /* dettaglio: scontrino */
    '.oh-card-detail{display:none;padding:0 20px 20px;font-size:14.5px;line-height:1.5}',
    '.oh-expanded .oh-card-detail{display:block;animation:ohOpen .25s ease both}',
    '@keyframes ohOpen{from{opacity:0;transform:translateY(-6px)}to{opacity:1;transform:none}}',
    '.oh-sec{border-top:1.5px dashed var(--mat-line);padding-top:12px;margin-top:12px}',
    '.oh-sec-title{font-size:12px;font-weight:700;font-stretch:80%;text-transform:uppercase;letter-spacing:.08em;color:var(--ink-2);margin-bottom:6px}',
    '.oh-item-row{display:flex;align-items:baseline;gap:8px;padding:3px 0}',
    '.oh-item-row .oh-i-name{min-width:0}',
    '.oh-item-row .oh-dots{flex:1;border-bottom:2px dotted #C9D3D9;transform:translateY(-4px);min-width:16px}',
    '.oh-item-row .oh-i-price{font-weight:700;font-variant-numeric:tabular-nums;white-space:nowrap}',
    '.oh-tag-new{display:inline-block;background:var(--tape);color:var(--ink);font:700 11px/1 var(--f);font-stretch:80%;padding:3px 6px;border-radius:3px;margin-left:6px;vertical-align:2px}',
    '.oh-item-colors{font-size:13px;color:var(--ink-2)}',
    '.oh-sum{display:flex;justify-content:space-between;align-items:baseline;border-top:2px solid var(--ink);margin-top:12px;padding-top:10px;font-weight:800;font-stretch:110%;font-size:18px;font-variant-numeric:tabular-nums}',
    '.oh-who{display:flex;flex-wrap:wrap;gap:8px;margin-top:4px}',
    '.oh-who strong{width:100%;font-size:16px}',
    '.oh-link{display:inline-flex;align-items:center;gap:6px;color:var(--ink);background:var(--mat);text-decoration:none;font-weight:600;font-size:14px;border-radius:999px;padding:7px 12px;word-break:break-all}',
    '.oh-link:hover{background:var(--ink);color:#fff}',
    '.oh-link svg{width:14px;height:14px;flex-shrink:0}',
    '.oh-notes{white-space:pre-wrap;background:#FFF6D6;border-left:4px solid var(--tape);padding:8px 12px;border-radius:0 6px 6px 0}',
    '.oh-card-actions{display:flex;justify-content:flex-end;gap:8px;margin-top:14px}',
    '.oh-empty{background:var(--paper);border-radius:14px;padding:26px 22px;color:var(--ink-2);font-size:15px;line-height:1.45}',
    '.oh-empty b{display:block;color:var(--ink);font-size:17px;margin-bottom:4px}',
    /* stampa: i talloncini escono uno dopo l\'altro */
    '@keyframes ohPrint{from{transform:translateY(-22px) rotate(0);opacity:0;clip-path:inset(0 0 100% 0)}to{transform:rotate(var(--tilt));opacity:1;clip-path:inset(0 0 0 0)}}',
    '.oh-ticket.oh-in{animation:ohPrint .5s cubic-bezier(.2,.8,.2,1) both}',
    '@media (max-width:640px){',
    '  #oh-overlay{padding:0;align-items:stretch}',
    '  #oh-modal{border-radius:0;min-height:100%;max-width:none}',
    '  .oh-head{padding:calc(18px + env(safe-area-inset-top,0px)) 16px 0;gap:14px}',
    '  .oh-head-actions .oh-btn:not(.oh-close){padding:9px 12px;font-size:13px}',
    '  .oh-head-actions{grid-column:1/-1;grid-row:1;justify-content:flex-end}',
    '  .oh-head-actions .oh-close{order:9}',
    '  .oh-figs{gap:8px}.oh-fig{padding:11px 12px}.oh-fig b{font-size:22px}.oh-fig span{font-size:12px}',
    '  .oh-body{padding:16px 16px calc(32px + env(safe-area-inset-bottom,0px))}',
    '  .oh-t-head{padding:18px 16px 16px}.oh-card-detail{padding:0 16px 18px}',
    '  .oh-t-name{font-size:19px}.oh-t-total{font-size:23px}',
    '  #oh-fab{right:12px;bottom:84px}',
    '}',
    '@media (prefers-reduced-motion:reduce){.oh-ticket.oh-in,.oh-expanded .oh-card-detail{animation:none}.oh-chev{transition:none}}'
  ].join('\n');

  function injectStyle() {
    var s = document.createElement('style');
    s.id = 'oh-style';
    s.textContent = STYLE;
    document.head.appendChild(s);
    if (!document.querySelector('link[href*="family=Archivo"]')) {
      var f = document.createElement('link');
      f.rel = 'stylesheet';
      f.href = 'https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,400..800&display=swap';
      document.head.appendChild(f);
    }
  }

  function escapeHtml(s) {
    if (s == null) return '';
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function migliaia(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
  function euro(n) { var v = (Number(n) || 0).toFixed(2).split('.'); return '€' + migliaia(v[0]) + ',' + v[1]; }
  function euroTondo(n) { return '€' + migliaia(Math.round(Number(n) || 0)); }
  // data dell'ordine: dal database (savedAt) o dal testo "gg/mm/aaaa, hh:mm"
  function orderTime(o) {
    if (o.savedAt) { var d = new Date(o.savedAt); if (!isNaN(d)) return d; }
    var m = /(\d{1,2})\/(\d{1,2})\/(\d{4})(?:[, ]+(\d{1,2}):(\d{2}))?/.exec(o.date || '');
    if (m) return new Date(+m[3], +m[2] - 1, +m[1], +(m[4] || 12), +(m[5] || 0));
    return null;
  }
  function giorno(d) {
    if (!d) return 'Senza data';
    var oggi = new Date(); oggi.setHours(0, 0, 0, 0);
    var x = new Date(d); x.setHours(0, 0, 0, 0);
    var g = Math.round((oggi - x) / 86400000);
    if (g === 0) return 'Oggi';
    if (g === 1) return 'Ieri';
    return d.toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' }) + (d.getFullYear() !== oggi.getFullYear() ? ' ' + d.getFullYear() : '');
  }
  function ora(d) { return d ? d.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' }) : ''; }
  var IC_TEL = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5.5 2.5 3.5 2a1.5 1.5 0 0 0-1.5 1.6A11 11 0 0 0 12.4 14a1.5 1.5 0 0 0 1.6-1.5l-.5-2-2.6-.9-1.3 1.3a7 7 0 0 1-4.5-4.5L6.4 5z"/></svg>';
  var IC_MAIL = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="3.5" width="12" height="9" rx="1.5"/><path d="m2.5 4.5 5.5 4 5.5-4"/></svg>';
  var IC_XLS = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M8 2.5v7.5M4.5 6.5 8 10l3.5-3.5M3 13.5h10"/></svg>';

  function row(name, price) {
    return '<div class="oh-item-row"><span class="oh-i-name">' + name + '</span><span class="oh-dots"></span><span class="oh-i-price">' + euro(price) + '</span></div>';
  }

  function renderOrderDetail(o) {
    var itemsHtml = (o.items || []).map(function (it) {
      var qty = it.qty || 1;
      var newTag = it.isNew ? '<span class="oh-tag-new">NUOVO</span>' : '';
      var colors = it.colors ? '<div class="oh-item-colors">Colori: ' + escapeHtml(it.colors) + '</div>' : '';
      return row(escapeHtml((it.model || '') + ' ' + (it.storage || '')) + ' &times;' + qty + newTag, it.lineTotal) + colors;
    }).join('');

    var singlesHtml = '';
    if (o.singles && o.singles.length) {
      singlesHtml = '<div class="oh-sec"><div class="oh-sec-title">Accessori scontati</div>'
        + o.singles.map(function (it) { return row(escapeHtml(it.name || '') + ' &times;' + (it.qty || 1), it.lineTotal); }).join('') + '</div>';
    }
    var bundleHtml = '';
    if (o.bundle) {
      bundleHtml = '<div class="oh-sec"><div class="oh-sec-title">Bundle accessori</div>'
        + '<div>' + escapeHtml((o.bundle.items || []).join(' · ')) + '</div>'
        + (o.bundle.saving ? '<div class="oh-item-colors">' + escapeHtml(o.bundle.saving) + '</div>' : '') + '</div>';
    }
    var notesHtml = o.notes ? '<div class="oh-sec"><div class="oh-sec-title">Note</div><div class="oh-notes">' + escapeHtml(o.notes) + '</div></div>' : '';

    var c = o.customer || {};
    var phoneLink = c.cellulare ? '<a class="oh-link" href="tel:' + escapeHtml(c.cellulare.replace(/\s+/g, '')) + '">' + IC_TEL + escapeHtml(c.cellulare) + '</a>' : '';
    var mailLink = c.email ? '<a class="oh-link" href="mailto:' + escapeHtml(c.email) + '">' + IC_MAIL + escapeHtml(c.email) + '</a>' : '';

    return '<div class="oh-card-detail">'
      + '<div class="oh-sec"><div class="oh-sec-title">Prodotti</div>' + itemsHtml + '</div>'
      + singlesHtml + bundleHtml
      + '<div class="oh-sum"><span>Totale</span><span>' + euro(o.total) + '</span></div>'
      + notesHtml
      + '<div class="oh-sec"><div class="oh-sec-title">Cliente' + (c.sede ? ' · ' + escapeHtml(c.sede) : '') + '</div>'
      + '<div class="oh-who"><strong>' + escapeHtml(((c.nome || '') + ' ' + (c.cognome || '')).trim() || 'Cliente') + '</strong>' + phoneLink + mailLink + '</div></div>'
      + '<div class="oh-card-actions"><button class="oh-btn oh-danger" data-act="delete" data-id="' + escapeHtml(o.id) + '">Elimina ordine</button></div>'
      + '</div>';
  }

  function visibleOrders() {
    var all = loadOrders();
    var A = window.IGAuth;
    if (!A || A.isAdmin() || !A.sede()) return all;
    var sede = A.sede();
    return all.filter(function (o) { return ((o.customer || {}).sede || '') === sede; });
  }

  var query = '';
  function matches(o) {
    if (!query) return true;
    var c = o.customer || {};
    var hay = [c.nome, c.cognome, c.cellulare, c.email, c.sede, o.notes].concat((o.items || []).map(function (it) { return (it.model || '') + ' ' + (it.storage || ''); })).join(' ').toLowerCase();
    return query.toLowerCase().split(/\s+/).every(function (w) { return hay.indexOf(w) !== -1; });
  }

  function renderOrders(animate) {
    var body = document.getElementById('oh-body');
    var all = visibleOrders();
    var A = window.IGAuth, admin = !!(A && A.isAdmin());
    var clr = document.querySelector('#oh-overlay [data-act="clear"]');
    if (clr) clr.style.display = admin ? '' : 'none';
    var badge = document.getElementById('oh-badge');
    if (badge) badge.textContent = all.length;
    if (!body) return;

    // intestazione: per chi e lo storico e i numeri del mese
    var kick = document.getElementById('oh-kicker');
    if (kick) kick.textContent = admin ? 'Tutte le sedi' : (A && A.sede() ? 'Sede di ' + A.sede() : 'Ordini inviati');
    var now = new Date(), mese = all.filter(function (o) { var d = orderTime(o); return d && d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear(); });
    var totMese = mese.reduce(function (a, o) { return a + (Number(o.total) || 0); }, 0);
    var nomeMese = now.toLocaleDateString('it-IT', { month: 'long' });
    var figs = document.getElementById('oh-figs');
    if (figs) figs.innerHTML = '<div class="oh-fig"><b>' + mese.length + '</b><span>ordini a ' + nomeMese + '</span></div>'
      + '<div class="oh-fig"><b>' + euroTondo(totMese) + '</b><span>venduto a ' + nomeMese + '</span></div>'
      + '<div class="oh-fig"><b>' + all.length + '</b><span>ordini in archivio</span></div>';

    if (all.length === 0) {
      body.innerHTML = '<div class="oh-empty"><b>Nessun ordine salvato</b>Gli ordini compaiono qui in automatico quando invii un acquisto dal listino.</div>';
      return;
    }
    var orders = all.filter(matches);
    if (!orders.length) {
      body.innerHTML = '<div class="oh-empty"><b>Nessun ordine trovato</b>Nessun ordine corrisponde a “' + escapeHtml(query) + '”. Prova con il cognome o il modello.</div>';
      return;
    }

    // raggruppati per giorno, dal piu recente
    var groups = [], byKey = {};
    orders.forEach(function (o) {
      var d = orderTime(o), k = d ? d.toDateString() : 'x';
      if (!byKey[k]) { byKey[k] = { label: giorno(d), list: [], tot: 0 }; groups.push(byKey[k]); }
      byKey[k].list.push(o); byKey[k].tot += Number(o.total) || 0;
    });

    body.innerHTML = groups.map(function (g) {
      return '<div class="oh-day"><h3>' + escapeHtml(g.label) + '</h3><span>' + g.list.length + (g.list.length === 1 ? ' ordine' : ' ordini') + ' · ' + euro(g.tot) + '</span></div>'
        + '<div class="oh-list">' + g.list.map(function (o) {
          var c = o.customer || {};
          var name = ((c.nome || '') + ' ' + (c.cognome || '')).trim() || 'Cliente';
          var items = o.items || [];
          var itemsCount = items.reduce(function (acc, it) { return acc + (it.qty || 1); }, 0)
            + (o.singles || []).reduce(function (acc, it) { return acc + (it.qty || 1); }, 0);
          var linea = items.map(function (it) { return (it.model || '') + (it.storage ? ' ' + it.storage : '') + ((it.qty || 1) > 1 ? ' ×' + it.qty : ''); }).join(', ') || 'Ordine';
          var extra = (o.singles && o.singles.length ? ' + accessori' : '') + (o.bundle ? ' + bundle' : '');
          var nuovo = items.some(function (it) { return it.isNew; });
          return '<div class="oh-ticket oh-card" data-id="' + escapeHtml(o.id) + '">'
            + '<div class="oh-t-head oh-card-head" data-act="toggle" role="button" tabindex="0" aria-expanded="false">'
            + '<div class="oh-t-top"><span>' + escapeHtml(ora(orderTime(o)) || o.date || '') + (admin && c.sede ? ' · ' + escapeHtml(c.sede) : '') + '</span><span>' + itemsCount + (itemsCount === 1 ? ' articolo' : ' articoli') + '</span></div>'
            + '<div><p class="oh-t-name">' + escapeHtml(name) + (nuovo ? '<span class="oh-stamp">Nuovo</span>' : '') + '</p>'
            + '<p class="oh-t-items">' + escapeHtml(linea + extra) + '</p></div>'
            + '<div class="oh-t-total">' + euro(o.total) + '<small>Dettagli<span class="oh-chev"></span></small></div>'
            + '</div>'
            + renderOrderDetail(o)
            + '</div>';
        }).join('') + '</div>';
    }).join('');

    if (animate) {
      Array.prototype.forEach.call(body.querySelectorAll('.oh-ticket'), function (el, i) {
        if (i < 8) { el.style.animationDelay = (i * 70) + 'ms'; el.classList.add('oh-in'); el.addEventListener('animationend', function () { el.classList.remove('oh-in'); el.style.animationDelay = ''; }, { once: true }); }
      });
    }
  }

  function toggleCard(card) {
    var o = card.classList.toggle('oh-expanded');
    var h = card.querySelector('.oh-t-head');
    if (h) h.setAttribute('aria-expanded', o);
    var sm = card.querySelector('.oh-t-total small');
    if (sm) sm.firstChild.nodeValue = o ? 'Chiudi' : 'Dettagli';
  }

  function open() {
    var ov = document.getElementById('oh-overlay');
    if (ov) { renderOrders(true); ov.classList.add('oh-open'); document.documentElement.style.overflow = 'hidden'; syncNow(); var q = document.getElementById('oh-search'); if (q && window.matchMedia('(hover:hover)').matches) setTimeout(function () { q.focus(); }, 50); }
  }
  function close() {
    var ov = document.getElementById('oh-overlay');
    if (ov) ov.classList.remove('oh-open'); document.documentElement.style.overflow = '';
  }

  /* ---------- export Excel (.xlsx nativo, senza dipendenze) ---------- */

  var CRC_TABLE = (function () {
    var t = [];
    for (var n = 0; n < 256; n++) {
      var c = n;
      for (var k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
      t[n] = c >>> 0;
    }
    return t;
  })();

  function crc32(bytes) {
    var c = 0xFFFFFFFF;
    for (var i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  }

  function strBytes(s) { return new TextEncoder().encode(s); }

  // ZIP "stored" (nessuna compressione) dagli entry {name, bytes:Uint8Array}.
  function zipStore(entries) {
    function u16(v) { return [v & 0xFF, (v >>> 8) & 0xFF]; }
    function u32(v) { return [v & 0xFF, (v >>> 8) & 0xFF, (v >>> 16) & 0xFF, (v >>> 24) & 0xFF]; }

    var parts = [];
    var central = [];
    var offset = 0;

    entries.forEach(function (e) {
      var nameBytes = strBytes(e.name);
      var crc = crc32(e.bytes);
      var size = e.bytes.length;

      var local = [].concat(
        u32(0x04034b50), u16(20), u16(0), u16(0), u16(0), u16(0),
        u32(crc), u32(size), u32(size), u16(nameBytes.length), u16(0)
      );
      parts.push(new Uint8Array(local), nameBytes, e.bytes);

      var cen = [].concat(
        u32(0x02014b50), u16(20), u16(20), u16(0), u16(0), u16(0), u16(0),
        u32(crc), u32(size), u32(size), u16(nameBytes.length),
        u16(0), u16(0), u16(0), u16(0), u32(0), u32(offset)
      );
      central.push(new Uint8Array(cen), nameBytes);

      offset += local.length + nameBytes.length + size;
    });

    var centralStart = offset;
    var centralSize = central.reduce(function (n, a) { return n + a.length; }, 0);
    var eocd = new Uint8Array([].concat(
      u32(0x06054b50), u16(0), u16(0),
      u16(entries.length), u16(entries.length),
      u32(centralSize), u32(centralStart), u16(0)
    ));

    var all = parts.concat(central).concat([eocd]);
    var total = all.reduce(function (n, a) { return n + a.length; }, 0);
    var out = new Uint8Array(total);
    var pos = 0;
    all.forEach(function (a) { out.set(a, pos); pos += a.length; });
    return out;
  }

  function colLetter(n) {
    var s = '';
    n += 1;
    while (n > 0) { var m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); }
    return s;
  }

  function xmlEsc(s) {
    return String(s == null ? '' : s)
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function buildXlsx(orders) {
    var headers = ['Data', 'Nome', 'Cognome', 'Cellulare', 'Email', 'Sede',
      'Dispositivi', 'Accessori singoli', 'Bundle', 'Note', 'Totale (€)'];
    var rows = [headers.map(function (h) { return { t: 's', v: h }; })];

    orders.forEach(function (o) {
      var c = o.customer || {};
      var dispositivi = (o.items || []).map(function (it) {
        return (it.model || '') + ' ' + (it.storage || '') + (it.isNew ? ' NUOVO' : '') +
          ' x' + (it.qty || 1) + (it.colors ? ' (' + it.colors + ')' : '');
      }).join('; ');
      var singoli = (o.singles || []).map(function (s) {
        return (s.name || '') + ' x' + (s.qty || 1);
      }).join('; ');
      var bundle = o.bundle ? ('Sì — ' + (o.bundle.items || []).join(' · ')) : '';
      var note = (o.notes || '').replace(/\s*\n\s*/g, ' / ');
      rows.push([
        { t: 's', v: o.date || '' },
        { t: 's', v: c.nome || '' },
        { t: 's', v: c.cognome || '' },
        { t: 's', v: c.cellulare || '' },
        { t: 's', v: c.email || '' },
        { t: 's', v: c.sede || '' },
        { t: 's', v: dispositivi },
        { t: 's', v: singoli },
        { t: 's', v: bundle },
        { t: 's', v: note },
        { t: 'n', v: (o.total != null ? o.total : 0) }
      ]);
    });

    var sheetRows = rows.map(function (cells, r) {
      var cellXml = cells.map(function (cell, ci) {
        var ref = colLetter(ci) + (r + 1);
        if (cell.t === 'n') {
          return '<c r="' + ref + '"><v>' + (Number(cell.v) || 0) + '</v></c>';
        }
        return '<c r="' + ref + '" t="inlineStr"><is><t xml:space="preserve">' + xmlEsc(cell.v) + '</t></is></c>';
      }).join('');
      return '<row r="' + (r + 1) + '">' + cellXml + '</row>';
    }).join('');

    var sheet = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
      '<cols><col min="7" max="10" width="28"/></cols>' +
      '<sheetData>' + sheetRows + '</sheetData></worksheet>';

    var contentTypes = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
      '<Default Extension="xml" ContentType="application/xml"/>' +
      '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
      '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>' +
      '</Types>';

    var rootRels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>' +
      '</Relationships>';

    var workbook = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" ' +
      'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
      '<sheets><sheet name="Ordini" sheetId="1" r:id="rId1"/></sheets></workbook>';

    var wbRels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>' +
      '</Relationships>';

    return zipStore([
      { name: '[Content_Types].xml', bytes: strBytes(contentTypes) },
      { name: '_rels/.rels', bytes: strBytes(rootRels) },
      { name: 'xl/workbook.xml', bytes: strBytes(workbook) },
      { name: 'xl/_rels/workbook.xml.rels', bytes: strBytes(wbRels) },
      { name: 'xl/worksheets/sheet1.xml', bytes: strBytes(sheet) }
    ]);
  }

  function exportExcel() {
    var orders = visibleOrders();
    var bytes = buildXlsx(orders);
    var blob = new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = 'ordini-' + new Date().toISOString().slice(0, 10) + '.xlsx';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  function build() {
    if (document.getElementById('oh-fab')) return;
    injectStyle();

    var fab = document.createElement('button');
    fab.id = 'oh-fab';
    fab.type = 'button';
    fab.innerHTML = '<span>Storico ordini</span><span class="oh-badge" id="oh-badge">0</span>';
    fab.addEventListener('click', open);
    document.body.appendChild(fab);

    var overlay = document.createElement('div');
    overlay.id = 'oh-overlay';
    overlay.innerHTML = ''
      + '<div id="oh-modal" role="dialog" aria-modal="true" aria-labelledby="oh-title">'
      + '<div class="oh-head">'
      + '<div><p class="oh-kicker" id="oh-kicker">Ordini inviati</p><h2 id="oh-title">Storico ordini</h2></div>'
      + '<div class="oh-head-actions">'
      + '<button class="oh-btn" data-act="export">' + IC_XLS + 'Esporta Excel</button>'
      + '<button class="oh-btn oh-danger" data-act="clear">Svuota</button>'
      + '<button class="oh-btn oh-close" data-act="close" aria-label="Chiudi">Chiudi</button>'
      + '</div>'
      + '<div class="oh-figs" id="oh-figs"></div>'
      + '<div class="oh-tools"><input class="oh-search" id="oh-search" type="search" placeholder="Cerca cliente, telefono o modello" autocomplete="off" aria-label="Cerca negli ordini"></div>'
      + '</div>'
      + '<div class="oh-body" id="oh-body"></div>'
      + '</div>';
    overlay.addEventListener('input', function (e) {
      if (e.target.id === 'oh-search') { query = e.target.value.trim(); renderOrders(false); }
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && overlay.classList.contains('oh-open')) close();
    });
    overlay.addEventListener('keydown', function (e) {
      if ((e.key === 'Enter' || e.key === ' ') && e.target.classList && e.target.classList.contains('oh-t-head')) { e.preventDefault(); toggleCard(e.target.closest('.oh-card')); }
    });
    overlay.addEventListener('click', function (e) {
      if (e.target === overlay) return close();
      var act = e.target.getAttribute && e.target.getAttribute('data-act');
      if (!act) {
        var p = e.target.closest && e.target.closest('[data-act]');
        if (p) act = p.getAttribute('data-act');
      }
      if (act === 'close') return close();
      if (act === 'clear') {
        if (!(window.IGAuth && window.IGAuth.isAdmin())) return;
        if (confirm('Eliminare tutti gli ordini salvati (anche sul cloud)?')) {
          saveOrders([]);
          renderOrders();
          sbClear(function () { syncNow(); });
        }
        return;
      }
      if (act === 'export') return exportExcel();
      if (act === 'delete') {
        var id = (e.target.closest('[data-id]') || {}).getAttribute && e.target.closest('[data-id]').getAttribute('data-id');
        if (id && confirm('Eliminare questo ordine?')) {
          saveOrders(loadOrders().filter(function (o) { return o.id !== id; }));
          renderOrders();
          if (isUuid(id)) sbDelete(id, function () { syncNow(); });
        }
        return;
      }
      if (act === 'toggle') {
        var card = e.target.closest('.oh-card');
        if (card) toggleCard(card);
      }
    });
    document.body.appendChild(overlay);

    renderOrders();
    syncNow();   // migra eventuali ordini locali e carica quelli gia sul cloud

    // accesso / uscita / cambio sede
    window.addEventListener('igauth:login', function () { syncNow(); });
    window.addEventListener('igauth:sede', function () { renderOrders(); });
    window.addEventListener('igauth:logout', function () {
      // tieni solo gli ordini non ancora inviati al DB; gli altri si riscaricano al prossimo accesso
      saveOrders(loadOrders().filter(function (o) { return !isUuid(o.id); }));
      renderOrders();
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', build);
  } else {
    build();
  }
})();
