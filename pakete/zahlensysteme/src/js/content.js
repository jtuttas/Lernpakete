/* =====================================================================
   content.js – INHALT des Moduls „Zahlensysteme“ (themenspezifisch)
   Enthält: Fach-Hilfsfunktionen, Aufgabengeneratoren (GEN), Testzusammenstellung
   und die interaktiven Werkzeuge der Infoseiten (MODULE.init).
   ===================================================================== */
var DIG = '0123456789ABCDEF';
var BASENAME = { 2: 'Dualsystem', 8: 'Oktalsystem', 10: 'Dezimalsystem', 16: 'Hexadezimalsystem' };
var BASESHORT = { 2: 'binär', 8: 'oktal', 10: 'dezimal', 16: 'hexadezimal' };
function fmt(n, b, padTo) { var s = n.toString(b).toUpperCase(); if (padTo) while (s.length < padTo) s = '0' + s; return s; }
function padGroup(s, g) { while (s.length % g) s = '0' + s; return s; }
function groupStr(s, g) { return padGroup(s, g).match(new RegExp('.{' + g + '}', 'g')).join(' '); }
function showNum(n, b) { // Darstellung mit Index
  var s = fmt(n, b);
  if (b === 2) s = groupStr(s, 4);
  return s + sub(b);
}
function cleanInput(str, b) {
  var s = String(str).trim().toUpperCase().replace(/[\s_.]/g, '');
  s = s.replace(/[₀-₉]+$/, '');          // Index ₂ ₁₆ am Ende entfernen
  if (b === 16) s = s.replace(/^0X/, '').replace(/^#/, '').replace(/H$/, '');
  if (b === 2) s = s.replace(/^0B/, '');
  if (b === 8) s = s.replace(/^0O/, '');
  return s;
}
function parseIn(str, b) {
  var s = cleanInput(str, b);
  if (!s) return { ok: false, empty: true, err: 'Bitte gib eine Zahl ein.' };
  var allowed = DIG.slice(0, b);
  for (var i = 0; i < s.length; i++) {
    if (allowed.indexOf(s[i]) < 0) return { ok: false, err: '„' + esc(s[i]) + '“ ist im ' + BASENAME[b] + ' keine gültige Ziffer (erlaubt: ' + allowed[0] + '–' + allowed[b - 1] + ').' };
  }
  if (s.length > 40) return { ok: false, err: 'Die Zahl ist zu lang.' };
  return { ok: true, value: parseInt(s, b), digits: s };
}
var RW = ['---', '--x', '-w-', '-wx', 'r--', 'r-x', 'rw-', 'rwx'];

/* ---------- Lösungswege ---------- */
/* ================= Lösungswege ================= */
function wayToDec(digits, b, full) {
  digits = digits.replace(/^0+(?=.)/, '');
  var n = digits.length, parts = [], vals = [], sum = 0;
  for (var i = 0; i < n; i++) {
    var d = DIG.indexOf(digits[i]), p = n - 1 - i, v = d * Math.pow(b, p);
    sum += v;
    if (b === 2 && !full) { if (d) { parts.push('2' + sup(p)); vals.push(v); } }
    else { parts.push((d > 9 ? digits[i] + '(' + d + ')' : d) + '·' + b + sup(p)); vals.push(v); }
  }
  if (b === 2 && !full) {
    return groupStr(digits, 4) + '₂: Einsen an den Stellen ' + (parts.join(' + ') || '–') + '<br>= ' + (vals.join(' + ') || '0') + ' = <b>' + sum + '</b>';
  }
  return digits + sub(b) + ' = ' + parts.join(' + ') + '<br>= ' + vals.join(' + ') + ' = <b>' + sum + '</b>';
}
function divSteps(n, b) {
  var st = [], x = n;
  if (x === 0) st.push({ a: 0, q: 0, r: 0 });
  while (x > 0) { st.push({ a: x, q: Math.floor(x / b), r: x % b }); x = Math.floor(x / b); }
  return st;
}
function wayFromDec(n, b) {
  var lines = divSteps(n, b).map(function (s) {
    return s.a + ' : ' + b + ' = ' + s.q + ' Rest ' + DIG[s.r] + (s.r > 9 ? ' (' + s.r + ')' : '');
  });
  return lines.join('<br>') + '<br>Reste von unten nach oben gelesen: <b>' + showNum(n, b) + '</b>';
}
function wayGroup(n, g) {
  var b = g === 4 ? 16 : 8;
  var s = padGroup(n.toString(2), g);
  var groups = s.match(new RegExp('.{' + g + '}', 'g'));
  return 'Von rechts in ' + g + 'er-Gruppen teilen:<br>' + groups.map(function (x) { return x + ' → ' + parseInt(x, 2).toString(b).toUpperCase(); }).join(', ') +
    '<br>Ergebnis: <b>' + fmt(n, b) + sub(b) + '</b>';
}
function wayUngroup(n, g) {
  var b = g === 4 ? 16 : 8;
  var digits = fmt(n, b);
  var bits = digits.split('').map(function (d) { return fmt(parseInt(d, b), 2, g); });
  return 'Jede ' + (b === 16 ? 'Hex' : 'Oktal') + 'ziffer einzeln in ' + g + ' Bit umwandeln:<br>' +
    digits.split('').map(function (d, i) { return d + ' → ' + bits[i]; }).join(', ') +
    '<br>Ergebnis: <b>' + bits.join(' ') + '₂</b> (führende Nullen dürfen entfallen)';
}

/* ---------- Eingabe in einem Zahlensystem prüfen (für numeric/fill) ---------- */
function addBaseCheck(it) {
  var base = it.base, ans = it.ans, hint = it.hint;
  it.answer = fmt(ans, base);
  it.pattern = fmt(ans, base);
  it.solution = showNum(ans, base);
  it.placeholder = 'Antwort ' + BASESHORT[base];
  it.suffix = sub(base);
  it.check = function (v) {
    var p = parseIn(v, base);
    if (!p.ok) return { ok: false, msg: p.err };
    if (p.value === ans) return { ok: true };
    var h = hint ? hint(p.value) : '';
    return { ok: false, msg: 'Deine Antwort <span class="mono">' + esc(p.digits) + sub(base) + '</span> entspricht dezimal ' + p.value + '.' + (h ? '<br><b>Tipp:</b> ' + h : '') };
  };
  return it;
}
/* ---------- Bitschalter als eigene Handlungsaufgabe (Typ perf) ---------- */
function addBitPerf(it) {
  it.render = function (area, it) {
    it.bits = [0, 0, 0, 0, 0, 0, 0, 0];
    area.innerHTML = '<div class="bits">' + it.bits.map(function (_, i) { return '<div class="bit' + (i === 3 ? ' nibble-gap' : '') + '"><button type="button" data-i="' + i + '">0</button><small>' + Math.pow(2, 7 - i) + '</small></div>'; }).join('') +
      '</div><div class="hint">// eingestellt (binär): <span class="mono pv">0000 0000</span></div>';
    $$('.bits button', area).forEach(function (b) {
      b.addEventListener('click', function () {
        if (it.locked) return;
        var i = +b.dataset.i; it.bits[i] ^= 1; it.touched = true;
        b.textContent = it.bits[i]; b.classList.toggle('on', !!it.bits[i]);
        $('.pv', area).textContent = groupStr(it.bits.join(''), 4);
      });
    });
  };
  it.evaluate = function (it) {
    var resp = it.bits.join(''), val = parseInt(resp, 2), ok = val === it.target;
    return { answered: it.touched, ok: ok, resp: resp, pattern: fmt(it.target, 2, 8),
      html: (ok ? 'Eingestellt: <span class="mono">' + groupStr(resp, 4) + '₂ = ' + val + '₁₀</span>'
        : (it.touched ? 'Eingestellt hast du <span class="mono">' + groupStr(resp, 4) + '₂ = ' + val + '₁₀</span>. ' : '') +
          'Gesucht: <b class="mono">' + groupStr(fmt(it.target, 2, 8), 4) + '₂ = ' + it.target + '₁₀</b>') + '<div class="way">' + it.way + '</div>' };
  };
  it.autoSolve = function (it) { it.bits = fmt(it.target, 2, 8).split('').map(Number); it.touched = true; };
  return it;
}

/* ---------- Aufgabengeneratoren ---------- */
function permStr(d) { return d.map(function (x) { return RW[x]; }).join(''); }
var TF_FACTS = [
  ['Mit 8 Bit lassen sich 256 verschiedene Werte darstellen.', true, '2⁸ = 256 Werte, nämlich 0 bis 255.'],
  ['Die größte vorzeichenlose 8-Bit-Zahl ist 256.', false, 'Es gibt zwar 256 Werte – da bei 0 begonnen wird, ist der größte aber 2⁸ − 1 = 255.'],
  ['Eine Hexadezimalziffer entspricht genau 4 Bit.', true, '16 = 2⁴ – eine Hexziffer ist genau ein Nibble.'],
  ['Eine Oktalziffer entspricht genau 4 Bit.', false, '8 = 2³ – eine Oktalziffer entspricht 3 Bit. 4 Bit sind eine Hexziffer.'],
  ['In C und Java hat das Literal 017 den Wert 17.', false, 'Die führende 0 kennzeichnet eine Oktalzahl: 017₈ = 1·8 + 7 = 15.'],
  ['Hängt man an eine Binärzahl rechts eine 0 an, verdoppelt sich ihr Wert.', true, 'Jede Stelle rückt eine Zweierpotenz höher – so wie eine angehängte 0 im Dezimalsystem den Wert verzehnfacht.'],
  ['Die Hexzahl 10₁₆ hat den Wert 10₁₀.', false, '10₁₆ = 1·16 + 0·1 = 16₁₀.'],
  ['Eine MAC-Adresse besteht aus 6 Byte, also aus 12 Hexziffern.', true, 'Beispiel 00:1A:2B:3C:4D:5E – 6 Blöcke à 2 Hexziffern = 48 Bit.'],
  ['Bei chmod 644 darf der Besitzer die Datei ausführen.', false, '6 = 4 + 2 = rw- : lesen und schreiben, aber nicht ausführen.'],
  ['Jede ungerade Binärzahl endet auf 1.', true, 'Nur die letzte Stelle hat den ungeraden Wert 2⁰ = 1.']
];
var SINGLES = {
  sBasis: { q: 'Welche Basis hat das Hexadezimalsystem?', opts: [
    { t: '16', ok: true, fb: '„hexa“ (6) + „dezi“ (10) = 16 Ziffern, nämlich 0–9 und A–F.' },
    { t: '8', fb: '8 ist die Basis des Oktalsystems. Hexadezimal hat 16 Ziffern (0–9, A–F).' },
    { t: '6', fb: '„Hexa“ heißt zwar sechs – gemeint ist aber hexa + dezi = 6 + 10 = 16.' },
    { t: '10', fb: '10 ist die Basis des Dezimalsystems. Hexadezimal hat 16 Ziffern.' }] },
  sBits: { q: 'Wie viele Bits werden durch genau eine Hexadezimalziffer dargestellt?', opts: [
    { t: '4', ok: true, fb: '2⁴ = 16 – eine Hexziffer entspricht genau einem Nibble.' },
    { t: '2', fb: 'Mit 2 Bit gibt es nur 2² = 4 Werte – zu wenig für 16 Hexziffern.' },
    { t: '3', fb: '3 Bit (2³ = 8 Werte) entsprechen einer Oktalziffer.' },
    { t: '8', fb: '8 Bit sind ein Byte – das sind zwei Hexziffern (z. B. FF).' }] },
  sMax: { q: 'Welches ist die größte Zahl, die sich mit 8 Bit ohne Vorzeichen darstellen lässt?', opts: [
    { t: '255', ok: true, fb: '2⁸ − 1 = 255 (1111 1111₂ = FF₁₆).' },
    { t: '256', fb: 'Es gibt 256 verschiedene Werte – da bei 0 begonnen wird, ist der größte 255.' },
    { t: '128', fb: '128 ist nur der Stellenwert des höchsten Bits (2⁷). Alle Bits gesetzt ergibt 255.' },
    { t: '127', fb: '127 ist der größte Wert eines vorzeichenbehafteten 8-Bit-Werts. Ohne Vorzeichen sind es 255.' }] },
  sFarbe: { q: 'Im Styleguide der Change-IT GmbH steht für Erfolgsmeldungen die Farbe <code>#00B000</code>. Welche Grundfarbe ist das?', opts: [
    { t: 'Grün', ok: true, fb: '#RRGGBB → Rot 00, Grün B0 (= 176), Blau 00. Nur der Grünanteil ist gesetzt.' },
    { t: 'Rot', fb: 'Rot steht in den ersten beiden Stellen (RR) – dort steht 00, also gar kein Rotanteil.' },
    { t: 'Blau', fb: 'Blau steht in den letzten beiden Stellen (BB) – dort steht 00.' },
    { t: 'Grau', fb: 'Grautöne haben drei gleiche Anteile (z. B. #808080). Hier ist nur Grün gesetzt.' }] }
};

var GEN = {
  /* --- Wahr/Falsch --- */
  tfConv: function () {
    var b = [16, 8, 2][rnd(0, 2)], n = rnd(30, 250), truth = Math.random() < 0.5, shown = n;
    if (!truth) {
      var h = fmt(n, 16);
      if (b === 16 && h.length === 2 && h[0] !== h[1] && Math.random() < 0.5) shown = parseInt(h[1] + h[0], 16);
      else { var c = [1, -1, 16, -16, 10, -10, 2, -2]; do { shown = n + c[rnd(0, c.length - 1)]; } while (shown <= 0 || shown === n); }
    }
    return { type: 'tf', n: n, b: b, q: 'Stimmt diese Gleichung? <span class="mono">' + showNum(n, b) + ' = ' + shown + '₁₀</span>', truth: truth,
      expl: '<div class="way">' + wayToDec(fmt(n, b), b) + '</div>' };
  },
  tfFact: function () { var f = TF_FACTS[rnd(0, TF_FACTS.length - 1)]; return { type: 'tf', q: f[0], truth: f[1], expl: f[2] }; },
  /* --- Single Choice --- */
  sBasis: function () { return { type: 'single', q: SINGLES.sBasis.q, opts: SINGLES.sBasis.opts }; },
  sBits: function () { return { type: 'single', q: SINGLES.sBits.q, opts: SINGLES.sBits.opts }; },
  sMax: function () { return { type: 'single', q: SINGLES.sMax.q, opts: SINGLES.sMax.opts }; },
  sFarbe: function () { return { type: 'single', q: SINGLES.sFarbe.q, opts: SINGLES.sFarbe.opts }; },
  /* --- Multiple Choice --- */
  mVal: function () {
    var n = rnd(40, 250), m = n ^ (1 << rnd(1, 4));
    return { type: 'multi', q: 'Welche Darstellungen haben <b>denselben Wert</b> wie ' + n + '₁₀?', opts: [
      { t: showNum(n, 16), ok: true, fb: fmt(n, 16) + '₁₆ = ' + n + '₁₀' },
      { t: showNum(n, 8), ok: true, fb: fmt(n, 8) + '₈ = ' + n + '₁₀' },
      { t: showNum(n, 2), ok: true, fb: 'die Binärdarstellung von ' + n },
      { t: n + '₁₆', fb: 'Dezimalziffern einfach als Hexzahl gelesen: ' + n + '₁₆ = ' + parseInt(String(n), 16) + '₁₀' },
      { t: showNum(m, 2), fb: 'hier ist ein Bit anders gesetzt – das sind ' + m + '₁₀' }] };
  },
  mOct: function () {
    return { type: 'multi', q: 'Welche Zeichenfolgen sind <b>gültige Oktalzahlen</b>?', opts: [
      { t: '754', ok: true, fb: 'nur Ziffern 0–7 – gültig (typischer chmod-Wert)' },
      { t: '1010', ok: true, fb: 'gültig: 1010₈ = 520₁₀' },
      { t: '0777', ok: true, fb: 'gültig – die führende 0 kennzeichnet in C/Java eine Oktalzahl' },
      { t: '629', fb: 'enthält die 9 – im Oktalsystem gibt es nur 0–7' },
      { t: '17A', fb: 'A ist eine Hexziffer, keine Oktalziffer' },
      { t: '58', fb: 'enthält die 8 – die größte Oktalziffer ist 7' }] };
  },
  mUse: function () {
    var o = shuffle([
      { t: 'CSS-Farbcode <code>#1E6FB8</code>', ok: true, fb: '#RRGGBB – je zwei Hexziffern pro Farbkanal' },
      { t: 'MAC-Adresse <code>00:1A:2B:3C:4D:5E</code>', ok: true, fb: '6 Byte in Hex' },
      { t: 'Speicheradresse im Debugger <code>0x7FFE3A10</code>', ok: true, fb: 'Präfix 0x = hexadezimal' },
      { t: 'Unicode-Codepunkt <code>U+00E4</code>', ok: true, fb: 'Codepunkte werden hexadezimal angegeben' },
      { t: 'Dateirechte <code>chmod 750</code>', fb: 'chmod-Werte sind Oktalzahlen (3 Bit je Benutzerklasse)' },
      { t: 'Postleitzahl <code>30539</code>', fb: 'eine ganz normale Dezimalzahl' }]).slice(0, 5);
    if (!o.some(function (x) { return x.ok; }) || o.every(function (x) { return x.ok; })) return GEN.mUse();
    return { type: 'multi', q: 'Wo begegnen dir in der IT <b>Hexadezimalzahlen</b>?', opts: o };
  },
  /* --- Zahleneingabe (numeric) --- */
  nBin: function () { var n = rnd(130, 250); return { type: 'numeric', q: 'Wandle <span class="mono">' + showNum(n, 2) + '</span> in eine Dezimalzahl um.', base: 10, ans: n, way: wayToDec(fmt(n, 2), 2) }; },
  nHex: function () { var n = rnd(0x80, 0xFE); return { type: 'numeric', q: 'Im Debugger steht für eine Variable der Wert <code>0x' + fmt(n, 16) + '</code>. Welcher Dezimalzahl entspricht das?', base: 10, ans: n, way: wayToDec(fmt(n, 16), 16),
    hint: function (v) { var h = fmt(n, 16); return v === DIG.indexOf(h[1]) * 16 + DIG.indexOf(h[0]) ? 'Du hast die Stellen vertauscht – die linke Ziffer ist die 16er-Stelle.' : ''; } }; },
  nOkt: function () { var n = rnd(70, 500); return { type: 'numeric', q: 'Wandle <span class="mono">' + fmt(n, 8) + '₈</span> in eine Dezimalzahl um.', base: 10, ans: n, way: wayToDec(fmt(n, 8), 8),
    hint: function (v) { return v === parseInt(fmt(n, 8), 10) ? 'Du hast die Oktalzahl einfach als Dezimalzahl abgeschrieben.' : ''; } }; },
  /* --- Eingabe (fill-in) --- */
  fDecHex: function () { var n = rnd(161, 254); return { type: 'fill', q: 'Ein Temperatursensor im Serverraum der Change-IT GmbH liefert den Rohwert <b>' + n + '</b>. Gib ihn hexadezimal an.', base: 16, ans: n, way: wayFromDec(n, 16),
    hint: function (v) { var s = fmt(n, 16); return v === parseInt(s[1] + s[0], 16) ? 'Die Reste müssen von unten nach oben gelesen werden.' : ''; } }; },
  fHexBin: function () { var n = rnd(0x21, 0xEF); return { type: 'fill', q: 'Wandle <span class="mono">' + fmt(n, 16) + '₁₆</span> in eine Binärzahl um.', base: 2, ans: n, way: wayUngroup(n, 4) }; },
  fChmod: function () {
    var d = [[7, 6][rnd(0, 1)], [5, 4, 0][rnd(0, 2)], [5, 4, 1, 0][rnd(0, 3)]];
    return { type: 'fill', q: 'Für ein Skript auf dem Webserver der Change-IT GmbH sollen die Rechte <span class="mono">' + permStr(d) + '</span> gelten. Welchen Oktalwert gibst du bei <code>chmod</code> an?',
      base: 8, ans: parseInt(d.join(''), 8),
      way: d.map(function (x, i) { return ['Besitzer', 'Gruppe', 'Andere'][i] + ' ' + RW[x] + ' = ' + ([4, 2, 1].filter(function (b) { return x & b; }).join('+') || '0') + ' = ' + x; }).join('<br>') + '<br>→ <b>chmod ' + d.join('') + '</b>' };
  },
  fAdd: function () {
    var a, b; do { a = rnd(20, 120); b = rnd(20, 120); } while (!(a & b));
    return { type: 'fill', a: a, b2: b, q: 'Berechne die binäre Addition <span class="mono">' + groupStr(fmt(a, 2, 8), 4) + '₂ + ' + groupStr(fmt(b, 2, 8), 4) + '₂</span> und gib das Ergebnis binär an.',
      base: 2, ans: a + b, way: 'Stellenweise von rechts addieren, 1 + 1 = 0 Übertrag 1.<br>Kontrolle dezimal: ' + a + ' + ' + b + ' = ' + (a + b) + ' = <b>' + showNum(a + b, 2) + '</b>',
      hint: function (v) { return v === (a | b) ? 'Das ist eine bitweise ODER-Verknüpfung – bei 1 + 1 fehlt der Übertrag.' : v === (a ^ b) ? 'Bei 1 + 1 hast du 0 geschrieben, aber den Übertrag in die nächste Stelle vergessen.' : ''; } };
  },
  /* --- Zuordnung --- */
  matchVals: function () {
    return { type: 'match', q: 'Ordne jeder Binärzahl den passenden Dezimalwert zu.',
      pairs: distinct(4, 16, 255, 3).map(function (n) { return { l: showNum(n, 2), r: n + '₁₀', why: wayToDec(fmt(n, 2), 2).replace(/<br>/g, ' ') }; }) };
  },
  matchNibble: function () {
    var ds = shuffle([5, 6, 7, 9, 10, 11, 12, 13, 14, 15]).slice(0, 5);
    var pairs = ds.slice(0, 4).map(function (d) { return { l: fmt(d, 16) + '₁₆', r: fmt(d, 2, 4) + '₂', why: fmt(d, 16) + ' = ' + d + ' = ' + [8, 4, 2, 1].filter(function (b) { return d & b; }).join(' + ') }; });
    return { type: 'match', q: 'Ordne jeder Hexziffer das passende Nibble (4 Bit) zu. Ein Nibble bleibt übrig.', pairs: pairs, extra: [fmt(ds[4], 2, 4) + '₂'] };
  },
  matchUses: function () {
    var all = [['#FF8800', 'Farbcode (hex)', 'HTML/CSS-Farbe im Format #RRGGBB'], ['chmod 640', 'Dateirechte (oktal)', 'je eine Oktalziffer für Besitzer, Gruppe, Andere'],
      ['0b1010', 'Binärliteral', 'Präfix 0b kennzeichnet eine Binärzahl'], ['0x7FFE3A10', 'Speicheradresse (hex)', 'Präfix 0x, typisch im Debugger'],
      ['U+00E4', 'Unicode-Codepunkt', 'Codepunkt des Zeichens „ä“'], ['00:1A:2B:3C:4D:5E', 'MAC-Adresse', '6 Byte Hardware-Adresse in Hex']];
    return { type: 'match', q: 'Ordne jede Zeichenfolge ihrer Bedeutung zu.',
      pairs: shuffle(all).slice(0, 4).map(function (p) { return { l: p[0], r: p[1], why: p[2] }; }) };
  },
  /* --- Reihenfolge --- */
  seqNums: function () {
    var ns = distinct(4, 10, 250, 6), bs = shuffle([2, 8, 10, 16]);
    var items = ns.map(function (n, i) { return { n: n, t: showNum(n, bs[i]) }; }).sort(function (a, b) { return a.n - b.n; });
    return { type: 'seq', q: 'Bringe die Zahlen in <b>aufsteigende</b> Reihenfolge (kleinster Wert oben).', items: items.map(function (x) { return x.t; }),
      why: items.map(function (x) { return x.t + ' = ' + x.n + '₁₀'; }).join('<br>') };
  },
  seqDiv: function () {
    return { type: 'seq', q: 'Bringe die Schritte des <b>Divisionsrestverfahrens</b> (Dezimal → Binär) in die richtige Reihenfolge.',
      items: ['Dezimalzahl ganzzahlig durch 2 teilen', 'Den Rest (0 oder 1) notieren', 'Das Ergebnis erneut durch 2 teilen, bis es 0 ist', 'Die Reste von unten nach oben lesen'],
      why: 'Erst teilen, Rest notieren, wiederholen bis 0 – zum Schluss die Reste rückwärts lesen.' };
  },
  seqHex: function () {
    return { type: 'seq', q: 'Bringe die Schritte der Umwandlung <b>Binär → Hexadezimal</b> in die richtige Reihenfolge.',
      items: ['Binärzahl von rechts in 4er-Gruppen teilen', 'Linke Gruppe mit führenden Nullen auf 4 Bit auffüllen', 'Jede Gruppe in eine Hexziffer umwandeln', 'Die Hexziffern in gleicher Reihenfolge zusammensetzen'],
      why: 'Gruppieren immer von rechts – nur die linke Gruppe wird aufgefüllt.' };
  },
  /* --- Bitschalter (performance) --- */
  perf: function () {
    var t = rnd(17, 250), f = rnd(0, 2);
    var shown = f === 0 ? '<code>0x' + fmt(t, 16) + '</code>' : f === 1 ? '<span class="mono">' + fmt(t, 8) + '₈</span>' : '<span class="mono">' + t + '₁₀</span>';
    return { type: 'perf', f: f, q: 'Stelle mit den Bitschaltern den Wert ' + shown + ' ein.', target: t,
      way: f === 0 ? wayUngroup(t, 4) : f === 1 ? wayUngroup(t, 3) : wayFromDec(t, 2) };
  },
  /* --- Lückentext --- */
  clozeByte: function () {
    return { type: 'cloze', parts: ['Ein Byte besteht aus ', { o: ['4', '8', '16'], a: '8' }, ' Bit und wird mit ', { o: ['1', '2', '4'], a: '2' },
      ' Hexziffern geschrieben. Ein Nibble umfasst ', { o: ['2', '3', '4'], a: '4' }, ' Bit und entspricht genau einer ', { o: ['Oktal', 'Hex', 'Dezimal'], a: 'Hex' },
      'ziffer. Eine Oktalziffer steht für ', { o: ['2', '3', '4'], a: '3' }, ' Bit.'] };
  },
  clozeChmod: function () {
    return { type: 'cloze', parts: ['Bei <code>chmod</code> hat das Recht r den Wert ', { o: ['1', '2', '4'], a: '4' }, ', w den Wert ', { o: ['1', '2', '4'], a: '2' },
      ' und x den Wert ', { o: ['1', '2', '4'], a: '1' }, '. Die erste Ziffer gilt für ', { o: ['den Besitzer', 'die Gruppe', 'alle anderen'], a: 'den Besitzer' },
      ', die letzte für ', { o: ['den Besitzer', 'die Gruppe', 'alle anderen'], a: 'alle anderen' }, '.'] };
  },
  clozeSys: function () {
    return { type: 'cloze', parts: ['Das Hexadezimalsystem hat die Basis ', { o: ['8', '10', '16'], a: '16' }, '. Seine größte Ziffer ist ', { o: ['9', 'F', '16'], a: 'F' },
      '. Das Dualsystem kennt nur die Ziffern ', { o: ['0 und 1', '1 und 2', '0 bis 7'], a: '0 und 1' }, '. Der Stellenwert der dritten Stelle von rechts ist im Oktalsystem ',
      { o: ['16', '64', '512'], a: '64' }, '.'] };
  },
  /* --- Selbsteinschätzung (unbewertet) --- */
  likert: function () {
    return { type: 'likert', q: 'Wie sicher fühlst du dich jetzt beim Umrechnen zwischen den Zahlensystemen?', scale: ['sehr unsicher', 'eher unsicher', 'eher sicher', 'sehr sicher'],
      fbs: ['Kein Problem – arbeite die Kapitel 4–6 noch einmal durch und nutze das Training mit kleinen Zahlen (bis 4 Bit).',
        'Übung macht sicher: Das Training „Umrechnen“ mit Lösungsweg hilft dir weiter.',
        'Gute Basis! Versuch dich im Training an 12- oder 16-Bit-Zahlen.',
        'Stark! Dann erkläre das Gruppieren doch einmal einer Mitschülerin oder einem Mitschüler.'] };
  }
};
// numeric/fill-Aufgaben mit Zahlensystem-Prüfung und Bitschalter-Aufgaben ausstatten

/* ---------- Hilfegrafiken: zeigen nur Struktur und Angaben der Aufgabe, nie das Ergebnis ---------- */
function figPlace(digits, b) {
  digits = digits.replace(/^0+(?=.)/, '');
  var n = digits.length, cw = 56, lw = 122, rh = 34, y0 = 6, inner = '';
  ['Stelle', 'Stellenwert', 'Ziffer', 'Ziffer × Wert'].forEach(function (r, i) { inner += svgText(4, y0 + i * rh + (rh - 6) / 2, r); });
  for (var k = 0; k < n; k++) {
    var p = n - 1 - k, x = lw + k * cw;
    inner += svgCell(x, y0, cw - 6, rh - 6, b + sup(p), 'h');
    inner += svgCell(x, y0 + rh, cw - 6, rh - 6, String(Math.pow(b, p)));
    inner += svgCell(x, y0 + 2 * rh, cw - 6, rh - 6, digits[k], 'c', 'tb');
    inner += svgCell(x, y0 + 3 * rh, cw - 6, rh - 6, '?', 'e', 'q');
  }
  inner += svgText(lw, y0 + 4 * rh + 10, 'Alle Felder der letzten Zeile addieren', 'l');
  return svgBox(lw + n * cw + 6, y0 + 4 * rh + 24, inner, 'Stellenwerttafel zur Basis ' + b);
}
function figHexLegend() {
  var inner = svgText(4, 17, 'Hexziffern:');
  'ABCDEF'.split('').forEach(function (c, i) { inner += svgCell(100 + i * 62, 4, 56, 26, c + '=' + (10 + i)); });
  return svgBox(100 + 6 * 62 + 4, 36, inner, 'Werte der Hexziffern A bis F');
}
function figDiv(n, b) {
  var st = divSteps(n, b).length, rh = 52, inner = '';
  for (var i = 0; i < st; i++) {
    var y = 6 + i * rh, hgt = rh - 10;
    inner += i === 0 ? svgCell(6, y, 72, hgt, String(n), 'c', 'tb') : svgCell(6, y, 72, hgt, '', 'e');
    inner += svgText(86, y + hgt / 2, ': ' + b + ' =');
    inner += svgCell(150, y, 72, hgt, '', 'e');
    inner += svgText(232, y + hgt / 2, 'Rest');
    inner += svgCell(276, y, 52, hgt, '', 'e');
    if (i < st - 1) inner += svgPath('M186 ' + (y + hgt) + ' V' + (y + hgt + 5) + ' H42 V' + (y + rh - 2));
  }
  var hh = 6 + st * rh;
  inner += svgArrow(352, hh - 14, 352, 10) + svgText(364, hh / 2 - 8, 'Reste von unten') + svgText(364, hh / 2 + 10, 'nach oben lesen');
  return svgBox(500, hh, inner, 'Schema Divisionsrestverfahren');
}
function figNibbles(digits, g, label) {
  var gw = g * 36, inner = '', w = 6;
  digits.split('').forEach(function (d, k) {
    var x = 6 + k * (gw + 22);
    inner += svgCell(x, 6, gw - 4, 30, d, 'h', 'tb');
    for (var j = 0; j < g; j++) {
      inner += svgText(x + j * 36 + 16, 50, String(Math.pow(2, g - 1 - j)), 's');
      inner += svgCell(x + j * 36, 60, 32, 32, '', 'e');
    }
    w = x + gw + 6;
  });
  return svgBox(w, 100, inner, label || 'Schablone: jede Ziffer in ' + g + ' Bit');
}
function figWeights(g) {
  var inner = '';
  for (var j = 0; j < g; j++) inner += svgCell(6 + j * 54, 6, 48, 28, String(Math.pow(2, g - 1 - j)), 'h');
  return svgBox(6 + g * 54, 40, inner, 'Stellenwerte der Binärstellen');
}
function figChmod() {
  var inner = '', cols = ['r (4)', 'w (2)', 'x (1)', 'Summe'];
  cols.forEach(function (c, i) { inner += svgCell(104 + i * 74, 6, 68, 28, c, 'h'); });
  ['Besitzer', 'Gruppe', 'Andere'].forEach(function (r, k) {
    var y = 40 + k * 36;
    inner += svgText(4, y + 14, r);
    for (var i = 0; i < 4; i++) inner += svgCell(104 + i * 74, y, 68, 30, i === 3 ? '?' : '', 'e', 'q');
  });
  return svgBox(104 + 4 * 74 + 4, 150, inner, 'Raster für chmod-Rechte');
}
function figAdd(a, b) {
  var A = fmt(a, 2, 8), B = fmt(b, 2, 8), cw = 34, lx = 86, inner = '';
  inner += svgText(4, 20, 'Übertrag');
  for (var k = 0; k < 8; k++) {
    var x = lx + k * cw + (k > 3 ? 10 : 0);
    inner += svgCell(x, 8, cw - 6, 24, '', 'e');
    inner += svgCell(x, 40, cw - 6, 28, A[k], 'c', 'tb');
    inner += svgCell(x, 74, cw - 6, 28, B[k], 'c', 'tb');
    inner += svgCell(x, 120, cw - 6, 28, '', 'e');
  }
  inner += svgText(60, 88, '+', 'l') + '<line x1="' + lx + '" y1="110" x2="' + (lx + 8 * cw + 6) + '" y2="110" class="r"/>' + svgText(60, 134, '=', 'l');
  inner += svgText(4, 168, 'Regeln: 0+0=0 · 0+1=1 · 1+1=0 Übertrag 1 · 1+1+1=1 Übertrag 1');
  return svgBox(lx + 8 * cw + 20 > 560 ? lx + 8 * cw + 20 : 560, 180, inner, 'Spaltenschema binäre Addition');
}
function figRGB(hex) {
  var d = hex.replace('#', '').toUpperCase().split(''), inner = svgCell(6, 6, 34, 36, '#', 'h', 'tb');
  ['Rot', 'Grün', 'Blau'].forEach(function (c, i) {
    var x = 50 + i * 92;
    inner += svgCell(x, 6, 40, 36, d[2 * i], 'c', 'tb') + svgCell(x + 42, 6, 40, 36, d[2 * i + 1], 'c', 'tb');
    inner += svgText(x + 41, 56, c, 's');
  });
  return svgBox(330, 66, inner, 'Aufbau eines Farbcodes #RRGGBB');
}
function figPlaceOverview() {
  var rows = [['binär', [128, 64, 32, 16, 8, 4, 2, 1]], ['oktal', [64, 8, 1]], ['hex', [256, 16, 1]], ['dezimal', [100, 10, 1]]], inner = '';
  rows.forEach(function (r, k) {
    var y = 6 + k * 34; inner += svgText(4, y + 13, r[0]);
    r[1].forEach(function (v, i) { inner += svgCell(84 + i * 50, y, 46, 26, String(v)); });
  });
  return svgBox(84 + 8 * 50 + 4, 6 + 4 * 34, inner, 'Stellenwerte der vier Zahlensysteme');
}
var FIGS = {
  tfConv: function (it) { return { svg: figPlace(fmt(it.n, it.b), it.b) + (it.b === 16 ? figHexLegend() : '') }; },
  sFarbe: function () { return { svg: figRGB('#00B000') }; },
  nBin: function (it) { return { svg: figPlace(fmt(it.ans, 2), 2) }; },
  nHex: function (it) { return { svg: figPlace(fmt(it.ans, 16), 16) + figHexLegend() }; },
  nOkt: function (it) { return { svg: figPlace(fmt(it.ans, 8), 8) }; },
  fDecHex: function (it) { return { svg: figDiv(it.ans, 16) + figHexLegend() }; },
  fHexBin: function (it) { return { svg: figNibbles(fmt(it.ans, 16), 4) + figHexLegend() }; },
  fChmod: function () { return { svg: figChmod() }; },
  fAdd: function (it) { return { svg: figAdd(it.a, it.b2) }; },
  matchVals: function () { return { svg: figWeights(8), note: 'Addiere die Stellenwerte aller Stellen, an denen eine 1 steht.' }; },
  matchNibble: function () { return { svg: figWeights(4) + figHexLegend() }; },
  seqNums: function () { return { svg: figPlaceOverview(), note: 'Tipp: Rechne alle Zahlen zuerst ins Dezimalsystem um.' }; },
  perf: function (it) {
    if (it.f === 0) return { svg: figNibbles(fmt(it.target, 16), 4) + figHexLegend() };
    if (it.f === 1) return { svg: figNibbles(fmt(it.target, 8), 3), note: 'Jede Oktalziffer entspricht 3 Bit. Bei 8 Schaltern hat die linke Gruppe nur 2 Bit.' };
    return null;   // Dezimalziel: Stellenwerte stehen schon unter den Schaltern
  }
};

Object.keys(GEN).forEach(function (k) {
  var f = GEN[k];
  GEN[k] = function () {
    var it = f(); if (it.base) addBaseCheck(it); if (it.type === 'perf') addBitPerf(it);
    var fg = FIGS[k] && FIGS[k](it); if (fg) { it.fig = fg.svg; it.figNote = fg.note; }
    return it;
  };
});

/* ---------- Modul-Konfiguration ---------- */
var MODULE = {
  id: 'zahlensysteme',
  passPct: 60,
  gen: GEN,
  // Abschlusstest: je 1 Punkt, Reihenfolge wird gemischt; testExtra folgt unbewertet am Ende
  testSet: ['tfConv', 'tfFact', 'sBasis', 'sFarbe', 'mVal', 'mOct', 'nBin', 'nHex', 'fDecHex', 'fHexBin', 'fChmod', 'fAdd', 'matchVals', 'seqNums', 'perf', 'clozeByte'],
  testExtra: ['likert'],
  // Aufgabenmix: Format → Generatoren
  typeGens: { tf: ['tfConv', 'tfFact'], single: ['sBasis', 'sBits', 'sMax', 'sFarbe'], multi: ['mVal', 'mOct', 'mUse'], numeric: ['nBin', 'nHex', 'nOkt'],
  fill: ['fDecHex', 'fHexBin', 'fChmod', 'fAdd'], match: ['matchVals', 'matchNibble', 'matchUses'], seq: ['seqNums', 'seqDiv', 'seqHex'], perf: ['perf'], cloze: ['clozeByte', 'clozeChmod', 'clozeSys'] },
  typeLabels: { perf: 'Bitschalter' },
  rainChars: '01010101ﾊﾐｦｱﾝｷｺﾘｿﾅ0123456789ABCDEF',
  // Interaktive Werkzeuge der Infoseiten und Trainingsseiten
  init: function (api) {
    var state = api.state, save = api.save;
    /* ================= Kap. 2: Zerleger ================= */
    function decomp() {
      var b = +$('#decompBase').value, r = parseIn($('#decompIn').value, b), out = $('#decompOut');
      $('#decompIn').classList.toggle('invalid', !r.ok && !r.empty);
      if (!r.ok) { out.innerHTML = r.empty ? '–' : '<span style="color:var(--err)">' + r.err + '</span>'; return; }
      out.innerHTML = wayToDec(r.digits, b, true) + (b !== 10 ? '₁₀' : '');
    }
    $('#decompIn').addEventListener('input', decomp);
    $('#decompBase').addEventListener('change', decomp);
    decomp();

    /* ================= Kap. 3: Zweierpotenzen + Bitschalter ================= */
    (function () {
      var h = '<tr><th>Potenz</th>', v = '<tr><th>Wert</th>';
      for (var p = 10; p >= 0; p--) { h += '<td>2' + sup(p) + '</td>'; v += '<td>' + Math.pow(2, p) + '</td>'; }
      $('#pow2').innerHTML = h + '</tr>' + v + '</tr>';
    })();
    var bits = [0, 0, 0, 0, 0, 0, 0, 0], bitTarget = null;
    (function () {
      var box = $('#bits');
      for (var i = 0; i < 8; i++) {
        var d = document.createElement('div');
        d.className = 'bit' + (i === 3 ? ' nibble-gap' : '');
        d.innerHTML = '<button type="button" aria-label="Bit ' + (7 - i) + '">0</button><small>' + Math.pow(2, 7 - i) + '</small>';
        (function (idx) { d.firstChild.addEventListener('click', function () { bits[idx] ^= 1; renderBits(); }); })(i);
        box.appendChild(d);
      }
    })();
    function bitVal() { return parseInt(bits.join(''), 2); }
    function renderBits() {
      $$('#bits button').forEach(function (b, i) { b.textContent = bits[i]; b.classList.toggle('on', !!bits[i]); });
      var v = bitVal();
      $('#roBin').textContent = groupStr(bits.join(''), 4);
      $('#roDec').textContent = v;
      $('#roOct').textContent = fmt(v, 8);
      $('#roHex').textContent = fmt(v, 16, 2);
      if (bitTarget !== null) {
        var f = $('#bitFb');
        if (v === bitTarget) fb(f, 'ok', '<b>Richtig!</b> ' + bitTarget + ' = ' + groupStr(fmt(v, 2, 8), 4) + '₂ = ' + fmt(v, 16, 2) + '₁₆. Klicke auf „Neue Zielzahl“ für die nächste Aufgabe.');
        else if (v > bitTarget) fb(f, 'err', 'Noch nicht: Deine Zahl ist <b>' + v + '</b> – das ist <b>' + (v - bitTarget) + ' zu groß</b>. Welches Bit ist zu viel?');
        else fb(f, 'info', 'Aktuell: <b>' + v + '</b> – es fehlen noch <b>' + (bitTarget - v) + '</b>. Welcher größte Stellenwert passt noch hinein?');
      }
    }
    $('#bitsClear').addEventListener('click', function () { bits = bits.map(function () { return 0; }); renderBits(); });
    $('#bitsAll').addEventListener('click', function () { bits = bits.map(function () { return 1; }); renderBits(); });
    $('#bitsInv').addEventListener('click', function () { bits = bits.map(function (b) { return b ^ 1; }); renderBits(); });
    $('#bitNew').addEventListener('click', function () {
      var t; do { t = rnd(5, 254); } while (t === bitTarget);
      bitTarget = t; $('#bitTarget').textContent = t;
      bits = bits.map(function () { return 0; }); renderBits();
    });
    renderBits();

    /* ================= Kap. 4: Stepper ================= */
    var stSteps = [], stPos = 0;
    function stInit() {
      var n = parseInt($('#stIn').value, 10), b = +$('#stBase').value;
      $('#stTable tbody').innerHTML = ''; fbHide($('#stFb')); stPos = 0; stSteps = [];
      if (!(n >= 1 && n <= 1000000)) { fb($('#stFb'), 'err', 'Bitte eine ganze Zahl zwischen 1 und 1.000.000 eingeben.'); return false; }
      stSteps = divSteps(n, b); return true;
    }
    function stStep() {
      if (stPos === 0 && !stSteps.length && !stInit()) return;
      if (stPos >= stSteps.length) return;
      var b = +$('#stBase').value, s = stSteps[stPos++];
      var tr = document.createElement('tr'); tr.className = 'new';
      tr.innerHTML = '<td>' + s.a + ' : ' + b + '</td><td>' + s.q + '</td><td class="rest">' + DIG[s.r] + (s.r > 9 ? ' <small>(' + s.r + ')</small>' : '') + '</td>';
      $('#stTable tbody').appendChild(tr);
      if (stPos === stSteps.length) {
        var n = parseInt($('#stIn').value, 10);
        fb($('#stFb'), 'ok', 'Ergebnis ist 0 – fertig! Reste <span class="arrow-up">von unten nach oben ↑</span> lesen: <b class="mono">' + n + '₁₀ = ' + showNum(n, b) + '</b>');
      } else {
        fb($('#stFb'), 'info', 'Das Ergebnis ' + s.q + ' ist noch nicht 0 → weiter teilen.');
      }
    }
    $('#stNext').addEventListener('click', stStep);
    $('#stAll').addEventListener('click', function () { if (stPos === 0 && !stSteps.length && !stInit()) return; while (stPos < stSteps.length) stStep(); });
    $('#stReset').addEventListener('click', stInit);
    $('#stIn').addEventListener('input', function () { stSteps = []; stPos = 0; $('#stTable tbody').innerHTML = ''; fbHide($('#stFb')); });
    $('#stBase').addEventListener('change', function () { stSteps = []; stPos = 0; $('#stTable tbody').innerHTML = ''; fbHide($('#stFb')); });

    /* ================= Gruppierer (Kap. 5 + 6) ================= */
    $$('.grouper').forEach(function (card) {
      var g = +card.getAttribute('data-g'), b = g === 4 ? 16 : 8, inp = $('.grpIn', card), box = $('.groups', card), f = $('.grpFb', card);
      function upd() {
        var r = parseIn(inp.value, 2);
        inp.classList.toggle('invalid', !r.ok && !r.empty);
        box.innerHTML = '';
        if (!r.ok) { if (!r.empty) fb(f, 'err', r.err); else fbHide(f); return; }
        var raw = r.digits, padded = padGroup(raw, g), padCount = padded.length - raw.length;
        var groups = padded.match(new RegExp('.{' + g + '}', 'g')), result = '';
        groups.forEach(function (grp, gi) {
          var html = '';
          for (var k = 0; k < g; k++) { var idx = gi * g + k; html += idx < padCount ? '<span class="pad">' + grp[k] + '</span>' : grp[k]; }
          var dg = parseInt(grp, 2).toString(b).toUpperCase(); result += dg;
          var d = document.createElement('div'); d.className = 'grp';
          d.innerHTML = '<div class="bits-s">' + html + '</div><div class="dig">' + dg + '</div>';
          box.appendChild(d);
        });
        result = result.replace(/^0+(?=.)/, '');
        fb(f, 'ok', '<span class="mono">' + raw + '₂ = <b>' + result + sub(b) + '</b> = ' + parseInt(raw, 2) + '₁₀</span>' + (padCount ? '<br><small>Grau: links aufgefüllte Nullen, damit die letzte Gruppe vollständig ist.</small>' : ''));
      }
      inp.addEventListener('input', upd); upd();
    });

    /* ================= chmod ================= */
    function chmodCalc() {
      var d = [0, 0, 0];
      $$('#chmodCard input[type=checkbox]').forEach(function (c) { if (c.checked) d[+c.dataset.c] += +c.dataset.v; });
      d.forEach(function (v, i) { $('#cm' + i).textContent = v; });
      $('#chmodOut').innerHTML = 'Symbolisch: <b>' + RW[d[0]] + RW[d[1]] + RW[d[2]] + '</b> &nbsp;|&nbsp; Befehl: <b>chmod ' + d.join('') + ' datei</b> &nbsp;|&nbsp; binär: ' + d.map(function (x) { return fmt(x, 2, 3); }).join(' ');
    }
    $$('#chmodCard input').forEach(function (c) { c.addEventListener('change', chmodCalc); });
    chmodCalc();
    var chmodSol = null;
    function rightsWords(v) {
      var w = []; if (v & 4) w.push('lesen'); if (v & 2) w.push('schreiben'); if (v & 1) w.push('ausführen');
      return w.length ? w.join(', ') : 'keine Rechte';
    }
    function chmodNew() {
      var files = ['backup.sh', 'config.php', 'index.html', 'deploy.sh', 'kunden.csv', 'start_server.sh'];
      chmodSol = [[7, 6][rnd(0, 1)], [5, 4, 6, 0][rnd(0, 3)], [4, 0, 5, 1][rnd(0, 3)]];
      var f = files[rnd(0, files.length - 1)];
      var asWords = Math.random() < 0.5;
      $('#chmodTask').innerHTML = 'Für die Datei <code>' + f + '</code> auf dem Server der Change-IT GmbH sollen gelten: ' +
        (asWords ? '<br>Besitzer: <b>' + rightsWords(chmodSol[0]) + '</b> · Gruppe: <b>' + rightsWords(chmodSol[1]) + '</b> · Andere: <b>' + rightsWords(chmodSol[2]) + '</b>'
                 : '<b class="mono">' + chmodSol.map(function (x) { return RW[x]; }).join('') + '</b>');
      $('#chmodAns').value = ''; fbHide($('#chmodFb'));
    }
    function chmodCheck() {
      var f = $('#chmodFb'), s = $('#chmodAns').value.trim().replace(/^0(?=\d{3}$)/, '');
      var way = 'Lösungsweg: ' + chmodSol.map(function (x, i) {
        return ['Besitzer', 'Gruppe', 'Andere'][i] + ' ' + RW[x] + ' = ' + ([4, 2, 1].filter(function (b) { return x & b; }).join(' + ') || '0') + ' = ' + x;
      }).join(' · ');
      if (!/^[0-7]{3}$/.test(s)) { fb(f, 'err', 'Gib genau drei Oktalziffern (0–7) ein, z. B. <code>640</code>. Jede Ziffer steht für eine Benutzerklasse.'); return; }
      var d = s.split('').map(Number);
      if (d.join('') === chmodSol.join('')) { fb(f, 'ok', '<b>Richtig!</b> <code>chmod ' + s + '</code><div class="way">' + way + '</div>'); return; }
      var wrong = d.map(function (x, i) { return x !== chmodSol[i] ? ['Besitzer', 'Gruppe', 'Andere'][i] + ' (deine ' + x + ' = ' + RW[x] + ')' : null; }).filter(Boolean);
      fb(f, 'err', '<b>Noch nicht richtig.</b> Prüfe: ' + wrong.join(', ') + '. Denk daran: r = 4, w = 2, x = 1 – die Werte je Klasse werden addiert.<details><summary>Lösung anzeigen</summary><div class="way">chmod ' + chmodSol.join('') + '<br>' + way + '</div></details>');
    }
    $('#chmodCheck').addEventListener('click', chmodCheck);
    $('#chmodAns').addEventListener('keydown', function (e) { if (e.key === 'Enter') chmodCheck(); });
    $('#chmodNew').addEventListener('click', chmodNew);
    chmodNew();

    /* ================= Kap. 6: Hex-Tabelle, Farbmischer ================= */
    (function () {
      var r = ['<tr><th>Dezimal</th>', '<tr><th>Binär</th>', '<tr><th>Oktal</th>', '<tr><th>Hex</th>'];
      for (var i = 0; i < 16; i++) { r[0] += '<td>' + i + '</td>'; r[1] += '<td>' + fmt(i, 2, 4) + '</td>'; r[2] += '<td>' + fmt(i, 8) + '</td>'; r[3] += '<td><b>' + fmt(i, 16) + '</b></td>'; }
      $('#tab16').innerHTML = r.join('</tr>') + '</tr>';
    })();
    var mx = { R: $('#mxR'), G: $('#mxG'), B: $('#mxB') };
    function mixUpd(fromHex) {
      var hex = '#';
      ['R', 'G', 'B'].forEach(function (k) {
        var v = +mx[k].value; hex += fmt(v, 16, 2);
        $('#o' + k).textContent = v + ' = ' + fmt(v, 16, 2) + '₁₆ = ' + groupStr(fmt(v, 2, 8), 4) + '₂';
      });
      $('#swatch').style.background = hex; $('#swatchTxt').textContent = hex;
      if (!fromHex) { $('#mxHex').value = hex; $('#mxHex').classList.remove('invalid'); }
    }
    ['R', 'G', 'B'].forEach(function (k) { mx[k].addEventListener('input', function () { mixUpd(false); }); });
    $('#mxHex').addEventListener('input', function () {
      var s = this.value.trim().replace(/^#/, '');
      if (/^[0-9a-fA-F]{6}$/.test(s)) {
        mx.R.value = parseInt(s.slice(0, 2), 16); mx.G.value = parseInt(s.slice(2, 4), 16); mx.B.value = parseInt(s.slice(4, 6), 16);
        this.classList.remove('invalid'); mixUpd(true);
      } else this.classList.add('invalid');
    });
    mixUpd(false);

    var COLORS = [['Change-IT Blau', '#1E6FB8'], ['Change-IT Orange', '#F39C12'], ['Warnrot', '#C8102E'], ['Erfolgsgrün', '#2E8B57'],
      ['Hintergrundgrau', '#F4F6F9'], ['Linkfarbe', '#0B5394'], ['Hinweisgelb', '#FFD54F'], ['Lila Akzent', '#7E57C2']];
    var colorSol = null;
    function colorNew() {
      var c = COLORS[rnd(0, COLORS.length - 1)], ch = rnd(0, 2), names = ['Rotanteil', 'Grünanteil', 'Blauanteil'];
      var h = c[1].slice(1 + ch * 2, 3 + ch * 2);
      colorSol = { hex: c[1], ch: ch, part: h, val: parseInt(h, 16), name: names[ch] };
      $('#colorTask').innerHTML = 'Im Styleguide der Change-IT GmbH ist die Farbe „' + c[0] + '“ mit <code>' + c[1] + '</code> angegeben ' +
        '<span style="display:inline-block;width:1.2em;height:1.2em;vertical-align:middle;border:1px solid #00ff41;border-radius:3px;background:' + c[1] + '"></span>.<br>Welchen <b>dezimalen</b> Wert hat der <b>' + names[ch] + '</b>?';
      $('#colorAns').value = ''; fbHide($('#colorFb'));
    }
    function colorCheck() {
      var f = $('#colorFb'), r = parseIn($('#colorAns').value, 10), s = colorSol;
      var hi = DIG.indexOf(s.part[0]), lo = DIG.indexOf(s.part[1]);
      var way = '#RRGGBB → ' + s.name + ' = ' + s.part + '₁₆ = ' + hi + '·16 + ' + lo + ' = ' + (hi * 16) + ' + ' + lo + ' = <b>' + s.val + '</b>';
      if (!r.ok) { fb(f, 'err', r.err + ' Gesucht ist eine Dezimalzahl zwischen 0 und 255.'); return; }
      if (r.value === s.val) { fb(f, 'ok', '<b>Richtig!</b><div class="way">' + way + '</div>'); return; }
      var hint = 'Achte auf die Reihenfolge: Rot = Stellen 1–2, Grün = Stellen 3–4, Blau = Stellen 5–6.';
      var parts = [s.hex.slice(1, 3), s.hex.slice(3, 5), s.hex.slice(5, 7)].map(function (p) { return parseInt(p, 16); });
      if (parts.indexOf(r.value) >= 0 && parts.indexOf(r.value) !== s.ch) hint = 'Du hast den Wert eines <b>anderen</b> Farbkanals berechnet. ' + hint;
      else if (r.value === parseInt(s.part, 10)) hint = 'Du hast die Hexziffern wie eine Dezimalzahl gelesen. Die linke Ziffer zählt 16-fach!';
      else if (r.value === lo * 16 + hi) hint = 'Du hast die Stellen vertauscht – die <b>linke</b> Ziffer ist die 16er-Stelle.';
      fb(f, 'err', '<b>Leider falsch.</b> ' + hint + '<details><summary>Lösung anzeigen</summary><div class="way">' + way + '</div></details>');
    }
    $('#colorCheck').addEventListener('click', colorCheck);
    $('#colorAns').addEventListener('keydown', function (e) { if (e.key === 'Enter') colorCheck(); });
    $('#colorNew').addEventListener('click', colorNew);
    colorNew();

    /* ================= Kap. 7: Universal-Rechner (BigInt) ================= */
    var PREF = { 2: '0b', 8: '0o', 10: '', 16: '0x' };
    function calcFrom(b) {
      var inp = $('#c' + b), f = $('#calcFb'), s = cleanInput(inp.value, b);
      $$('#calc input').forEach(function (i) { i.classList.remove('invalid'); });
      if (!s) { $$('#calc input').forEach(function (i) { if (i !== inp) i.value = ''; }); fbHide(f); return; }
      var allowed = DIG.slice(0, b);
      for (var k = 0; k < s.length; k++) if (allowed.indexOf(s[k]) < 0) { inp.classList.add('invalid'); fb(f, 'err', '„' + esc(s[k]) + '“ ist im ' + BASENAME[b] + ' keine gültige Ziffer.'); return; }
      if (s.length > 64) { inp.classList.add('invalid'); fb(f, 'err', 'Maximal 64 Stellen.'); return; }
      var v;
      if (typeof BigInt === 'function') v = BigInt(PREF[b] + s); else v = parseInt(s, b);
      [2, 8, 10, 16].forEach(function (t) {
        if (t === b) return;
        var str = v.toString(t).toUpperCase(); if (t === 2) str = groupStr(str, 4);
        $('#c' + t).value = str;
      });
      var bitsN = v.toString(2).replace(/^0+(?=.)/, '').length;
      fb(f, 'info', 'Benötigt <b>' + bitsN + ' Bit</b> → ' + Math.ceil(bitsN / 8) + ' Byte' + (Math.ceil(bitsN / 8) === 1 ? '' : 's') + ' · ' + fmt(Math.ceil(bitsN / 4), 10) + ' Hexziffer(n) · ' + Math.ceil(bitsN / 3) + ' Oktalziffer(n)');
    }
    [2, 8, 10, 16].forEach(function (b) { $('#c' + b).addEventListener('input', function () { calcFrom(b); }); });
    calcFrom(10);

    /* ================= Kap. 8: Trainer ================= */
    var TT = {
      d2b: { label: 'Dezimal → Binär', from: 10, to: 2, way: function (n) { return wayFromDec(n, 2); } },
      b2d: { label: 'Binär → Dezimal', from: 2, to: 10, way: function (n) { return wayToDec(fmt(n, 2), 2); } },
      d2h: { label: 'Dezimal → Hex', from: 10, to: 16, way: function (n) { return wayFromDec(n, 16); } },
      h2d: { label: 'Hex → Dezimal', from: 16, to: 10, way: function (n) { return wayToDec(fmt(n, 16), 16); } },
      b2h: { label: 'Binär → Hex', from: 2, to: 16, way: function (n) { return wayGroup(n, 4); } },
      h2b: { label: 'Hex → Binär', from: 16, to: 2, way: function (n) { return wayUngroup(n, 4); } },
      d2o: { label: 'Dezimal → Oktal', from: 10, to: 8, way: function (n) { return wayFromDec(n, 8); } },
      o2d: { label: 'Oktal → Dezimal', from: 8, to: 10, way: function (n) { return wayToDec(fmt(n, 8), 8); } },
      b2o: { label: 'Binär → Oktal', from: 2, to: 8, way: function (n) { return wayGroup(n, 3); } },
      o2b: { label: 'Oktal → Binär', from: 8, to: 2, way: function (n) { return wayUngroup(n, 3); } }
    };
    var DEFAULT_ON = ['d2b', 'b2d', 'd2h', 'h2d', 'b2h', 'h2b'];
    (function () {
      var box = $('#trTypes');
      Object.keys(TT).forEach(function (k) {
        var l = document.createElement('label');
        l.innerHTML = '<input type="checkbox" value="' + k + '"' + (DEFAULT_ON.indexOf(k) >= 0 ? ' checked' : '') + '>' + TT[k].label;
        box.appendChild(l);
      });
    })();
    var tr = { task: null, answered: false, ok: 0, total: 0, streak: 0, best: 0 };
    if (state.t) { tr.ok = state.t[0] || 0; tr.total = state.t[1] || 0; tr.best = state.t[2] || 0; }
    function trStats() {
      $('#trOk').textContent = tr.ok; $('#trTotal').textContent = tr.total; $('#trStreak').textContent = tr.streak; $('#trBest').textContent = tr.best;
    }
    function trNew() {
      var types = $$('#trTypes input:checked').map(function (c) { return c.value; });
      if (!types.length) { $('#trTask').innerHTML = '<span style="color:var(--err)">Bitte mindestens einen Aufgabentyp auswählen.</span>'; tr.task = null; return; }
      var bitsN = +$('#trBits').value, lo = bitsN > 4 ? Math.pow(2, bitsN - 4) : 1, hi = Math.pow(2, bitsN) - 1;
      var k = types[rnd(0, types.length - 1)], t = TT[k], n;
      do { n = rnd(lo, hi); } while (tr.task && n === tr.task.n);
      tr.task = { k: k, n: n }; tr.answered = false;
      var shown = (t.from === 2 && t.to === 8) ? fmt(n, 2) + '₂' : showNum(n, t.from);
      $('#trTask').innerHTML = 'Wandle <span class="mono">' + shown + '</span> ins <b>' + BASENAME[t.to] + '</b> um:';
      $('#trAns').value = ''; $('#trAns').placeholder = 'Ergebnis ' + BASESHORT[t.to]; fbHide($('#trFb'));
      try { $('#trAns').focus({ preventScroll: true }); } catch (e) {}
    }
    function trCheck() {
      if (!tr.task) return;
      if (tr.answered) { trNew(); return; }
      var t = TT[tr.task.k], n = tr.task.n, r = parseIn($('#trAns').value, t.to), f = $('#trFb');
      if (r.empty) { fb(f, 'info', 'Bitte gib zuerst eine Antwort ein.'); return; }
      var way = '<div class="way">' + t.way(n) + '</div>';
      tr.answered = true; tr.total++;
      if (r.ok && r.value === n) {
        tr.ok++; tr.streak++; tr.best = Math.max(tr.best, tr.streak);
        fb(f, 'ok', '<b>Richtig!</b> ' + showNum(n, t.from) + ' = ' + showNum(n, t.to) + (tr.streak >= 3 ? ' 🔥 ' + tr.streak + ' in Folge!' : '') + '<details><summary>Lösungsweg</summary>' + way + '</details>');
      } else {
        tr.streak = 0;
        var why = r.ok ? 'Deine Antwort <span class="mono">' + esc(r.digits) + sub(t.to) + '</span> entspricht dezimal ' + r.value + ', gesucht war ' + n + '.' : r.err;
        if (r.ok && t.to === 2 && r.digits === fmt(n, 2).split('').reverse().join('')) why += ' Du hast die Reste vermutlich von oben nach unten gelesen – richtig ist <b>von unten nach oben</b>.';
        fb(f, 'err', '<b>Leider falsch.</b> ' + why + '<br>Richtig ist: <b class="mono">' + showNum(n, t.to) + '</b>' + way);
      }
      state.t = [tr.ok, tr.total, tr.best]; save();
      trStats();
    }
    $('#trCheck').addEventListener('click', trCheck);
    $('#trNext').addEventListener('click', trNew);
    $('#trAns').addEventListener('keydown', function (e) { if (e.key === 'Enter') trCheck(); });
    $('#trTypes').addEventListener('change', trNew);
    $('#trBits').addEventListener('change', trNew);
    trStats(); trNew();

    /* ================= Kap. 9: Zuordnung ================= */
    var mt = { sel: null, done: 0, errors: 0, items: [] };
    function mShow(n, b) { return b === 2 ? groupStr(fmt(n, 2), 4) + '₂' : fmt(n, b) + sub(b); }
    function mNew() {
      var mode = $('#mMode').value.split('-').map(Number), L = mode[0], R = mode[1];
      var set = [];
      while (set.length < 6) { var n = L === 8 ? rnd(8, 511) : rnd(10, 255); if (set.indexOf(n) < 0) set.push(n); }
      mt = { sel: null, done: 0, errors: 0, items: set, L: L, R: R };
      var left = $('#mLeft'), right = $('#mRight');
      left.innerHTML = ''; right.innerHTML = ''; fbHide($('#mFb'));
      shuffle(set.slice()).forEach(function (n) { left.appendChild(mBtn(n, L, 'l')); });
      shuffle(set.slice()).forEach(function (n) { right.appendChild(mBtn(n, R, 'r')); });
    }
    function mBtn(n, b, side) {
      var btn = document.createElement('button'); btn.type = 'button'; btn.textContent = mShow(n, b); btn.dataset.n = n;
      btn.addEventListener('click', function () { mClick(btn, side); }); return btn;
    }
    function mClick(btn, side) {
      if (btn.classList.contains('done')) return;
      if (side === 'l') {
        $$('#mLeft button').forEach(function (b) { b.classList.remove('sel'); });
        btn.classList.add('sel'); mt.sel = btn; return;
      }
      var f = $('#mFb');
      if (!mt.sel) { fb(f, 'info', 'Wähle zuerst links eine Zahl aus.'); return; }
      var a = +mt.sel.dataset.n, b = +btn.dataset.n;
      if (a === b) {
        mt.sel.classList.remove('sel'); mt.sel.classList.add('done'); btn.classList.add('done'); mt.sel = null; mt.done++;
        if (mt.done === 6) fb(f, 'ok', '<b>Geschafft!</b> Alle Paare gefunden' + (mt.errors ? ' – mit ' + mt.errors + ' Fehlversuch' + (mt.errors > 1 ? 'en' : '') + '.' : ' – ohne Fehler! 🎉') + ' Klicke auf „Neue Runde“ für neue Zahlen.');
        else fb(f, 'ok', '<b>Richtig:</b> ' + mShow(a, mt.L) + ' = ' + mShow(a, mt.R) + ' = ' + a + '₁₀');
      } else {
        mt.errors++;
        btn.classList.add('wrong'); setTimeout(function () { btn.classList.remove('wrong'); }, 500);
        fb(f, 'err', '<b>Passt nicht:</b> ' + mShow(a, mt.L) + ' ist dezimal ' + a + ', aber ' + mShow(b, mt.R) + ' ist dezimal ' + b + '. ' +
          ((mt.L === 2 && mt.R === 16) || (mt.L === 8 && mt.R === 2) ? 'Tipp: Gruppiere die Bits (' + (mt.L === 8 ? '3er' : '4er') + '-Gruppen von rechts).' : 'Tipp: Rechne beide Werte über die Stellenwerte ins Dezimalsystem um.'));
      }
    }
    $('#mNew').addEventListener('click', mNew);
    $('#mMode').addEventListener('change', mNew);
    mNew();
  }
};
