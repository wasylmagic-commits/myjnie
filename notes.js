/* Dziennik (dawniej Notes) – strona dnia zamiast papierowego notesu + „Moje przejazdy” (25.12.2026, Ogony p. 150).
 * MODULY.notes: wyjazd z domu → miejsca (praca / niepłatny zajazd) → powrót. Szkic zapisuje się w telefonie po każdej zmianie (LS „notesDni”),
 *   „Zapisz dzień” → api=notatnikDzien (ZzNotatnikReczny.gs): prace idą do premii jak ze zdjęcia, zajazdy tylko do arkusza „Przejazdy”.
 *   Zapisany dzień można otworzyć i poprawić – serwer zmienia te same wiersze.
 * MODULY.przejazdy: podsumowanie za dowolny okres. Dni bez strony w aplikacji (stare, ze zdjęć) składane z D.prace – bez zajazdów i godziny powrotu.
 * Licznik rano = ostatni licznik z poprzedniego dnia. Godziny co 15 minut. Ładowany po notatnik.js.
 */
(function () {
  const TYP = { serwis: 'Serwis', przeglad: 'Przegląd', montaz: 'Montaż', inwent: 'Inwent.', inne: 'Inne' };
  const RODZ = ['Garaż', 'Sklep', 'Magazyn', 'Tankowanie', 'Inne'];
  const FL = [['AWK', 'AWK'], ['U', 'Uruchom.'], ['BN', 'Bez nadg.']];
  const S = { data: '', z: null, sug: -1, wysyla: false, mimo: '', srv: null, pob: 0, od: '', doo: '', okres: 'mies' };
  const js = (k, d) => { try { const x = JSON.parse(LS.get(k) || 'null'); return x && typeof x === 'object' ? x : d; } catch (e) { return d; } };
  const szkice = () => js('notesDni', {});
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const p2 = n => String(n).padStart(2, '0');
  const isoD = d => d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate());
  const plus = (iso, n) => { const d = new Date(iso + 'T12:00'); d.setDate(d.getDate() + n); return isoD(d); };
  const mn = t => { const m = String(t || '').match(/^(\d{1,2}):(\d{2})/); return m ? +m[1] * 60 + +m[2] : null; };
  const hm = m => m == null ? '' : p2(Math.floor(m / 60)) + ':' + p2(m % 60);
  const kw = t => { const m = mn(t); return m == null ? '' : hm(Math.min(1425, Math.round(m / 15) * 15)); };   // kwadranse, jak w notesie
  const teraz = () => { const d = new Date(); return kw(d.getHours() + ':' + p2(d.getMinutes())); };
  const kmN = v => { const s = String(v == null ? '' : v).replace(/\D/g, ''); return s ? +s : null; };
  const godz = m => Math.floor(m / 60) + ':' + p2(m % 60) + ' h';
  const nrOk = v => /(^|\/)\s*0*[1-9]\d*\s*$/.test(String(v || ''));
  const dzienTxt = iso => new Date(iso + 'T12:00').toLocaleDateString('pl-PL', { weekday: 'long', day: 'numeric', month: 'long' });

  // bot umie już zapisać dzień bez zdjęcia? (bez listy funkcji = stary bot → zostaje karta ze zdjęciem)
  window.notesJest = () => LS.get('demo') === '1' || !!(typeof D !== 'undefined' && D && Array.isArray(D.funkcje) && D.funkcje.indexOf('notatnikReczny') >= 0);

  /* ---------- dane dnia ---------- */
  const srv = () => S.srv || (S.srv = js('przejazdyCache', { dni: [], ost: null }));
  const pusty = z => !(z.kroki || []).length && !(z.dom && z.dom.czas) && !(z.powrot && (z.powrot.czas || z.powrot.km)) && !z.uw;
  function maxKm(z) {
    const l = [z.dom, z.powrot].concat(z.kroki || []).map(x => kmN(x && x.km)).filter(x => x != null);
    return z.powrot && kmN(z.powrot.km) != null ? kmN(z.powrot.km) : l.length ? Math.max.apply(null, l) : null;
  }
  // ostatni licznik sprzed danego dnia (szkice w telefonie + dni z serwera)
  function kmPrzed(iso) {
    const m = {}, sz = szkice();
    (srv().dni || []).forEach(z => { m[z.data] = z; });
    Object.keys(sz).forEach(k => { m[k] = sz[k]; });
    const k = Object.keys(m).filter(d => d < iso && maxKm(m[d]) != null && !(m[d].domAuto && pusty(m[d]))).sort().pop();
    const o = srv().ost;
    if (o && o.data < iso && (!k || o.data > k)) return o.km;
    return k ? maxKm(m[k]) : null;
  }
  const nowy = iso => { const k = kmPrzed(iso); return { data: iso, dom: { czas: '', km: k == null ? '' : String(k) }, domAuto: 1, kroki: [], powrot: { wyjazd: '', czas: '', km: '' }, uw: '' }; };
  function wczytaj(iso) {
    const sz = szkice()[iso], s = (srv().dni || []).find(z => z.data === iso);
    S.data = iso; S.sug = -1; S.mimo = '';
    S.z = sz && !sz.wys ? sz : s ? Object.assign(JSON.parse(JSON.stringify(s)), { wys: 1 }) : sz || nowy(iso);
    S.z.dom = S.z.dom || {}; S.z.powrot = S.z.powrot || {}; S.z.kroki = S.z.kroki || [];
  }
  function schowaj() {   // szkic do telefonu; pustych i starych wysłanych nie trzymam
    const m = szkice(), stare = plus(dzisIso(), -40);
    if (pusty(S.z)) delete m[S.data]; else m[S.data] = S.z;
    Object.keys(m).forEach(k => { if (m[k].wys && k < stare) delete m[k]; });
    LS.set('notesDni', JSON.stringify(m));
  }
  function zmiana() { S.z.wys = 0; delete S.z.rid; S.mimo = ''; schowaj(); stopka(); }

  // świeże dni z serwera w tle; otwarty dzień podmieniam tylko, gdy nikt w nim nic nie zmienił
  function pobierz(od, doo) {
    if (!notesJest()) return Promise.resolve();
    return api('przejazdy', { od: od, do: doo }).then(j => {
      const w = j.wynik || {}, m = {};
      (srv().dni || []).forEach(z => { if (z.data < od || z.data > doo) m[z.data] = z; });
      (w.dni || []).forEach(z => { m[z.data] = z; });
      S.srv = { dni: Object.keys(m).sort().slice(-400).map(k => m[k]), ost: w.ost || null };
      LS.set('przejazdyCache', JSON.stringify(S.srv));
    });
  }
  function swieze() {
    if (Date.now() - S.pob < 60000) return; S.pob = Date.now();
    pobierz(plus(dzisIso(), -45), plus(dzisIso(), 1)).then(() => {
      if (TAB !== 'notes' || !S.z) return;
      const przed = JSON.stringify(S.z);
      if (S.z.wys || pusty(S.z)) wczytaj(S.data);
      if (JSON.stringify(S.z) !== przed) renderTlo(false);
    }).catch(() => { S.pob = 0; });
  }

  window.notesOtworz = function (iso) { if (iso) { wczytaj(iso); } else if (!S.z || pusty(S.z) || S.z.wys) wczytaj(dzisIso()); go('notes'); };
  window.nsDzien = n => { wczytaj(plus(S.data, n)); rys(1); };
  window.nsData = v => { if (/^\d{4}-\d\d-\d\d$/.test(v)) { wczytaj(v); rys(1); } };
  function rys(gora) { const y = window.scrollY; ANIM = false; render(); window.scrollTo(0, gora ? 0 : y); }

  /* ---------- pola ---------- */
  const wez = p => p.split('.').reduce((o, k) => o == null ? o : o[k], S.z);
  function wstaw(p, v) { const k = p.split('.'), o = k.pop(); k.reduce((x, q) => x[q], S.z)[o] = v; }
  const pole = p => document.querySelector('[data-p="' + p + '"]');
  function wpisz(p, v) { wstaw(p, v); const e = pole(p); if (e) { e.value = v; e.closest('.ns-t') && e.closest('.ns-t').classList.toggle('ma', !!v); } }
  const fCzas = (p, l) => { const v = wez(p) || ''; return '<div><label>' + l + '</label><div class="ns-t' + (v ? ' ma' : '') + '"><input class="as-in" type="time" step="900" data-p="' + p + '" value="' + esc(v) + '" onchange="nsCzas(this)" onblur="nsCzas(this,1)">' +
    '<button onclick="nsTeraz(\'' + p + '\')">teraz</button></div></div>'; };
  const fKm = (p, l) => '<div><label>' + l + ' <em data-r="' + p + '">' + roznica(p) + '</em></label><div class="ns-t' + (wez(p) ? ' ma' : '') + '"><input class="as-in" inputmode="numeric" pattern="[0-9]*" autocomplete="off" data-p="' + p + '" value="' + esc(wez(p) || '') + '" oninput="nsKm(this)">' +
    (/^kroki/.test(p) ? '<button class="ns-e" data-e="' + p + '" onclick="nsPrzyjmij(\'' + p + '\')"' + (SZ[p] ? '' : ' hidden') + '>≈ ' + (SZ[p] || '') + '</button>' : '') + '</div></div>';
  const fTxt = (p, l, ph) => '<div><label>' + l + '</label><input class="as-in" autocomplete="off" data-p="' + p + '" placeholder="' + esc(ph || '') + '" value="' + esc(wez(p) || '') + '" oninput="nsTxt(this)"></div>';

  // „+13 km” przy liczniku; na czerwono, gdy mniej niż poprzednio
  const kolejne = () => ['dom.km'].concat(S.z.kroki.map((k, i) => 'kroki.' + i + '.km'), ['powrot.km']);
  function roznica(p) {
    const l = kolejne(), i = l.indexOf(p), v = kmN(wez(p)); if (i < 1 || v == null) return '';
    for (let j = i - 1; j >= 0; j--) { const w = kmN(wez(l[j])); if (w != null) return v < w ? '<i>mniej niż ' + w + '</i>' : p === 'powrot.km' && SZ[p] && Math.abs(SZ[p] - v) > 2 ? 'z trasy ≈ ' + SZ[p] : '+' + (v - w) + ' km'; }
    return '';
  }

  // podpowiedź licznika: ostatni prawdziwy odczyt + droga między miejscami. Własne przejazdy ważniejsze od mapy.
  // Liczba po „≈” to tylko propozycja: do dnia trafia dopiero po naciśnięciu, a wieczorny licznik zawsze wpisuje człowiek.
  let SZ = {}, HIST = null, HZ = null;
  const gdzieK = k => !window.miejscaZnajdz ? null : k.t === 'zajazd' ? (k.rodz ? miejscaZnajdz({ miejsce: k.rodz }) : null) : k.gdzie ? miejscaZnajdz(miejsceZ(k)) : null;
  function historia() {
    const zr = srv().dni; if (HIST && HZ === zr && HIST.d === D) return HIST.h;
    const h = {}, dod = (a, b, km) => { if (a && b && a !== b && km > 0 && km < 700) { const k = [a, b].sort().join('|'); (h[k] = h[k] || []).push(km); } }, app = {};
    (zr || []).forEach(z => { app[z.data] = 1; let pk = 'dom', pm = kmN((z.dom || {}).km);
      (z.kroki || []).concat([Object.assign({ t: 'dom' }, z.powrot)]).forEach(k => { const g = k.t === 'dom' ? { key: 'dom' } : gdzieK(k), km = k.kmS ? null : kmN(k.km); if (pk && pm != null && g && km != null) dod(pk, g.key, km - pm); pk = g ? g.key : null; pm = km; }); });
    const dz = {}; ((D && D.prace) || []).forEach(p => { if (p.st && p.km && !app[p.d]) (dz[p.d] = dz[p.d] || []).push(p); });   // stare dni: licznik jest przy wyjeździe do pracy
    Object.keys(dz).forEach(d => { const l = dz[d].sort((a, b) => a.st - b.st); let pk = 'dom';
      l.forEach((p, i) => { const g = p.firma ? miejscaZnajdz({ miejsce: p.firma }) : null, n = l[i + 1]; if (g && n) dod(pk, g.key, n.km - p.km); pk = g ? g.key : null; }); });
    HZ = zr; HIST = { d: D, h: h }; return h;
  }
  function noga(a, b) {
    if (a.key === b.key) return 0;
    const h = (historia()[[a.key, b.key].sort().join('|')] || []).slice().sort((x, y) => x - y), m = miejscaKm(a, b), s = h.length ? h[h.length >> 1] : null;
    if (s != null && (h.length > 1 || m == null || Math.abs(s - m) <= Math.max(3, m * 0.3))) return s;   // jeden przejazd dziwnie inny niż mapa = pewnie objazd
    return m;
  }
  function szacuj() {
    SZ = {}; if (!window.miejscaJest || !miejscaJest() || !S.z || typeof D === 'undefined' || !D) return;
    let baza = kmN(S.z.dom.km), pop = miejscaDom(), suma = 0, ok = true;
    S.z.kroki.map((k, i) => ['kroki.' + i + '.km', k.km, gdzieK(k)]).concat([['powrot.km', S.z.powrot.km, miejscaDom()]]).forEach(x => {
      const km = kmN(x[1]), g = x[2];
      if (g && pop && baza != null) { const n = noga(pop, g); if (n == null) ok = false; else suma += n; if (ok) SZ[x[0]] = Math.round(baza + suma); }
      if (km != null) { baza = km; suma = 0; ok = true; pop = g; } else if (g) pop = g;      // nieznane miejsce bez licznika pomijam: liczę dalej od poprzedniego
    });
  }
  function odswKm() {
    szacuj();
    document.querySelectorAll('[data-r]').forEach(e => { e.innerHTML = roznica(e.dataset.r) || (e.dataset.r === 'powrot.km' && SZ['powrot.km'] ? 'z trasy ≈ ' + SZ['powrot.km'] : ''); });
    document.querySelectorAll('[data-e]').forEach(e => { const v = SZ[e.dataset.e]; e.hidden = !v; e.textContent = v ? '≈ ' + v : ''; });
  }
  window.notesKm = () => { if (TAB === 'notes' && S.z) odswKm(); };
  window.notesRys = () => { if (TAB === 'notes') rys(); };
  window.nsPrzyjmij = p => { const v = SZ[p]; if (!v) return; wpisz(p, String(v)); S.z.kroki[+p.split('.')[1]].kmS = 1; zmiana(); odswKm(); };

  // skutki uboczne godzin: start pracy = przyjazd, wyjazd do domu = koniec ostatniego miejsca
  const koniecK = k => !k ? '' : k.t === 'praca' ? (k.zl.map(r => r.do).filter(Boolean).pop() || '') : (k.wyjazd || k.czas || '');
  function czas(p, v) {
    const st = wez(p) || ''; if (st === v) return false;
    const m = p.match(/^kroki\.(\d+)\.(czas|wyjazd|zl\.\d+\.do)$/), ost = S.z.kroki.length - 1, byl = m && +m[1] === ost ? koniecK(S.z.kroki[ost]) : null;
    wpisz(p, v);
    if (m && m[2] === 'czas') { const k = S.z.kroki[+m[1]]; if (k.t === 'praca' && (!k.zl[0].od || k.zl[0].od === st)) wpisz('kroki.' + m[1] + '.zl.0.od', v); }
    if (byl !== null) { const n = koniecK(S.z.kroki[ost]); if (n && (!S.z.powrot.wyjazd || S.z.powrot.wyjazd === byl)) wpisz('powrot.wyjazd', n); }
    zmiana(); return true;
  }
  window.nsCzas = (e, zaokr) => { const v = zaokr ? kw(e.value) : e.value; if (zaokr && v !== e.value) e.value = v; czas(e.dataset.p, v); };
  window.nsTeraz = p => { czas(p, teraz()); if (S.data === dzisIso() && /^(dom|kroki\.\d+)\.czas$/.test(p) && window.miejscaJest && miejscaJest()) gdzieJestem(p); };
  // „teraz” na miejscu: podpowiedz najbliższą myjnię albo popraw położenie na mapie – zawsze za zgodą
  function gdzieJestem(p) {
    const data = S.data, k = p === 'dom.czas' ? null : S.z.kroki[+p.split('.')[1]];
    miejscaGps(8000).then(g => {
      if (TAB !== 'notes' || S.data !== data || g.acc > 100) return;
      const i = k ? S.z.kroki.indexOf(k) : -1; if (k && i < 0) return;
      const popraw = (n, ll, wl) => { const m = ll ? miejscaM(g.ll, ll) : null;
        if (m == null) toastAkcja('Zapamiętać, że tu jest ' + skrot(n) + '?', 'Tak', () => miejscaPunkt(n, g.ll, wl));
        else if (m > 200 && m < 3000) toastAkcja(skrot(n) + ' jest na mapie ' + miejscaOdl(m) + ' stąd. Przenieść tutaj?', 'Tak', () => miejscaPunkt(n, g.ll, wl)); };
      if (!k) { const d = miejscaDom(); return popraw('Dom', d.ll); }
      const z = gdzieK(k); if (z) return popraw(z.n, z.ll, z.wlasne);
      const bl = miejscaBlisko(g.ll, 1000);
      if (k.t === 'zajazd') { const x = bl.find(b => b.wlasne && b.m < 400); if (x && !k.rodz) toastAkcja('Jesteś przy: ' + x.n, 'Wybierz', () => { k.rodz = x.n; zmiana(); rys(); }); return; }
      if (k.gdzie) return;
      PODP = bl.slice(0, 3).map(b => b.w ? zM(b.w) : { gdzie: b.n, stacja: '', miejsce: b.n });
      const e = document.getElementById('nsS' + i); if (e && PODP.length) e.innerHTML = '<small>Jesteś przy:</small>' + sugPil(i);
    }).catch(() => {});
  }
  window.nsKm = e => { const v = e.value.replace(/\D/g, ''); if (v !== e.value) e.value = v; wstaw(e.dataset.p, v); if (e.dataset.p === 'dom.km') S.z.domAuto = 0; const m = e.dataset.p.match(/^kroki\.(\d+)/); if (m) delete S.z.kroki[+m[1]].kmS; e.closest('.ns-t').classList.toggle('ma', !!v); zmiana(); odswKm(); };
  window.nsTxt = e => { wstaw(e.dataset.p, e.value); zmiana(); };

  /* ---------- miejsce: podpowiedzi z Myjni i czekających zleceń ---------- */
  const numer = w => (String(w.klucz || '').match(/^\d{3,4}$/) || [])[0] || '';
  const zM = w => ({ gdzie: skrot(w.nazwa) + (w.miasto ? ' · ' + w.miasto : ''), stacja: numer(w) ? 'SP' + numer(w) : '', miejsce: numer(w) ? '' : w.nazwa });
  function podpowiedzi(q) {
    if (typeof D === 'undefined' || !D) return [];
    const out = [], byl = {}, wsz = (D.myjnie || []).concat(D.inne || []);
    const t = pl(q).trim();
    (D.prace || []).filter(p => /^(zlecenie|czeka_na_czas)$/.test(p.status) && !p.st).slice(-12).reverse().forEach(p => {
      const w = wsz.find(x => p.firma && sama(p.firma, x)), a = String(p.nr).match(/\/(\d\d)\/0*(\d+)$/); if (!a) return;
      const m = w ? zM(w) : { gdzie: p.firma || p.miejsce, stacja: '', miejsce: p.firma || p.miejsce }, nr = +a[1] + '/' + a[2];
      if (!m.gdzie || (t && pl(m.gdzie + ' ' + nr).indexOf(t) < 0)) return;
      out.push(Object.assign({ nr: nr, typ: p.p || p.rodzaj === 'PSE' ? (p.montaz ? 'montaz' : 'przeglad') : 'serwis' }, m));
    });
    const l = out.slice(0, 3);
    if (t && window.miejscaMoje) miejscaMoje().filter(x => pl(x.n).indexOf(t) >= 0).slice(0, 2).forEach(x => l.push({ gdzie: x.n, stacja: '', miejsce: x.n }));
    if (t) wsz.forEach(w => { const m = zM(w); if (l.length < 7 && !byl[m.gdzie] && t.split(/\s+/).every(s => pl(w.nazwa + ' ' + w.miasto + ' ' + w.adres).indexOf(s) >= 0)) { byl[m.gdzie] = 1; l.push(m); } });
    return l;
  }
  let PODP = [];
  function sugRys(i, q) {
    document.querySelectorAll('.ns-s').forEach(x => { x.innerHTML = ''; });
    const e = document.getElementById('nsS' + i); if (!e) return;
    PODP = podpowiedzi(q);
    e.innerHTML = sugPil(i);
  }
  const sugPil = i => PODP.map((m, j) => '<button class="pill" onpointerdown="event.preventDefault()" onclick="nsWybierz(' + i + ',' + j + ')">' + esc(m.gdzie) + (m.nr ? ' <b>' + esc(m.nr) + '</b>' : '') + '</button>').join('');
  window.nsGdzie = (e, i, fokus) => { const k = S.z.kroki[i]; if (!fokus) { k.gdzie = e.value; k.stacja = k.miejsce = ''; zmiana(); clearTimeout(S.kmT); S.kmT = setTimeout(odswKm, 700); } sugRys(i, fokus && k.stacja ? '' : e.value); };
  window.nsWybierz = (i, j) => { const m = PODP[j], k = S.z.kroki[i]; if (!m) return;
    Object.assign(k, { gdzie: m.gdzie, stacja: m.stacja, miejsce: m.miejsce });
    if (m.nr && !nrOk(k.zl[0].nr)) { k.zl[0].nr = m.nr; k.zl[0].typ = m.typ; k.zl[0].bez = 0; }
    zmiana(); if (document.activeElement) document.activeElement.blur(); rys(); };
  // wpisane ręcznie: „1467”, „SP 0287”, „Kościan, SP 0287”, „Poznań, Kowalski Sp. z o.o.”, „Kościan”
  function miejsceZ(k) {
    if (k.stacja || k.miejsce) return { stacja: k.stacja || '', miejsce: k.miejsce || '' };
    const t = String(k.gdzie || '').trim(), m = t.match(/(?:^|[\s,])SP\s*0*(\d{2,4})(?!\d)/i) || t.match(/^0*(\d{3,4})$/);
    if (m) return { stacja: 'SP' + m[1].padStart(4, '0'), miejsce: t.replace(m[0], '').replace(/^[\s,·]+|[\s,·]+$/g, '') };
    const c = t.indexOf(',');
    return c > 0 ? { miejsce: t.slice(0, c).trim(), stacja: t.slice(c + 1).trim() } : { miejsce: t, stacja: '' };
  }

  /* ---------- dodawanie, usuwanie, przełączniki ---------- */
  const zlN = (od, typ) => ({ typ: typ || 'serwis', nr: +S.data.slice(5, 7) + '/', od: od || '', do: '', fl: [], bez: 0 });
  window.nsDodaj = t => { const p = S.z.powrot; if (p.wyjazd && (!p.czas || p.wyjazd === koniecK(S.z.kroki[S.z.kroki.length - 1]))) p.wyjazd = '';
    S.z.kroki.push(t === 'praca' ? { id: uid(), t: 'praca', gdzie: '', stacja: '', miejsce: '', czas: '', km: '', zl: [zlN()] } : { id: uid(), t: 'zajazd', rodz: '', opis: '', czas: '', km: '', wyjazd: '' });
    zmiana(); rys(); const e = document.getElementById('nsK' + (S.z.kroki.length - 1)); if (e) e.scrollIntoView({ behavior: 'smooth', block: 'center' }); };
  window.nsUsun = i => { const k = S.z.kroki.splice(i, 1)[0]; zmiana(); rys(); toastAkcja('Usunięte: ' + (k.gdzie || k.rodz || 'miejsce'), 'Cofnij', () => { S.z.kroki.splice(i, 0, k); zmiana(); if (TAB === 'notes') rys(); }); };
  window.nsGora = i => { const l = S.z.kroki; l.splice(i - 1, 0, l.splice(i, 1)[0]); zmiana(); rys(); };
  window.nsDrugi = i => { const l = S.z.kroki[i].zl; l.push(zlN(l[l.length - 1].do)); zmiana(); rys(); };
  window.nsDrugiUsun = (i, j) => { S.z.kroki[i].zl.splice(j, 1); zmiana(); rys(); };
  window.nsTyp = (i, j, t) => { S.z.kroki[i].zl[j].typ = t; zmiana(); rys(); };
  window.nsFl = (i, j, f) => { const r = S.z.kroki[i].zl[j]; if (f === 'bez') r.bez = r.bez ? 0 : 1; else r.fl = r.fl.indexOf(f) >= 0 ? r.fl.filter(x => x !== f) : r.fl.concat(f); zmiana(); rys(); };
  window.nsRodz = (i, r) => { S.z.kroki[i].rodz = r; zmiana(); rys(); };

  /* ---------- ekran ---------- */
  const pil = (on, t, fn) => '<button class="pill' + (on ? ' on' : '') + '" onclick="' + fn + '">' + t + '</button>';
  function zlecenie(k, i, r, j) {
    const b = 'kroki.' + i + '.zl.' + j, nr = r.typ === 'serwis' || r.typ === 'przeglad' || r.typ === 'inne';
    return '<div class="ns-z">' + (j ? '<div class="ns-h"><b>Drugi numer tutaj</b><button class="ib" aria-label="Usuń ten numer" onclick="nsDrugiUsun(' + i + ',' + j + ')">' + I('trash') + '</button></div>' : '') +
      '<div class="ns-f">' + Object.keys(TYP).map(t => pil(r.typ === t, TYP[t], "nsTyp(" + i + "," + j + ",'" + t + "')")).join('') + '</div>' +
      (nr && !r.bez ? '<div class="nt-2 ns-nr">' + fTxt(b + '.nr', 'Nr zlecenia' + (r.typ === 'serwis' ? '' : ' (jeśli jest)'), '12/671') + '<div></div></div>' : '') +
      '<div class="nt-2">' + fCzas(b + '.od', 'Praca od') + fCzas(b + '.do', 'Praca do') + '</div>' +
      (r.typ === 'montaz' || r.typ === 'inwent' ? '' : '<div class="ns-f">' + FL.map(f => pil(r.fl.indexOf(f[0]) >= 0, f[1], "nsFl(" + i + "," + j + ",'" + f[0] + "')")).join('') + (r.typ === 'serwis' ? pil(r.bez, 'Bez raportu', "nsFl(" + i + "," + j + ",'bez')") : '') + '</div>') + '</div>';
  }
  function krok(k, i) {
    const gora = i ? '<button class="ib ns-g" aria-label="Przesuń wyżej" onclick="nsGora(' + i + ')">' + I('back') + '</button>' : '';
    const kosz = gora + '<button class="ib" aria-label="Usuń to miejsce" onclick="nsUsun(' + i + ')">' + I('trash') + '</button>', b = 'kroki.' + i;
    if (k.t === 'zajazd') return '<div class="card ns-k ns-zaj" id="nsK' + i + '"><div class="ns-h"><b>' + (i + 1) + '. Zajazd</b><span class="pill">niepłatny</span>' + kosz + '</div>' +
      '<div class="ns-f">' + rodzaje(k).map(r => pil(k.rodz === r, r, "nsRodz(" + i + ",'" + jsq(r) + "')")).join('') + '</div>' +
      '<div class="nt-2">' + fCzas(b + '.czas', 'Przyjazd') + fCzas(b + '.wyjazd', 'Wyjazd') + '</div>' +
      '<div class="nt-2">' + fKm(b + '.km', 'Licznik') + fTxt(b + '.opis', 'Co tam', 'np. śruby') + '</div></div>';
    return '<div class="card ns-k" id="nsK' + i + '"><div class="ns-h"><b>' + (i + 1) + '. Praca</b>' + kosz + '</div>' +
      '<label>Dokąd (SP, miasto, nazwa)</label><input class="as-in" autocomplete="off" data-p="' + b + '.gdzie" value="' + esc(k.gdzie || '') + '" placeholder="1467 albo Kościan" onfocus="nsGdzie(this,' + i + ',1)" oninput="nsGdzie(this,' + i + ')">' +
      '<div class="ns-f ns-s" id="nsS' + i + '"></div>' +
      '<div class="nt-2">' + fCzas(b + '.czas', 'Przyjazd') + fKm(b + '.km', 'Licznik') + '</div>' +
      k.zl.map((r, j) => zlecenie(k, i, r, j)).join('') +
      '<button class="ns-dod" onclick="nsDrugi(' + i + ')">' + I('plus', 1) + 'drugi numer tutaj</button></div>';
  }
  const rodzaje = k => { const m = window.miejscaMoje ? miejscaMoje().map(x => x.n) : [], w = RODZ.slice(0, 4).filter(r => !m.some(x => pl(x) === pl(r))); return m.concat(w, k.rodz && m.concat(w).indexOf(k.rodz) < 0 && k.rodz !== 'Inne' ? [k.rodz] : [], ['Inne']); };
  const stan = () => S.wysyla ? 'zapisuję…' : S.z.wys ? 'zapisany w systemie' : pusty(S.z) ? 'pusty' : 'szkic w telefonie';
  const przycisk = () => (S.wysyla ? 'Zapisuję…' : I('check', 1) + (S.mimo ? 'Mimo to zapisz' : S.z.wys ? 'Zapisany' : 'Zapisz dzień'));
  function stopka() { const s = document.getElementById('nsStan'), b = document.getElementById('nsZap'); if (s) s.textContent = stan(); if (b) { b.innerHTML = przycisk(); b.disabled = S.wysyla || !!S.z.wys || pusty(S.z); } }

  function widok() {
    if (!S.z) wczytaj(dzisIso());
    setTimeout(swieze, 50); setTimeout(odswKm, 0); szacuj();
    const z = S.z, jutro = S.data >= dzisIso();
    return '<div class="phead"><button class="ib" aria-label="Wróć" onclick="go(\'dzis\')">' + I('back') + '</button><div><b>Dziennik</b><span id="nsStan">' + stan() + '</span></div>' +
      '<button class="btn2 ns-prz" onclick="go(\'przejazdy\')">' + I('route', 1) + 'Przejazdy</button></div>' +
      '<div class="ns-d"><button class="ib" aria-label="Poprzedni dzień" onclick="nsDzien(-1)">' + I('back') + '</button>' +
      '<label>' + esc(dzienTxt(S.data)) + '<input type="date" value="' + S.data + '" onchange="nsData(this.value)" onclick="try{this.showPicker()}catch(e){}"></label>' +
      '<button class="ib ns-n" aria-label="Następny dzień"' + (jutro ? ' disabled' : '') + ' onclick="nsDzien(1)">' + I('back') + '</button></div>' +
      '<div class="card ns-k"><div class="ns-h"><b>Wyjazd z domu</b></div><div class="nt-2">' + fCzas('dom.czas', 'Godzina') + fKm('dom.km', 'Licznik') + '</div></div>' +
      z.kroki.map(krok).join('') +
      '<div class="ns-2"><button class="btn2" onclick="nsDodaj(\'praca\')">' + I('plus', 1) + 'Praca</button><button class="btn2" onclick="nsDodaj(\'zajazd\')">' + I('plus', 1) + 'Zajazd</button></div>' +
      '<div class="card ns-k"><div class="ns-h"><b>Powrót do domu</b></div><div class="nt-2">' + fCzas('powrot.wyjazd', 'Wyjazd') + fCzas('powrot.czas', 'W domu') + '</div>' +
      '<div class="nt-2">' + fKm('powrot.km', 'Licznik') + fTxt('uw', 'Notatka', '') + '</div></div>' +
      '<button class="btn ns-zap" id="nsZap" onclick="nsZapisz()"' + (S.wysyla || z.wys || pusty(z) ? ' disabled' : '') + '>' + przycisk() + '</button>' +
      '<div class="note" style="text-align:center;margin:8px 0 18px">Zajazdy nie idą do premii, tylko do Przejazdów.</div>' +
      (window.notatnikFoto ? '<div class="card nt"><h3>' + I('cal', 1) + 'Strona z papierowego notesu</h3>' + notatnikFoto() + '</div>' : '');
  }

  /* ---------- zapis ---------- */
  function bledy(z) {
    const b = [], pr = z.kroki.filter(k => k.t === 'praca');
    if (!z.kroki.length) b.push('Dodaj pracę albo zajazd');
    if (pr.length && !z.dom.czas) b.push('Wpisz godzinę wyjazdu z domu');
    z.kroki.forEach((k, i) => {
      const n = (i + 1) + '. ';
      if (k.t === 'zajazd') { if (!k.rodz) b.push(n + 'wybierz, co to za zajazd'); return; }
      if (!String(k.gdzie || '').trim()) b.push(n + 'wpisz, dokąd');
      k.zl.forEach(r => {
        if (r.typ === 'serwis' && !r.bez && !nrOk(r.nr)) b.push(n + 'wpisz numer zlecenia albo zaznacz „Bez raportu”');
        if (mn(r.od) == null || mn(r.do) == null) b.push(n + 'wpisz godziny pracy od–do');
        else if (mn(r.do) < mn(r.od)) b.push(n + 'koniec pracy jest przed początkiem');
      });
    });
    return b;
  }
  function uwagi(z) {
    const u = []; let g = null, zle = false;
    [z.dom.czas].concat(...z.kroki.map(k => k.t === 'praca' ? [k.czas].concat(...k.zl.map(r => [r.od, r.do])) : [k.czas, k.wyjazd]), [z.powrot.wyjazd, z.powrot.czas]).forEach(t => { const m = mn(t); if (m == null) return; if (g != null && m < g) zle = true; g = m; });
    if (zle) u.push('godziny nie idą po kolei');
    if (kolejne().some(p => /<i>/.test(roznica(p)))) u.push('licznik jest mniejszy niż poprzednio');
    if (z.dom.km === '' || z.dom.km == null) u.push('brak licznika przy wyjeździe z domu');
    const bezKm = z.kroki.map((k, i) => k.t === 'praca' && kmN(k.km) == null ? i + 1 : 0).filter(Boolean); if (bezKm.length) u.push('brak licznika w miejscu ' + bezKm.join(' i '));
    if (z.powrot.czas && kmN(z.powrot.km) == null) u.push('brak licznika w domu');
    if (!z.powrot.czas) u.push('brak godziny powrotu do domu');
    return u;
  }
  window.nsZapisz = function () {
    if (S.wysyla) return;
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    const z = S.z, b = bledy(z); if (b.length) return toast(b[0]);
    const u = uwagi(z), klucz = u.join();
    if (u.length && S.mimo !== klucz) { S.mimo = klucz; stopka(); return toast('Sprawdź: ' + u.join(', ')); }
    if (!notesJest()) return wkrotce('Dziennik');
    z.rid = z.rid || uid();   // ten sam rid przy powtórce po zerwanym zasięgu – serwer nie zapisze dnia drugi raz
    schowaj();
    const w = JSON.parse(JSON.stringify(z)), data = S.data, rid = z.rid; ['wys', 'rid', 'domAuto'].forEach(k => delete w[k]);
    w.kroki.forEach(k => { if (k.t === 'praca') Object.assign(k, miejsceZ(k)); });
    S.wysyla = true; stopka();
    api('notatnikDzien', { rid: rid, dzien: JSON.stringify(w) }).then(j => {
      const r = j.wynik || {}; S.wysyla = false;
      if (r.bledy) { stopka(); return toast(r.bledy[0]); }
      if (!r.zapisane) throw new Error('serwer nie potwierdził zapisu');
      const m = szkice();
      if (m[data] && m[data].rid === rid) { m[data].wys = 1; LS.set('notesDni', JSON.stringify(m)); if (S.data === data) S.z = m[data]; }
      const c = srv(); c.dni = c.dni.filter(x => x.data !== data).concat(w).sort((a, x) => a.data < x.data ? -1 : 1);
      const k = maxKm(w); if (k != null && (!c.ost || data >= c.ost.data)) c.ost = { data: data, km: k };
      LS.set('przejazdyCache', JSON.stringify(c));
      if (TAB === 'notes') rys();
      notatnikPoZapisie(dt(data), r); load();
    }).catch(e => { S.wysyla = false; stopka(); toast(/Nieznan/.test(e.message) ? MIEKKO : e.message + '. Szkic został w telefonie.'); });
  };

  /* ---------- karta na Dziś ---------- */
  window.notesKarta = function () {
    const m = szkice(), dz = dzisIso(), z = m[dz], stare = Object.keys(m).filter(k => k < dz && !m[k].wys && !pusty(m[k])).sort();
    const n = z ? (z.kroki || []).length : 0;
    return stare.map(k => '<div class="row nt-cz" onclick="notesOtworz(\'' + k + '\')"><div class="g"><b>' + esc(dt(k)) + ' niezapisany</b><div class="mute">szkic czeka w telefonie</div></div><span class="pill o">dokończ</span></div>').join('') +
      '<div class="ns-2 ns-2k"><button class="btn" onclick="notesOtworz(\'' + dz + '\')">' + I('pen', 1) + 'Dziennik</button><button class="btn2" onclick="go(\'przejazdy\')">' + I('route', 1) + 'Przejazdy</button></div>' +
      '<div class="note" style="text-align:center;margin-top:6px">' + (z && z.wys ? 'dzisiejszy dzień zapisany' : z && !pusty(z) ? 'dziś w szkicu: ' + (n ? n + (n === 1 ? ' miejsce' : n < 5 ? ' miejsca' : ' miejsc') : 'wyjazd') : 'dzisiejsza strona jeszcze pusta') + '</div>';
  };

  /* ================= MOJE PRZEJAZDY ================= */
  // dzień z aplikacji → odcinki [{co, dokad, nr, pl, wy, prz, od, do, km, o, not}]
  function odcinki(z) {
    const l = []; let k0 = kmN((z.dom || {}).km), wy = mn((z.dom || {}).czas);
    const o = km => { if (km == null) return null; const r = k0 == null ? null : km - k0; k0 = km; return r != null && r >= 0 && r < 1500 ? r : null; };
    (z.kroki || []).forEach(k => { const km = kmN(k.km), prz = mn(k.czas), r0 = o(km);
      if (k.t === 'praca') (k.zl || []).forEach((r, j) => { const od = mn(r.od) != null ? mn(r.od) : (j ? null : prz), d = mn(r.do);
        l.push({ co: TYP[r.typ] || 'Serwis', dokad: k.gdzie, nr: r.bez ? 'bez raportu' : nrOk(r.nr) ? r.nr : '', pl: 1, m: k.id, wy: j ? null : wy, prz: j ? null : prz, od: od, do: d, km: km, o: j ? null : r0, not: '' }); if (d != null) wy = d; });
      else { const d = mn(k.wyjazd); l.push({ co: 'Zajazd', dokad: k.rodz || 'Inne', nr: '', pl: 0, m: k.id, wy: wy, prz: prz, od: prz, do: d, km: km, o: r0, not: k.opis || '' }); wy = d != null ? d : prz; } });
    const p = z.powrot || {}, km = kmN(p.km), prz = mn(p.czas);
    if (prz != null || km != null) l.push({ co: 'Powrót', dokad: 'Dom', nr: '', pl: -1, wy: mn(p.wyjazd) != null ? mn(p.wyjazd) : wy, prz: prz, km: km, o: o(km), not: '' });
    return l;
  }
  function dni(od, doo) {
    const m = {};
    (srv().dni || []).forEach(z => { if (z.data >= od && z.data <= doo) m[z.data] = { d: z.data, l: odcinki(z), wy: mn((z.dom || {}).czas), do: mn((z.powrot || {}).czas), km0: kmN((z.dom || {}).km), uw: z.uw || '', app: 1 }; });
    // starsze dni: z tabeli prac; licznik jest przy WYJEŹDZIE, więc km = różnica do następnego wpisu
    const pr = ((typeof D !== 'undefined' && D && D.prace) || []).filter(p => p.st && !/^(zlecenie|anulowane)$/.test(p.status)), licz = pr.map(p => p.km).filter(Boolean).sort((a, b) => a - b);
    const st = {}; pr.forEach(p => { if (p.d >= od && p.d <= doo && !m[p.d]) (st[p.d] = st[p.d] || []).push(p); });
    Object.keys(st).forEach(d => { const l = st[d].sort((a, b) => a.st - b.st);
      m[d] = { d: d, app: 0, uw: '', km0: null, wy: l[0].wy, do: l[l.length - 1].ko, l: l.map(p => { const n = p.km ? licz.find(x => x > p.km) : null, a = String(p.nr).match(/\/(\d\d)\/0*(\d+)$/);
        return { co: p.montaz ? 'Montaż' : p.p ? 'Przegląd' : 'Serwis', dokad: skrot(p.firma) + (p.miejsce ? (p.firma ? ' · ' : '') + p.miejsce : ''), nr: a ? +a[1] + '/' + a[2] : '', pl: 1, m: p.firma + p.miejsce, wy: p.wy, prz: null, od: p.st, do: p.ko, km: p.km || null, o: n && n - p.km < 1500 && l.findIndex(x => x.km === p.km) === l.indexOf(p) ? n - p.km : null, not: '' }; }) }; });
    return Object.keys(m).sort().reverse().map(k => m[k]);
  }
  const suma = (l, f) => l.reduce((a, x) => a + (f(x) || 0), 0);
  const dl = x => x.od != null && x.do != null && x.do >= x.od ? x.do - x.od : 0;
  const obiekty = d => new Set(d.l.filter(x => x.pl === 1).map(x => x.m)).size;
  function zakres() {
    const t = dzisIso(), d = new Date(t + 'T12:00');
    if (S.okres === 'dzis') return [t, t];
    if (S.okres === 'tydz') return [plus(t, -((d.getDay() + 6) % 7)), t];
    if (S.okres === 'mies') return [t.slice(0, 8) + '01', t];
    return [S.od || t.slice(0, 8) + '01', S.doo || t];
  }
  window.nsOkres = o => { if (o === 'daty') { const z = zakres(); S.od = z[0]; S.doo = z[1]; } S.okres = o; rys(1); dociagnij(); };
  window.nsZakres = (k, v) => { if (!/^\d{4}-\d\d-\d\d$/.test(v)) return; S[k] = v; if (S.od > S.doo) { if (k === 'od') S.doo = v; else S.od = v; } rys(); dociagnij(); };
  function dociagnij() {
    const z = zakres(), klucz = z.join(); if (S.dociag === klucz && Date.now() - S.dociagT < 60000) return; S.dociag = klucz; S.dociagT = Date.now();
    const przed = JSON.stringify(srv().dni); pobierz(z[0], z[1]).then(() => { if (TAB === 'przejazdy' && JSON.stringify(srv().dni) !== przed) renderTlo(false); }).catch(() => { S.dociag = ''; });
  }
  function widokP() {
    setTimeout(dociagnij, 50);
    const z = zakres(), l = dni(z[0], z[1]), w = [].concat(...l.map(d => d.l)), zaj = w.filter(x => x.pl === 0);
    const okr = [['dzis', 'Dziś'], ['tydz', 'Tydzień'], ['mies', 'Miesiąc'], ['daty', 'Daty']];
    let h = '<div class="phead"><button class="ib" aria-label="Wróć" onclick="go(\'dzis\')">' + I('back') + '</button><div><b>Przejazdy</b><span>' + dt(z[0]) + (z[0] === z[1] ? '' : ' – ' + dt(z[1])) + '</span></div></div>' +
      '<div class="seg">' + okr.map(o => '<button class="' + (S.okres === o[0] ? 'on' : '') + '" onclick="nsOkres(\'' + o[0] + '\')">' + o[1] + '</button>').join('') + '</div>' +
      (S.okres === 'daty' ? '<div class="nt-2 ns-k"><div><label>Od</label><input class="as-in" type="date" value="' + z[0] + '" onchange="nsZakres(\'od\',this.value)"></div><div><label>Do</label><input class="as-in" type="date" value="' + z[1] + '" onchange="nsZakres(\'doo\',this.value)"></div></div>' : '');
    if (!l.length) return h + '<div class="empty">Brak przejazdów w tym okresie</div>';
    h += '<div class="card"><div class="kpi ns-kpi"><div><b>' + lic(suma(w, x => x.o)) + '</b><span>km</span></div><div><b>' + godz(suma(w.filter(x => x.pl === 1), dl)).replace(' h', '') + '</b><span>praca, h</span></div>' +
      '<div><b>' + suma(l, obiekty) + '</b><span>obiekty</span></div><div><b>' + zaj.length + '</b><span>zajazdy' + (suma(zaj, dl) ? ' · ' + godz(suma(zaj, dl)) : '') + '</span></div></div>' +
      '<button class="btn2" id="nsXl" onclick="nsExcel()">' + I('doc', 1) + 'Pobierz Excel</button></div>';
    return h + l.map(d => '<div class="card ns-dz"><h3' + (d.app ? ' onclick="notesOtworz(\'' + d.d + '\')"' : '') + '>' + esc(new Date(d.d + 'T12:00').toLocaleDateString('pl-PL', { weekday: 'short' }) + ' ' + d.d.slice(8) + '.' + d.d.slice(5, 7)) + (d.app ? I('edit', 1) : '') + '<span class="mute">' + [d.wy != null && d.do != null ? hm(d.wy) + '–' + hm(d.do) : '', suma(d.l, x => x.o) ? suma(d.l, x => x.o) + ' km' : ''].filter(Boolean).join(' · ') + '</span></h3>' +
      d.l.map(x => '<div class="row"><span class="ns-kr' + (x.pl === 1 ? ' p' : x.pl === 0 ? ' z' : '') + '"></span><div class="g"><b>' + esc(x.dokad) + '</b> <span class="mute">' + esc([x.pl === -1 ? '' : x.co, x.nr].filter(Boolean).join(' ')) + '</span>' +
        '<div class="mute">' + esc([x.wy != null ? 'wyjazd ' + hm(x.wy) : '', x.prz != null && x.prz !== x.od ? 'przyjazd ' + hm(x.prz) : '', x.od != null ? hm(x.od) + (x.do != null ? '–' + hm(x.do) : '') : '', x.not].filter(Boolean).join(' · ')) + '</div></div>' + (x.o != null ? '<span class="mute">' + x.o + ' km</span>' : '') + '</div>').join('') +
      (d.uw ? '<div class="note">' + esc(d.uw) + '</div>' : '') + '</div>').join('') +
      '<div class="note" style="margin-bottom:18px"><span class="ns-kr p"></span> płatne &nbsp; <span class="ns-kr z"></span> niepłatny zajazd' + (l.some(d => !d.app) ? '<br>Dni bez ołówka są z tabeli prac: bez zajazdów i godziny powrotu, km razem z powrotem.' : '') + '</div>';
  }

  function xlsxLib() { return window.XLSX ? Promise.resolve() : new Promise((ok, nie) => { const s = document.createElement('script'); s.src = 'xlsx.mini.min.js'; s.onload = ok; s.onerror = () => nie(new Error('nie wczytano modułu Excela')); document.head.appendChild(s); }); }
  window.nsExcel = function () {
    const z = zakres(), l = dni(z[0], z[1]).reverse(), b = document.getElementById('nsXl'); if (b) b.disabled = true;
    xlsxLib().then(() => {
      const g = m => m == null ? '' : { t: 'n', v: m / 1440, z: 'h:mm' }, n = v => v == null ? '' : v;
      const A = [['Data', 'Co', 'Dokąd', 'Nr zlecenia', 'Płatne', 'Wyjazd', 'Przyjazd', 'Od', 'Do', 'Licznik', 'Km', 'Notatka']];
      l.forEach(d => { const dd = { t: 'n', v: Math.round(Date.UTC(+d.d.slice(0, 4), +d.d.slice(5, 7) - 1, +d.d.slice(8)) / 864e5) + 25569, z: 'dd.mm.yyyy' };
        d.l.forEach((x, i) => A.push([dd, x.co, x.dokad, x.nr, x.pl === 1 ? 'tak' : x.pl === 0 ? 'nie' : '', g(x.wy), g(x.prz), g(x.od), g(x.do), n(x.km), n(x.o), [x.not, i ? '' : d.uw].filter(Boolean).join('; ')])); });
      const ws = XLSX.utils.aoa_to_sheet(A), ost = A.length;
      ws['!cols'] = [11, 11, 28, 12, 7, 8, 9, 7, 7, 9, 7, 30].map(w => ({ wch: w })); ws['!autofilter'] = { ref: 'A1:L' + ost };
      XLSX.utils.sheet_add_aoa(ws, [['Razem', '', '', '', '', '', '', '', '', '', { t: 'n', v: suma([].concat(...l.map(d => d.l)), x => x.o), f: 'SUM(K2:K' + ost + ')' }, '']], { origin: -1 });
      const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Przejazdy');
      const u = URL.createObjectURL(new Blob([XLSX.write(wb, { type: 'array', bookType: 'xlsx' })], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })), a = document.createElement('a');
      a.href = u; a.download = 'Przejazdy_' + z[0] + '_' + z[1] + '.xlsx'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 8000);
      toast('Zapisane w Pobranych');
    }).catch(e => toast('Błąd: ' + e.message)).then(() => { if (b) b.disabled = false; });
  };

  window.MODULY = window.MODULY || {};
  window.MODULY.notes = { widok: widok, bezDanych: true };
  window.MODULY.przejazdy = { widok: widokP };

  const css = document.createElement('style');
  css.textContent =
    '.ns-k label{display:block;font-size:13px;color:var(--mute);margin:4px 2px 4px} main .ns-k input.as-in{margin-bottom:8px;min-width:0;height:46px;box-sizing:border-box} .ns-k label em{font-style:normal;float:right;color:var(--mute)} .ns-k label em i{font-style:normal;color:var(--red);font-weight:600}' +
    '.ns-h{display:flex;align-items:center;gap:8px;min-height:34px} .ns-h b{font-size:17px;flex:1} .ns-h .ib{width:34px;height:34px;flex:none;color:var(--mute)} .ns-g svg{transform:rotate(90deg)}' +
    '.ns-t{position:relative} .ns-t input::-webkit-calendar-picker-indicator{opacity:0;position:absolute;inset:0;width:100%;height:100%} main .ns-t input.as-in{position:relative;display:block}' +
    '.ns-t button{position:absolute;right:5px;top:5px;height:36px;border:0;border-radius:11px;padding:0 10px;background:var(--acc2);color:var(--acc);font:inherit;font-size:14px;font-weight:600} .ns-t.ma button{display:none} .ns-t button.ns-e{background:var(--solid);color:var(--mute);box-shadow:inset 0 0 0 1px var(--line)} .ns-t button[hidden]{display:none} .ns-s small{color:var(--mute);align-self:center}' +
    '.ns-f{display:flex;flex-wrap:wrap;gap:6px;margin:4px 0 8px} .ns-f:empty{display:none} .ns-f .pill{border:0;cursor:pointer;font-size:14px;padding:9px 12px;font-family:inherit} .ns-f .pill.on{background:var(--acc);color:#fff} .ns-s .pill{background:var(--acc2);color:var(--acc)}' +
    '.ns-z+.ns-z{border-top:.5px solid var(--line);margin-top:10px;padding-top:8px} .ns-zaj{box-shadow:inset 3px 0 0 var(--mute),var(--sh)}' +
    '.ns-dod{border:0;background:none;color:var(--acc);font:inherit;font-size:15px;font-weight:600;padding:8px 0;display:flex;align-items:center;gap:5px}' +
    '.ns-2{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:0 0 14px} .ns-2 button{justify-content:center;min-height:48px;font-size:16px} .ns-2k{margin:4px 0 0} .ns-zap{width:100%;min-height:54px} .ns-zap:disabled{opacity:.5}' +
    '.ns-prz{margin-left:auto;flex:none} .ns-d{display:flex;align-items:center;justify-content:space-between;gap:10px;margin:0 0 14px} .ns-d .ib:disabled{opacity:.3} .ns-n svg{transform:rotate(180deg)}' +
    '.ns-d label{position:relative;flex:1;text-align:center;font-size:18px;font-weight:700} .ns-d label::first-letter{text-transform:uppercase} .ns-d input{position:absolute;inset:0;width:100%;height:100%;opacity:0;border:0}' +
    '.ns-kpi b{font-size:22px} .ns-kpi>div{min-width:60px!important} .ns-dz h3 .mute{margin-left:auto;font-weight:500;font-size:14px;text-align:right} .ns-kr{display:inline-block;width:9px;height:9px;border-radius:50%;background:var(--fill);flex:none} .ns-kr.p{background:var(--grn)} .ns-kr.z{background:var(--org)}' +
    '@media(min-width:760px){.ns-k .nt-2{gap:14px}}';
  document.head.appendChild(css);
})();
