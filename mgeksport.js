/* Magazyn – „dla wszystkich”: Excel w formacie biura (Arkusz1: nazwisko · Kod | Nazwa | Ilość szt.) i PDF, oba przez Udostępnij.
 * 01.12.2026. Excel składany w telefonie z części oryginalnego pliku biura (styl, czcionka Aptos Narrow, szerokości kolumn 1:1),
 * zip bez kompresji – bez bibliotek. PDF = strony A4 rysowane na canvasie (polskie litery zawsze OK) i wklejone jako JPEG.
 * Kolejność pozycji: rosnąco po numerze (najpierw same cyfry wg wartości, potem kody z literami alfabetycznie). */
(function () {
  const THEME = "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>\n<a:theme xmlns:a=\"http://schemas.openxmlformats.org/drawingml/2006/main\" name=\"Motyw pakietu Office\"><a:themeElements><a:clrScheme name=\"Pakiet Office\"><a:dk1><a:sysClr val=\"windowText\" lastClr=\"000000\"/></a:dk1><a:lt1><a:sysClr val=\"window\" lastClr=\"FFFFFF\"/></a:lt1><a:dk2><a:srgbClr val=\"0E2841\"/></a:dk2><a:lt2><a:srgbClr val=\"E8E8E8\"/></a:lt2><a:accent1><a:srgbClr val=\"156082\"/></a:accent1><a:accent2><a:srgbClr val=\"E97132\"/></a:accent2><a:accent3><a:srgbClr val=\"196B24\"/></a:accent3><a:accent4><a:srgbClr val=\"0F9ED5\"/></a:accent4><a:accent5><a:srgbClr val=\"A02B93\"/></a:accent5><a:accent6><a:srgbClr val=\"4EA72E\"/></a:accent6><a:hlink><a:srgbClr val=\"467886\"/></a:hlink><a:folHlink><a:srgbClr val=\"96607D\"/></a:folHlink></a:clrScheme><a:fontScheme name=\"Pakiet Office\"><a:majorFont><a:latin typeface=\"Aptos Display\" panose=\"02110004020202020204\"/><a:ea typeface=\"\"/><a:cs typeface=\"\"/><a:font script=\"Jpan\" typeface=\"游ゴシック Light\"/><a:font script=\"Hang\" typeface=\"맑은 고딕\"/><a:font script=\"Hans\" typeface=\"等线 Light\"/><a:font script=\"Hant\" typeface=\"新細明體\"/><a:font script=\"Arab\" typeface=\"Times New Roman\"/><a:font script=\"Hebr\" typeface=\"Times New Roman\"/><a:font script=\"Thai\" typeface=\"Tahoma\"/><a:font script=\"Ethi\" typeface=\"Nyala\"/><a:font script=\"Beng\" typeface=\"Vrinda\"/><a:font script=\"Gujr\" typeface=\"Shruti\"/><a:font script=\"Khmr\" typeface=\"MoolBoran\"/><a:font script=\"Knda\" typeface=\"Tunga\"/><a:font script=\"Guru\" typeface=\"Raavi\"/><a:font script=\"Cans\" typeface=\"Euphemia\"/><a:font script=\"Cher\" typeface=\"Plantagenet Cherokee\"/><a:font script=\"Yiii\" typeface=\"Microsoft Yi Baiti\"/><a:font script=\"Tibt\" typeface=\"Microsoft Himalaya\"/><a:font script=\"Thaa\" typeface=\"MV Boli\"/><a:font script=\"Deva\" typeface=\"Mangal\"/><a:font script=\"Telu\" typeface=\"Gautami\"/><a:font script=\"Taml\" typeface=\"Latha\"/><a:font script=\"Syrc\" typeface=\"Estrangelo Edessa\"/><a:font script=\"Orya\" typeface=\"Kalinga\"/><a:font script=\"Mlym\" typeface=\"Kartika\"/><a:font script=\"Laoo\" typeface=\"DokChampa\"/><a:font script=\"Sinh\" typeface=\"Iskoola Pota\"/><a:font script=\"Mong\" typeface=\"Mongolian Baiti\"/><a:font script=\"Viet\" typeface=\"Times New Roman\"/><a:font script=\"Uigh\" typeface=\"Microsoft Uighur\"/><a:font script=\"Geor\" typeface=\"Sylfaen\"/><a:font script=\"Armn\" typeface=\"Arial\"/><a:font script=\"Bugi\" typeface=\"Leelawadee UI\"/><a:font script=\"Bopo\" typeface=\"Microsoft JhengHei\"/><a:font script=\"Java\" typeface=\"Javanese Text\"/><a:font script=\"Lisu\" typeface=\"Segoe UI\"/><a:font script=\"Mymr\" typeface=\"Myanmar Text\"/><a:font script=\"Nkoo\" typeface=\"Ebrima\"/><a:font script=\"Olck\" typeface=\"Nirmala UI\"/><a:font script=\"Osma\" typeface=\"Ebrima\"/><a:font script=\"Phag\" typeface=\"Phagspa\"/><a:font script=\"Syrn\" typeface=\"Estrangelo Edessa\"/><a:font script=\"Syrj\" typeface=\"Estrangelo Edessa\"/><a:font script=\"Syre\" typeface=\"Estrangelo Edessa\"/><a:font script=\"Sora\" typeface=\"Nirmala UI\"/><a:font script=\"Tale\" typeface=\"Microsoft Tai Le\"/><a:font script=\"Talu\" typeface=\"Microsoft New Tai Lue\"/><a:font script=\"Tfng\" typeface=\"Ebrima\"/></a:majorFont><a:minorFont><a:latin typeface=\"Aptos Narrow\" panose=\"02110004020202020204\"/><a:ea typeface=\"\"/><a:cs typeface=\"\"/><a:font script=\"Jpan\" typeface=\"游ゴシック\"/><a:font script=\"Hang\" typeface=\"맑은 고딕\"/><a:font script=\"Hans\" typeface=\"等线\"/><a:font script=\"Hant\" typeface=\"新細明體\"/><a:font script=\"Arab\" typeface=\"Arial\"/><a:font script=\"Hebr\" typeface=\"Arial\"/><a:font script=\"Thai\" typeface=\"Tahoma\"/><a:font script=\"Ethi\" typeface=\"Nyala\"/><a:font script=\"Beng\" typeface=\"Vrinda\"/><a:font script=\"Gujr\" typeface=\"Shruti\"/><a:font script=\"Khmr\" typeface=\"DaunPenh\"/><a:font script=\"Knda\" typeface=\"Tunga\"/><a:font script=\"Guru\" typeface=\"Raavi\"/><a:font script=\"Cans\" typeface=\"Euphemia\"/><a:font script=\"Cher\" typeface=\"Plantagenet Cherokee\"/><a:font script=\"Yiii\" typeface=\"Microsoft Yi Baiti\"/><a:font script=\"Tibt\" typeface=\"Microsoft Himalaya\"/><a:font script=\"Thaa\" typeface=\"MV Boli\"/><a:font script=\"Deva\" typeface=\"Mangal\"/><a:font script=\"Telu\" typeface=\"Gautami\"/><a:font script=\"Taml\" typeface=\"Latha\"/><a:font script=\"Syrc\" typeface=\"Estrangelo Edessa\"/><a:font script=\"Orya\" typeface=\"Kalinga\"/><a:font script=\"Mlym\" typeface=\"Kartika\"/><a:font script=\"Laoo\" typeface=\"DokChampa\"/><a:font script=\"Sinh\" typeface=\"Iskoola Pota\"/><a:font script=\"Mong\" typeface=\"Mongolian Baiti\"/><a:font script=\"Viet\" typeface=\"Arial\"/><a:font script=\"Uigh\" typeface=\"Microsoft Uighur\"/><a:font script=\"Geor\" typeface=\"Sylfaen\"/><a:font script=\"Armn\" typeface=\"Arial\"/><a:font script=\"Bugi\" typeface=\"Leelawadee UI\"/><a:font script=\"Bopo\" typeface=\"Microsoft JhengHei\"/><a:font script=\"Java\" typeface=\"Javanese Text\"/><a:font script=\"Lisu\" typeface=\"Segoe UI\"/><a:font script=\"Mymr\" typeface=\"Myanmar Text\"/><a:font script=\"Nkoo\" typeface=\"Ebrima\"/><a:font script=\"Olck\" typeface=\"Nirmala UI\"/><a:font script=\"Osma\" typeface=\"Ebrima\"/><a:font script=\"Phag\" typeface=\"Phagspa\"/><a:font script=\"Syrn\" typeface=\"Estrangelo Edessa\"/><a:font script=\"Syrj\" typeface=\"Estrangelo Edessa\"/><a:font script=\"Syre\" typeface=\"Estrangelo Edessa\"/><a:font script=\"Sora\" typeface=\"Nirmala UI\"/><a:font script=\"Tale\" typeface=\"Microsoft Tai Le\"/><a:font script=\"Talu\" typeface=\"Microsoft New Tai Lue\"/><a:font script=\"Tfng\" typeface=\"Ebrima\"/></a:minorFont></a:fontScheme><a:fmtScheme name=\"Pakiet Office\"><a:fillStyleLst><a:solidFill><a:schemeClr val=\"phClr\"/></a:solidFill><a:gradFill rotWithShape=\"1\"><a:gsLst><a:gs pos=\"0\"><a:schemeClr val=\"phClr\"><a:lumMod val=\"110000\"/><a:satMod val=\"105000\"/><a:tint val=\"67000\"/></a:schemeClr></a:gs><a:gs pos=\"50000\"><a:schemeClr val=\"phClr\"><a:lumMod val=\"105000\"/><a:satMod val=\"103000\"/><a:tint val=\"73000\"/></a:schemeClr></a:gs><a:gs pos=\"100000\"><a:schemeClr val=\"phClr\"><a:lumMod val=\"105000\"/><a:satMod val=\"109000\"/><a:tint val=\"81000\"/></a:schemeClr></a:gs></a:gsLst><a:lin ang=\"5400000\" scaled=\"0\"/></a:gradFill><a:gradFill rotWithShape=\"1\"><a:gsLst><a:gs pos=\"0\"><a:schemeClr val=\"phClr\"><a:satMod val=\"103000\"/><a:lumMod val=\"102000\"/><a:tint val=\"94000\"/></a:schemeClr></a:gs><a:gs pos=\"50000\"><a:schemeClr val=\"phClr\"><a:satMod val=\"110000\"/><a:lumMod val=\"100000\"/><a:shade val=\"100000\"/></a:schemeClr></a:gs><a:gs pos=\"100000\"><a:schemeClr val=\"phClr\"><a:lumMod val=\"99000\"/><a:satMod val=\"120000\"/><a:shade val=\"78000\"/></a:schemeClr></a:gs></a:gsLst><a:lin ang=\"5400000\" scaled=\"0\"/></a:gradFill></a:fillStyleLst><a:lnStyleLst><a:ln w=\"12700\" cap=\"flat\" cmpd=\"sng\" algn=\"ctr\"><a:solidFill><a:schemeClr val=\"phClr\"/></a:solidFill><a:prstDash val=\"solid\"/><a:miter lim=\"800000\"/></a:ln><a:ln w=\"19050\" cap=\"flat\" cmpd=\"sng\" algn=\"ctr\"><a:solidFill><a:schemeClr val=\"phClr\"/></a:solidFill><a:prstDash val=\"solid\"/><a:miter lim=\"800000\"/></a:ln><a:ln w=\"25400\" cap=\"flat\" cmpd=\"sng\" algn=\"ctr\"><a:solidFill><a:schemeClr val=\"phClr\"/></a:solidFill><a:prstDash val=\"solid\"/><a:miter lim=\"800000\"/></a:ln></a:lnStyleLst><a:effectStyleLst><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst><a:outerShdw blurRad=\"57150\" dist=\"19050\" dir=\"5400000\" algn=\"ctr\" rotWithShape=\"0\"><a:srgbClr val=\"000000\"><a:alpha val=\"63000\"/></a:srgbClr></a:outerShdw></a:effectLst></a:effectStyle></a:effectStyleLst><a:bgFillStyleLst><a:solidFill><a:schemeClr val=\"phClr\"/></a:solidFill><a:solidFill><a:schemeClr val=\"phClr\"><a:tint val=\"95000\"/><a:satMod val=\"170000\"/></a:schemeClr></a:solidFill><a:gradFill rotWithShape=\"1\"><a:gsLst><a:gs pos=\"0\"><a:schemeClr val=\"phClr\"><a:tint val=\"93000\"/><a:satMod val=\"150000\"/><a:shade val=\"98000\"/><a:lumMod val=\"102000\"/></a:schemeClr></a:gs><a:gs pos=\"50000\"><a:schemeClr val=\"phClr\"><a:tint val=\"98000\"/><a:satMod val=\"130000\"/><a:shade val=\"90000\"/><a:lumMod val=\"103000\"/></a:schemeClr></a:gs><a:gs pos=\"100000\"><a:schemeClr val=\"phClr\"><a:shade val=\"63000\"/><a:satMod val=\"120000\"/></a:schemeClr></a:gs></a:gsLst><a:lin ang=\"5400000\" scaled=\"0\"/></a:gradFill></a:bgFillStyleLst></a:fmtScheme></a:themeElements><a:objectDefaults><a:lnDef><a:spPr/><a:bodyPr/><a:lstStyle/><a:style><a:lnRef idx=\"2\"><a:schemeClr val=\"accent1\"/></a:lnRef><a:fillRef idx=\"0\"><a:schemeClr val=\"accent1\"/></a:fillRef><a:effectRef idx=\"1\"><a:schemeClr val=\"accent1\"/></a:effectRef><a:fontRef idx=\"minor\"><a:schemeClr val=\"tx1\"/></a:fontRef></a:style></a:lnDef></a:objectDefaults><a:extraClrSchemeLst/><a:extLst><a:ext uri=\"{05A4C25C-085E-4340-85A3-A5531E510DB2}\"><thm15:themeFamily xmlns:thm15=\"http://schemas.microsoft.com/office/thememl/2012/main\" name=\"Office Theme\" id=\"{2E142A2C-CD16-42D6-873A-C26D2A0506FA}\" vid=\"{1BDDFF52-6CD6-40A5-AB3C-68EB2F1E4D0A}\"/></a:ext></a:extLst></a:theme>";
  const STYLES = "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>\n<styleSheet xmlns=\"http://schemas.openxmlformats.org/spreadsheetml/2006/main\" xmlns:mc=\"http://schemas.openxmlformats.org/markup-compatibility/2006\" mc:Ignorable=\"x14ac x16r2 xr\" xmlns:x14ac=\"http://schemas.microsoft.com/office/spreadsheetml/2009/9/ac\" xmlns:x16r2=\"http://schemas.microsoft.com/office/spreadsheetml/2015/02/main\" xmlns:xr=\"http://schemas.microsoft.com/office/spreadsheetml/2014/revision\"><fonts count=\"1\" x14ac:knownFonts=\"1\"><font><sz val=\"11\"/><color theme=\"1\"/><name val=\"Aptos Narrow\"/><family val=\"2\"/><charset val=\"238\"/><scheme val=\"minor\"/></font></fonts><fills count=\"2\"><fill><patternFill patternType=\"none\"/></fill><fill><patternFill patternType=\"gray125\"/></fill></fills><borders count=\"1\"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count=\"1\"><xf numFmtId=\"0\" fontId=\"0\" fillId=\"0\" borderId=\"0\"/></cellStyleXfs><cellXfs count=\"2\"><xf numFmtId=\"0\" fontId=\"0\" fillId=\"0\" borderId=\"0\" xfId=\"0\"/><xf numFmtId=\"0\" fontId=\"0\" fillId=\"0\" borderId=\"0\" xfId=\"0\" applyAlignment=\"1\"><alignment vertical=\"center\"/></xf></cellXfs><cellStyles count=\"1\"><cellStyle name=\"Normalny\" xfId=\"0\" builtinId=\"0\"/></cellStyles><dxfs count=\"0\"/><tableStyles count=\"0\" defaultTableStyle=\"TableStyleMedium2\" defaultPivotStyle=\"PivotStyleLight16\"/><extLst><ext uri=\"{EB79DEF2-80B8-43e5-95BD-54CBDDF9020C}\" xmlns:x14=\"http://schemas.microsoft.com/office/spreadsheetml/2009/9/main\"><x14:slicerStyles defaultSlicerStyle=\"SlicerStyleLight1\"/></ext><ext uri=\"{9260A510-F301-46a8-8635-F512D64BE5F5}\" xmlns:x15=\"http://schemas.microsoft.com/office/spreadsheetml/2010/11/main\"><x15:timelineStyles defaultTimelineStyle=\"TimeSlicerStyleLight1\"/></ext></extLst></styleSheet>";
  const enc = new TextEncoder();
  const xe = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  // ---------- kolejność i dane ----------
  const cyfry = k => /^\d+$/.test(k);
  window.mgSortKod = function (a, b) {
    const x = String(a.kod).trim(), y = String(b.kod).trim(), cx = cyfry(x), cy = cyfry(y);
    if (cx && cy) return (+x - +y) || x.localeCompare(y);
    if (cx !== cy) return cx ? -1 : 1;
    return x.localeCompare(y, 'pl', { numeric: true, sensitivity: 'base' });
  };
  // bezZer = „dla wszystkich”: tylko to, co faktycznie jest w aucie (ilość > 0); w wyszukiwaniu i „dla mnie” zostaje wszystko
  window.mgPozycje = function (bezZer) {
    return ((typeof D !== 'undefined' && D && D.magazyn) || []).filter(m => m.kod && m.nazwa !== 'RAZEM' && (!bezZer || (liczba(m.ilosc) || 0) > 0)).slice().sort(mgSortKod);
  };
  const liczba = v => { const s = String(v == null ? '' : v).trim().replace(',', '.'); return s !== '' && isFinite(+s) ? +s : null; };
  // nagłówek A1 jak u biura: samo nazwisko (LS n = „NAZWISKO Imię”)
  function nazwisko() {
    const n = ((typeof LS !== 'undefined' && LS.get('n')) || '').trim().split(/\s+/)[0] || 'Magazyn';
    return n.charAt(0).toUpperCase() + n.slice(1).toLowerCase();
  }
  const dzis = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };

  // ---------- ZIP (stored) ----------
  const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  const crc32 = b => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  function zip(pliki) {
    const czesci = [], centr = []; let off = 0;
    const d = new Date(), tm = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1), dt = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
    pliki.forEach(([nazwa, tresc]) => {
      const n = enc.encode(nazwa), b = typeof tresc === 'string' ? enc.encode(tresc) : tresc, c = crc32(b);
      const h = new DataView(new ArrayBuffer(30));
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true);
      h.setUint16(10, tm, true); h.setUint16(12, dt, true); h.setUint32(14, c, true); h.setUint32(18, b.length, true); h.setUint32(22, b.length, true);
      h.setUint16(26, n.length, true); h.setUint16(28, 0, true);
      const z = new DataView(new ArrayBuffer(46));
      z.setUint32(0, 0x02014b50, true); z.setUint16(4, 20, true); z.setUint16(6, 20, true); z.setUint16(8, 0x0800, true); z.setUint16(10, 0, true);
      z.setUint16(12, tm, true); z.setUint16(14, dt, true); z.setUint32(16, c, true); z.setUint32(20, b.length, true); z.setUint32(24, b.length, true);
      z.setUint16(28, n.length, true); z.setUint32(42, off, true);
      czesci.push(new Uint8Array(h.buffer), n, b); centr.push(new Uint8Array(z.buffer), n);
      off += 30 + n.length + b.length;
    });
    const rozm = centr.reduce((s, x) => s + x.length, 0), e = new DataView(new ArrayBuffer(22));
    e.setUint32(0, 0x06054b50, true); e.setUint16(8, pliki.length, true); e.setUint16(10, pliki.length, true); e.setUint32(12, rozm, true); e.setUint32(16, off, true);
    return new Blob(czesci.concat(centr, [new Uint8Array(e.buffer)]));
  }

  // ---------- Excel jak u biura ----------
  function xlsx(l) {
    const ss = [], idx = {};
    const s = t => { t = String(t); if (!(t in idx)) { idx[t] = ss.length; ss.push(t); } return idx[t]; };
    let ile = 0;
    const kom = (r, k, t) => { ile++; return '<c r="' + k + r + '" s="1" t="s"><v>' + s(t) + '</v></c>'; };
    let rows = '<row r="1" spans="1:3" x14ac:dyDescent="0.25"><c r="A1" t="s"><v>' + s(nazwisko()) + '</v></c></row>';
    ile++;
    rows += '<row r="2" spans="1:3" x14ac:dyDescent="0.25">' + kom(2, 'A', 'Kod') + kom(2, 'B', 'Nazwa') + kom(2, 'C', 'Ilość szt. ') + '</row>';
    l.forEach((m, i) => {
      const r = i + 3, q = liczba(m.ilosc);
      rows += '<row r="' + r + '" spans="1:3" x14ac:dyDescent="0.25">' + kom(r, 'A', String(m.kod).trim()) + kom(r, 'B', m.nazwa) +
        (q === null ? '<c r="C' + r + '" s="1"/>' : '<c r="C' + r + '" s="1"><v>' + q + '</v></c>') + '</row>';
    });
    const ost = l.length + 2;
    const NS = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
    const sheet = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<worksheet ' + NS + ' xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006" mc:Ignorable="x14ac" xmlns:x14ac="http://schemas.microsoft.com/office/spreadsheetml/2009/9/ac">' +
      '<dimension ref="A1:C' + ost + '"/><sheetViews><sheetView tabSelected="1" workbookViewId="0"><selection activeCell="A2" sqref="A2"/></sheetView></sheetViews>' +
      '<sheetFormatPr defaultRowHeight="15" x14ac:dyDescent="0.25"/><cols><col min="1" max="1" width="22.85546875" customWidth="1"/><col min="2" max="2" width="43.28515625" customWidth="1"/><col min="3" max="3" width="16.7109375" customWidth="1"/></cols>' +
      '<sheetData>' + rows + '</sheetData><pageMargins left="0.7" right="0.7" top="0.75" bottom="0.75" header="0.3" footer="0.3"/></worksheet>';
    const sst = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" count="' + ile + '" uniqueCount="' + ss.length + '">' +
      ss.map(t => '<si><t' + (/^\s|\s$/.test(t) ? ' xml:space="preserve"' : '') + '>' + xe(t) + '</t></si>').join('') + '</sst>';
    const iso = new Date().toISOString().replace(/\.\d+Z$/, 'Z'), autor = xe((typeof LS !== 'undefined' && LS.get('n')) || '');
    const P = 'application/vnd.openxmlformats-officedocument.';
    return zip([
      ['[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>' +
        '<Override PartName="/xl/workbook.xml" ContentType="' + P + 'spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="' + P + 'spreadsheetml.worksheet+xml"/><Override PartName="/xl/theme/theme1.xml" ContentType="' + P + 'theme+xml"/>' +
        '<Override PartName="/xl/styles.xml" ContentType="' + P + 'spreadsheetml.styles+xml"/><Override PartName="/xl/sharedStrings.xml" ContentType="' + P + 'spreadsheetml.sharedStrings+xml"/>' +
        '<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/><Override PartName="/docProps/app.xml" ContentType="' + P + 'extended-properties+xml"/></Types>'],
      ['_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
      ['docProps/app.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties" xmlns:vt="http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes"><Application>Microsoft Excel</Application><DocSecurity>0</DocSecurity><ScaleCrop>false</ScaleCrop><HeadingPairs><vt:vector size="2" baseType="variant"><vt:variant><vt:lpstr>Arkusze</vt:lpstr></vt:variant><vt:variant><vt:i4>1</vt:i4></vt:variant></vt:vector></HeadingPairs><TitlesOfParts><vt:vector size="1" baseType="lpstr"><vt:lpstr>Arkusz1</vt:lpstr></vt:vector></TitlesOfParts><Company></Company><LinksUpToDate>false</LinksUpToDate><SharedDoc>false</SharedDoc><HyperlinksChanged>false</HyperlinksChanged><AppVersion>16.0300</AppVersion></Properties>'],
      ['docProps/core.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:dcmitype="http://purl.org/dc/dcmitype/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:creator>' + autor + '</dc:creator><cp:lastModifiedBy>' + autor + '</cp:lastModifiedBy><dcterms:created xsi:type="dcterms:W3CDTF">' + iso + '</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">' + iso + '</dcterms:modified></cp:coreProperties>'],
      ['xl/workbook.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<workbook ' + NS + '><workbookPr defaultThemeVersion="202300"/><bookViews><workbookView xWindow="1815" yWindow="1815" windowWidth="21600" windowHeight="11235"/></bookViews><sheets><sheet name="Arkusz1" sheetId="1" r:id="rId1"/></sheets><calcPr calcId="191029"/></workbook>'],
      ['xl/_rels/workbook.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="theme/theme1.xml"/><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId4" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/sharedStrings" Target="sharedStrings.xml"/></Relationships>'],
      ['xl/theme/theme1.xml', THEME],
      ['xl/styles.xml', STYLES],
      ['xl/sharedStrings.xml', sst],
      ['xl/worksheets/sheet1.xml', sheet]
    ]);
  }

  // ---------- PDF (A4, 150 dpi, strony jako JPEG) ----------
  const W = 1240, H = 1754, MX = 70, TOP = 80, RH = 30;
  function strony(l) {
    const tyt = 'Magazyn w aucie – stan', pod = new Date().toLocaleDateString('pl-PL') + ' · ' + l.length + ' pozycji · ' + ((typeof LS !== 'undefined' && LS.get('n')) || '');
    const kol = [{ t: 'Lp', w: 60, r: 1 }, { t: 'Kod', w: 240 }, { t: 'Nazwa', w: W - 2 * MX - 60 - 240 - 150 }, { t: 'Ilość szt.', w: 150, r: 1 }];
    const naStr1 = Math.floor((H - TOP - 110 - 70) / RH), naStr = Math.floor((H - TOP - 40 - 70) / RH);
    const out = []; let i = 0, nr = 0;
    const ileStr = l.length <= naStr1 ? 1 : 1 + Math.ceil((l.length - naStr1) / naStr);
    while (i < l.length || nr === 0) {
      const c = document.createElement('canvas'); c.width = W; c.height = H;
      const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.fillStyle = '#000'; g.textBaseline = 'middle';
      let y = TOP;
      if (nr === 0) {
        g.font = 'bold 34px Arial, Helvetica, sans-serif'; g.fillText(tyt, MX, y); y += 44;
        g.font = '22px Arial, Helvetica, sans-serif'; g.fillText(pod, MX, y); y += 46;
      }
      const ile = nr === 0 ? naStr1 : naStr, kawal = l.slice(i, i + ile);
      const wiersz = (cells, bold, tlo) => {
        let x = MX;
        if (tlo) { g.fillStyle = '#e6e6e6'; g.fillRect(MX, y, W - 2 * MX, RH); g.fillStyle = '#000'; }
        g.font = (bold ? 'bold ' : '') + '21px Arial, Helvetica, sans-serif';
        cells.forEach((t, k) => {
          const K = kol[k]; let s = String(t);
          while (s.length > 1 && g.measureText(s).width > K.w - 16) s = s.slice(0, -2) + '…';
          g.fillText(s, K.r ? x + K.w - 8 - g.measureText(s).width : x + 8, y + RH / 2 + 1);
          g.strokeRect(x + .5, y + .5, K.w, RH); x += K.w;
        });
        y += RH;
      };
      g.lineWidth = 1.2; g.strokeStyle = '#000';
      wiersz(kol.map(k => k.t), 1, 1);
      kawal.forEach((m, j) => wiersz([i + j + 1, String(m.kod).trim(), m.nazwa, liczba(m.ilosc) === null ? (m.ilosc || '') : String(m.ilosc).replace('.', ',')]));
      g.font = '18px Arial, Helvetica, sans-serif'; g.fillStyle = '#555';
      const st = 'str. ' + (nr + 1) + ' / ' + ileStr; g.fillText(st, W - MX - g.measureText(st).width, H - 45);
      out.push(c); i += kawal.length; nr++;
      if (!kawal.length) break;
    }
    return out;
  }
  function pdf(canvasy) {
    const b64 = u => { const s = atob(u.split(',')[1]), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return a; };
    const obj = [], strObj = [];
    // 1 katalog, 2 strony, potem po 3 na stronę (page, content, image)
    const n = canvasy.length;
    for (let k = 0; k < n; k++) strObj.push(3 + k * 3);
    const czesci = [enc.encode('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n')]; let off = czesci[0].length; const xref = [];
    const dodaj = (id, ...kawalki) => { xref[id] = off; const pre = enc.encode(id + ' 0 obj\n'); czesci.push(pre); off += pre.length; kawalki.forEach(k => { const b = typeof k === 'string' ? enc.encode(k) : k; czesci.push(b); off += b.length; }); const post = enc.encode('\nendobj\n'); czesci.push(post); off += post.length; };
    dodaj(1, '<< /Type /Catalog /Pages 2 0 R >>');
    dodaj(2, '<< /Type /Pages /Kids [' + strObj.map(i => i + ' 0 R').join(' ') + '] /Count ' + n + ' >>');
    canvasy.forEach((c, k) => {
      const p = 3 + k * 3, jpg = b64(c.toDataURL('image/jpeg', 0.82)), cs = 'q 595.28 0 0 841.89 0 0 cm /Im0 Do Q';
      dodaj(p, '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /Im0 ' + (p + 2) + ' 0 R >> >> /Contents ' + (p + 1) + ' 0 R >>');
      dodaj(p + 1, '<< /Length ' + cs.length + ' >>\nstream\n' + cs + '\nendstream');
      dodaj(p + 2, '<< /Type /XObject /Subtype /Image /Width ' + c.width + ' /Height ' + c.height + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + jpg.length + ' >>\nstream\n', jpg, '\nendstream');
    });
    const ile = 3 + n * 3, xs = off;
    let t = 'xref\n0 ' + ile + '\n0000000000 65535 f \n';
    for (let i = 1; i < ile; i++) t += String(xref[i]).padStart(10, '0') + ' 00000 n \n';
    t += 'trailer\n<< /Size ' + ile + ' /Root 1 0 R >>\nstartxref\n' + xs + '\n%%EOF\n';
    czesci.push(enc.encode(t));
    return new Blob(czesci, { type: 'application/pdf' });
  }

  // ---------- okno „Udostępnij” ----------
  const PL = {};
  window.mgEksportPliki = function () {
    const l = mgPozycje(1), nz = nazwisko() + '_' + dzis();
    return {
      xlsx: new File([xlsx(l)], nz + '.xlsx', { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
      pdf: new File([pdf(strony(l))], nz + '.pdf', { type: 'application/pdf' }),
      ile: l.length
    };
  };
  window.mgEksport = function () {
    if (!mgPozycje(1).length) return toast('Brak pozycji na stanie');
    const a = document.getElementById('ark');
    a.innerHTML = '<div class="tlo"></div><div class="ar"><h4>' + I('send', 1) + ' Magazyn dla wszystkich</h4><div class="mute">Składam PDF i Excel…</div></div>';
    a.classList.add('on');
    setTimeout(() => {
      try {
        const p = mgEksportPliki(); PL.p = p;
        a.innerHTML = '<div class="tlo" onclick="arkZamknij()"></div><div class="ar"><h4>' + I('check', 1) + ' Magazyn dla wszystkich</h4>' +
          '<div class="row"><div class="g">' + I('doc', 1) + ' ' + esc(p.pdf.name) + '</div></div>' +
          '<div class="row"><div class="g">' + I('doc', 1) + ' ' + esc(p.xlsx.name) + '</div></div>' +
          '<div class="note" style="margin-top:8px">' + p.ile + ' pozycji z ilościami, kolejność rosnąco po numerze. „Udostępnij” otwiera menu telefonu – Gmail, Outlook, WhatsApp…</div>' +
          '<div class="mgeks"><button class="btn2" onclick="mgUdostepnij(\'pdf\')">' + I('send', 1) + ' PDF</button><button class="btn2" onclick="mgUdostepnij(\'xlsx\')">' + I('send', 1) + ' Excel</button></div>' +
          '<div class="ab" style="margin-top:10px"><button class="btn2" onclick="arkZamknij()">Zamknij</button><button class="btn" onclick="mgUdostepnij(\'oba\')">' + I('send', 1) + 'PDF + Excel</button></div></div>';
      } catch (e) {
        a.innerHTML = '<div class="tlo" onclick="arkZamknij()"></div><div class="ar"><h4>Magazyn</h4><div class="mute">Nie udało się złożyć plików: ' + esc(e.message || e) + '</div><div class="ab" style="margin-top:12px"><button class="btn2" onclick="arkZamknij()">Zamknij</button></div></div>';
      }
    }, 30);
  };
  // musi iść prosto z kliknięcia (Android wymaga „gestu”)
  window.mgUdostepnij = async function (co) {
    const p = PL.p; if (!p) return toast('Złóż pliki jeszcze raz');
    const pliki = co === 'pdf' ? [p.pdf] : co === 'xlsx' ? [p.xlsx] : [p.pdf, p.xlsx];
    try {
      if (navigator.canShare && navigator.canShare({ files: pliki })) {
        await navigator.share({ files: pliki, title: 'Magazyn ' + nazwisko() + ' ' + dzis(), text: 'Stan magazynu w aucie – ' + nazwisko() + ', ' + new Date().toLocaleDateString('pl-PL') });
      } else {
        // przeglądarka bez udostępniania plików (np. komputer) – po prostu pobieram
        pliki.forEach(f => { const u = URL.createObjectURL(f), x = document.createElement('a'); x.href = u; x.download = f.name; document.body.appendChild(x); x.click(); x.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000); });
        toast('Zapisane w Pobranych');
      }
    } catch (e) { if (e && e.name === 'AbortError') return; return toast('Błąd: ' + e.message); }
  };

  const css = document.createElement('style');
  css.textContent = '.mgeks{display:flex;gap:10px;margin-top:12px}.mgeks .btn2{flex:1 1 0;justify-content:center;min-height:44px}' +
    '.mgdr{display:flex;flex-wrap:wrap;gap:10px;margin:-4px 0 10px}.mgdr .btn2{flex:1 1 0;justify-content:center;min-height:44px;white-space:nowrap}.mgdr .mgdr3{flex-basis:100%}';
  document.head.appendChild(css);
})();
