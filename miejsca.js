/* Miejsca – „Zapisz miejsce” z każdego ekranu (pinezka u góry), położenie z GPS i kilometry po drogach dla Notes (25.12.2026, Ogony p. 154).
 * Punkty: D.geo (arkusz Geo): myjnie po nazwie, „Dom”, własne „Miejsce: nazwa”. Zapis api=punkt; bez zasięgu czeka w telefonie (LS „punktyKol”).
 * Odległości: api=odleglosci (Mapy Google w bocie), wynik na stałe w LS „kmDroga”. Bot: ZzOdleglosci.gs.
 * GPS działa tylko w chwili naciśnięcia – nic nie śledzi w tle.
 */
(function () {
  const MOJE = 'Miejsce: ', jl = (k, d) => { try { const x = JSON.parse(LS.get(k) || 'null'); return x == null ? d : x; } catch (e) { return d; } };
  const jest = () => LS.get('demo') === '1' || !!(typeof D !== 'undefined' && D && Array.isArray(D.funkcje) && D.funkcje.indexOf('odleglosci') >= 0);
  const wsz = () => ((D && D.myjnie) || []).concat((D && D.inne) || []);
  const numer = t => (String(t || '').match(/\d{3,4}/) || [])[0] || '';
  const G = { ll: null, wyb: '', kolT: 0 };
  window.miejscaJest = jest;

  // metry między punktami [lat, lng]
  window.miejscaM = (a, b) => { const r = Math.PI / 180, x = (b[1] - a[1]) * r * Math.cos((a[0] + b[0]) / 2 * r), y = (b[0] - a[0]) * r; return Math.round(Math.sqrt(x * x + y * y) * 6371000); };
  const odl = m => m < 1000 ? Math.round(m / 10) * 10 + ' m' : (m / 1000).toFixed(1).replace('.', ',') + ' km';
  window.miejscaOdl = odl;

  /* ---------- punkty ---------- */
  function mapa() {   // {nazwa z Geo: [lat, lng]}; niewysłane zmiany z telefonu mają pierwszeństwo
    const m = {}; ((D && D.geo) || []).forEach(g => { m[g.n] = [g.lat, g.lng]; });
    jl('punktyKol', []).forEach(x => { const n = (x.wlasne ? MOJE : '') + x.n; if (x.usun) delete m[n]; else m[n] = [x.lat, x.lng]; });
    return m;
  }
  window.miejscaMoje = () => { const m = mapa(); return Object.keys(m).filter(n => n.indexOf(MOJE) === 0).map(n => ({ n: n.slice(MOJE.length), ll: m[n] })).sort((a, b) => a.n.localeCompare(b.n, 'pl')); };
  // myjnia → punkt; ta sama stacja bywa w Geo pod kilkoma nazwami (Orlen SP 4046, Orlen 4046)
  function punktMyjni(w, m) { m = m || mapa(); if (m[w.nazwa]) return m[w.nazwa]; const nr = numer(w.klucz); const k = nr && Object.keys(m).find(n => n.indexOf(MOJE) && numer(n) === nr); return k ? m[k] : null; }
  // klucz miejsca: ten sam dla dnia z Notes i dla starej pracy z tabeli
  const kluczM = w => numer(w.klucz) ? 'm' + +numer(w.klucz) : 'm:' + pl(w.nazwa);
  window.miejscaDom = () => ({ key: 'dom', n: 'Dom', ll: mapa().Dom || null });
  window.miejscaZnajdz = function (o) {   // {stacja, miejsce, gdzie} → {key, n, ll, w} albo null
    const nr = numer(o.stacja), m = mapa(), t = pl(o.miejsce || o.gdzie || '').trim();
    const w = wsz().find(x => nr ? +numer(x.klucz) === +nr : t && pl(x.nazwa) === t) || (!nr && t ? wsz().find(x => sama(t, x)) : null);
    if (w) return { key: kluczM(w), n: w.nazwa, ll: punktMyjni(w, m), w: w };
    const wl = !nr && t && miejscaMoje().find(x => pl(x.n) === t);
    return wl ? { key: 'w:' + pl(wl.n), n: wl.n, ll: wl.ll, wlasne: 1 } : null;
  };
  window.miejscaBlisko = function (ll, zas) {
    const m = mapa(), byl = {}, l = [];
    wsz().forEach(w => { const p = punktMyjni(w, m), k = kluczM(w); if (p && !byl[k]) { byl[k] = 1; l.push({ w: w, n: w.nazwa, m: miejscaM(ll, p) }); } });
    miejscaMoje().forEach(x => l.push({ wlasne: 1, n: x.n, m: miejscaM(ll, x.ll) }));
    return l.filter(x => x.m <= zas).sort((a, b) => a.m - b.m);
  };

  /* ---------- GPS: najlepszy odczyt z kilku sekund ---------- */
  window.miejscaGps = (dl) => new Promise((ok, nie) => {
    if (!navigator.geolocation) return nie(new Error('Ten telefon nie podaje położenia'));
    let naj = null, id = 0, t = 0;
    const koniec = e => { navigator.geolocation.clearWatch(id); clearTimeout(t); if (naj) ok(naj); else nie(new Error(e && e.code === 1 ? 'Brak zgody na położenie – włącz ją dla tej strony w Chrome' : 'GPS nie odpowiada – wyjdź na zewnątrz i spróbuj ponownie')); };
    t = setTimeout(koniec, dl || 12000);
    id = navigator.geolocation.watchPosition(p => { const c = p.coords; if (!naj || c.accuracy < naj.acc) naj = { ll: [+c.latitude.toFixed(6), +c.longitude.toFixed(6)], acc: Math.round(c.accuracy) }; if (naj.acc <= 20) koniec(); },
      e => { if (e.code === 1 || !naj) koniec(e); }, { enableHighAccuracy: true, maximumAge: 0, timeout: dl || 12000 });
  });

  /* ---------- zapis (także bez zasięgu) ---------- */
  function wyslij() {
    if (G.kolT || !jest()) return; const x = jl('punktyKol', [])[0]; if (!x) return;
    G.kolT = 1; const par = { n: x.n }; if (x.wlasne) par.wlasne = '1'; if (x.usun) par.usun = '1'; else { par.lat = String(x.lat); par.lng = String(x.lng); }
    const zdejmij = () => LS.set('punktyKol', JSON.stringify(jl('punktyKol', []).filter(y => y.id !== x.id)));
    const wpisz = () => { if (!D) return; const n = (x.wlasne ? MOJE : '') + x.n; D.geo = (D.geo || []).filter(g => g.n !== n); if (!x.usun) D.geo.push({ n: n, lat: x.lat, lng: x.lng }); };
    api('punkt', par).then(() => { wpisz(); zdejmij(); G.kolT = 0; wyslij(); })
      .catch(e => { G.kolT = 0; if (/Brak (internetu|połączenia)|Serwer odpowiada/.test(e.message)) return; zdejmij(); toast('Miejsce „' + x.n + '” nie zapisane: ' + e.message); wyslij(); });
  }
  function dopisz(o) { const l = jl('punktyKol', []).filter(y => !(y.n === o.n && !y.wlasne === !o.wlasne)); l.push(Object.assign({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 5) }, o)); LS.set('punktyKol', JSON.stringify(l)); wyslij(); if (window.notesKm) notesKm(); }
  window.miejscaPunkt = (n, ll, wlasne) => dopisz({ n: n, lat: ll[0], lng: ll[1], wlasne: wlasne ? 1 : 0 });
  window.addEventListener('online', wyslij);
  const stary = window.cdScal;
  window.cdScal = function (d) { if (stary) stary(d); setTimeout(() => { const b = document.getElementById('pinez'); if (b) b.hidden = !jest(); wyslij(); }, 0); };

  /* ---------- okno „Zapisz miejsce” ---------- */
  window.miejscaOtworz = function () {
    if (!jest()) return wkrotce('Zapisz miejsce');
    G.ll = null; G.acc = 0; G.pyt = '';
    const a = document.getElementById('ark');
    a.innerHTML = '<div class="tlo" onclick="arkZamknij()"></div><div class="ar mj"><h4>' + I('pin', 1) + ' Zapisz miejsce</h4><div class="mute" id="mjS"></div>' +
      '<input id="mjQ" autocomplete="off" placeholder="Nazwa albo numer myjni" oninput="mjRys()"><div id="mjW"></div><div id="mjM"></div>' +
      '<div class="ab" style="margin-top:12px"><button class="btn2" onclick="arkZamknij()">Zamknij</button></div></div>';
    a.classList.add('on'); mjGps(); mjRys(); moje();
  };
  const stan = h => { const e = document.getElementById('mjS'); if (e) e.innerHTML = h; };
  window.mjGps = function () {
    stan('Szukam położenia…');
    miejscaGps().then(p => { G.ll = p.ll; G.acc = p.acc; stan('Mam położenie, dokładność ok. ' + p.acc + ' m' + (p.acc > 60 ? ' · <a onclick="mjGps()">jeszcze raz</a>' : '')); mjRys(); })
      .catch(e => stan(esc(e.message) + ' · <a onclick="mjGps()">jeszcze raz</a>'));
  };
  let L = [];
  window.mjRys = function () {
    const e = document.getElementById('mjW'), q = (document.getElementById('mjQ') || {}).value || ''; if (!e) return;
    const t = pl(q).trim(), m = mapa(), d = w => { const p = punktMyjni(w, m); return p && G.ll ? miejscaM(G.ll, p) : null; }, byl = {};
    L = t ? wsz().filter(w => t.split(/\s+/).every(s => pl(w.nazwa + ' ' + w.klucz + ' ' + w.miasto + ' ' + w.adres).indexOf(s) >= 0)).filter(w => !byl[kluczM(w)] && (byl[kluczM(w)] = 1)).slice(0, 5).map(w => ({ w: w, m: d(w) }))
      : G.ll ? miejscaBlisko(G.ll, 3000).filter(x => x.w).slice(0, 3) : [];
    const wl = q.trim() && !L.some(x => pl(x.w.nazwa) === t) ? '<button class="mj-b" onclick="mjWlasne(document.getElementById(\'mjQ\').value)"' + (G.ll ? '' : ' disabled') + '>' + I('plus', 1) + '<span><b>' + esc(q.trim()) + '</b><small>zapisz jako własne miejsce</small></span></button>' : '';
    e.innerHTML = (L.length ? '<div class="mj-t">' + (t ? 'Przypisz do myjni' : 'Jesteś blisko – przypisz do myjni') + '</div>' + L.map((x, i) => '<button class="mj-b" onclick="mjMyjnia(' + i + ')"' + (G.ll ? '' : ' disabled') + '>' + I('pin', 1) + '<span><b>' + esc(skrot(x.w.nazwa)) + '</b><small>' +
      esc([x.w.miasto, x.w.adres].filter(Boolean).join(', ')) + (x.m != null ? ' · na mapie ' + odl(x.m) + ' stąd' : ' · jeszcze bez położenia') + '</small>' + (G.pyt === x.w.nazwa ? '<em>To daleko. Naciśnij jeszcze raz, żeby przenieść.</em>' : '') + '</span></button>').join('') : '') + wl +
      (t ? '' : '<div class="mj-t">Szybko</div><div class="mj-f">' + ['Dom', 'Garaż', 'Magazyn', 'Sklep'].map(n => '<button class="pill"' + (G.ll ? '' : ' disabled') + ' onclick="mjWlasne(\'' + n + '\')">' + n + '</button>').join('') + '</div>');
  };
  function gotowe(t) { arkZamknij(); toast(t + (navigator.onLine === false ? ' Wyślę, gdy wróci zasięg.' : '')); if (TAB === 'notes' && window.notesRys) notesRys(); }
  window.mjMyjnia = function (i) {
    const x = L[i]; if (!x || !G.ll) return;
    if (x.m != null && x.m > 1000 && G.pyt !== x.w.nazwa) { G.pyt = x.w.nazwa; return mjRys(); }
    miejscaPunkt(x.w.nazwa, G.ll); gotowe('Położenie ' + skrot(x.w.nazwa) + ' zapisane.');
  };
  window.mjWlasne = function (n) {
    n = String(n || '').trim().replace(/\s+/g, ' ').slice(0, 60); if (!n || !G.ll) return;
    if (pl(n) === 'dom') { miejscaPunkt('Dom', G.ll); return gotowe('Dom zapisany.'); }
    const b = miejscaMoje().find(x => pl(x.n) === pl(n));
    miejscaPunkt(b ? b.n : n, G.ll, 1); gotowe('„' + (b ? b.n : n) + '” ' + (b ? 'ma nowe położenie.' : 'zapisane.'));
  };
  function moje() {
    const e = document.getElementById('mjM'), l = miejscaMoje(); if (!e) return;
    e.innerHTML = l.length ? '<div class="mj-t">Moje miejsca</div>' + l.map((x, i) => '<div class="row"><div class="g">' + esc(x.n) + '</div><a class="btn2" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=' + x.ll.join(',') + '">Mapa</a><button class="ib" aria-label="Usuń" onclick="mjUsun(' + i + ')">' + I('trash') + '</button></div>').join('') : '';
  }
  window.mjUsun = function (i) { const x = miejscaMoje()[i]; if (!x) return; dopisz({ n: x.n, usun: 1, wlasne: 1 }); moje(); toastAkcja('Usunięte: ' + x.n, 'Cofnij', () => { miejscaPunkt(x.n, x.ll, 1); moje(); }); };

  /* ---------- kilometry po drogach ---------- */
  const kk = p => p === 'dom' ? 'dom' : p[0].toFixed(4) + ',' + p[1].toFixed(4), para = (a, b) => [kk(a), kk(b)].sort().join('>');
  const czeka = {}, bylo = {}; let T = 0;
  // liczba km albo null; brakujące dociąga w tle i woła notesKm()
  window.miejscaKm = function (A, B) {
    const a = A.ll || (A.key === 'dom' ? 'dom' : null), b = B.ll || (B.key === 'dom' ? 'dom' : null); if (!a || !b || !jest()) return null;
    const k = para(a, b), c = jl('kmDroga', {}); if (typeof c[k] === 'number') return c[k];
    if (!(bylo[k] > Date.now() - 600000)) { czeka[k] = [a, b]; clearTimeout(T); T = setTimeout(dociagnij, 500); }
    return null;
  };
  function dociagnij() {
    const l = Object.keys(czeka).slice(0, 12); if (!l.length) return;
    const p = l.map(k => czeka[k]); l.forEach(k => { delete czeka[k]; bylo[k] = Date.now(); });
    api('odleglosci', { pary: JSON.stringify(p) }).then(j => {
      const w = j.wynik || {}, c = jl('kmDroga', {}); const dm = w.dom && [w.dom.lat, w.dom.lng], q = x => x === 'dom' && dm ? dm : x;
      (w.km || []).forEach((x, i) => { if (typeof x === 'number') { c[l[i]] = x; c[para(q(p[i][0]), q(p[i][1]))] = x; } });
      const ks = Object.keys(c); if (ks.length > 600) ks.slice(0, 200).forEach(k => delete c[k]);
      LS.set('kmDroga', JSON.stringify(c));
      if (w.dom && D && !(D.geo || []).some(g => g.n === 'Dom')) { D.geo = (D.geo || []).concat({ n: 'Dom', lat: w.dom.lat, lng: w.dom.lng }); }
      if (window.notesKm) notesKm();
    }).catch(() => { l.forEach(k => { bylo[k] = Date.now() - 570000; }); });
  }

  const css = document.createElement('style');
  css.textContent = '#ark .ar.mj{max-height:calc(100dvh - 40px);overflow-y:auto} .mj a{color:var(--acc);font-weight:600} .mj #mjQ{margin:12px 0 4px} .mj-t{font-size:13px;color:var(--mute);margin:12px 2px 6px}' +
    '.mj-b{display:flex;align-items:center;gap:10px;width:100%;border:0;background:var(--fill);color:var(--ink);border-radius:14px;padding:11px 12px;margin-bottom:6px;font:inherit;text-align:left;min-height:52px} .mj-b svg{color:var(--acc);flex:none} .mj-b span{flex:1;min-width:0} .mj-b small{display:block;color:var(--mute);font-size:13px} .mj-b em{display:block;font-style:normal;color:var(--red);font-size:13px;font-weight:600}' +
    '.mj-b:disabled,.mj-f .pill:disabled{opacity:.45} .mj-f{display:flex;flex-wrap:wrap;gap:6px} .mj-f .pill{border:0;font-size:14px;padding:9px 12px;font-family:inherit} #pinez[hidden]{display:none}';
  document.head.appendChild(css);
})();
