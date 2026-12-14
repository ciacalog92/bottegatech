/* Accesso con utente e password oppure con Google (Supabase Auth) per tutta l'app.
   Il ruolo ('negozio' | 'admin') sta in app_metadata.role e si assegna dal pannello;
   senza ruolo l'account resta in attesa di autorizzazione.
   - Un account unico per i negozi: al primo accesso il dispositivo sceglie la sua sede.
   - Un account amministratore: vede tutte le sedi e il pannello di controllo.
   Espone window.IGAuth. */
(function () {
  'use strict';

  var SB_URL = 'https://isklwlijkkhvqnigwqdo.supabase.co';
  var SB_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imlza2x3bGlqa2todnFuaWd3cWRvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTcyMDM0MjEsImV4cCI6MjExMjc3OTQyMX0.Yphumhl4eqrZ3_P7IuN2aSu3fPAMzZ9JnnmkstOsguQ';
  var DOMINIO = 'bottegatech.it';          // "negozi" -> negozi@bottegatech.it
  var KEY_SESSION = 'bt_auth_v1';
  var KEY_SEDE = 'bt_sede_v1';

  // Sedi del negozio: aggiungi qui i nomi se ne apri altre, es. ['Centro', 'Stazione']
  var SEDI = ['Negozio'];

  var opts = window.IGAuthOptions || {};   // { requireAdmin: true } nel pannello

  /* ---------- sessione ---------- */
  function getSession() { try { return JSON.parse(localStorage.getItem(KEY_SESSION)); } catch (e) { return null; } }
  function setSession(s) { try { if (s) localStorage.setItem(KEY_SESSION, JSON.stringify(s)); else localStorage.removeItem(KEY_SESSION); } catch (e) {} }
  function getSede() { try { return localStorage.getItem(KEY_SEDE) || ''; } catch (e) { return ''; } }
  function setSede(s) { try { localStorage.setItem(KEY_SEDE, s); } catch (e) {} }

  function email() { var s = getSession(); return s && s.user ? (s.user.email || '').toLowerCase() : ''; }
  function role() { var s = getSession(); return s && s.user ? (s.user.role || '') : ''; }
  function isAdmin() { return role() === 'admin'; }
  function authorized() { var r = role(); return r === 'admin' || r === 'negozio'; }
  function isLogged() { var s = getSession(); return !!(s && s.access_token); }
  function ready() { return isLogged() && authorized() && (isAdmin() || !!getSede()); }

  function userInfo(u) {
    u = u || {};
    var md = u.app_metadata || {};
    return { email: u.email, role: md.role || '', provider: md.provider || '' };
  }
  function storeSession(data) {
    setSession({
      access_token: data.access_token,
      refresh_token: data.refresh_token,
      expires_at: Math.floor(Date.now() / 1000) + (Number(data.expires_in) || 3600),
      user: userInfo(data.user)
    });
  }
  /* ruolo sempre aggiornato (es. appena autorizzato dall'amministratore) */
  function refreshUser() {
    var s = getSession();
    if (!s) return Promise.resolve(false);
    return window.fetch(SB_URL + '/auth/v1/user', { headers: { apikey: SB_KEY, Authorization: 'Bearer ' + s.access_token } })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (u) {
        var cur = getSession();
        if (u && cur) { cur.user = userInfo(u); setSession(cur); }
        return true;
      })
      .catch(function () { return false; });
  }

  /* ritorno dal login Google: i token arrivano nell'indirizzo (#access_token=...) */
  var oauthError = '';
  (function readOAuthReturn() {
    var h = (location.hash || '').replace(/^#/, ''), q = (location.search || '').replace(/^\?/, '');
    if (h.indexOf('access_token=') < 0 && h.indexOf('error') < 0 && q.indexOf('error') < 0) return;
    var p = {};
    (h + '&' + q).split('&').forEach(function (kv) { var i = kv.indexOf('='); if (i > 0) p[decodeURIComponent(kv.slice(0, i))] = decodeURIComponent(kv.slice(i + 1).replace(/\+/g, ' ')); });
    if (p.access_token) {
      setSession({ access_token: p.access_token, refresh_token: p.refresh_token, expires_at: Math.floor(Date.now() / 1000) + (Number(p.expires_in) || 3600), user: { email: '', role: '' } });
    } else if (p.error || p.error_description) {
      var d = (p.error_description || p.error || '').toLowerCase();
      oauthError = /signup|not allowed|disabled/.test(d) ? 'Questo account Google non è abilitato. Chiedi all\'amministratore.' : 'Accesso con Google non riuscito. Riprova.';
    }
    try { history.replaceState(null, '', location.pathname); } catch (e) {}
  })();

  /* il pulsante Google compare solo se il provider e attivo nel progetto Supabase */
  var googleOn = false;
  function checkGoogle() {
    return window.fetch(SB_URL + '/auth/v1/settings', { headers: { apikey: SB_KEY } })
      .then(function (r) { return r.ok ? r.json() : {}; })
      .then(function (j) { googleOn = !!(j && j.external && j.external.google); var g = document.getElementById('ig-g'); if (g) g.hidden = !googleOn; })
      .catch(function () {});
  }

  function googleLogin() {
    var back = location.origin + location.pathname;
    location.href = SB_URL + '/auth/v1/authorize?provider=google&redirect_to=' + encodeURIComponent(back);
  }

  function authCall(grant, body) {
    return window.fetch(SB_URL + '/auth/v1/token?grant_type=' + grant, {
      method: 'POST',
      headers: { apikey: SB_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (!r.ok) { var e = new Error(j.error_description || j.msg || j.error || ('http ' + r.status)); e.status = r.status; throw e; }
        return j;
      });
    });
  }

  var refreshing = null;
  function refresh() {
    var s = getSession();
    if (!s || !s.refresh_token) return Promise.reject(new Error('no session'));
    if (!refreshing) {
      refreshing = authCall('refresh_token', { refresh_token: s.refresh_token })
        .then(function (d) { storeSession(d); refreshing = null; return true; })
        .catch(function (e) {
          refreshing = null;
          if (e.status === 400 || e.status === 401) { setSession(null); showLogin('La sessione è scaduta: accedi di nuovo.'); }
          throw e;
        });
    }
    return refreshing;
  }

  function ensureFresh() {
    var s = getSession();
    if (!s) return Promise.reject(new Error('no session'));
    if (s.expires_at - 60 > Date.now() / 1000) return Promise.resolve(true);
    return refresh();
  }

  /* fetch verso il database con il token dell'utente */
  function dbFetch(url, init) {
    init = init || {};
    function go() {
      var s = getSession();
      var h = {};
      var src = init.headers || {};
      for (var k in src) h[k] = src[k];
      h.apikey = SB_KEY;
      h.Authorization = 'Bearer ' + (s ? s.access_token : SB_KEY);
      var o = {};
      for (var j in init) o[j] = init[j];
      o.headers = h;
      return window.fetch(url, o);
    }
    if (!isLogged()) return Promise.reject(new Error('not logged'));
    return ensureFresh().then(go).then(function (r) {
      if (r.status !== 401) return r;
      return refresh().then(go);
    });
  }

  /* ---------- interfaccia di accesso ---------- */
  var root, mode = 'login';

  function injectStyle() {
    if (document.getElementById('ig-auth-style')) return;
    var css = ''
      + '#ig-auth{position:fixed;inset:0;z-index:2147483000;background:#f5f5f7;display:none;align-items:center;justify-content:center;padding:24px 16px;overflow-y:auto;font-family:-apple-system,BlinkMacSystemFont,"SF Pro Text","Inter",system-ui,sans-serif;color:#1d1d1f;-webkit-font-smoothing:antialiased}'
      + '#ig-auth.open{display:flex}'
      + '.ig-box{width:100%;max-width:380px;background:#fff;border-radius:28px;padding:32px 28px 28px;box-shadow:0 10px 40px rgba(0,0,0,.08)}'
      + '.ig-logo{width:56px;height:56px;border-radius:14px;display:block;margin:0 auto 16px}'
      + '.ig-box h1{font-size:26px;font-weight:600;letter-spacing:-.02em;text-align:center;margin:0 0 6px}'
      + '.ig-box p.ig-sub{font-size:14px;color:#6e6e73;text-align:center;margin:0 0 22px;line-height:1.4}'
      + '.ig-f{display:flex;flex-direction:column;gap:5px;margin-bottom:12px}'
      + '.ig-f label{font-size:12px;color:#6e6e73}'
      + '.ig-f input{width:100%;box-sizing:border-box;border:1px solid #d2d2d7;border-radius:12px;padding:13px 14px;font:inherit;font-size:16px;outline:none;background:#fff;color:#1d1d1f}'
      + '.ig-f input:focus{border-color:#0071e3;box-shadow:0 0 0 3px rgba(0,113,227,.18)}'
      + '.ig-btn{width:100%;border:0;border-radius:980px;padding:14px;font:inherit;font-size:16px;font-weight:500;background:#0071e3;color:#fff;cursor:pointer;margin-top:6px}'
      + '.ig-btn:disabled{opacity:.6;cursor:default}'
      + '.ig-or{display:flex;align-items:center;gap:10px;color:#86868b;font-size:12px;margin:16px 0 12px}.ig-or:before,.ig-or:after{content:"";flex:1;height:1px;background:#e5e5ea}'
      + '.ig-google{width:100%;display:flex;align-items:center;justify-content:center;gap:10px;border:1px solid #d2d2d7;border-radius:980px;padding:12px;background:#fff;color:#1d1d1f;font:inherit;font-size:15px;font-weight:500;cursor:pointer}'
      + '.ig-google:hover{background:#f5f5f7}#ig-g[hidden]{display:none}'
      + '.ig-mail{display:block;text-align:center;font-weight:600;margin:-8px 0 18px;word-break:break-all}'
      + '.ig-err{min-height:18px;font-size:13px;color:#e30000;text-align:center;margin-top:12px}'
      + '.ig-sedi{display:grid;grid-template-columns:1fr 1fr;gap:8px}'
      + '.ig-sede{border:1px solid #d2d2d7;background:#fff;border-radius:12px;padding:12px 8px;font:inherit;font-size:14px;cursor:pointer;color:#1d1d1f}'
      + '.ig-sede:hover{border-color:#0071e3;color:#0071e3}'
      + '.ig-link{display:block;margin:16px auto 0;border:0;background:none;color:#0071e3;font:inherit;font-size:14px;cursor:pointer}'
      + '#ig-bar{max-width:1280px;margin:0 auto;padding:18px 24px 28px;font:13px -apple-system,BlinkMacSystemFont,"Inter",system-ui,sans-serif;color:#86868b;display:flex;gap:6px 16px;flex-wrap:wrap;justify-content:center;align-items:center}'
      + '#ig-bar b{color:#1d1d1f;font-weight:600}'
      + '#ig-bar button,#ig-bar a{border:0;background:none;color:#0071e3;font:inherit;cursor:pointer;padding:0;text-decoration:none}';
    var st = document.createElement('style');
    st.id = 'ig-auth-style';
    st.textContent = css;
    document.head.appendChild(st);
  }

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  function logoSrc() {
    var base = (document.querySelector('link[rel="apple-touch-icon"]') || {}).href;
    return base || '';
  }

  function render(msg) {
    var logo = logoSrc() ? '<img class="ig-logo" src="' + esc(logoSrc()) + '" alt="">' : '';
    if (mode === 'sede') {
      root.innerHTML = '<div class="ig-box">' + logo
        + '<h1>Quale sede?</h1><p class="ig-sub">Scegli il negozio di questo dispositivo. Vedrai gli impegni e gli ordini di questa sede.</p>'
        + '<div class="ig-sedi">' + SEDI.map(function (s) { return '<button type="button" class="ig-sede" data-sede="' + esc(s) + '">' + esc(s) + '</button>'; }).join('') + '</div>'
        + '<button type="button" class="ig-link" data-act="logout">Esci</button></div>';
      return;
    }
    if (mode === 'pending') {
      root.innerHTML = '<div class="ig-box">' + logo
        + '<h1>In attesa di autorizzazione</h1><p class="ig-sub">Sei entrato con</p><span class="ig-mail">' + esc(email() || 'questo account') + '</span>'
        + '<p class="ig-sub">L\'amministratore deve autorizzare questo account dal pannello di controllo, nella sezione Utenti.</p>'
        + '<button type="button" class="ig-btn" data-act="retry">Ho ricevuto l\'autorizzazione</button>'
        + '<button type="button" class="ig-link" data-act="logout">Esci e usa un altro account</button>'
        + '<div class="ig-err" id="ig-err">' + esc(msg || '') + '</div></div>';
      return;
    }
    if (mode === 'need-admin') {
      root.innerHTML = '<div class="ig-box">' + logo
        + '<h1>Serve l\'accesso amministratore</h1><p class="ig-sub">Sei entrato con l\'account dei negozi. Il pannello di controllo è riservato all\'amministratore.</p>'
        + '<button type="button" class="ig-btn" data-act="logout">Accedi come amministratore</button>'
        + '<a class="ig-link" style="text-align:center;text-decoration:none" href="../">Torna al listino</a></div>';
      return;
    }
    root.innerHTML = '<form class="ig-box" id="ig-form" autocomplete="on">' + logo
      + '<h1>' + (opts.requireAdmin ? 'Pannello di controllo' : (opts.appName || 'Accedi')) + '</h1>'
      + '<p class="ig-sub">' + (opts.requireAdmin ? 'Accesso riservato all\'amministratore.' : (opts.appName ? 'Il gestionale dei negozi. Accedi con utente e password oppure con Google.' : 'Entra con utente e password del negozio oppure con Google.')) + '</p>'
      + '<div class="ig-f"><label for="ig-user">Utente</label><input id="ig-user" name="username" autocomplete="username" autocapitalize="none" spellcheck="false" required></div>'
      + '<div class="ig-f"><label for="ig-pass">Password</label><input id="ig-pass" name="password" type="password" autocomplete="current-password" required></div>'
      + '<button class="ig-btn" type="submit" id="ig-go">Accedi</button>'
      + '<div id="ig-g"' + (googleOn ? '' : ' hidden') + '><div class="ig-or">oppure</div>'
      + '<button type="button" class="ig-google" data-act="google"><svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>Continua con Google</button></div>'
      + '<div class="ig-err" id="ig-err">' + esc(msg || '') + '</div></form>';
  }

  function showLogin(msg) { mode = 'login'; build(); render(msg); root.classList.add('open'); var u = document.getElementById('ig-user'); if (u) setTimeout(function () { u.focus(); }, 50); }
  function showSede() { mode = 'sede'; build(); render(); root.classList.add('open'); }
  function hide() { if (root) root.classList.remove('open'); }

  function showPending(msg) { mode = 'pending'; build(); render(msg); root.classList.add('open'); }
  function afterLogin(first) {
    if (!authorized()) { showPending(); return; }
    if (opts.requireAdmin && !isAdmin()) { mode = 'need-admin'; build(); render(); root.classList.add('open'); return; }
    if (!isAdmin() && !getSede()) { showSede(); return; }
    hide();
    renderBar();
    if (first) window.dispatchEvent(new CustomEvent('igauth:login', { detail: { email: email(), sede: getSede(), admin: isAdmin() } }));
  }

  function onSubmit(e) {
    e.preventDefault();
    var u = document.getElementById('ig-user').value.trim().toLowerCase();
    var p = document.getElementById('ig-pass').value;
    var err = document.getElementById('ig-err');
    var btn = document.getElementById('ig-go');
    if (!u || !p) { err.textContent = 'Inserisci utente e password.'; return; }
    var mail = u.indexOf('@') >= 0 ? u : u + '@' + DOMINIO;
    btn.disabled = true; btn.textContent = 'Accesso…'; err.textContent = '';
    authCall('password', { email: mail, password: p })
      .then(function (d) { storeSession(d); return refreshUser(); })
      .then(function () { afterLogin(true); })
      .catch(function (ex) {
        btn.disabled = false; btn.textContent = 'Accedi';
        err.textContent = (ex.status === 400 || ex.status === 401) ? 'Utente o password non corretti.' : 'Accesso non riuscito: controlla la connessione e riprova.';
      });
  }

  function logout() {
    var s = getSession();
    if (s && s.access_token) {
      window.fetch(SB_URL + '/auth/v1/logout', { method: 'POST', headers: { apikey: SB_KEY, Authorization: 'Bearer ' + s.access_token } }).catch(function () {});
    }
    setSession(null);
    window.dispatchEvent(new CustomEvent('igauth:logout'));
    renderBar();
    showLogin();
  }

  function build() {
    if (root) return;
    injectStyle();
    root = document.createElement('div');
    root.id = 'ig-auth';
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    document.body.appendChild(root);
    root.addEventListener('submit', onSubmit);
    root.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b) return;
      var act = b.getAttribute('data-act');
      if (act === 'logout') { logout(); return; }
      if (act === 'google') { googleLogin(); return; }
      if (act === 'retry') {
        b.disabled = true;
        ensureFresh().then(refreshUser).then(function () {
          if (authorized()) afterLogin(true); else showPending('Non ancora autorizzato. Riprova tra poco.');
        }).catch(function () { showPending('Controlla la connessione e riprova.'); });
        return;
      }
      var sd = b.getAttribute('data-sede');
      if (sd) {
        var had = !!getSede();
        setSede(sd);
        hide();
        renderBar();
        window.dispatchEvent(new CustomEvent(had ? 'igauth:sede' : 'igauth:login', { detail: { email: email(), sede: sd, admin: isAdmin() } }));
      }
    });
  }

  /* riga in fondo alla pagina: chi è collegato, cambio sede, esci */
  function renderBar() {
    if (opts.noBar) return;
    var bar = document.getElementById('ig-bar');
    if (!isLogged()) { if (bar) bar.remove(); return; }
    if (!bar) { bar = document.createElement('div'); bar.id = 'ig-bar'; document.body.appendChild(bar); }
    bar.innerHTML = isAdmin()
      ? '<span>Collegato come <b>amministratore</b></span><a href="./controllo/">Pannello di controllo</a><button type="button" data-ig="logout">Esci</button>'
      : '<span>Sede <b>' + esc(getSede()) + '</b></span><button type="button" data-ig="sede">Cambia sede</button><button type="button" data-ig="logout">Esci</button>';
    bar.onclick = function (e) {
      var a = e.target.getAttribute('data-ig');
      if (a === 'logout') logout();
      if (a === 'sede') showSede();
    };
  }

  window.IGAuth = {
    url: SB_URL,
    fetch: dbFetch,
    isLogged: isLogged,
    isAdmin: isAdmin,
    authorized: authorized,
    role: role,
    ready: ready,
    email: email,
    sede: getSede,
    sedi: SEDI.slice(),
    chooseSede: function () { showSede(); },
    logout: logout
  };

  function init() {
    build();
    checkGoogle();
    if (!isLogged()) { showLogin(oauthError); return; }
    var wasReady = ready();
    ensureFresh().then(refreshUser).then(function () { afterLogin(!wasReady); })
      .catch(function () { if (!isLogged()) return; afterLogin(!wasReady); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
