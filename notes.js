/* Dziennik (dawniej Notes) – strona dnia zamiast papierowego notesu + „Moje przejazdy” (25.12.2026, Ogony p. 150).
 * MODULY.notes: wyjazd z domu → miejsca (praca / niepłatny zajazd) → powrót. Szkic zapisuje się w telefonie po każdej zmianie (LS „notesDni”),
 *   „Zapisz dzień” → api=notatnikDzien (ZzNotatnikReczny.gs): prace idą do premii jak ze zdjęcia, zajazdy tylko do arkusza „Przejazdy”.
 *   Kilometry zajazdów SĄ w premii: Kalendarz liczy różnicę liczników między pracami i odejmuje tylko „Prywatne” (zasada Wasyla 25.12.2026).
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

  /* ---------- zajazd z godzinami w premii (wyjątek, domyślnie nie) ----------
   * W aplikacji: k.t = 'zajazd', k.prem = 1. Do bota idzie jako praca „Inne” bez raportu (zaj = oryginał zajazdu) → w Dane wiersz „Praca”.
   * Przy odczycie z serwera wraca do postaci zajazdu. Dopisek „(zajazd)” pilnuje, żeby bot nie pomylił nazwy z myjnią. */
  const zajDoBota = k => k.t === 'zajazd' && k.prem ? { id: k.id, t: 'praca', gdzie: k.rodz + ' (zajazd)', stacja: '', miejsce: k.rodz + ' (zajazd)', czas: k.czas, km: k.km, kmS: k.kmS,
    zl: [{ typ: 'inne', nr: '', od: k.czas, do: k.wyjazd, fl: [], bez: 1 }], zaj: { rodz: k.rodz, opis: k.opis || '' } } : k;
  const zajZBota = z => Object.assign({}, z, { kroki: (z.kroki || []).map(k => k.zaj ? { id: k.id, t: 'zajazd', prem: 1, rodz: k.zaj.rodz, opis: k.zaj.opis, czas: k.czas, km: k.km, kmS: k.kmS, wyjazd: ((k.zl || [])[0] || {}).do || '' } : k) });

  /* ---------- dane dnia ---------- */
  const srv = () => S.srv || (S.srv = js('przejazdyCache', { dni: [], ost: null }));
  const pusty = z => !(z.kroki || []).length && !(z.pryw || []).length && !(z.dom && (z.dom.czas || (z.dom.km && !z.domAuto))) && !(z.powrot && (z.powrot.czas || z.powrot.km)) && !z.uw;
  function maxKm(z) {
    const l = [z.dom, z.powrot].concat(z.kroki || []).map(x => kmN(x && x.km)).filter(x => x != null), b = z.powrot && kmN(z.powrot.km) != null ? kmN(z.powrot.km) : l.length ? Math.max.apply(null, l) : null;
    const q = (z.pryw || []).map(x => kmN(x.km1) || kmN(x.km0)).concat(b).filter(x => x != null);   // wyjazd prywatny wieczorem = jutro rano większy licznik
    return q.length ? Math.max.apply(null, q) : null;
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
  const nowy = iso => { const k = kmPrzed(iso); return { data: iso, od0: 1, dom: { czas: '', km: k == null ? '' : String(k) }, domAuto: 1, kroki: [], powrot: { wyjazd: '', czas: '', km: '' }, uw: '' }; };
  function wczytaj(iso) {
    const sz = szkice()[iso], s = (srv().dni || []).find(z => z.data === iso);
    S.data = iso; S.sug = -1; S.mimo = '';
    S.z = sz && !sz.wys ? sz : s ? Object.assign(JSON.parse(JSON.stringify(s)), { wys: 1 }) : sz || nowy(iso);
    S.z.dom = S.z.dom || {}; S.z.powrot = S.z.powrot || {}; S.z.kroki = S.z.kroki || []; S.z.pryw = S.z.pryw || [];
  }
  function schowaj() {   // szkic do telefonu; pustych i starych wysłanych nie trzymam
    const m = szkice(), stare = plus(dzisIso(), -40);
    if (pusty(S.z)) { if (m[S.data] && !m[S.data].wys) znacznik(S.data, 0); delete m[S.data]; } else { m[S.data] = S.z; bezZnacznika(S.data); }
    Object.keys(m).forEach(k => { if (m[k].wys && k < stare) delete m[k]; });
    zapiszSzkice(m);
  }
  // zapis do telefonu ze sprawdzeniem: pełna pamięć nie może przejść po cichu
  function zapiszSzkice(m) {
    const t = JSON.stringify(m); LS.set('notesDni', t);
    if (LS.get('notesDni') !== t) { try { localStorage.removeItem('przejazdyCache'); } catch (e) {} LS.set('notesDni', t); }
    const zle = LS.get('notesDni') !== t; if (zle && !S.zle) toast('⚠️ Pamięć telefonu pełna – szkic nie zapisał się w telefonie'); S.zle = zle;
  }
  function zmiana() { S.z.wys = 0; delete S.z.rid; S.z.ts = Date.now(); S.z.nw = 1; S.mimo = ''; schowaj(); stopka(); odswGodz(); podswietl(); zaChwile(); }
  /* puste pola na czerwono (31.12.2026): wszystkie poza notatkami; „Nr zlecenia” wymagany tylko przy serwisie */
  function podswietl() {
    if (TAB !== 'notes' || !S.z) return; const jest = !pusty(S.z);
    document.querySelectorAll('#main input[data-p]').forEach(e => {
      const p = e.dataset.p, box = e.closest('.ns-t'); if (!box) return;
      const nr = p.match(/^kroki\.(\d+)\.zl\.(\d+)\.nr$/);
      const wolne = p === 'uw' || /\.(opis|co)$/.test(p) || (nr && S.z.kroki[+nr[1]].zl[+nr[2]].typ !== 'serwis');
      const v = wez(p), ma = nr ? nrOk(v) : !!String(v == null ? '' : v).trim();
      box.classList.toggle('ns-pusto', jest && !wolne && !ma);
    });
    document.querySelectorAll('#main [data-rodz]').forEach(e => { const k = S.z.kroki[+e.dataset.rodz]; e.classList.toggle('ns-pusto', !!k && !k.rodz); });
  }

  /* ---------- szkic w chmurze (api=szkic, ZzzNotatnikSzkic.gs): ten sam dzień w telefonie i na tablecie ----------
   * W telefonie zapis jest natychmiast; do chmury idzie po 1,5 s i przy chowaniu aplikacji. Nowszy (ts) wygrywa.
   * „notesUsun” = znaczniki: szkic usunięty albo dzień zapisany, żeby drugie urządzenie nie trzymało starego. */
  const chmura = () => typeof D !== 'undefined' && !!D && Array.isArray(D.funkcje) && D.funkcje.indexOf('notatnikSzkic') >= 0;
  const usuniete = () => js('notesUsun', {});
  function znacznik(data, zap) { const u = usuniete(); u[data] = { ts: Date.now(), zap: zap }; LS.set('notesUsun', JSON.stringify(u)); zaChwile(); }
  function bezZnacznika(data) { const u = usuniete(); if (u[data]) { delete u[data]; LS.set('notesUsun', JSON.stringify(u)); } }
  function zaChwile() { clearTimeout(S.chT); S.chT = setTimeout(wyslij, 1500); }
  let WDRODZE = {};
  // w chmurze leży sam dzień, bez znaczników tego urządzenia
  const czysty = z => { const c = Object.assign({}, z); ['nw', 'od0', 'rid'].forEach(k => delete c[k]); return JSON.stringify(c); };
  function wyslij() {
    clearTimeout(S.chT);
    if (!chmura()) return Promise.resolve();
    const m = szkice(), u = usuniete(), l = [];
    Object.keys(m).forEach(d => { if (m[d].nw && !m[d].wys) l.push(jeden(d, m[d].ts, { akcja: 'zapisz', data: d, ts: m[d].ts, s: czysty(m[d]), od0: m[d].od0 ? 1 : 0 })); });
    Object.keys(u).forEach(d => l.push(jeden(d, u[d].ts, { akcja: 'usun', data: d, ts: u[d].ts, zap: u[d].zap ? 1 : 0 })));
    return Promise.all(l);
  }
  function jeden(data, ts, par) {
    const kl = data + '|' + ts + '|' + par.akcja; if (WDRODZE[kl]) return WDRODZE[kl];
    return (WDRODZE[kl] = api('szkic', par).then(j => {
      delete WDRODZE[kl];
      const w = j.wynik || {}, m = szkice(), u = usuniete();
      if (par.akcja === 'usun') { if (u[data] && u[data].ts === ts) { delete u[data]; LS.set('notesUsun', JSON.stringify(u)); } }
      else if (m[data] && m[data].ts === ts && !w.nowszy) { delete m[data].nw; delete m[data].od0; zapiszSzkice(m); if (S.data === data && S.z && S.z.ts === ts) { delete S.z.nw; delete S.z.od0; } }
      if (w.nowszy) przyjmij([w.nowszy]);
      if (TAB === 'notes') stopka();
    }).catch(() => { delete WDRODZE[kl]; }));
  }
  // oba urządzenia zaczęły ten sam dzień: nic nie ginie – wpisane tutaj pola i miejsca dokładam do tego z chmury
  function polacz(tu, tam) {
    const x = JSON.parse(JSON.stringify(tam));
    x.dom = x.dom || {}; x.powrot = x.powrot || {}; x.kroki = x.kroki || []; x.pryw = x.pryw || [];
    if (tu.dom.czas) x.dom.czas = tu.dom.czas;
    if (tu.dom.km && !tu.domAuto) { x.dom.km = tu.dom.km; x.domAuto = 0; }
    ['wyjazd', 'czas', 'km'].forEach(k => { if (tu.powrot[k]) x.powrot[k] = tu.powrot[k]; });
    if (tu.uw) x.uw = tu.uw;
    ['kroki', 'pryw'].forEach(t => (tu[t] || []).forEach(k => { const i = x[t].findIndex(y => y.id === k.id); if (i < 0) x[t].push(k); else x[t][i] = k; }));
    x.ts = Date.now(); x.nw = 1; x.wys = 0; delete x.od0; delete x.rid;
    return x;
  }
  function przyjmij(lista) {
    const m = szkice(), u = usuniete(); let zm = false;
    lista.forEach(s => {
      const d = s.data, tu = m[d], pisze = S.data === d && TAB === 'notes' && window.piszeTeraz && piszeTeraz();
      if (pisze || (u[d] && u[d].ts >= s.ts)) return;   // w trakcie pisania nie podmieniam – następnym razem
      if (!s.z) {
        if (tu && !tu.wys && (tu.ts || 0) <= s.ts) { delete m[d]; zm = true; }
        else if (tu && tu.wys && s.zap && (tu.ts || 0) < s.ts) { delete m[d]; zm = true; }
        if (s.zap) S.pob = 0;
        return;
      }
      if (tu && tu.od0 && !tu.wys && !pusty(tu)) { m[d] = polacz(tu, s.z); bezZnacznika(d); zm = true; zaChwile(); }
      else if (!tu || (tu.ts || 0) < s.ts) { const x = JSON.parse(JSON.stringify(s.z)); x.ts = s.ts; x.wys = 0; delete x.nw; delete x.od0; delete x.rid; m[d] = x; zm = true; }
    });
    if (!zm) return;
    zapiszSzkice(m);
    if (S.z && !(TAB === 'notes' && window.piszeTeraz && piszeTeraz())) { const przed = JSON.stringify(S.z); wczytaj(S.data); if (JSON.stringify(S.z) === przed) return; }
    if (TAB === 'notes' || TAB === 'dzis') renderTlo(false);
  }
  function synchro(zawsze) {
    if (!chmura() || (!zawsze && Date.now() - (S.syn || 0) < 20000)) return Promise.resolve();
    S.syn = Date.now();
    return wyslij().then(() => api('szkic', { akcja: 'lista' })).then(j => { przyjmij((j.wynik || {}).szkice || []); swieze(); }).catch(() => { S.syn = 0; });
  }
  // chowanie / zamykanie aplikacji: dopisz otwarte pola godzin, zapisz i od razu wyślij
  function schowanie() {
    if (TAB === 'notes' && S.z) {
      document.querySelectorAll('#main input[type=time][data-p]').forEach(e => { const v = kw(e.value); if (v && v !== (wez(e.dataset.p) || '')) czas(e.dataset.p, v); });
      LS.set('notesTu', S.data + '|' + Date.now());
    } else LS.set('notesTu', '');
    if (TAB === 'notes' && document.activeElement && document.activeElement.blur) document.activeElement.blur();   // inaczej po powrocie pole „w pisaniu” blokuje nowsze dane z drugiego urządzenia
    wyslij();
  }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') schowanie(); else synchro(true); });
  window.addEventListener('pagehide', schowanie);
  window.addEventListener('online', () => synchro(true));
  // po ponownym otwarciu aplikacji wracam do Dziennika na ten sam dzień (do 12 godzin)
  window.addEventListener('DOMContentLoaded', () => {
    const t = LS.get('notesTu').split('|');
    if (t[0] && Date.now() - (+t[1] || 0) < 12 * 3600000 && notesJest()) { wczytaj(t[0]); TAB = 'notes'; render(); }
  });

  // świeże dni z serwera w tle; otwarty dzień podmieniam tylko, gdy nikt w nim nic nie zmienił
  function pobierz(od, doo) {
    if (!notesJest()) return Promise.resolve();
    return api('przejazdy', { od: od, do: doo }).then(j => {
      const w = j.wynik || {}, m = {};
      (srv().dni || []).forEach(z => { if (z.data < od || z.data > doo) m[z.data] = z; });
      (w.dni || []).forEach(z => { m[z.data] = zajZBota(z); });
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

  window.notesOtworz = function (iso) { if (iso) { wczytaj(iso); } else if (!S.z || pusty(S.z) || S.z.wys) wczytaj(dzisIso()); go('notes'); synchro(true); };
  window.nsDzien = n => { wczytaj(plus(S.data, n)); rys(1); };
  window.nsData = v => { if (/^\d{4}-\d\d-\d\d$/.test(v)) { wczytaj(v); rys(1); } };
  function rys(gora) { const y = window.scrollY; ANIM = false; render(); window.scrollTo(0, gora ? 0 : y); }

  /* ---------- pola ---------- */
  const wez = p => p.split('.').reduce((o, k) => o == null ? o : o[k], S.z);
  function wstaw(p, v) { const k = p.split('.'), o = k.pop(); k.reduce((x, q) => x[q], S.z)[o] = v; }
  const pole = p => document.querySelector('[data-p="' + p + '"]');
  function wpisz(p, v) { wstaw(p, v); const e = pole(p); if (e) { e.value = v; e.closest('.ns-t') && e.closest('.ns-t').classList.toggle('ma', !!v); } }
  // × w wypełnionym polu: czyści tylko to pole (w miejscu „teraz”, zasłania też zegar Firefoksa)
  const maTxt = v => !!v && !/^\d{1,2}\/$/.test(v);   // samo „12/” w numerze zlecenia = puste
  const krzyzyk = p => '<button class="ns-x" type="button" aria-label="Wyczyść pole" onclick="nsCzysc(\'' + p + '\')">×</button>';
  window.nsCzysc = p => { const e = pole(p); if (!e) return; e.value = /\.nr$/.test(p) ? +S.data.slice(5, 7) + '/' : '';
    if (e.type === 'time') { czas(p, ''); return; }
    if (/\.km\d?$/.test(p)) nsKm(e); else if (/\.gdzie$/.test(p)) nsGdzie(e, +p.split('.')[1]); else nsTxt(e);
    e.focus(); };
  const fCzas = (p, l) => { const v = wez(p) || ''; const g = /\.zl\.\d+\.do$/.test(p) ? ' <em data-g="' + p + '">' + ileTxt(p) + '</em>' : '';   // „+2:15 h” przy końcu pracy
    return '<div><label>' + l + g + '</label><div class="ns-t' + (v ? ' ma' : '') + '"><input class="as-in" type="time" step="900" data-p="' + p + '" value="' + esc(v) + '" onchange="nsCzas(this)" onblur="nsCzas(this,1)">' +
    '<button onclick="nsTeraz(\'' + p + '\')">teraz</button>' + krzyzyk(p) + '</div></div>'; };
  /* ---------- godziny i premia dnia (27.12.2026) ---------- */
  const ileMn = (a, b) => { const x = mn(a), y = mn(b); return x != null && y != null && y > x ? y - x : 0; };
  const ileTxt = p => { const m = ileMn(wez(p.replace(/do$/, 'od')), wez(p)); return m ? '+' + godz(m) : ''; };
  const zl = x => x.toFixed(2).replace('.', ',') + ' zł';
  function sumaDnia() {
    const z = S.z;
    const praca = z.kroki.reduce((s, k) => s + (k.t === 'praca' ? k.zl.reduce((a, r) => a + ileMn(r.od, r.do), 0) : k.prem ? ileMn(k.czas, k.wyjazd) : 0), 0);
    const caly = Math.max(0, ileMn(z.dom.czas, z.powrot.czas) - z.kroki.reduce((m, k) => m + (k.dom ? ileMn(k.czas, k.wyjazd) : 0), 0));
    if (!praca && !caly) return '';
    // kwota tylko dla zapisanego dnia: dodatki i progi liczy arkusz Kalendarz, nie aplikacja
    const P = typeof D !== 'undefined' && D && D.premia, x = P && P.dni && P.dni[S.data];
    let pr = '';
    if (x && z.wys) {
      const a = kmN(z.dom.km), b = kmN(z.powrot.km), km = a != null && b != null && b >= a ? b - a - prMiedzy(z, a, b) : x.km;
      pr = '<button class="ns-m' + (S.kasa === S.data ? ' on' : '') + '" onclick="nsKasa()">' + (S.kasa === S.data ? 'premia za dzień: <b>' + zl(x.kwota + km * P.stawkaKm) + '</b>' : 'pokaż premię za dzień') + '</button>';
    } else if (P && P.dni && !z.wys) pr = '<div class="note">Premia pokaże się po zapisaniu dnia.</div>';
    return '<div class="card ns-k"><div class="ns-h"><b>Ten dzień</b></div>' +
      (praca ? '<div class="row"><div class="g">Praca</div><b>' + godz(praca) + '</b></div>' : '') +
      (caly ? '<div class="row"><div class="g">Od wyjazdu do powrotu</div><b>' + godz(caly) + '</b></div>' : '') + pr + '</div>';
  }
  function odswGodz() {
    document.querySelectorAll('[data-g]').forEach(e => { e.textContent = ileTxt(e.dataset.g); });
    const e = document.getElementById('nsSuma'); if (e) e.innerHTML = sumaDnia();
  }
  window.nsKasa = () => { S.kasa = S.kasa === S.data ? '' : S.data; odswGodz(); };

  const fKm = (p, l) => '<div><label>' + l + ' <em data-r="' + p + '">' + roznica(p) + '</em></label><div class="ns-t' + (wez(p) ? ' ma' : '') + '"><input class="as-in" inputmode="numeric" pattern="[0-9]*" autocomplete="off" data-p="' + p + '" value="' + esc(wez(p) || '') + '" oninput="nsKm(this)">' +
    (/^kroki/.test(p) ? '<button class="ns-e" data-e="' + p + '" onclick="nsPrzyjmij(\'' + p + '\')"' + (SZ[p] ? '' : ' hidden') + '>≈ ' + (SZ[p] || '') + '</button>' : '') + krzyzyk(p) + '</div></div>';
  const fTxt = (p, l, ph) => '<div><label>' + l + '</label><div class="ns-t' + (maTxt(wez(p)) ? ' ma' : '') + '"><input class="as-in" autocomplete="off" data-p="' + p + '" placeholder="' + esc(ph || '') + '" value="' + esc(wez(p) || '') + '" oninput="nsTxt(this)">' + krzyzyk(p) + '</div></div>';

  // „+13 km” przy liczniku; na czerwono, gdy mniej niż poprzednio
  // km prywatne między dwoma odczytami: z tego dnia / z wszystkich zapisanych
  const prKm = q => { const a = kmN(q.km0), c = kmN(q.km1); return a != null && c > a ? c - a : 0; };
  const prMiedzy = (z, a, b) => (z.pryw || []).reduce((s, q) => s + (kmN(q.km0) >= a && kmN(q.km1) <= b ? prKm(q) : 0), 0);
  const prLista = (a, b) => pr().l.reduce((s, q) => s + (q.km0 >= a && q.km0 < b ? q.km : 0), 0);
  const kolejne = () => ['dom.km'].concat(S.z.kroki.map((k, i) => 'kroki.' + i + '.km'), ['powrot.km']);
  function roznica(p) {
    const q = p.match(/^pryw\.(\d+)\.km1$/); if (q) { const x = S.z.pryw[+q[1]], a = kmN(x.km0), c = kmN(x.km1); return a == null || c == null ? '' : c <= a ? '<i>mniej niż ' + a + '</i>' : '+' + (c - a) + ' km'; }
    const l = kolejne(), i = l.indexOf(p), v = kmN(wez(p)); if (i < 1 || v == null) return '';
    for (let j = i - 1; j >= 0; j--) { const w = kmN(wez(l[j])); if (w != null) return v < w ? '<i>mniej niż ' + w + '</i>' : p === 'powrot.km' && SZ[p] && Math.abs(SZ[p] - v) > 2 ? 'z trasy ≈ ' + SZ[p] : '+' + (v - w - prMiedzy(S.z, w, v)) + ' km'; }
    return '';
  }

  // podpowiedź licznika: ostatni prawdziwy odczyt + droga między miejscami. Własne przejazdy ważniejsze od mapy.
  // Liczba po „≈” to tylko propozycja: do dnia trafia dopiero po naciśnięciu, a wieczorny licznik zawsze wpisuje człowiek.
  let SZ = {}, HIST = null, HZ = null;
  const gdzieK = k => !window.miejscaZnajdz ? null : k.dom ? miejscaDom() : k.t === 'zajazd' ? (k.rodz ? miejscaZnajdz({ miejsce: k.rodz }) : null) : k.gdzie ? miejscaZnajdz(miejsceZ(k)) : null;
  function historia() {
    const zr = srv().dni; if (HIST && HZ === zr && HIST.d === D) return HIST.h;
    const h = {}, dod = (a, b, km) => { if (a && b && a !== b && km > 0 && km < 700) { const k = [a, b].sort().join('|'); (h[k] = h[k] || []).push(km); } }, app = {};
    (zr || []).forEach(z => { app[z.data] = 1; let pk = 'dom', pm = kmN((z.dom || {}).km);
      (z.kroki || []).concat([Object.assign({ t: 'dom' }, z.powrot)]).forEach(k => { const g = k.t === 'dom' ? { key: 'dom' } : gdzieK(k), km = k.kmS ? null : kmN(k.km); if (pk && pm != null && g && km != null) dod(pk, g.key, km - pm - prMiedzy(z, pm, km)); pk = g ? g.key : null; pm = km; }); });
    const dz = {}; ((D && D.prace) || []).forEach(p => { if (p.st && p.km && !app[p.d]) (dz[p.d] = dz[p.d] || []).push(p); });   // stare dni: licznik jest przy wyjeździe do pracy
    Object.keys(dz).forEach(d => { const l = dz[d].sort((a, b) => a.st - b.st); let pk = 'dom';
      l.forEach((p, i) => { const g = p.firma ? miejscaZnajdz({ miejsce: p.firma }) : null, n = l[i + 1]; if (g && n) dod(pk, g.key, n.km - p.km - prLista(p.km, n.km)); pk = g ? g.key : null; }); });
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
  const koniecK = k => !k || k.dom ? '' : k.t === 'praca' ? (k.zl.map(r => r.do).filter(Boolean).pop() || '') : (k.wyjazd || k.czas || '');
  function czas(p, v) {
    const st = wez(p) || ''; if (st === v) return false;
    const m = p.match(/^kroki\.(\d+)\.(czas|wyjazd|zl\.\d+\.do)$/), ost = S.z.kroki.length - 1, byl = m && +m[1] === ost ? koniecK(S.z.kroki[ost]) : null;
    wpisz(p, v);
    if (m && m[2] === 'czas') { const k = S.z.kroki[+m[1]]; if (k.t === 'praca' && (!k.zl[0].od || k.zl[0].od === st)) wpisz('kroki.' + m[1] + '.zl.0.od', v); }
    if (byl !== null) { const n = koniecK(S.z.kroki[ost]); if ((n || !v) && (!S.z.powrot.wyjazd || S.z.powrot.wyjazd === byl)) wpisz('powrot.wyjazd', n); }
    zmiana(); return true;
  }
  const DOTYK = !!(window.matchMedia && matchMedia('(pointer:coarse)').matches);   // zegar w telefonie oddaje gotową godzinę – zaokrąglam od razu; na klawiaturze dopiero po wyjściu z pola
  window.nsCzas = (e, zaokr) => { zaokr = zaokr || DOTYK; const v = zaokr ? kw(e.value) : e.value; if (zaokr && v !== e.value) e.value = v; czas(e.dataset.p, v); };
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
  // pinezka w karcie miejsca (27.12.2026): jedno dotknięcie zapisuje, że ta stacja jest tutaj
  window.nsPin = i => { const k = S.z.kroki[i]; if (!k) return;
    const z = gdzieK(k);
    if (!z) { miejscaOtworz(); const q = document.getElementById('mjQ'); if (q && k.gdzie) { q.value = k.gdzie; mjRys(); } return; }   // stacji nie rozpoznaję – zwykłe okno z wpisaną nazwą
    toast('Szukam położenia…');
    miejscaGps().then(g => {
      if (g.acc > 100) return toastAkcja('Słaby GPS (ok. ' + g.acc + ' m). Wyjdź na zewnątrz.', 'Jeszcze raz', () => nsPin(i));
      const zapisz = () => { miejscaPunkt(z.n, g.ll, z.wlasne);
        const t = 'Położenie ' + skrot(z.n) + ' zapisane (ok. ' + g.acc + ' m).';
        if (z.ll) toastAkcja(t, 'Cofnij', () => miejscaPunkt(z.n, z.ll, z.wlasne)); else toast(t); };
      const m = z.ll ? miejscaM(g.ll, z.ll) : 0;
      if (m > 1000) toastAkcja(skrot(z.n) + ' jest na mapie ' + miejscaOdl(m) + ' stąd. Przenieść tutaj?', 'Tak', zapisz); else zapisz();
    }).catch(e => toast(e.message));
  };
  window.nsKm = e => { const v = e.value.replace(/\D/g, ''); if (v !== e.value) e.value = v; wstaw(e.dataset.p, v); if (e.dataset.p === 'dom.km') S.z.domAuto = 0; const m = e.dataset.p.match(/^kroki\.(\d+)/); if (m) delete S.z.kroki[+m[1]].kmS; if (/^pryw/.test(e.dataset.p)) prPole(+e.dataset.p.split('.')[1]); e.closest('.ns-t').classList.toggle('ma', !!v); zmiana(); odswKm(); };
  window.nsTxt = e => { wstaw(e.dataset.p, e.value); e.closest('.ns-t').classList.toggle('ma', maTxt(e.value)); zmiana(); };

  /* ---------- miejsce: podpowiedzi z Myjni i czekających zleceń ---------- */
  const numer = w => (String(w.klucz || '').match(/^\d{3,4}$/) || [])[0] || '';
  const zM = w => ({ gdzie: skrot(w.nazwa) + (w.miasto ? ' · ' + w.miasto : ''), stacja: numer(w) ? 'SP' + numer(w) : '', miejsce: numer(w) ? '' : w.nazwa });
  function podpowiedzi(q) {
    if (typeof D === 'undefined' || !D) return [];
    const l = [], byl = {}, wsz = (D.myjnie || []).concat(D.inne || []);
    const t = pl(q).trim();
    // same miejsca, bez numerów zleceń (31.12.2026): czekające zlecenia, potem ostatnio odwiedzane
    const zPracy = p => { const w = wsz.find(x => p.firma && sama(p.firma, x)); return w ? zM(w) : { gdzie: p.firma || p.miejsce, stacja: '', miejsce: p.firma || p.miejsce }; };
    const dodaj = (m, max) => { if (l.length < max && m.gdzie && !byl[m.gdzie] && (!t || pl(m.gdzie).indexOf(t) >= 0)) { byl[m.gdzie] = 1; l.push(m); } };
    const prace = D.prace || [];
    prace.filter(p => /^(zlecenie|czeka_na_czas)$/.test(p.status) && !p.st).slice(-12).reverse().forEach(p => dodaj(zPracy(p), 3));
    prace.filter(p => p.st && p.firma).sort((a, b) => a.d < b.d ? 1 : a.d > b.d ? -1 : 0).forEach(p => { const m = zPracy(p); if (wsz.some(x => sama(p.firma, x))) dodaj(m, 7); });
    if (t && window.miejscaMoje) miejscaMoje().filter(x => pl(x.n).indexOf(t) >= 0).slice(0, 2).forEach(x => dodaj({ gdzie: x.n, stacja: '', miejsce: x.n }, 9));
    if (t) wsz.forEach(w => { if (t.split(/\s+/).every(s => pl(w.nazwa + ' ' + w.miasto + ' ' + w.adres).indexOf(s) >= 0)) { const m = zM(w); if (l.length < 9 && !byl[m.gdzie]) { byl[m.gdzie] = 1; l.push(m); } } });
    return l;
  }
  let PODP = [];
  function sugRys(i, q) {
    document.querySelectorAll('.ns-s').forEach(x => { x.innerHTML = ''; });
    const e = document.getElementById('nsS' + i); if (!e) return;
    PODP = podpowiedzi(q);
    e.innerHTML = sugPil(i);
  }
  const sugPil = i => PODP.map((m, j) => '<button class="pill" onpointerdown="event.preventDefault()" onclick="nsWybierz(' + i + ',' + j + ')">' + esc(m.gdzie) + '</button>').join('');
  window.nsGdzie = (e, i, fokus) => { const k = S.z.kroki[i]; if (!fokus) { k.gdzie = e.value; e.closest('.ns-t').classList.toggle('ma', !!e.value); k.stacja = k.miejsce = ''; zmiana(); clearTimeout(S.kmT); S.kmT = setTimeout(odswKm, 700); } sugRys(i, fokus && k.stacja ? '' : e.value); };
  window.nsWybierz = (i, j) => { const m = PODP[j], k = S.z.kroki[i]; if (!m) return;
    Object.assign(k, { gdzie: m.gdzie, stacja: m.stacja, miejsce: m.miejsce });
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
    zwPrzedNowym();
    S.z.kroki.push(t === 'praca' ? { id: uid(), t: 'praca', gdzie: '', stacja: '', miejsce: '', czas: '', km: '', zl: [zlN()] } : { id: uid(), t: 'zajazd', rodz: '', opis: '', czas: '', km: '', wyjazd: '' });
    zmiana(); rys(); const e = document.getElementById('nsK' + (S.z.kroki.length - 1)); if (e) e.scrollIntoView({ behavior: 'smooth', block: 'center' }); };
  // przerwa w domu (dyżur): godzina i licznik powrotu przechodzą do przerwy, wieczorny „Powrót” wpisuje się na nowo
  const przerwaJest = () => LS.get('demo') === '1' || !!(typeof D !== 'undefined' && D && Array.isArray(D.funkcje) && D.funkcje.indexOf('przerwaDom') >= 0);
  window.nsPrzerwa = () => { const p = S.z.powrot;
    zwPrzedNowym();
    S.z.kroki.push({ id: uid(), t: 'zajazd', dom: 1, rodz: 'Dom', opis: '', czas: p.czas || '', km: p.km || '', wyjazd: '' });
    S.z.powrot = { wyjazd: '', czas: '', km: '' };
    zmiana(); rys(); const e = document.getElementById('nsK' + (S.z.kroki.length - 1)); if (e) e.scrollIntoView({ behavior: 'smooth', block: 'center' }); };
  window.nsUsun = i => { const k = S.z.kroki.splice(i, 1)[0]; zmiana(); rys(); toastAkcja('Usunięte: ' + (k.gdzie || k.rodz || 'miejsce'), 'Cofnij', () => { S.z.kroki.splice(i, 0, k); zmiana(); if (TAB === 'notes') rys(); }); };
  window.nsGora = i => { const l = S.z.kroki; l.splice(i - 1, 0, l.splice(i, 1)[0]); zmiana(); rys(); };
  window.nsDrugi = i => { const l = S.z.kroki[i].zl; l.push(zlN(l[l.length - 1].do)); zmiana(); rys(); };
  window.nsDrugiUsun = (i, j) => { S.z.kroki[i].zl.splice(j, 1); zmiana(); rys(); };
  window.nsTyp = (i, j, t) => { S.z.kroki[i].zl[j].typ = t; zmiana(); rys(); };
  window.nsFl = (i, j, f) => { const r = S.z.kroki[i].zl[j]; if (f === 'bez') r.bez = r.bez ? 0 : 1; else r.fl = r.fl.indexOf(f) >= 0 ? r.fl.filter(x => x !== f) : r.fl.concat(f); zmiana(); rys(); };
  window.nsPrem = i => { const k = S.z.kroki[i]; if (k.prem) delete k.prem; else k.prem = 1; zmiana(); rys(); };
  window.nsRodz = (i, r) => { S.z.kroki[i].rodz = r; zmiana(); rys(); };

  /* ---------- zwijanie kart (27.12.2026) ----------
   * Stan tylko w telefonie (notesZw: id miejsca → 1 zwinięte, 0 otwarte), do dnia i do bota nic nie dochodzi. */
  const zwAll = () => js('notesZw', {});
  const zwKlucz = (k, i) => k.id || S.data + '#' + i;
  function zwUstaw(pary) { const m = zwAll(); pary.forEach(x => { delete m[x[0]]; m[x[0]] = x[1]; }); Object.keys(m).slice(0, -300).forEach(x => delete m[x]); LS.set('notesZw', JSON.stringify(m)); }
  function braki(k) {
    const b = [], dod = t => { if (b.indexOf(t) < 0) b.push(t); };
    if (k.dom) { if (!k.czas || !k.wyjazd) dod('godziny'); if (kmN(k.km) == null) dod('licznika'); return b; }
    if (k.t === 'zajazd') { if (!k.rodz) dod('co to'); if (!k.czas || !k.wyjazd) dod('godziny'); if (kmN(k.km) == null) dod('licznika'); return b; }
    if (!String(k.gdzie || '').trim()) dod('dokąd');
    if (!k.czas) dod('przyjazdu');
    k.zl.forEach(r => { if (!r.od || !r.do) dod('godziny'); if (r.typ === 'serwis' && !r.bez && !nrOk(r.nr)) dod('nr zlecenia'); });
    if (kmN(k.km) == null) dod('licznika');
    return b;
  }
  // przy otwarciu dnia i dodaniu kolejnego miejsca: wcześniejsze, kompletne zwijają się same
  function zwAuto() {
    const m = zwAll(), l = S.z.kroki;
    const nowe = l.map((k, i) => [zwKlucz(k, i), i < l.length - 1 && !braki(k).length ? 1 : 0]).filter(x => m[x[0]] === undefined);
    if (nowe.length) zwUstaw(nowe);
  }
  function zwPrzedNowym() { const m = zwAll(); zwUstaw(S.z.kroki.map((k, i) => [zwKlucz(k, i), braki(k).length ? m[zwKlucz(k, i)] || 0 : 1])); }
  window.nsZwin = i => { const k = S.z.kroki[i]; if (!k) return; const key = zwKlucz(k, i), b = braki(k); if (!zwAll()[key] && b.length) return toast('Najpierw uzupełnij – brak: ' + b.join(', '));
    zwUstaw([[key, zwAll()[key] ? 0 : 1]]); rys();
    const e = document.getElementById('nsK' + i); if (e) e.scrollIntoView({ block: 'nearest' }); };
  const tytul = (i, t) => '<button class="ns-tyt" aria-expanded="true" onclick="nsZwin(' + i + ')"><b>' + (i + 1) + '. ' + t + '</b><span class="ns-strz g">' + I('back') + '</span></button>';
  function zwinieta(k, i) {
    const zakres = (a, b) => a || b ? (a || '?') + '–' + (b || '?') : '';
    let co, dol;
    if (k.dom) { co = ['Przerwa w domu']; dol = [zakres(k.czas, k.wyjazd)]; }
    else if (k.t === 'zajazd') { co = ['Zajazd', k.rodz, k.opis]; dol = [zakres(k.czas, k.wyjazd), k.prem ? 'km i godziny' : 'tylko km']; }
    else {
      const mn2 = k.zl.reduce((a, r) => a + ileMn(r.od, r.do), 0), nr = k.zl.filter(r => !r.bez && nrOk(r.nr)).map(r => r.nr);
      const uniq = l => l.filter((x, j) => x && l.indexOf(x) === j);
      co = [k.gdzie || 'Praca'].concat(uniq(k.zl.map(r => TYP[r.typ])), uniq([].concat(...k.zl.map(r => r.fl.map(f => (FL.find(x => x[0] === f) || [])[1])))));
      dol = [zakres(k.zl[0].od, k.zl[k.zl.length - 1].do), mn2 ? godz(mn2) : '', nr.length ? 'nr ' + nr.join(', ') : ''];
    }
    const b = braki(k), t = l => esc(l.filter(Boolean).join(' · '));
    return '<button class="card ns-k ns-zw' + (k.t === 'zajazd' ? ' ns-zaj' : '') + '" id="nsK' + i + '" aria-expanded="false" onclick="nsZwin(' + i + ')">' +
      '<span class="g"><b>' + (i + 1) + '. ' + t(co) + '</b><small>' + t(dol) + '</small>' + (b.length ? '<small class="ns-brak">brak: ' + b.join(', ') + '</small>' : '') + '</span>' +
      '<span class="ns-strz">' + I('back') + '</span></button>';
  }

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
    if (zwAll()[zwKlucz(k, i)]) { if (!braki(k).length) return zwinieta(k, i); zwUstaw([[zwKlucz(k, i), 0]]); }
    const gora = i ? '<button class="ib ns-g" aria-label="Przesuń wyżej" onclick="nsGora(' + i + ')">' + I('back') + '</button>' : '';
    const kosz = gora + '<button class="ib" aria-label="Usuń to miejsce" onclick="nsUsun(' + i + ')">' + I('trash') + '</button>', b = 'kroki.' + i;
    if (k.dom) return '<div class="card ns-k ns-zaj" id="nsK' + i + '"><div class="ns-h">' + tytul(i, 'Przerwa w domu') + kosz + '</div>' +
      '<div class="nt-2">' + fCzas(b + '.czas', 'W domu od') + fCzas(b + '.wyjazd', 'Znowu wyjazd') + '</div>' +
      '<div class="nt-2">' + fKm(b + '.km', 'Licznik') + '<div></div></div><div class="note">Czas w domu nie liczy się do godzin.</div></div>';
    if (k.t === 'zajazd') return '<div class="card ns-k ns-zaj" id="nsK' + i + '"><div class="ns-h">' + tytul(i, 'Zajazd') + '<span class="pill">' + (k.prem ? 'km i godziny' : 'tylko km') + '</span>' + kosz + '</div>' +
      '<div class="ns-f" data-rodz="' + i + '">' + rodzaje(k).map(r => pil(k.rodz === r, r, "nsRodz(" + i + ",'" + jsq(r) + "')")).join('') + '</div>' +
      '<div class="nt-2">' + fCzas(b + '.czas', 'Przyjazd') + fCzas(b + '.wyjazd', 'Wyjazd') + '</div>' +
      '<div class="nt-2">' + fKm(b + '.km', 'Licznik') + fTxt(b + '.opis', 'Co tam', 'np. śruby') + '</div>' +
      '<button class="ns-m' + (k.prem ? ' on' : '') + '" aria-pressed="' + !!k.prem + '" onclick="nsPrem(' + i + ')">' + (k.prem ? '✓ godziny liczą się do premii' : 'licz też godziny do premii') + '</button></div>';
    return '<div class="card ns-k" id="nsK' + i + '"><div class="ns-h">' + tytul(i, 'Praca') + (window.miejscaJest && miejscaJest() ? '<button class="ib ns-pin" aria-label="Zapisz położenie tej stacji" onclick="nsPin(' + i + ')">' + I('pin') + '</button>' : '') + kosz + '</div>' +
      '<label>Dokąd (SP, miasto, nazwa)</label><div class="ns-t' + (k.gdzie ? ' ma' : '') + '"><input class="as-in" autocomplete="off" data-p="' + b + '.gdzie" value="' + esc(k.gdzie || '') + '" placeholder="1467 albo Kościan" onfocus="nsGdzie(this,' + i + ',1)" oninput="nsGdzie(this,' + i + ')">' + krzyzyk(b + '.gdzie') + '</div>' +
      '<div class="ns-f ns-s" id="nsS' + i + '"></div>' +
      '<div class="nt-2">' + fCzas(b + '.czas', 'Przyjazd') + fKm(b + '.km', 'Licznik') + '</div>' +
      k.zl.map((r, j) => zlecenie(k, i, r, j)).join('') +
      '<button class="ns-dod" onclick="nsDrugi(' + i + ')">' + I('plus', 1) + 'drugi numer tutaj</button></div>';
  }
  function prywatny(q, i) {
    const b = 'pryw.' + i;
    return '<div class="card ns-k ns-pr" id="nsP' + i + '"><div class="ns-h"><b>Wyjazd prywatny</b><span class="pill">poza premią</span><button class="ib" aria-label="Usuń wyjazd prywatny" onclick="nsPrUsun(' + i + ')">' + I('trash') + '</button></div>' +
      '<div class="nt-2">' + fKm(b + '.km0', 'Licznik przed') + fKm(b + '.km1', 'Licznik po') + '</div>' +
      '<div class="nt-2">' + fCzas(b + '.czas', 'Wyjazd') + fCzas(b + '.powrot', 'Powrót') + '</div>' + fTxt(b + '.co', 'Dokąd', 'niekoniecznie') +
      '<div class="note" id="nsPl' + i + '">' + prOpis(q) + '</div></div>';
  }
  const rodzaje = k => { const m = window.miejscaMoje ? miejscaMoje().map(x => x.n) : [], w = RODZ.slice(0, 4).filter(r => !m.some(x => pl(x) === pl(r))); return m.concat(w, k.rodz && m.concat(w).indexOf(k.rodz) < 0 && k.rodz !== 'Inne' ? [k.rodz] : [], ['Inne']); };
  const stan = () => S.wysyla ? 'zapisuję…' : S.z.wys ? 'zapisany w systemie' : pusty(S.z) ? 'pusty' : S.zle ? '⚠️ nie zapisano w telefonie' : chmura() && !S.z.nw && S.z.ts ? 'szkic w chmurze' : 'szkic w telefonie';
  const przycisk = () => (S.wysyla ? 'Zapisuję…' : I('check', 1) + (S.mimo ? 'Mimo to zapisz' : S.z.wys ? 'Zapisany' : 'Zapisz dzień'));
  function stopka() { const s = document.getElementById('nsStan'), b = document.getElementById('nsZap'); if (s) s.textContent = stan(); if (b) { b.innerHTML = przycisk(); b.disabled = S.wysyla || !!S.z.wys || pusty(S.z); } const u = document.getElementById('nsKosz'); if (u) { u.style.display = jestSzkic() ? '' : 'none'; u.innerHTML = koszTxt(); } }
  // szkic dnia można wyrzucić; dzień już zapisany w systemie wraca wtedy do zapisanej wersji
  const naSrv = () => (srv().dni || []).some(z => z.data === S.data);
  const jestSzkic = () => !S.wysyla && !S.z.wys && !pusty(S.z);
  const koszTxt = () => I('trash', 1) + (naSrv() ? 'Przytrzymaj, aby odrzucić zmiany' : 'Przytrzymaj, aby usunąć szkic');
  // kasowanie tylko po przytrzymaniu 2 s; zwykłe dotknięcie, przewijanie i zjechanie palcem nic nie robią
  let trzym = null;
  window.nsKoszStart = (b, e) => {
    nsKoszStop();
    if (e.button || !jestSzkic()) return;
    const r = b.getBoundingClientRect(), x = e.clientX, y = e.clientY, data = S.data;
    const ruch = m => { if (Math.hypot(m.clientX - x, m.clientY - y) > 14 || m.clientX < r.left || m.clientX > r.right || m.clientY < r.top || m.clientY > r.bottom) nsKoszStop(); };
    b.classList.add('trzyma');
    document.addEventListener('pointermove', ruch, true);
    trzym = { b, ruch, t: setTimeout(() => { nsKoszStop(); if (b.isConnected && S.data === data) { try { navigator.vibrate(60); } catch (err) {} nsSzkicUsun(); } }, 2000) };
  };
  window.nsKoszStop = () => { if (!trzym) return; clearTimeout(trzym.t); trzym.b.classList.remove('trzyma'); document.removeEventListener('pointermove', trzym.ruch, true); trzym = null; };
  window.nsSzkicUsun = () => {
    if (!jestSzkic()) return;
    const data = S.data, z = S.z, zapis = f => { const m = szkice(); f(m); zapiszSzkice(m); if (S.data === data) { wczytaj(data); if (TAB === 'notes') rys(1); } };
    const t = naSrv() ? 'Wróciła zapisana wersja dnia' : 'Szkic usunięty';
    zapis(m => { delete m[data]; }); znacznik(data, 0);
    toastAkcja(t, 'Cofnij', () => { z.ts = Date.now(); z.nw = 1; bezZnacznika(data); zapis(m => { m[data] = z; }); zaChwile(); });
  };

  function widok() {
    if (!S.z) wczytaj(dzisIso());
    zwAuto();
    setTimeout(swieze, 50); setTimeout(podswietl, 0); setTimeout(odswKm, 0); setTimeout(synchro, 100); szacuj();
    LS.set('notesTu', S.data + '|' + Date.now());
    const z = S.z, jutro = S.data >= dzisIso();
    return '<div class="phead"><button class="ib" aria-label="Wróć" onclick="go(\'dzis\')">' + I('back') + '</button><div><b>Dziennik</b><span id="nsStan">' + stan() + '</span></div>' +
      '<button class="btn2 ns-prz" onclick="go(\'przejazdy\')">' + I('route', 1) + 'Przejazdy</button></div>' +
      '<div class="ns-d"><button class="ib" aria-label="Poprzedni dzień" onclick="nsDzien(-1)">' + I('back') + '</button>' +
      '<label>' + esc(dzienTxt(S.data)) + '<input type="date" value="' + S.data + '" onchange="nsData(this.value)" onclick="try{this.showPicker()}catch(e){}"></label>' +
      '<button class="ib ns-n" aria-label="Następny dzień"' + (jutro ? ' disabled' : '') + ' onclick="nsDzien(1)">' + I('back') + '</button></div>' +
      '<div class="card ns-k"><div class="ns-h"><b>Wyjazd z domu</b></div><div class="nt-2">' + fCzas('dom.czas', 'Godzina') + fKm('dom.km', 'Licznik') + '</div></div>' +
      z.kroki.map(krok).join('') +
      '<div class="ns-2"><button class="btn2" onclick="nsDodaj(\'praca\')">' + I('plus', 1) + 'Praca</button><button class="btn2" onclick="nsDodaj(\'zajazd\')">' + I('plus', 1) + 'Zajazd</button></div>' +
      (przerwaJest() && z.kroki.some(k => k.t === 'praca') ? '<button class="btn2 ns-prd" onclick="nsPrzerwa()">' + I('plus', 1) + 'Byłem w domu i jadę dalej</button>' : '') +
      '<div class="card ns-k"><div class="ns-h"><b>Powrót do domu</b></div><div class="nt-2">' + fCzas('powrot.wyjazd', 'Wyjazd') + fCzas('powrot.czas', 'W domu') + '</div>' +
      '<div class="nt-2">' + fKm('powrot.km', 'Licznik') + fTxt('uw', 'Notatka', '') + '</div></div>' +
      z.pryw.map(prywatny).join('') + (prJest() ? '<button class="btn2 ns-prd" onclick="nsPrDodaj()">' + I('plus', 1) + 'Wyjazd prywatny</button>' : '') +
      '<div id="nsSuma">' + sumaDnia() + '</div>' +
      '<button class="btn ns-zap" id="nsZap" onclick="nsZapisz()"' + (S.wysyla || z.wys || pusty(z) ? ' disabled' : '') + '>' + przycisk() + '</button>' +
      '<button class="ns-dod ns-kosz" id="nsKosz" onpointerdown="nsKoszStart(this,event)" onpointerup="nsKoszStop()" onpointercancel="nsKoszStop()" onpointerleave="nsKoszStop()" oncontextmenu="return false"' + (jestSzkic() ? '' : ' style="display:none"') + '>' + koszTxt() + '</button>' +
      '<div class="note" style="text-align:center;margin:8px 0 18px">Zajazd: kilometry liczą się do premii, godziny tylko po zaznaczeniu. Poza premią są tylko wyjazdy prywatne.</div>' +
      (window.notatnikFoto ? '<div class="card nt"><h3>' + I('cal', 1) + 'Strona z papierowego notesu</h3>' + notatnikFoto() + '</div>' : '');
  }

  /* ---------- zapis ---------- */
  function bledy(z) {
    const b = [], pr = z.kroki.filter(k => k.t === 'praca');
    if (!z.kroki.length && !z.pryw.length) b.push('Dodaj pracę albo zajazd');
    z.pryw.forEach(q => { if (kmN(q.km0) == null || kmN(q.km1) == null) b.push('Wyjazd prywatny: wpisz licznik przed i po'); else if (!prKm(q)) b.push('Wyjazd prywatny: licznik po musi być większy niż przed'); });
    if ((pr.length || z.kroki.some(k => k.prem)) && !z.dom.czas) b.push('Wpisz godzinę wyjazdu z domu');
    z.kroki.forEach((k, i) => {
      const n = (i + 1) + '. ';
      if (k.t === 'zajazd') { if (!k.rodz) b.push(n + 'wybierz, co to za zajazd'); else if (k.prem && (mn(k.czas) == null || mn(k.wyjazd) == null)) b.push(n + 'godziny do premii: wpisz przyjazd i wyjazd'); else if (k.prem && mn(k.wyjazd) < mn(k.czas)) b.push(n + 'wyjazd jest przed przyjazdem'); return; }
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
    const u = []; let g = null, zle = false; if (!z.kroki.length) return u;
    [z.dom.czas].concat(...z.kroki.map(k => k.t === 'praca' ? [k.czas].concat(...k.zl.map(r => [r.od, r.do])) : [k.czas, k.wyjazd]), [z.powrot.wyjazd, z.powrot.czas]).forEach(t => { const m = mn(t); if (m == null) return; if (g != null && m < g) zle = true; g = m; });
    if (zle) u.push('godziny nie idą po kolei');
    if (kolejne().some(p => /<i>/.test(roznica(p)))) u.push('licznik jest mniejszy niż poprzednio');
    if (z.dom.km === '' || z.dom.km == null) u.push('brak licznika przy wyjeździe z domu');
    const bezKm = z.kroki.map((k, i) => k.t === 'praca' && kmN(k.km) == null ? i + 1 : 0).filter(Boolean); if (bezKm.length) u.push('brak licznika w miejscu ' + bezKm.join(' i '));
    if (z.powrot.czas && kmN(z.powrot.km) == null) u.push('brak licznika w domu');
    if (!z.powrot.czas) u.push('brak godziny powrotu do domu');
    return u;
  }
  // pewność przy zapisie: każda godzina dnia co 15 minut, także ze starego szkicu
  function kwadranse(z) {
    const o = (x, l) => { if (x) l.forEach(k => { const v = x[k] ? kw(x[k]) : ''; if (x[k] && v && v !== x[k]) x[k] = v; }); };
    o(z.dom, ['czas']); o(z.powrot, ['wyjazd', 'czas']); (z.pryw || []).forEach(q => o(q, ['czas', 'powrot']));
    (z.kroki || []).forEach(k => { o(k, ['czas', 'wyjazd']); (k.zl || []).forEach(r => o(r, ['od', 'do'])); });
  }
  window.nsZapisz = function () {
    if (S.wysyla) return;
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    const z = S.z; kwadranse(z); const b = bledy(z); if (b.length) { const nb = parseInt(b[0], 10) - 1, kb = z.kroki[nb];   // błąd w zwiniętej karcie: najpierw ją otwórz
      if (kb && zwAll()[zwKlucz(kb, nb)]) nsZwin(nb); return toast(b[0]); }
    const u = uwagi(z), klucz = u.join();
    if (u.length && S.mimo !== klucz) { S.mimo = klucz; stopka(); return toast('Sprawdź: ' + u.join(', ')); }
    if (!notesJest()) return wkrotce('Dziennik');
    z.rid = z.rid || uid();   // ten sam rid przy powtórce po zerwanym zasięgu – serwer nie zapisze dnia drugi raz
    schowaj();
    const w = JSON.parse(JSON.stringify(z)), data = S.data, rid = z.rid; ['wys', 'rid', 'domAuto', 'ts', 'nw', 'od0'].forEach(k => delete w[k]); if (!w.pryw.length) delete w.pryw; else w.pryw.forEach(q => { if (!q.l100 && spal()) q.l100 = Math.round(spal() * 100) / 100; });
    w.kroki.forEach(k => { if (k.t === 'praca') Object.assign(k, miejsceZ(k)); });
    const doBota = Object.assign({}, w, { kroki: w.kroki.map(zajDoBota) }), wPremii = z => ((z || {}).kroki || []).some(k => k.t === 'praca' || k.prem), byloWPremii = wPremii(srv().dni.find(x => x.data === data));
    S.wysyla = true; stopka();
    api('notatnikDzien', { rid: rid, dzien: JSON.stringify(doBota) }).then(j => {
      const r = j.wynik || {}; S.wysyla = false;
      if (r.bledy) { stopka(); return toast(r.bledy[0]); }
      if (!r.zapisane) throw new Error('serwer nie potwierdził zapisu');
      const m = szkice();
      if (m[data] && m[data].rid === rid) { m[data].wys = 1; delete m[data].nw; delete m[data].od0; zapiszSzkice(m); znacznik(data, 1); m[data].ts = usuniete()[data].ts; zapiszSzkice(m); if (S.data === data) S.z = m[data]; }
      const c = srv(); c.dni = c.dni.filter(x => x.data !== data).concat(w).sort((a, x) => a.data < x.data ? -1 : 1);
      const k = maxKm(w); if (k != null && (!c.ost || data >= c.ost.data)) c.ost = { data: data, km: k };
      LS.set('przejazdyCache', JSON.stringify(c));
      if (prJest()) prPobierz(1);
      if (TAB === 'notes') rys();
      if (!wPremii(w)) r.komunikaty = (r.komunikaty || []).filter(t => /⚠️/.test(t)).concat(byloWPremii ? '⚠️ W arkuszu Dane została praca z poprzedniego zapisu tego dnia. Usuń ją tam, jeśli nie ma iść do premii.' : []).concat(w.kroki.length ? '✅ Dzień zapisany. Kilometry zajazdów wejdą do premii razem z następną pracą.' : '✅ Dzień zapisany w Przejazdach.');
      notatnikPoZapisie(dt(data), r); load();
    }).catch(e => { S.wysyla = false; stopka(); toast(/Nieznan/.test(e.message) ? MIEKKO : e.message + '. Szkic został w telefonie.'); });
  };

  /* ---------- karta na Dziś ---------- */
  // 25.12.2026: przyciski na samej górze ekranu Dziś (nad kolumną), a w karcie niżej tylko to, co czeka
  window.notesGora = function () {
    if (!notesJest()) return '';
    setTimeout(synchro, 100);
    const m = szkice(), dz = dzisIso(), z = m[dz], stare = Object.keys(m).filter(k => k < dz && !m[k].wys && !pusty(m[k])).sort(), n = z ? (z.kroki || []).length : 0;
    const st = z && z.wys ? 'dzień zapisany' : z && !pusty(z) ? 'szkic: ' + (!n && (z.pryw || []).length ? 'wyjazd prywatny' : n ? n + (n === 1 ? ' miejsce' : n < 5 ? ' miejsca' : ' miejsc') : 'wyjazd') : '';
    return '<div class="ns-2 ns-2k"><button class="btn" onclick="notesOtworz(\'' + dz + '\')">' + I('pen', 1) + '<span>Dziennik' + (st ? '<small>' + st + '</small>' : '') + '</span></button><button class="btn2" onclick="go(\'przejazdy\')">' + I('route', 1) + 'Przejazdy</button></div>' +
      stare.map(k => '<div class="card row nt-cz ns-st" onclick="notesOtworz(\'' + k + '\')"><div class="g"><b>' + esc(dt(k)) + ' niezapisany</b></div><span class="pill o">dokończ</span></div>').join('');
  };
  window.notesKarta = () => prNaDzis();

  /* ================= WYJAZDY PRYWATNE I PALIWO ZE SWOICH (bot: ZzPrywatne.gs) =================
   * Do zatankowania = suma (km × l/100) − zatankowane ze swoich. Spalanie: pomiar tego auta z modułu Paliwo, a gdy go nie ma – wpisane ręcznie.
   * Każdy wyjazd pamięta spalanie z dnia zapisu (l100), więc stare rozliczenie nie zmienia się po nowym pomiarze. */
  const prJest = () => LS.get('demo') === '1' || !!(typeof D !== 'undefined' && D && Array.isArray(D.funkcje) && D.funkcje.indexOf('prywatne') >= 0);
  const pr = () => S.pr || (S.pr = Object.assign({ l: [], t: [], spal: null }, js('prywCache', {})));
  const l1 = x => (Math.round(x * 10) / 10).toFixed(1).replace('.', ',');
  const liczba = v => { const x = parseFloat(String(v || '').replace(',', '.')); return x > 0 ? x : 0; };
  function prUstaw(w) { S.pr = { l: w.l || [], t: w.t || [], spal: w.spal || null }; HIST = null; LS.set('prywCache', JSON.stringify(S.pr)); }
  function prPobierz(juz) {
    if (!prJest() || (!juz && Date.now() - (S.prT || 0) < 60000)) return; S.prT = Date.now();
    api('prywatne', { akcja: 'lista' }).then(j => { const a = JSON.stringify(pr()); prUstaw(j.wynik || {}); if (JSON.stringify(S.pr) !== a && TAB === 'przejazdy' && !prPisze()) renderTlo(false); }).catch(() => { S.prT = 0; });
  }
  const prPisze = () => { const a = document.activeElement; return !!(a && /^nsPr[LS]$/.test(a.id)); };
  // pomiar tylko dla auta z ostatniego tankowania i tylko, gdy to na pewno to auto (licznik w pobliżu); własne litry dolicza do zużycia
  function spalPomiar() {
    const p = ((typeof D !== 'undefined' && D && D.paliwo) || []).slice().sort((a, b) => (a.d + a.g).localeCompare(b.d + b.g)), o = p[p.length - 1]; if (!o) return null;
    const pc = ((typeof D !== 'undefined' && D && D.prace) || []).filter(x => x.km).sort((a, b) => a.d < b.d ? 1 : -1)[0], teraz = (S.z && maxKm(S.z)) || (srv().ost || {}).km || (pc && pc.km) || null; if (teraz != null && o.km && Math.abs(teraz - o.km) > 20000) return null;
    let km = 0, l = 0;
    p.filter(x => x.rej === o.rej && x.kmOd > 0 && x.zuz > 0).forEach(x => { const b = p.find(y => y.rej === x.rej && y.km === x.km - x.kmOd); km += x.kmOd; l += x.kmOd * x.zuz / 100 + (b ? suma(pr().t.filter(t => t.d > b.d && t.d <= x.d), t => t.l) : 0); });
    return km ? l / km * 100 : null;
  }
  const spal = () => spalPomiar() || pr().spal || null;
  function saldo() { const s = spal(); let brak = 0, l = 0; pr().l.forEach(q => { const x = q.l100 || s; if (x) l += q.km * x / 100; else brak += q.km; }); const t = suma(pr().t, x => x.l); return { l: Math.round((l - t) * 10) / 10, brak: brak }; }
  const prOpis = q => { const k = prKm(q), s = q.l100 || spal(); return !k ? 'Te kilometry nie idą do premii.' : k + ' km nie idzie do premii' + (s ? ' · ze swoich ' + l1(k * s / 100) + ' l' : ''); };
  function prPole(i) {
    const q = S.z.pryw[i], e = document.getElementById('nsPl' + i); if (e) e.textContent = prOpis(q);
    if (!S.z.kroki.length && S.z.domAuto !== 0 && prKm(q)) wpisz('dom.km', String(maxPryw()));   // prywatnie przed pracą: do pracy jedzie już z większym licznikiem
  }
  const maxPryw = () => Math.max.apply(null, S.z.pryw.map(q => kmN(q.km1) || 0));
  window.nsPrDodaj = () => { const k = maxKm(S.z) != null ? maxKm(S.z) : kmPrzed(S.data); S.z.pryw.push({ id: uid(), km0: k == null ? '' : String(k), km1: '', czas: '', powrot: '', co: '' }); zmiana(); rys(); const e = document.getElementById('nsP' + (S.z.pryw.length - 1)); if (e) e.scrollIntoView({ behavior: 'smooth', block: 'center' }); };
  window.nsPrUsun = i => { const q = S.z.pryw.splice(i, 1)[0]; zmiana(); rys(); toastAkcja('Usunięty wyjazd prywatny', 'Cofnij', () => { S.z.pryw.splice(i, 0, q); zmiana(); if (TAB === 'notes') rys(); }); };
  function prNaDzis() {
    if (!prJest()) return ''; setTimeout(prPobierz, 80); const s = saldo();
    return s.l > 0 ? '<div class="row nt-cz" onclick="go(\'przejazdy\')"><div class="g"><b>Zatankuj ze swoich ' + l1(s.l) + ' l</b><div class="mute">za wyjazdy prywatne</div></div></div>' : '';
  }
  function prKarta() {
    const p = pr(); if (!prJest() || (!p.l.length && !p.t.length)) return '';
    const s = saldo(), pom = spalPomiar(), km = suma(p.l, x => x.km), t = suma(p.t, x => x.l);
    return '<div class="card" id="nsPal"><h3>' + I('fuel', 1) + 'Paliwo za wyjazdy prywatne</h3>' +
      (s.brak ? '<div>Wpisz spalanie auta, wtedy policzę litry za ' + s.brak + ' km.</div>' : '<div class="ns-pal"><b>' + l1(Math.abs(s.l)) + ' l</b><span class="mute">' + (s.l > 0 ? 'do zatankowania ze swoich' : s.l < 0 ? 'zatankowane na zapas' : 'wszystko rozliczone') + '</span></div>') +
      '<div class="mute">' + km + ' km prywatnie' + (spal() ? ' · ' + l1(spal()) + ' l/100' : '') + (t ? ' · zatankowane ' + l1(t) + '&nbsp;l' : '') + '</div>' +
      (pom ? '' : '<div class="ns-pf"><span class="mute">Spalanie, l/100</span><input class="as-in" id="nsPrS" inputmode="decimal" autocomplete="off" placeholder="np. 8,5" value="' + (p.spal ? String(p.spal).replace('.', ',') : '') + '"><button class="btn2" onclick="nsPrSpal()">Zapisz</button></div>') +
      (s.brak ? '' : '<div class="ns-pf"><span class="mute">Litry</span><input class="as-in" id="nsPrL" inputmode="decimal" autocomplete="off" placeholder="0,0" value="' + (s.l > 0 ? l1(s.l) : '') + '"><button class="btn" onclick="nsPrTank()">Zatankowałem</button></div>') +
      p.t.slice().sort((a, b) => a.d < b.d ? 1 : -1).slice(0, 5).map(x => '<div class="row"><div class="g">' + esc(dt(x.d)) + ' <span class="mute">ze swoich</span></div><b>' + l1(x.l) + ' l</b><button class="ib" aria-label="Usuń tankowanie" onclick="nsPrTankUsun(\'' + jsq(x.id) + '\')">' + I('trash') + '</button></div>').join('') + '</div>';
  }
  function prWyslij(par, ok) { if (S.prW) return; S.prW = 1; api('prywatne', par).then(j => { prUstaw(j.wynik || {}); S.prId = ''; toast(ok); if (TAB === 'przejazdy') rys(); }).catch(e => toast(e.message)).then(() => { S.prW = 0; }); }
  window.nsPrSpal = () => { const v = liczba(document.getElementById('nsPrS').value); if (v < 3 || v > 40) return toast('Wpisz spalanie od 3 do 40 l/100 km'); prWyslij({ akcja: 'spal', v: v }, 'Zapisane'); };
  window.nsPrTank = () => { const v = liczba(document.getElementById('nsPrL').value); if (!v || v >= 200) return toast('Wpisz litry'); S.prId = S.prId || uid(); prWyslij({ akcja: 'tank', id: S.prId, d: dzisIso(), l: v }, 'Zapisane: ' + l1(v) + ' l'); };
  window.nsPrTankUsun = id => { const x = pr().t.find(t => t.id === id); if (!x) return; prWyslij({ akcja: 'usunTank', id: id }, 'Usunięte'); };

  /* ================= MOJE PRZEJAZDY ================= */
  // dzień z aplikacji → odcinki [{co, dokad, nr, pl, wy, prz, od, do, km, o, not}]
  function odcinki(z) {
    const l = []; let k0 = kmN((z.dom || {}).km), wy = mn((z.dom || {}).czas);
    const o = km => { if (km == null) return null; const r = k0 == null ? null : km - k0 - prMiedzy(z, k0, km); k0 = km; return r != null && r >= 0 && r < 1500 ? r : null; };
    (z.kroki || []).forEach(k => { const km = kmN(k.km), prz = mn(k.czas), r0 = o(km);
      if (k.t === 'praca') (k.zl || []).forEach((r, j) => { const od = mn(r.od) != null ? mn(r.od) : (j ? null : prz), d = mn(r.do);
        l.push({ co: TYP[r.typ] || 'Serwis', dokad: k.gdzie, nr: r.bez ? 'bez raportu' : nrOk(r.nr) ? r.nr : '', pl: 1, m: k.id, wy: j ? null : wy, prz: j ? null : prz, od: od, do: d, km: km, o: j ? null : r0, not: '' }); if (d != null) wy = d; });
      else { const d = mn(k.wyjazd); l.push({ co: 'Zajazd', dokad: k.rodz || 'Inne', nr: '', pl: 0, g: k.prem ? 1 : 0, m: k.id, wy: wy, prz: prz, od: prz, do: d, km: km, o: r0, not: k.opis || '' }); wy = d != null ? d : prz; } });
    const p = z.powrot || {}, km = kmN(p.km), prz = mn(p.czas);
    if (prz != null || km != null) l.push({ co: 'Powrót', dokad: 'Dom', nr: '', pl: -1, wy: mn(p.wyjazd) != null ? mn(p.wyjazd) : wy, prz: prz, km: km, o: o(km), not: '' });
    (z.pryw || []).forEach(q => l.push({ co: 'Prywatny', dokad: q.co || 'Wyjazd prywatny', nr: '', pl: 2, m: q.id, wy: mn(q.czas), prz: mn(q.powrot), od: null, do: null, km: kmN(q.km1), o: prKm(q), not: '' }));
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
        return { co: p.montaz ? 'Montaż' : p.p ? 'Przegląd' : 'Serwis', dokad: skrot(p.firma) + (p.miejsce ? (p.firma ? ' · ' : '') + p.miejsce : ''), nr: a ? +a[1] + '/' + a[2] : '', pl: 1, m: p.firma + p.miejsce, wy: p.wy, prz: null, od: p.st, do: p.ko, km: p.km || null, o: n && n - p.km < 1500 && l.findIndex(x => x.km === p.km) === l.indexOf(p) ? Math.max(0, n - p.km - prLista(p.km, n)) : null, not: '' }; }) }; });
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
    const z = zakres(), l = dni(z[0], z[1]), w = [].concat(...l.map(d => d.l)), zaj = w.filter(x => x.pl === 0), zajN = zaj.filter(x => !x.g), kmP = suma(w.filter(x => x.pl === 2), x => x.o), sl = x => x.pl === 2 ? 0 : x.o; prPobierz();
    const okr = [['dzis', 'Dziś'], ['tydz', 'Tydzień'], ['mies', 'Miesiąc'], ['daty', 'Daty']];
    let h = '<div class="phead"><button class="ib" aria-label="Wróć" onclick="go(\'dzis\')">' + I('back') + '</button><div><b>Przejazdy</b><span>' + dt(z[0]) + (z[0] === z[1] ? '' : ' – ' + dt(z[1])) + '</span></div></div>' +
      '<div class="seg">' + okr.map(o => '<button class="' + (S.okres === o[0] ? 'on' : '') + '" onclick="nsOkres(\'' + o[0] + '\')">' + o[1] + '</button>').join('') + '</div>' +
      (S.okres === 'daty' ? '<div class="nt-2 ns-k"><div><label>Od</label><input class="as-in" type="date" value="' + z[0] + '" onchange="nsZakres(\'od\',this.value)"></div><div><label>Do</label><input class="as-in" type="date" value="' + z[1] + '" onchange="nsZakres(\'doo\',this.value)"></div></div>' : '');
    if (!l.length) return h + '<div class="empty">Brak przejazdów w tym okresie</div>' + prKarta();
    h += '<div class="card"><div class="kpi ns-kpi"><div><b>' + lic(suma(w, sl)) + '</b><span>km' + (kmP ? ' służbowe' : '') + '</span></div><div><b>' + godz(suma(w.filter(x => x.pl === 1 || x.g), dl)).replace(' h', '') + '</b><span>praca, h</span></div>' +
      '<div><b>' + suma(l, obiekty) + '</b><span>obiekty</span></div><div><b>' + zaj.length + '</b><span>zajazdy' + (suma(zajN, dl) ? ' · ' + godz(suma(zajN, dl)) : '') + '</span></div>' + (kmP ? '<div><b>' + lic(kmP) + '</b><span>km prywatne</span></div>' : '') + '</div>' +
      '<button class="btn2" id="nsXl" onclick="nsExcel()">' + I('doc', 1) + 'Pobierz Excel</button></div>' + prKarta();
    return h + l.map(d => '<div class="card ns-dz"><h3' + (d.app ? ' onclick="notesOtworz(\'' + d.d + '\')"' : '') + '>' + esc(new Date(d.d + 'T12:00').toLocaleDateString('pl-PL', { weekday: 'short' }) + ' ' + d.d.slice(8) + '.' + d.d.slice(5, 7)) + (d.app ? I('edit', 1) : '') + '<span class="mute">' + [d.wy != null && d.do != null ? hm(d.wy) + '–' + hm(d.do) : '', suma(d.l, sl) ? suma(d.l, sl) + ' km' : ''].filter(Boolean).join(' · ') + '</span></h3>' +
      d.l.map(x => '<div class="row"><span class="ns-kr' + (x.pl === 1 ? ' p' : x.pl === 0 ? ' z' : x.pl === 2 ? ' v' : '') + '"></span><div class="g"><b>' + esc(x.dokad) + '</b> <span class="mute">' + esc([x.pl === -1 || x.pl === 2 ? '' : x.co, x.nr, x.g ? 'godziny w premii' : ''].filter(Boolean).join(' ')) + '</span>' +
        '<div class="mute">' + esc([x.wy != null ? 'wyjazd ' + hm(x.wy) : '', x.prz != null && x.prz !== x.od ? 'przyjazd ' + hm(x.prz) : '', x.od != null ? hm(x.od) + (x.do != null ? '–' + hm(x.do) : '') : '', x.not].filter(Boolean).join(' · ')) + '</div></div>' + (x.o != null ? '<span class="mute">' + x.o + ' km</span>' : '') + '</div>').join('') +
      (d.uw ? '<div class="note">' + esc(d.uw) + '</div>' : '') + '</div>').join('') +
      '<div class="note" style="margin-bottom:18px"><span class="ns-kr p"></span> płatne &nbsp; <span class="ns-kr z"></span> zajazd: tylko km' + (kmP ? ' &nbsp; <span class="ns-kr v"></span> prywatny' : '') + (l.some(d => !d.app) ? '<br>Dni bez ołówka są z tabeli prac: bez zajazdów i godziny powrotu, km razem z powrotem.' : '') + '</div>';
  }

  function xlsxLib() { return window.XLSX ? Promise.resolve() : new Promise((ok, nie) => { const s = document.createElement('script'); s.src = 'xlsx.mini.min.js'; s.onload = ok; s.onerror = () => nie(new Error('nie wczytano modułu Excela')); document.head.appendChild(s); }); }
  window.nsExcel = function () {
    const z = zakres(), l = dni(z[0], z[1]).reverse(), b = document.getElementById('nsXl'); if (b) b.disabled = true;
    xlsxLib().then(() => {
      const g = m => m == null ? '' : { t: 'n', v: m / 1440, z: 'h:mm' }, n = v => v == null ? '' : v;
      const A = [['Data', 'Co', 'Dokąd', 'Nr zlecenia', 'Płatne', 'Wyjazd', 'Przyjazd', 'Od', 'Do', 'Licznik', 'Km', 'Notatka']];
      l.forEach(d => { const dd = { t: 'n', v: Math.round(Date.UTC(+d.d.slice(0, 4), +d.d.slice(5, 7) - 1, +d.d.slice(8)) / 864e5) + 25569, z: 'dd.mm.yyyy' };
        d.l.forEach((x, i) => A.push([dd, x.co, x.dokad, x.nr, x.pl === 1 ? 'tak' : x.pl === 0 ? (x.g ? 'tak' : 'tylko km') : x.pl === 2 ? 'prywatne' : '', g(x.wy), g(x.prz), g(x.od), g(x.do), n(x.km), n(x.o), [x.not, i ? '' : d.uw].filter(Boolean).join('; ')])); });
      const ws = XLSX.utils.aoa_to_sheet(A), ost = A.length, W = [].concat(...l.map(d => d.l));
      ws['!cols'] = [15, 11, 28, 12, 7, 8, 9, 7, 7, 9, 7, 30].map(w => ({ wch: w })); ws['!autofilter'] = { ref: 'A1:L' + ost };
      XLSX.utils.sheet_add_aoa(ws, [['Razem służbowe', '', '', '', '', '', '', '', '', '', { t: 'n', v: suma(W, x => x.pl === 2 ? 0 : x.o), f: 'SUM(K2:K' + ost + ')-SUMIF(E2:E' + ost + ',"prywatne",K2:K' + ost + ')' }, '']].concat(W.some(x => x.pl === 2) ? [['Razem prywatne', '', '', '', '', '', '', '', '', '', { t: 'n', v: suma(W, x => x.pl === 2 ? x.o : 0), f: 'SUMIF(E2:E' + ost + ',"prywatne",K2:K' + ost + ')' }, '']] : []), { origin: -1 });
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
    'main .ns-k .ns-t.ns-pusto input.as-in{box-shadow:inset 0 0 0 2px var(--red);background-color:color-mix(in srgb,var(--red) 14%,transparent)} .ns-f.ns-pusto{box-shadow:0 0 0 2px var(--red);border-radius:14px;padding:4px} .ns-zw small.ns-brak{color:var(--red)!important}' +
    '.ns-k label{display:block;font-size:13px;color:var(--mute);margin:4px 2px 4px} main .ns-k input.as-in{margin-bottom:8px;min-width:0;height:46px;box-sizing:border-box} .ns-k label em{font-style:normal;float:right;color:var(--mute)} .ns-k label em i{font-style:normal;color:var(--red);font-weight:600}' +
    '.ns-h{display:flex;align-items:center;gap:8px;min-height:34px} .ns-h b{font-size:17px;flex:1} .ns-h .ib{width:34px;height:34px;flex:none;color:var(--mute)} .ns-g svg{transform:rotate(90deg)} .ns-h .ib.ns-pin{color:var(--acc)}' +
    '.ns-t{position:relative} .ns-t input[type=time]{-webkit-appearance:none;appearance:none;background-image:none!important} @media(pointer:coarse){.ns-t input::-webkit-calendar-picker-indicator{display:none!important;-webkit-appearance:none;background:none!important}} .ns-t input::-webkit-calendar-picker-indicator{opacity:0;position:absolute;inset:0;width:100%;height:100%} main .ns-t input.as-in{position:relative;display:block}' +
    '.ns-t button{z-index:2;position:absolute;right:5px;top:5px;height:36px;border:0;border-radius:11px;padding:0 10px;background:linear-gradient(var(--acc2),var(--acc2)),var(--solid);color:var(--acc);font:inherit;font-size:14px;font-weight:600} .ns-t.ma button,.ns-t button.ns-x{display:none} .ns-t.ma button.ns-x{display:block;width:40px;padding:0;font-size:22px;font-weight:400;line-height:36px;background:var(--fill);background:linear-gradient(var(--fill),var(--fill)),var(--solid);color:var(--mute)} main .ns-t.ma input.as-in{padding-right:48px} .ns-m{display:block;border:0;background:none;color:var(--mute);font:inherit;font-size:12.5px;padding:9px 2px 5px;text-decoration:underline;text-underline-offset:3px} .ns-m.on{color:var(--acc);font-weight:600;text-decoration:none} .ns-dod.ns-kosz{margin:6px auto 0;color:var(--red)} .ns-t button.ns-e{background:var(--solid);color:var(--mute);box-shadow:inset 0 0 0 1px var(--line)} .ns-t button[hidden]{display:none} .ns-s small{color:var(--mute);align-self:center}' +
    '.ns-f{display:flex;flex-wrap:wrap;gap:6px;margin:4px 0 8px} .ns-f:empty{display:none} .ns-f .pill{border:0;cursor:pointer;font-size:14px;padding:9px 12px;font-family:inherit} .ns-f .pill.on{background:var(--acc);color:#fff} .ns-s .pill{background:var(--acc2);color:var(--acc)}' +
    '.ns-tyt{flex:1;display:flex;align-items:center;gap:6px;border:0;background:none;color:inherit;font:inherit;text-align:left;padding:0;min-height:34px;cursor:pointer} .ns-h .ns-tyt b{flex:none} .ns-strz{display:flex;flex:none;color:var(--mute)} .ns-strz svg{width:18px;height:18px;transform:rotate(-90deg)} .ns-strz.g svg{transform:rotate(90deg)} button.ns-zw{display:flex;align-items:center;gap:10px;width:100%;border:0;text-align:left;font:inherit;color:inherit;cursor:pointer} .ns-zw .g{flex:1;min-width:0} .ns-zw b{display:block;font-size:16px} .ns-zw small{display:block;font-size:14px;color:var(--mute);margin-top:2px} .ns-zw small.ns-brak{color:var(--org);font-weight:600}' +
    '.ns-z+.ns-z{border-top:.5px solid var(--line);margin-top:10px;padding-top:8px} .ns-zaj{box-shadow:inset 3px 0 0 var(--mute),var(--sh)}' +
    '.ns-dod{border:0;background:none;color:var(--acc);font:inherit;font-size:15px;font-weight:600;padding:8px 0;display:flex;align-items:center;gap:5px}' +
    '.ns-2{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:0 0 14px} .ns-2 button{justify-content:center;min-height:48px;font-size:16px} .ns-2k{margin:0 0 14px} .ns-2k small{display:block;font-size:12px;font-weight:500;line-height:1.1;opacity:.85} .ns-2k button{min-height:52px} .ns-st{display:flex;align-items:center;margin:0 0 14px;padding:12px 16px} .ns-zap{width:100%;min-height:54px} .ns-zap:disabled{opacity:.5}' +
    '.ns-prz{margin-left:auto;flex:none} .ns-d{display:flex;align-items:center;justify-content:space-between;gap:10px;margin:0 0 14px} .ns-d .ib:disabled{opacity:.3} .ns-n svg{transform:rotate(180deg)}' +
    '.ns-d label{position:relative;flex:1;text-align:center;font-size:18px;font-weight:700} .ns-d label::first-letter{text-transform:uppercase} .ns-d input{position:absolute;inset:0;width:100%;height:100%;opacity:0;border:0}' +
    '.ns-kpi b{font-size:22px} .ns-kpi>div{min-width:60px!important} .ns-dz h3 .mute{margin-left:auto;font-weight:500;font-size:14px;text-align:right} .ns-kr{display:inline-block;width:9px;height:9px;border-radius:50%;background:var(--fill);flex:none} .ns-kr.p{background:var(--grn)} .ns-kr.z{background:var(--org)} .ns-kr.v{background:var(--c2)} .ns-pr{box-shadow:inset 3px 0 0 var(--c2),var(--sh)} .ns-prd{width:100%;justify-content:center;min-height:48px;font-size:16px;margin:0 0 14px} .ns-pal{display:flex;align-items:baseline;gap:8px;margin:2px 0 6px} .ns-pal b{font-size:26px} .ns-pf{display:flex;align-items:center;gap:8px;margin-top:8px} .ns-pf input{flex:1;min-width:0} .ns-pf button{flex:none}' +
    '.ns-dod.ns-kosz{position:relative;overflow:hidden;margin:22px auto 4px;padding:10px 16px;border-radius:12px;background:var(--fill);font-size:14px;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;touch-action:pan-y}' +
    '.ns-kosz::after{content:"";position:absolute;inset:0;background:var(--red);opacity:.28;transform:scaleX(0);transform-origin:left;pointer-events:none} .ns-kosz.trzyma::after{transform:scaleX(1);transition:transform 2s linear}' +
    '@media(min-width:760px){.ns-k .nt-2{gap:14px}}';
  document.head.appendChild(css);
})();
