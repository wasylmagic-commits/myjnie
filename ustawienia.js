/* Ustawienia – ekran „Więcej → Ustawienia” (19.11.2026, v102; 06.12.2026 v143: przycisk „Aktualizuj system”).
 * Dwa rodzaje ustawień:
 *  1) NA URZĄDZENIE (localStorage): animacje, miganie alarmu, kolor kolumny wg stanu, tryb lekki, przesuwanie zakładek, wibracja, motyw.
 *     Telefon i tablet mogą mieć różne.
 *  2) NA OSOBĘ (wspólne dla urządzeń): pokazywanie cudzych myjni, zakładka startowa, zasięg „Po drodze”.
 *     Zapis w LS „u:NAZWA” + „u:NAZWA:ts” i w bocie przez api=mgUst, klucz „serw|~ust~NAZWA” (istniejąca łatka Serwisanci.gs, bez nowej łatki bota).
 *     Wygrywa nowszy czas zmiany (jak zasięg „Po drodze” i serwisant).
 * Nowe ustawienie = jeden wpis w liście URZ albo OSOBA poniżej.
 */
(function () {
  const H = () => document.documentElement;
  const GD = () => (typeof D !== 'undefined' ? D : null);   // D to let w głównym skrypcie, nie window.D
  const PRE = 'serw|~ust~';
  const wl = (k, def) => def ? LS.get(k) !== '0' : LS.get(k) === '1';   // def=true: domyślnie włączone

  // ---------- na urządzenie ----------
  const URZ = [
    { g: 'Wygląd', k: 'anim', def: true, t: 'Animacje kolumny', s: 'pierścienie i paski ładowania', kl: 'bezanim', odw: true },
    { g: 'Wygląd', k: 'mig', def: true, t: 'Miganie alarmu', s: 'kolumna i kafel mrugają przy zleceniu AWK', kl: 'bezmig', odw: true },
    { g: 'Wygląd', k: 'kol', def: true, t: 'Kolor kolumny wg stanu', s: 'pomarańcz = przeglądy po terminie, czerwień = AWK; wyłączone: zawsze turkus', kl: 'bezkol', odw: true },
    { g: 'Wygląd', k: 'lekki', def: false, t: 'Tryb lekki', s: 'bez rozmycia tła; dla słabszego telefonu', kl: 'lekki' },
    { g: 'Zachowanie', k: 'swipe', def: true, t: 'Przesuwanie zakładek palcem', s: 'w lewo i w prawo między dolnymi zakładkami' },
    { g: 'Zachowanie', k: 'wib', def: true, t: 'Wibracja', s: 'krótkie drgnięcie przy przesunięciu zakładki' }
  ];
  function zastosuj() {
    URZ.forEach(u => { if (u.kl) H().classList.toggle(u.kl, u.odw ? !wl(u.k, u.def) : wl(u.k, u.def)); });
  }
  const CSS = 'html.bezmig .hero[data-s=alarm] .pkol .led,html.bezmig .hero .hs div.s-r::after{animation:none}' +
    'html.bezkol .hero[data-s]{--ledc:#3fd6ff;--ledg:rgba(63,214,255,.7)}' +
    '.us-row{display:flex;align-items:center;gap:12px;padding:11px 0;border-top:.5px solid var(--line);min-height:52px;width:100%;text-align:left;background:none;border-left:0;border-right:0;border-bottom:0;color:inherit;font:inherit}' +
    '.us-row:first-of-type{border-top:0}.us-row .g{flex:1;min-width:0}.us-row .g b{display:block;font-weight:600}.us-row .g small{display:block;color:var(--mute);font-size:13px;line-height:1.3;margin-top:2px}' +
    '.us-sw{flex:0 0 auto;width:50px;height:30px;border-radius:15px;background:var(--line);position:relative;transition:background .18s}' +
    '.us-sw::after{content:"";position:absolute;top:3px;left:3px;width:24px;height:24px;border-radius:50%;background:#fff;box-shadow:0 1px 4px rgba(0,0,0,.35);transition:transform .18s}' +
    '.us-sw.on{background:var(--led)}.us-sw.on::after{transform:translateX(20px)}' +
    '.us-v{flex:0 0 auto;color:var(--mute);font-weight:600}';
  const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
  window.ustZastosuj = zastosuj;   // LS powstaje w głównym skrypcie dopiero po modułach – wołane stamtąd

  // ---------- na osobę (wspólne) ----------
  const START = [['dzis', 'Dziś'], ['myjnie', 'Myjnie'], ['ogony', 'Zadania']];
  const OSOBA = { cudze: { def: '1' }, start: { def: 'dzis' } };
  const lsv = n => { const v = LS.get('u:' + n); return v === '' ? OSOBA[n].def : v; };
  window.ustOsoba = lsv;

  // po wczytaniu D: nowsza wartość z bota wygrywa
  function scal(d) {
    let zm = false;
    Object.keys(OSOBA).forEach(n => {
      const u = d && d.ust && d.ust[PRE + n]; if (!u) return;
      if ((+u.ts || 0) > (+LS.get('u:' + n + ':ts') || 0)) {
        if (String(u.v) !== LS.get('u:' + n)) zm = true;
        LS.set('u:' + n, String(u.v)); LS.set('u:' + n + ':ts', String(u.ts));
      }
    });
    return zm;
  }
  let wyslijT = {};
  function zapisz(n, v) {
    const ts = Date.now(); v = String(v);
    LS.set('u:' + n, v); LS.set('u:' + n + ':ts', String(ts));
    const d = GD(); if (d) { d.ust = d.ust || {}; d.ust[PRE + n] = { v: v, ts: ts }; }
    clearTimeout(wyslijT[n]);
    wyslijT[n] = setTimeout(() => { api('mgUst', { k: PRE + n, v: v, t: String(ts) }).catch(() => {}); }, 600);
  }

  // cdScal (cudze.js) woła się po każdym wczytaniu D: dokładam scalanie ustawień i ukrywanie cudzych myjni
  const stary = window.cdScal;
  window.cdScal = function (d) {
    scal(d);
    if (stary) stary(d);
    if (d && lsv('cudze') === '0') d.inne = (d.inne || []).filter(w => !w.auto);
  };

  // ---------- ekran ----------
  const sw = (k, on, fn) => '<button class="us-row" onclick="' + fn + '"><div class="g">' + k + '</div><span class="us-sw' + (on ? ' on' : '') + '" role="switch" aria-checked="' + on + '"></span></button>';
  const wiersz = (t, s) => '<b>' + t + '</b><small>' + s + '</small>';
  function widok() {
    scal(GD());
    const g = {};
    URZ.forEach(u => { (g[u.g] = g[u.g] || []).push(u); });
    const MOT = window.MOTYWY || { auto: ['Auto'], jasny: ['Jasny'], ciemny: ['Ciemny'] }, mot = LS.get('motyw') || 'auto';
    let h = naglowek('suwaki', 'Ustawienia', 'wygląd, zachowanie, moje dane');
    h += '<div class="card"><h3>' + I('sun', 1) + 'Wygląd · to urządzenie</h3>' +
      '<div class="mute" style="margin-bottom:6px">Motyw</div><div class="seg">' + Object.keys(MOT).map(k => '<button class="' + (mot === k ? 'on' : '') + '" onclick="ustMotyw(\'' + k + '\')">' + MOT[k][0] + '</button>').join('') + '</div>' +
      g['Wygląd'].map(u => sw(wiersz(u.t, u.s), wl(u.k, u.def), 'ustPrzel(\'' + u.k + '\')')).join('') + '</div>';
    h += '<div class="card"><h3>' + I('pen', 1) + 'Zachowanie · to urządzenie</h3>' +
      g['Zachowanie'].map(u => sw(wiersz(u.t, u.s), wl(u.k, u.def), 'ustPrzel(\'' + u.k + '\')')).join('') + '</div>';
    h += '<div class="card"><h3>' + I('user', 1) + 'Moje dane · wspólne dla urządzeń</h3>' +
      sw(wiersz('Pokazuj cudze myjnie', 'stacje, na które jeździsz za kogoś (plakietka „nie moja”)'), lsv('cudze') !== '0', 'ustCudze()') +
      '<div class="us-row" style="display:block"><div class="g">' + wiersz('Zakładka startowa', 'od niej zaczyna się aplikacja') + '</div>' +
      '<div class="seg" style="margin:8px 0 0">' + START.map(s => '<button class="' + (lsv('start') === s[0] ? 'on' : '') + '" onclick="ustStart(\'' + s[0] + '\')">' + s[1] + '</button>').join('') + '</div></div>' +
      (window.pdUstaw ? '<button class="us-row" onclick="pdUstaw()"><div class="g">' + wiersz('Zasięg „Po drodze”', 'jak daleko od trasy szukać myjni z otwartymi sprawami') + '</div><span class="us-v">' + (+LS.get('pdR') >= 1 ? +LS.get('pdR') : 4) + ' km ›</span></button>' : '') +
      '</div>';
    h += aktKarta();
    return h;
  }

  // ---------- aktualizacja systemu (06.12.2026, v143) ----------
  // Jeden przycisk zamiast „/aktualizuj” w Telegramie i w Powiadomieniach. Serwer: łatka 2026-12-06_przycisk_aktualizuj
  // (ZzAktualizujPrzycisk.gs, akcje akt_lista / akt_instaluj w api=asystent). Tylko administrator; u innych karta znika po 1. odmowie.
  const AKT = { stan: '', lista: [], wynik: '', blad: '' };
  function aktPost(akcja, dane) {
    return fetch(API + '?api=asystent', {
      method: 'POST', redirect: 'follow', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(Object.assign({ k: K, akcja: akcja, v: 2 }, dane || {}))
    }).then(r => r.text()).then(t => {
      let j;
      try { j = JSON.parse(t); } catch (e) { throw new Error('serwer nie odpowiedział poprawnie (przerwa / limit Google)'); }
      if (!j.ok) throw new Error(j.blad || 'błąd serwera');
      return j.wynik;
    });
  }
  function aktKarta() {
    if (LS.get('akt_brak') === '1') return '';
    let h = '<div class="card"><h3>' + I('pen', 1) + 'System · aktualizacje</h3>';
    if (AKT.stan === 'sprawdzam') h += '<div class="mute">Sprawdzam, czy są nowe łatki…</div>';
    else if (AKT.stan === 'instaluje') h += '<div class="mute">Instaluję ' + AKT.lista.length + ' ' + (AKT.lista.length === 1 ? 'łatkę' : 'łatki') + '… to trwa do 1–2 minut, nie zamykaj aplikacji.</div>';
    else if (AKT.stan === 'lista') {
      h += '<div class="mute" style="margin-bottom:6px">Nowe łatki (' + AKT.lista.length + '):</div>' +
        AKT.lista.map(x => '<div class="us-row" style="display:block"><b>' + esc(x.id) + '</b><small style="display:block;color:var(--mute)">' + esc(x.opis || '') + '</small>' +
          (x.bledy && x.bledy.length ? '<small style="display:block;color:#ff6b6b">nie pasuje do kodu: ' + esc(x.bledy.join(' · ')) + '</small>' : '') + '</div>').join('') +
        '<div class="seg" style="margin-top:10px"><button class="on" onclick="aktInstaluj()">Zainstaluj</button><button onclick="aktAnuluj()">Nie teraz</button></div>';
    } else {
      if (AKT.wynik) h += '<div style="white-space:pre-wrap;font-size:14px;margin-bottom:8px">' + esc(AKT.wynik) + '</div>';
      if (AKT.blad) h += '<div style="white-space:pre-wrap;font-size:14px;margin-bottom:8px;color:#ff6b6b">' + esc(AKT.blad) + '</div>';
      h += '<button class="us-row" onclick="aktSprawdz()"><div class="g">' + wiersz('Aktualizuj system', 'sprawdza folder łatek i instaluje nowe (zamiast /aktualizuj)') + '</div><span class="us-v">›</span></button>';
    }
    return h + '</div>';
  }
  window.aktSprawdz = function () {
    if (!navigator.onLine) { toast('Brak zasięgu'); return; }
    Object.assign(AKT, { stan: 'sprawdzam', wynik: '', blad: '', lista: [] }); render();
    aktPost('akt_lista').then(w => {
      AKT.lista = (w && w.lista) || [];
      if (!AKT.lista.length) { AKT.stan = ''; AKT.wynik = 'Nie ma nowych łatek ✓'; }
      else AKT.stan = 'lista';
      render();
    }).catch(e => {
      AKT.stan = '';
      if (/tylko administrator/i.test(e.message)) { LS.set('akt_brak', '1'); toast('Aktualizacje zatwierdza administrator'); }
      else if (/Nieznana akcja/i.test(e.message)) AKT.blad = 'Serwer jeszcze nie zna tego przycisku. Ostatni raz po staremu: /aktualizuj (Telegram / Powiadomienia), potem przycisk już działa.';
      else AKT.blad = 'Nie udało się: ' + e.message;
      render();
    });
  };
  window.aktAnuluj = function () { Object.assign(AKT, { stan: '', lista: [], wynik: '', blad: '' }); render(); };
  window.aktInstaluj = function () {
    const ids = AKT.lista.filter(x => !(x.bledy && x.bledy.length)).map(x => x.plik);
    if (!ids.length) { AKT.stan = ''; AKT.blad = 'Żadna łatka nie pasuje do obecnego kodu – niczego nie zmieniam.'; render(); return; }
    AKT.stan = 'instaluje'; render();
    aktPost('akt_instaluj', { pliki: ids }).then(w => {
      AKT.stan = ''; AKT.wynik = (w && w.tekst) || 'Gotowe.'; AKT.lista = [];
      render(); toast(w && w.ok ? 'System zaktualizowany' : 'Aktualizacja przerwana – zobacz opis');
    }).catch(e => { AKT.stan = ''; AKT.blad = 'Nie udało się: ' + e.message + ' (sprawdź jeszcze raz za minutę – część mogła wejść)'; render(); });
  };

  window.ustPrzel = function (k) {
    const u = URZ.find(x => x.k === k); if (!u) return;
    const nowe = !wl(k, u.def); LS.set(k, nowe ? '1' : '0');
    if (k === 'lekki' && !nowe) LS.set('lagi', '0');
    if (k === 'anim' && nowe) { LS.set('lekki', '0'); LS.set('lagi', '0'); }
    zastosuj(); render();
  };
  window.ustMotyw = function (m) { ustawMotyw(m); render(); };
  window.ustCudze = function () {
    zapisz('cudze', lsv('cudze') === '0' ? '1' : '0');
    if (GD() && window.cdScal) cdScal(GD());
    render();
  };
  window.ustStart = function (t) { zapisz('start', t); render(); };

  window.MODULY = window.MODULY || {};
  window.MODULY.ustawienia = { widok: widok };
})();
