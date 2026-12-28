/* plikiprac.js – 28.12.2026: pliki PDF przy pracach w historii myjni (raport, protokół przeglądu).
 * Bot (łatka pliki_prac) daje D.pliki = [{d, m: myjnia, nr, r: raport|przeglad, n: nazwa pliku, id, t: dodano, z: 1 = dodany ręcznie}];
 * null = spis starych plików jeszcze nie zrobiony → aplikacja prosi o niego raz (api=mgPlikiSpis).
 * „Dodaj plik” (POST api=plikPracy) wkłada plik tylko do historii – bez rozpoznawania i bez premii.
 * Bez łatki nic się nie pokazuje, historia wygląda jak dawniej.
 */
(function () {
  const szl = nr => /^SZL\//i.test(String(nr || '').trim());
  const doby = (a, b) => Math.abs(new Date(a + 'T12:00') - new Date(b + 'T12:00')) / 864e5;
  let spis = 0, P = {}, WY = null;
  const jest = () => Array.isArray(D.pliki);
  const umie = () => jest() || (Array.isArray(D.funkcje) && D.funkcje.indexOf('plikiPrac') >= 0);
  const nowsze = (a, b) => (b.t || '').localeCompare(a.t || '');

  // ten sam plik wysłany dwa razy (ta sama nazwa) → tylko nowszy
  function bezDubli(l) { const w = {}; return l.slice().sort(nowsze).filter(f => { const k = f.r + '|' + f.n; if (w[k]) return false; w[k] = 1; return true; }).reverse(); }

  function guziki(l, r, napis) {
    return l.filter(f => f.r === r).map((f, i) =>
      '<a class="ppb" href="https://drive.google.com/file/d/' + encodeURIComponent(f.id) + '/view" target="_blank" rel="noopener">' + I(r === 'raport' ? 'doc' : 'shield', 1) + napis + (i ? ' ' + (i + 1) : '') + '</a>' +
      (f.z ? '<button class="ppb ppx" aria-label="Usuń dodany plik" onclick="ppUsun(\'' + jsq(f.id) + '\')">' + I('trash', 1) + '</button>' : '')).join('');
  }

  // zd = wpisy historii z pokazMyjnie ({d, t, o, pr: praca}); dopisuje z.h i ewentualnie protokoły bez pracy
  window.ppHistoria = function (w, zd) {
    if (!umie()) return;
    if (!jest()) { zrobSpis(); return; }
    P = {};
    const prace = zd.filter(z => z.pr), moje = prace.map(() => []);
    bezDubli(D.pliki).forEach(f => {
      if (f.r === 'przeglad') {
        if (!sama(f.m, w)) return;
        let naj = -1, ile = 4;
        prace.forEach((z, i) => { const o = z.pr.p ? doby(z.d, f.d) : 9; if (o < ile) { ile = o; naj = i; } });
        if (naj >= 0) moje[naj].push(f);
        else zd.push({ d: f.d, t: 'Przegląd · sam protokół', o: '', h: '<span class="pp">' + guziki([f], 'przeglad', 'Protokół przeglądu') + '</span>' });
        return;
      }
      const i = szl(f.nr) ? prace.findIndex(z => String(z.pr.nr).trim() === f.nr)
        : prace.findIndex(z => !szl(z.pr.nr) && z.d === f.d && String(z.pr.nr || '').trim() === String(f.nr || '').trim() && sama(f.m, w));
      if (i >= 0) moje[i].push(f);
    });
    prace.forEach((z, i) => {
      const l = moje[i], brakR = !l.some(f => f.r === 'raport'), brakP = z.pr.p && !l.some(f => f.r === 'przeglad');
      let h = guziki(l, 'raport', 'Raport') + guziki(l, 'przeglad', 'Protokół przeglądu');
      // praca, która dopiero czeka na raport: raport ma przyjść zwykłą drogą (liczy się do premii)
      if ((brakR || brakP) && z.pr.status !== 'czeka_na_raport') {
        P[i] = { n: w.nazwa, nr: String(z.pr.nr || ''), d: z.d, brakR: brakR, brakP: brakP };
        h += '<button class="ppb ppd" onclick="ppDodaj(' + i + ')">' + I('plus', 1) + 'Dodaj plik</button>';
      }
      if (h) z.h = '<span class="pp">' + h + '</span>';
    });
  };

  function odswiez() {
    const e = document.activeElement, det = document.getElementById('det');
    if (DW && !(e && det && det.contains(e) && /TEXTAREA|INPUT/.test(e.tagName))) pokazMyjnie(DW, true);
  }
  function zrobSpis() {
    if (spis) return; spis = 1;
    api('mgPlikiSpis').then(j => { if (Array.isArray(j.wynik)) { D.pliki = j.wynik; odswiez(); } })
      .catch(e => { console.error('spis plików', e); setTimeout(() => { spis = 0; }, 60000); });
  }

  window.ppDodaj = function (i) {
    const p = P[i], a = document.getElementById('ark'); if (!p) return;
    WY = p;
    const pole = (typ, napis, kl) => '<label class="' + kl + '" style="flex:1;justify-content:center;cursor:pointer"><input type="file" accept="application/pdf,image/jpeg,image/png" hidden onchange="ppPlik(this,\'' + typ + '\')">' +
      I(typ === 'raport' ? 'doc' : 'shield', 1) + napis + '</label>';
    a.innerHTML = '<div class="tlo" onclick="arkZamknij()"></div><div class="ar"><h4>Dodaj plik do historii</h4>' +
      '<div class="mute">' + esc(skrot(p.n)) + ' · ' + dt(p.d) + (p.nr ? ' · ' + esc(p.nr) : '') + '</div>' +
      '<div class="mute" style="margin:8px 0 12px">PDF z WebCon albo zdjęcie. Plik trafia tylko tutaj – premia się nie zmienia.</div>' +
      '<div class="ab" style="flex-wrap:wrap">' + (p.brakR ? pole('raport', 'Raport', 'btn') : '') + (p.brakP ? pole('przeglad', 'Protokół przeglądu', p.brakR ? 'btn2' : 'btn') : '') + '</div>' +
      '<div class="ab"><button class="btn2" onclick="arkZamknij()">Anuluj</button></div></div>';
    a.classList.add('on');
  };

  window.ppPlik = async function (inp, typ) {
    const f = inp.files && inp.files[0], p = WY; if (!f || !p) return;
    if (f.size > 20e6) return toast('Plik jest za duży (ponad 20 MB)');
    arkZamknij(); toast('Wysyłam ' + f.name + '…');
    try {
      const b64 = await new Promise((ok, zle) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1] || ''); r.onerror = () => zle(new Error('nie mogę odczytać pliku')); r.readAsDataURL(f); });
      const r = await fetch(API + '?api=plikPracy', { method: 'POST', redirect: 'follow', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ k: K, rid: Date.now().toString(36) + Math.random().toString(36).slice(2, 8), n: p.n, nr: p.nr, d: p.d, typ: typ, nazwa: f.name, mime: f.type || '', b64: b64 }) });
      const j = await r.json();
      if (!j.ok) throw new Error(j.blad || 'błąd serwera');
      D.pliki = (D.pliki || []).filter(x => x.id !== j.wynik.id).concat([j.wynik]);
      toast('Plik dodany do historii'); odswiez();
    } catch (e) { toast('Nie dodano pliku: ' + (navigator.onLine === false ? 'brak internetu' : e.message)); }
  };

  window.ppUsun = function (id) {
    const f = (D.pliki || []).find(x => x.id === id); if (!f) return;
    if (!confirm('Usunąć dodany plik „' + f.n + '”? Zostanie 30 dni w koszu na Drive.')) return;
    const stare = D.pliki;
    D.pliki = stare.filter(x => x.id !== id); odswiez();
    apiTlo('mgPlikUsun', { id: id }, { nazwa: 'Usunięcie pliku', cofnij: () => { D.pliki = stare; odswiez(); } });
  };
})();
