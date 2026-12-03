/* =====================================================================
   content.js – INHALT des Moduls „Quadratische Ergänzung“ (themenspezifisch)
   Zielgruppe: Fachinformatiker/-innen (mathematische Grundlagen)
   ===================================================================== */
var MI = '−';   // typografisches Minus für die Anzeige

/* ---------- Bruchrechnung (exakt) ---------- */
function gcd(a, b) { a = Math.abs(a); b = Math.abs(b); while (b) { var t = b; b = a % b; a = t; } return a || 1; }
function R(n, d) { d = d === undefined ? 1 : d; if (d < 0) { n = -n; d = -d; } var g = gcd(n, d); return { n: n / g, d: d / g }; }
function toR(v) { return typeof v === 'number' ? R(v) : v; }
function rAdd(a, b) { a = toR(a); b = toR(b); return R(a.n * b.d + b.n * a.d, a.d * b.d); }
function rSub(a, b) { b = toR(b); return rAdd(a, R(-b.n, b.d)); }
function rMul(a, b) { a = toR(a); b = toR(b); return R(a.n * b.n, a.d * b.d); }
function rDiv(a, b) { a = toR(a); b = toR(b); return R(a.n * b.d, a.d * b.n); }
function rVal(r) { r = toR(r); return r.n / r.d; }
function rStr(r) { r = toR(r); return (r.n < 0 ? MI : '') + Math.abs(r.n) + (r.d !== 1 ? '/' + r.d : ''); }
function rPar(r) { r = toR(r); return r.n < 0 || r.d !== 1 ? '(' + rStr(r) + ')' : rStr(r); }

/* ---------- Terme formatieren ---------- */
function term(parts) {
  var s = '';
  parts.forEach(function (p) {
    var c = toR(p.c); if (c.n === 0) return;
    var neg = c.n < 0, abs = R(Math.abs(c.n), c.d), cs = rStr(abs);
    if (p.t && abs.n === 1 && abs.d === 1) cs = '';
    var piece = cs + (p.t ? (abs.d !== 1 ? '·' : '') + p.t : '');
    s += s === '' ? (neg ? MI : '') + piece : (neg ? ' ' + MI + ' ' : ' + ') + piece;
  });
  return s || '0';
}
function poly(a, b, c) { return term([{ c: a, t: 'x²' }, { c: b, t: 'x' }, { c: c, t: '' }]); }
function signed(v) { v = toR(v); if (v.n === 0) return ''; return (v.n < 0 ? ' ' + MI + ' ' : ' + ') + rStr(R(Math.abs(v.n), v.d)); }
function binom(d) { d = toR(d); if (d.n === 0) return 'x²'; return '(x' + signed(d) + ')²'; }          // (x + d)²
function vform(a, d, e) {
  a = toR(a); var pre = a.n === a.d ? '' : (a.n === -a.d ? MI : rStr(a) + '·');
  return pre + binom(d) + signed(e);
}
function vertexStr(d, e) { return 'S(' + rStr(rMul(d, -1)) + ' | ' + rStr(e) + ')'; }
function asciiV(a, d, e) {    // Eingabeform für den Selbsttest
  var s = (a === 1 ? '' : a === -1 ? '-' : a) + '(x' + (d === 0 ? '' : (d > 0 ? '+' : '') + d) + ')^2' + (e === 0 ? '' : (e > 0 ? '+' : '') + e);
  return s;
}
function aPre(a) { a = toR(a); return a.n === a.d ? '' : a.n === -a.d ? MI : rStr(a) + '·'; }
/* Formeln als LaTeX (KaTeX setzt \( … \) automatisch); Unicode-Terme werden umgewandelt.
   In SVG-Grafiken und <select>-Optionen bleibt die Unicode-Schreibweise (dort kein Formelsatz). */
function tex(s) {
  return String(s).replace(/−/g, '-').replace(/²/g, '^{2}').replace(/·/g, '\\cdot ').replace(/±/g, '\\pm ')
    .replace(/√(\d+)/g, '\\sqrt{$1}').replace(/x₁/g, 'x_1').replace(/x₂/g, 'x_2')
    .replace(/(\d+)\/(\d+)/g, '\\tfrac{$1}{$2}').replace(/ \| /g, ' \\mid ').replace(/≠/g, '\\neq ').replace(/;\s+/g, ';\\quad ');
}
function M(s) { return '\\(' + tex(s) + '\\)'; }
function C(s) { return '<code>' + s + '</code>'; }   // Eingabebeispiele (was getippt wird) – kein Formelsatz
function pickNZ(lo, hi) { var v; do { v = rnd(lo, hi); } while (v === 0); return v; }
function randA1(dLo, dHi, eLo, eHi) {   // f(x) = (x + d)² + e = x² + 2d·x + d² + e
  var d = pickNZ(dLo || -6, dHi || 6), e = rnd(eLo === undefined ? -9 : eLo, eHi === undefined ? 9 : eHi);
  return { d: d, e: e, b: 2 * d, c: d * d + e };
}

/* ---------- Eingaben der Lernenden auswerten ---------- */
function normIn(v) { return String(v).replace(/\s+/g, '').replace(/[−–]/g, '-').replace(/²/g, '^2').replace(/(\d),(\d)/g, '$1.$2').replace(/[·*]/g, '').toLowerCase(); }
function numStr(s) {
  if (s === '' || s === '+') return 1; if (s === '-') return -1;
  if (!/^[+-]?\d+(\.\d+)?(\/\d+)?$/.test(s)) return NaN;
  var p = s.split('/'); return parseFloat(p[0]) / (p[1] ? parseFloat(p[1]) : 1);
}
function parseVForm(v) {
  var s = normIn(v).replace(/^[fg]\(x\)=/, '');
  var m = s.match(/^([+-]?[\d.\/]*)\(x([+-][\d.\/]+)?\)\^2([+-][\d.\/]+)?$/);
  if (!m) return null;
  var r = { a: numStr(m[1]), d: m[2] ? numStr(m[2]) : 0, e: m[3] ? numStr(m[3]) : 0 };
  return isNaN(r.a) || isNaN(r.d) || isNaN(r.e) ? null : r;
}
function parseVertex(v) {
  var s = normIn(v).replace(/^s/, '');
  var m = s.match(/^\(?([+-]?[\d.\/]+)[|;]([+-]?[\d.\/]+)\)?$/);
  if (!m) return null;
  var x = numStr(m[1]), y = numStr(m[2]);
  return isNaN(x) || isNaN(y) ? null : { x: x, y: y };
}
function parseRoots(v) {
  var s = String(v).replace(/[−–]/g, '-').replace(/x\s*_?\s*[12₁₂]\s*=/gi, ' ').replace(/(\d),(\d)/g, '$1.$2');
  return (s.match(/-?\d+(\.\d+)?/g) || []).map(parseFloat);
}
function near(a, b) { return Math.abs(a - b) < 1e-9; }
function numCheck(ans, hints) {   // Zahleneingabe mit Fehlerdiagnose
  return function (v) {
    var x = parseFloat(String(v).replace(/\s/g, '').replace(/[−–]/g, '-').replace(',', '.'));
    if (isNaN(x)) return { ok: false, msg: 'Bitte gib eine Zahl ein.' };
    if (near(x, ans)) return { ok: true };
    for (var i = 0; i < hints.length; i++) if (near(x, hints[i][0])) return { ok: false, msg: '<b>Tipp:</b> ' + hints[i][1] };
    return { ok: false, msg: 'Deine Antwort: ' + rStr(R(Math.round(x * 1000), 1000)) + '.' };
  };
}

/* ---------- Hilfegrafiken (Struktur, nie das Ergebnis) ---------- */
function row(y, parts) {     // Textzeile mit leeren Kästchen: parts = Strings oder {box:breite}
  var x = 6, out = '';
  parts.forEach(function (p) {
    if (typeof p === 'string') { out += svgText(x, y, p); x += p.length * 8.2 + 4; }
    else { out += svgCell(x, y - 14, p.box || 40, 28, '', 'e'); x += (p.box || 40) + 6; }
  });
  return { svg: out, w: x };
}
function figRows(lines, label) {
  var out = '', w = 0;
  lines.forEach(function (l, i) { var r = row(22 + i * 38, l); out += r.svg; w = Math.max(w, r.w); });
  return svgBox(Math.ceil(w) + 10, 8 + lines.length * 38, out, label);
}
function figArea(half) {   // x² + b·x als Fläche, fehlende Ecke offen
  var X = 110, H = 54, inner = '';
  inner += svgCell(30, 20, X, X, 'x²', 'h', 'tb');
  inner += svgCell(30 + X + 4, 20, H, X, 'x·' + half, 'c');
  inner += svgCell(30, 20 + X + 4, X, H, 'x·' + half, 'c');
  inner += svgCell(30 + X + 4, 20 + X + 4, H, H, '?', 'e', 'q');
  inner += svgText(30 + X / 2, 10, 'x', 's') + svgText(30 + X + 4 + H / 2, 10, String(half), 's');
  inner += svgText(14, 20 + X / 2, 'x', 's') + svgText(14, 20 + X + 4 + H / 2, String(half), 's');
  inner += svgText(30 + X + H + 16, 20 + X + 4 + H / 2, '← welche Fläche fehlt zum Quadrat?', 'l');
  return svgBox(500, 20 + X + H + 12, inner, 'Flächenmodell der quadratischen Ergänzung');
}
function figSketch(down) {   // Parabelskizze ohne Zahlen
  var W = 320, H = 170, ox = 30, oy = down ? 150 : 140, pts = [];
  for (var i = 0; i <= 40; i++) { var t = i / 40, x = ox + 20 + t * 240, u = (t - 0.55) * 2; pts.push(x.toFixed(1) + ',' + (down ? 30 + 100 * u * u : 140 - 100 * u * u).toFixed(1)); }
  var inner = svgArrow(ox, oy, W - 6, oy) + svgArrow(ox, H - 4, ox, 6) +
    '<polyline points="' + pts.join(' ') + '" fill="none" style="stroke:var(--g);stroke-width:2"/>' +
    '<circle cx="' + (ox + 20 + 0.55 * 240) + '" cy="' + (down ? 30 : 140) + '" r="5" style="fill:var(--orange)"/>' +
    svgText(ox + 20 + 0.55 * 240 + 10, down ? 22 : 128, 'S( ? | ? )') + svgText(W - 16, oy - 10, 'x', 's') + svgText(ox + 12, 12, down ? 'h' : 'y', 's');
  return svgBox(W, H, inner, 'Skizze einer Parabel mit Scheitelpunkt');
}

/* ---------- Plot (Werkzeug und Handlungsaufgabe) ---------- */
function plotSVG(curves, marks) {
  var W = 440, H = 360, X0 = -8, X1 = 8, Y0 = -12, Y1 = 12;
  var sx = function (x) { return (x - X0) / (X1 - X0) * W; }, sy = function (y) { return H - (y - Y0) / (Y1 - Y0) * H; };
  var g = '';
  for (var x = X0; x <= X1; x++) g += '<line x1="' + sx(x) + '" y1="0" x2="' + sx(x) + '" y2="' + H + '" style="stroke:var(--line2);stroke-width:' + (x === 0 ? 0 : 1) + '"/>';
  for (var y = Y0; y <= Y1; y++) g += '<line x1="0" y1="' + sy(y) + '" x2="' + W + '" y2="' + sy(y) + '" style="stroke:var(--line2);stroke-width:' + (y === 0 ? 0 : 1) + '"/>';
  g += '<line x1="0" y1="' + sy(0) + '" x2="' + W + '" y2="' + sy(0) + '" style="stroke:var(--g3);stroke-width:1.5"/><line x1="' + sx(0) + '" y1="0" x2="' + sx(0) + '" y2="' + H + '" style="stroke:var(--g3);stroke-width:1.5"/>';
  for (var lx = X0 + 2; lx < X1; lx += 2) if (lx) g += '<text x="' + sx(lx) + '" y="' + (sy(0) + 13) + '" class="s">' + num(lx) + '</text>';
  for (var ly = Y0 + 2; ly < Y1; ly += 2) if (ly) g += '<text x="' + (sx(0) - 12) + '" y="' + sy(ly) + '" class="s">' + num(ly) + '</text>';
  curves.forEach(function (c) {
    var d = '', pen = false;
    for (var i = 0; i <= 640; i++) {
      var xx = X0 + i * (X1 - X0) / 640, yy = c.f(xx);
      if (yy < Y0 - 2 || yy > Y1 + 2 || isNaN(yy)) { pen = false; continue; }
      d += (pen ? 'L' : 'M') + sx(xx).toFixed(1) + ',' + sy(yy).toFixed(1); pen = true;
    }
    g += '<path d="' + d + '" fill="none" style="stroke:' + (c.color || 'var(--g)') + ';stroke-width:2.5' + (c.dash ? ';stroke-dasharray:6 5' : '') + '"/>';
  });
  (marks || []).forEach(function (m) {
    if (m.vline !== undefined) g += '<line x1="' + sx(m.vline) + '" y1="0" x2="' + sx(m.vline) + '" y2="' + H + '" style="stroke:var(--orange);stroke-dasharray:5 5"/>';
    if (m.x !== undefined && m.y >= Y0 && m.y <= Y1) g += '<circle cx="' + sx(m.x) + '" cy="' + sy(m.y) + '" r="5" style="fill:var(--orange)"/>' + (m.label ? '<text x="' + (sx(m.x) + 10) + '" y="' + (sy(m.y) - 12) + '" class="l">' + m.label + '</text>' : '');
  });
  return '<svg class="qsvg" viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" style="max-width:100%;height:auto;background:var(--bg2);border:1px solid var(--line);border-radius:4px" role="img" aria-label="Koordinatensystem mit Parabel">' + g + '</svg>';
}
function num(v) { return (v < 0 ? MI : '') + Math.abs(v); }

/* ---------- Aufgabengeneratoren ---------- */
var BEGRIFFE = [
  ['Scheitelpunkt', 'höchster oder tiefster Punkt der Parabel', 'Dort ändert die Parabel ihre Richtung.'],
  ['Normalparabel', 'Graph von f(x) = x²', 'Scheitelpunkt im Ursprung, nach oben geöffnet, nicht gestreckt.'],
  ['Scheitelpunktform', 'f(x) = a(x − x_S)² + y_S', 'Aus ihr liest man S(x_S | y_S) direkt ab.'],
  ['Normalform', 'f(x) = ax² + bx + c', 'Die ausmultiplizierte Form.'],
  ['Leitkoeffizient a', 'bestimmt Öffnung und Streckung', 'a > 0: nach oben offen, a < 0: nach unten offen.'],
  ['quadratische Ergänzung', '(b/2)² addieren und wieder abziehen', 'Der Term ändert seinen Wert nicht, lässt sich aber als Binom schreiben.']
];

var GEN = {
  /* --- Wahr / Falsch --- */
  tfBinom: function () {
    var k = rnd(2, 9), s = Math.random() < 0.5 ? 1 : -1, truth = Math.random() < 0.5, rhs;
    var right = poly(1, 2 * k * s, k * k);
    if (truth) rhs = right;
    else rhs = pick([poly(1, 0, k * k), poly(1, k * s, k * k), poly(1, 2 * k * s, -k * k), poly(1, -2 * k * s, k * k)]);
    return { type: 'tf', q: 'Stimmt die Gleichung ' + M(binom(s * k) + ' = ' + rhs) + '?', truth: truth,
      expl: 'Binomische Formel: ' + M(binom(s * k) + ' = x² ' + (s > 0 ? '+' : MI) + ' 2·' + k + '·x + ' + k + '² = ' + right) + '. Das Mittelglied 2·' + k + '·x darf nie fehlen.' };
  },
  tfVertex: function () {
    var r = randA1(-6, 6, -8, 8), truth = Math.random() < 0.5, sx = -r.d, sy = r.e;
    if (!truth) { if (r.e !== 0 && Math.random() < 0.5) sy = -r.e; else sx = r.d; }
    return { type: 'tf', q: 'Die Parabel ' + M('f(x) = ' + vform(1, r.d, r.e)) + ' hat den Scheitelpunkt ' + M('S(' + num(sx) + ' | ' + num(sy) + ')') + '.', truth: truth,
      expl: 'Aus f(x) = (x − x_S)² + y_S liest man ab: ' + M(binom(r.d) + ' = (x − ' + rPar(-r.d) + ')²') + ', also ' + M(vertexStr(r.d, r.e)) + '. Achtung: In der Klammer steht x_S mit <b>umgekehrtem</b> Vorzeichen.' };
  },
  /* --- Single Choice --- */
  sErgaenz: function () {
    var b = pick([6, 8, 10, 12, 14, 16]), h = b / 2;
    return { type: 'single', q: 'Welche Zahl musst du zu ' + M('x² + ' + b + 'x') + ' addieren, damit ein vollständiges Quadrat (Binom) entsteht?', opts: [
      { t: String(h * h), ok: true, fb: 'Die Hälfte von ' + b + ' ist ' + h + ', quadriert ' + (h * h) + ': ' + M('x² + ' + b + 'x + ' + (h * h) + ' = (x + ' + h + ')²') + '.' },
      { t: String(b * b), fb: 'Du hast den ganzen Koeffizienten ' + b + ' quadriert. Ergänzt wird das Quadrat der <b>Hälfte</b>: (' + b + '/2)².' },
      { t: String(h), fb: h + ' ist die Hälfte von ' + b + ' – sie muss aber noch <b>quadriert</b> werden.' },
      { t: String(b), fb: 'Der lineare Koeffizient selbst passt nicht: (x + ' + h + ')² = x² + ' + b + 'x + ' + (h * h) + '.' }],
      fig: figArea(h), figNote: 'Die beiden Rechtecke haben die Breite ' + h + ' – das fehlende Eckquadrat macht die Figur zum Quadrat.' };
  },
  sAnzahl: function () {
    var d = pickNZ(-5, 5), e = pick([rnd(1, 9) * rnd(1, 3), 0, -rnd(1, 9)]), sit = e > 0 ? 2 : e === 0 ? 1 : 0;
    var why = { 2: 'Rechts steht eine positive Zahl – sie hat zwei Wurzeln (±√' + (e > 0 ? e : '') + ').', 1: 'Rechts steht 0 – nur x ' + signed(d) + ' = 0 ist möglich.', 0: 'Ein Quadrat ist nie negativ – (…)² = ' + num(e) + ' hat keine reelle Lösung.' };
    return { type: 'single', q: 'Wie viele reelle Lösungen hat die Gleichung ' + M(binom(d) + ' = ' + num(e)) + '?', opts: [
      { t: 'zwei Lösungen', ok: sit === 2, fb: sit === 2 ? why[2] : 'Zwei Lösungen gibt es nur, wenn rechts eine positive Zahl steht. ' + why[sit] },
      { t: 'genau eine Lösung', ok: sit === 1, fb: sit === 1 ? why[1] : 'Genau eine Lösung gibt es nur, wenn rechts 0 steht. ' + why[sit] },
      { t: 'keine reelle Lösung', ok: sit === 0, fb: sit === 0 ? why[0] : 'Keine Lösung gibt es nur, wenn rechts eine negative Zahl steht. ' + why[sit] },
      { t: 'unendlich viele Lösungen', fb: 'Eine quadratische Gleichung hat höchstens zwei Lösungen. ' + why[sit] }] };
  },
  /* --- Multiple Choice --- */
  mForms: function () {
    var r = randA1(-6, 6, -9, 9);
    return { type: 'multi', q: 'Welche Terme sind <b>gleichwertig</b> zu ' + M(poly(1, r.b, r.c)) + '?', opts: [
      { t: M(vform(1, r.d, r.e)), ok: true, fb: 'Scheitelpunktform – ausmultipliziert ergibt sie wieder ' + poly(1, r.b, r.c) },
      { t: M('x²' + signed(r.b) + 'x + ' + rPar(r.d) + '² ' + MI + ' ' + rPar(r.d) + '²' + signed(r.c)), ok: true, fb: 'quadratische Ergänzung: +' + rPar(r.d) + '² und −' + rPar(r.d) + '² heben sich auf' },
      { t: M(vform(1, r.d, r.c)), fb: 'hier fehlt das Abziehen von ' + rPar(r.d) + '² = ' + (r.d * r.d) + ' – der Wert wäre um ' + (r.d * r.d) + ' zu groß' },
      { t: M(vform(1, -r.d, r.e)), fb: 'Vorzeichenfehler in der Klammer: (x ' + (r.d > 0 ? MI : '+') + ' ' + Math.abs(r.d) + ')² liefert ' + (r.d > 0 ? MI : '+') + Math.abs(r.b) + 'x' },
      { t: M(binom(r.b) + signed(r.c - r.b * r.b)), fb: 'hier wurde mit dem ganzen Koeffizienten ' + num(r.b) + ' statt mit der Hälfte ergänzt' }] };
  },
  /* --- Zahleneingabe --- */
  nYs: function () {
    var r = randA1(-6, 6, -9, 9);
    return { type: 'numeric', q: 'Bestimme die <b>y-Koordinate des Scheitelpunkts</b> von ' + M('f(x) = ' + poly(1, r.b, r.c)) + '.', ans: r.e,
      check: numCheck(r.e, [[r.c + r.d * r.d, 'Du hast (b/2)² addiert statt abgezogen.'], [r.c, 'Der Ausgleichsterm −(b/2)² fehlt.'], [-r.d, 'Das ist die x-Koordinate des Scheitelpunkts.']]),
      solution: num(r.e), answer: String(r.e),
      way: M('f(x) = ' + poly(1, r.b, r.c) + ' = x²' + signed(r.b) + 'x + ' + rPar(r.d) + '² ' + MI + ' ' + rPar(r.d) + '²' + signed(r.c) + ' = ' + vform(1, r.d, r.e)) + ' → ' + M(vertexStr(r.d, r.e)),
      fig: figRows([['f(x) = ' + poly(1, r.b, r.c)], ['= x²' + signed(r.b) + 'x +', { box: 44 }, MI, { box: 44 }, signed(r.c).trim()], ['= (x +', { box: 44 }, ')² +', { box: 44 }]], 'Schema der quadratischen Ergänzung'),
      figNote: 'Vorzeichen in den Kästchen selbst bestimmen.' };
  },
  nXs: function () {
    var a = pick([2, -2, 3, -1, -3]), k = pickNZ(-4, 4), b = -2 * a * k, c, ys;
    if (a === k) k = -k;                          // keine zufällige Übereinstimmung mit Zahlen der Hilfegrafik
    do { c = rnd(-9, 9); } while (c === k);
    b = -2 * a * k; ys = c - a * k * k;
    return { type: 'numeric', q: 'Bestimme die <b>x-Koordinate des Scheitelpunkts</b> von ' + M('f(x) = ' + poly(a, b, c)) + '.', ans: k,
      check: numCheck(k, [[-k, 'Vorzeichenfehler: Aus (x − x_S)² folgt x_S mit umgekehrtem Vorzeichen.'], [-b / 2, 'Vor dem Halbieren musst du a = ' + num(a) + ' ausklammern.'], [b / 2, 'Vor dem Halbieren musst du a = ' + num(a) + ' ausklammern – und auf das Vorzeichen achten.']]),
      solution: num(k), answer: String(k),
      way: M('f(x) = ' + aPre(a) + '(x²' + signed(b / a) + 'x)' + signed(c) + ' = ' + vform(a, -k, ys)) + ' → ' + M('S(' + num(k) + ' | ' + num(ys) + ')'),
      fig: figRows([['f(x) = ' + poly(a, b, c)], ['= ' + aPre(a) + '(x² +', { box: 44 }, '·x)' + signed(c)], ['= ' + aPre(a) + '(x +', { box: 44 }, ')² +', { box: 44 }], ['x_S =', { box: 44 }]], 'Schema: Leitkoeffizient ausklammern') };
  },
  nWurf: function () {
    var k = rnd(2, 5), c = rnd(1, 3), max = c + k * k;
    return { type: 'numeric', q: 'In der Physik-Engine des Spiels „Change-IT Kicker“ fliegt ein Ball auf der Bahn ' + M('h(x) = ' + poly(-1, 2 * k, c)) + ' (x, h in Metern). Welche <b>maximale Höhe</b> erreicht der Ball?', ans: max, unit: 'm',
      check: numCheck(max, [[k, 'Das ist die Stelle x, an der die maximale Höhe erreicht wird – gesucht ist die Höhe selbst.'], [c, 'Das ist die Abwurfhöhe bei x = 0.'], [c - k * k, 'Vorzeichenfehler beim Ausklammern von −1: −(…)² − ' + (k * k) + ' wird zu + ' + (k * k) + '.']]),
      solution: max + ' m', answer: String(max),
      way: M('h(x) = −(x² ' + MI + ' ' + (2 * k) + 'x) + ' + c + ' = −((x ' + MI + ' ' + k + ')² ' + MI + ' ' + (k * k) + ') + ' + c + ' = −(x ' + MI + ' ' + k + ')² + ' + max) + ' → Hochpunkt ' + M('S(' + k + ' | ' + max + ')'),
      fig: figSketch(true), figNote: 'Die Parabel ist nach unten geöffnet (a < 0) – der Scheitelpunkt ist der höchste Punkt.' };
  },
  /* --- Eingabe (Text) --- */
  fVertexForm: function () {
    var a = pick([1, 1, 2, -1]), d = pickNZ(-4, 4), e = rnd(-9, 9), b = 2 * a * d, c = a * d * d + e;
    return { type: 'fill', q: 'Bringe ' + M('f(x) = ' + poly(a, b, c)) + ' in die <b>Scheitelpunktform</b>. <span class="hint">(Eingabe z. B. (x+3)^2-4 oder 2(x-1)^2+5)</span>', ans: asciiV(a, d, e),
      answer: asciiV(a, d, e), pattern: asciiV(a, d, e), solution: M(vform(a, d, e)), placeholder: 'f(x) = …',
      check: function (v) {
        var p = parseVForm(v);
        if (!p) return { ok: false, msg: 'Die Eingabe hat nicht die Form a(x+d)^2+e, z. B. ' + C('(x+3)^2-4') + '.' };
        if (near(p.a, a) && near(p.d, d) && near(p.e, e)) return { ok: true };
        var t = [];
        if (!near(p.a, a)) t.push('Der Faktor vor der Klammer muss a = ' + num(a) + ' sein.');
        if (near(p.d, -d)) t.push('Vorzeichen in der Klammer prüfen.');
        else if (!near(p.d, d)) t.push('In der Klammer steht die Hälfte von b/a = ' + num(b / a) + '.');
        if (near(p.e, c + a * d * d)) t.push('Den Ausgleichsterm musst du abziehen, nicht addieren.');
        else if (near(p.e, c)) t.push('Der Ausgleichsterm fehlt.');
        else if (!near(p.e, e)) t.push('Der Wert hinter der Klammer stimmt nicht – rechne a·d² ab.');
        return { ok: false, msg: t.join(' ') };
      },
      way: (a !== 1 ? M('f(x) = ' + aPre(a) + '(x²' + signed(b / a) + 'x)' + signed(c)) + '<br>' : '') + M('= ' + (a !== 1 ? aPre(a) + '(' : '') + binom(d) + ' ' + MI + ' ' + (d * d) + (a !== 1 ? ')' : '') + signed(c) + ' = ' + vform(a, d, e)),
      fig: figRows([['f(x) = ' + poly(a, b, c)], ['=', { box: 40 }, '·(x +', { box: 44 }, ')² +', { box: 44 }]], 'Schablone Scheitelpunktform') };
  },
  fScheitel: function () {
    var r = randA1(-6, 6, -9, 9);
    return { type: 'fill', q: 'Gib den <b>Scheitelpunkt</b> von ' + M('f(x) = ' + poly(1, r.b, r.c)) + ' an. <span class="hint">(Eingabe: S(x|y), z. B. S(2|-5))</span>', ans: 'S(' + (-r.d) + '|' + r.e + ')',
      answer: 'S(' + (-r.d) + '|' + r.e + ')', pattern: (-r.d) + '|' + r.e, solution: M(vertexStr(r.d, r.e)), placeholder: 'S(x|y)',
      check: function (v) {
        var p = parseVertex(v);
        if (!p) return { ok: false, msg: 'Bitte im Format ' + C('S(x|y)') + ' eingeben, z. B. ' + C('S(2|-5)') + '.' };
        if (near(p.x, -r.d) && near(p.y, r.e)) return { ok: true };
        if (near(p.x, r.d) && near(p.y, r.e)) return { ok: false, msg: 'Die y-Koordinate stimmt, aber x_S hat das falsche Vorzeichen: (x + ' + rPar(r.d) + ')² = (x − ' + rPar(-r.d) + ')².' };
        if (near(p.y, r.c)) return { ok: false, msg: 'y_S ist nicht c – rechne erst die Scheitelpunktform aus.' };
        return { ok: false, msg: 'Deine Antwort: S(' + num(p.x) + ' | ' + num(p.y) + ').' };
      },
      way: M('f(x) = ' + vform(1, r.d, r.e)) + ' → ' + M(vertexStr(r.d, r.e)),
      fig: figRows([['f(x) = ' + poly(1, r.b, r.c)], ['= (x +', { box: 44 }, ')² +', { box: 44 }], ['S(', { box: 44 }, '|', { box: 44 }, ')']], 'Schablone Scheitelpunkt') };
  },
  fLoesung: function () {
    var r1 = rnd(-7, 3), r2 = r1 + 2 * rnd(1, 4), b = -(r1 + r2), c = r1 * r2, d = b / 2, q = d * d - c, s = Math.sqrt(q);
    return { type: 'fill', q: 'Löse ' + M(poly(1, b, c) + ' = 0') + ' mit quadratischer Ergänzung. <span class="hint">(Eingabe z. B. x1 = 2; x2 = -4)</span>', ans: 'x1=' + r1 + ';x2=' + r2,
      answer: 'x1=' + r1 + '; x2=' + r2, pattern: r1 + ';' + r2, solution: M('x₁ = ' + num(r1) + '; x₂ = ' + num(r2)), placeholder: 'x1 = …; x2 = …',
      check: function (v) {
        var n = parseRoots(v);
        if (!n.length) return { ok: false, msg: 'Keine Zahl erkannt.' };
        var hit = [r1, r2].filter(function (x) { return n.some(function (y) { return near(x, y); }); }).length;
        if (hit === 2 && n.length === 2) return { ok: true };
        if (hit === 1 && n.length === 1) return { ok: false, msg: 'Nur eine Lösung – denke an das ± beim Wurzelziehen.' };
        if (n.some(function (y) { return near(y, -r1) || near(y, -r2); }) && hit < 2) return { ok: false, msg: 'Vorzeichenfehler: Aus (x ' + signed(d).trim() + ')² folgt x = ' + num(-d) + ' ± ' + s + '.' };
        return { ok: false, msg: 'Deine Werte erfüllen die Gleichung nicht – setze zur Probe ein.' };
      },
      way: M(binom(d) + ' ' + MI + ' ' + (d * d) + signed(c) + ' = 0') + ' → ' + M(binom(d) + ' = ' + num(q)) + ' → ' + M('x' + signed(d) + ' = ±' + s) + ' → ' + M('x₁ = ' + num(r1) + ', x₂ = ' + num(r2)),
      fig: figRows([[poly(1, b, c) + ' = 0'], ['(x +', { box: 44 }, ')² =', { box: 44 }], ['x +', { box: 44 }, '= ±', { box: 44 }]], 'Schema Lösen durch quadratische Ergänzung') };
  },
  /* --- Zuordnung --- */
  matchForms: function () {
    var set = [], guard = 0;
    while (set.length < 4 && guard++ < 200) {
      var r = randA1(-5, 5, -8, 8);
      if (!set.some(function (s) { return s.d === r.d && s.e === r.e || s.b === r.b && s.c === r.c; })) set.push(r);
    }
    var x = set[0];
    return { type: 'match', q: 'Ordne jeder Normalform die passende Scheitelpunktform zu.', extra: [vform(1, -x.d, x.e)],
      pairs: set.map(function (r) { return { l: poly(1, r.b, r.c), r: vform(1, r.d, r.e), why: 'Hälfte von ' + num(r.b) + ' ist ' + num(r.d) + '; ' + num(r.c) + ' ' + MI + ' ' + (r.d * r.d) + ' = ' + num(r.e) }; }),
      fig: figRows([['x² + 2·d·x + d² = (x + d)²'], ['d = b / 2']], 'Binomische Formel als Hilfe') };
  },
  matchBegriffe: function () {
    return { type: 'match', q: 'Ordne jedem Begriff seine Bedeutung zu.', pairs: shuffle(BEGRIFFE.slice()).slice(0, 4).map(function (b) { return { l: b[0], r: b[1], why: b[2] }; }) };
  },
  /* --- Reihenfolge --- */
  seqSteps: function () {
    var r = randA1(-6, 6, -9, 9);
    return { type: 'seq', q: 'Bringe die Umformungsschritte für ' + M('f(x) = ' + poly(1, r.b, r.c)) + ' in die richtige Reihenfolge.',
      items: [M(poly(1, r.b, r.c)), M('x²' + signed(r.b) + 'x + ' + rPar(r.d) + '² ' + MI + ' ' + rPar(r.d) + '²' + signed(r.c)), M(binom(r.d) + ' ' + MI + ' ' + (r.d * r.d) + signed(r.c)), M(vform(1, r.d, r.e)), M(vertexStr(r.d, r.e))],
      why: 'Normalform → (b/2)² ergänzen und abziehen → binomische Formel → zusammenfassen → Scheitelpunkt ablesen.' };
  },
  seqSolve: function () {
    var r1 = rnd(-7, 3), r2 = r1 + 2 * rnd(1, 4), b = -(r1 + r2), c = r1 * r2, d = b / 2, q = d * d - c, s = Math.sqrt(q);
    return { type: 'seq', q: 'Bringe die Schritte zum Lösen von ' + M(poly(1, b, c) + ' = 0') + ' in die richtige Reihenfolge.',
      items: [M(binom(d) + ' ' + MI + ' ' + (d * d) + signed(c) + ' = 0'), M(binom(d) + ' = ' + num(q)), M('x' + signed(d) + ' = ±' + s), M('x₁ = ' + num(r1) + ';  x₂ = ' + num(r2))],
      why: 'Erst ergänzen, dann den konstanten Teil nach rechts bringen, Wurzel ziehen (±), nach x auflösen.' };
  },
  /* --- Lückentext --- */
  clozeIdee: function () {
    return { type: 'cloze', parts: ['Bei der quadratischen Ergänzung wird die Hälfte des ', { o: ['linearen', 'quadratischen', 'konstanten'], a: 'linearen' }, ' Koeffizienten ',
      { o: ['quadriert', 'verdoppelt', 'halbiert'], a: 'quadriert' }, '. Dieser Wert wird addiert und gleich wieder ', { o: ['subtrahiert', 'multipliziert', 'quadriert'], a: 'subtrahiert' },
      ', damit sich der Wert des Terms nicht ändert. Danach lässt sich eine ', { o: ['binomische Formel', 'Mitternachtsformel', 'Polynomdivision'], a: 'binomische Formel' }, ' anwenden.'] };
  },
  clozeBinom: function () {
    var k = rnd(3, 9), o = [String(2 * k), String(k), String(k * k)];
    return { type: 'cloze', parts: [M('(x + ' + k + ')² = x² + '), { o: o, a: String(2 * k) }, M('x + '), { o: o, a: String(k * k) }, ' und ' + M('(x ' + MI + ' ' + k + ')² = x² '), { o: ['+', MI], a: MI }, M(' ' + (2 * k) + 'x + ' + (k * k))] };
  },
  /* --- Handlung: Parabel verschieben --- */
  perfShift: function () {
    var r = randA1(-5, 5, -7, 7);
    return { type: 'perf', q: 'Verschiebe mit den Reglern die Normalparabel ' + M('g(x) = (x − x_S)² + y_S') + ' so, dass sie mit ' + M('f(x) = ' + poly(1, r.b, r.c)) + ' übereinstimmt.', d: r.d, e: r.e,
      way: M('f(x) = ' + vform(1, r.d, r.e)) + ' → ' + M(vertexStr(r.d, r.e)),
      render: function (area, it) {
        it.xs = 0; it.ys = 0;
        area.innerHTML = '<div class="row"><label>x_S <input type="range" class="pxs" min="-6" max="6" step="1" value="0"></label><b class="mono vx">0</b>' +
          '<label style="margin-left:1rem">y_S <input type="range" class="pys" min="-8" max="8" step="1" value="0"></label><b class="mono vy">0</b></div>' +
          '<div class="mono pg" style="margin:.3rem 0">g(x) = x²</div><div class="pp"></div>';
        var draw = function () {
          $('.vx', area).textContent = num(it.xs); $('.vy', area).textContent = num(it.ys);
          $('.pg', area).textContent = 'g(x) = ' + vform(1, -it.xs, it.ys);
          $('.pp', area).innerHTML = plotSVG([{ f: function (x) { return (x - it.xs) * (x - it.xs) + it.ys; } }], [{ x: it.xs, y: it.ys, label: 'S' }]);
        };
        $('.pxs', area).addEventListener('input', function () { if (it.locked) return; it.xs = +this.value; it.touched = true; draw(); });
        $('.pys', area).addEventListener('input', function () { if (it.locked) return; it.ys = +this.value; it.touched = true; draw(); });
        draw();
      },
      evaluate: function (it) {
        var ok = it.xs === -it.d && it.ys === it.e;
        var html = ok ? 'Die Parabeln stimmen überein.' : 'Eingestellt: ' + M('S(' + num(it.xs) + ' | ' + num(it.ys) + ')') + '. ' +
          (it.xs === it.d && it.d !== 0 ? 'x_S hat das falsche Vorzeichen. ' : '') + 'Gesucht: ' + M(vertexStr(it.d, it.e)) + '.';
        return { answered: it.touched, ok: ok, resp: it.xs + ';' + it.ys, pattern: (-it.d) + ';' + it.e, html: html + '<div class="way">' + it.way + '</div>' };
      },
      autoSolve: function (it) { it.xs = -it.d; it.ys = it.e; it.touched = true; } };
  },
  /* --- Selbsteinschätzung --- */
  likert: function () {
    return { type: 'likert', q: 'Wie sicher fühlst du dich jetzt mit der quadratischen Ergänzung?', scale: ['sehr unsicher', 'eher unsicher', 'eher sicher', 'sehr sicher'],
      fbs: ['Kein Problem – starte noch einmal bei den binomischen Formeln (Kapitel 2) und nutze das Flächenmodell.',
        'Nutze den Schritt-für-Schritt-Rechner in Kapitel 4 mit eigenen Zahlen und übe im Aufgabenmix.',
        'Gute Basis! Probiere Aufgaben mit a ≠ 1 und das Lösen von Gleichungen.',
        'Stark! Erkläre das Verfahren einer Mitschülerin oder einem Mitschüler am Flächenmodell.'] };
  }
};

/* ---------- Modul-Konfiguration ---------- */
var MODULE = {
  id: 'quadratische-ergaenzung',
  passPct: 60,
  gen: GEN,
  testSet: ['tfBinom', 'tfVertex', 'sErgaenz', 'sAnzahl', 'mForms', 'nYs', 'nXs', 'nWurf', 'fVertexForm', 'fScheitel', 'fLoesung', 'matchForms', 'seqSteps', 'clozeIdee', 'clozeBinom', 'perfShift'],
  testExtra: ['likert'],
  typeGens: { tf: ['tfBinom', 'tfVertex'], single: ['sErgaenz', 'sAnzahl'], multi: ['mForms'], numeric: ['nYs', 'nXs', 'nWurf'],
    fill: ['fVertexForm', 'fScheitel', 'fLoesung'], match: ['matchForms', 'matchBegriffe'], seq: ['seqSteps', 'seqSolve'], perf: ['perfShift'], cloze: ['clozeIdee', 'clozeBinom'] },
  typeLabels: { perf: 'Parabel verschieben' },
  rainChars: 'x²+−=()0123456789ﾊﾐｦｱﾝｷｺ',
  init: function (api) {
    /* --- Flächenmodell binomische Formel --- */
    var fa = $('#faA'), fb2 = $('#faB');
    function area() {
      var a = +fa.value, b = +fb2.value, u = 26, A = a * u, B = b * u, ox = 30, oy = 24, inner = '';
      inner += svgCell(ox, oy, A, A, 'a² = ' + (a * a), 'h', 'tb');
      inner += svgCell(ox + A + 3, oy, B, A, b > 1 ? 'ab' : '', 'c');
      inner += svgCell(ox, oy + A + 3, A, B, b > 1 ? 'ab' : '', 'c');
      inner += svgCell(ox + A + 3, oy + A + 3, B, B, b > 1 ? 'b²' : '', 'e', 'q');
      inner += svgText(ox + A / 2, 12, 'a = ' + a, 's') + svgText(ox + A + 3 + B / 2, 12, 'b = ' + b, 's');
      $('#faFig').innerHTML = svgBox(ox + A + B + 20, oy + A + B + 14, inner, 'Flächenmodell (a + b)²');
      $('#faOut').innerHTML = M('(' + a + ' + ' + b + ')² = ' + ((a + b) * (a + b))) + '<br>' + M('a² + 2ab + b² = ' + (a * a) + ' + ' + (2 * a * b) + ' + ' + (b * b) + ' = ' + (a * a + 2 * a * b + b * b)) + ' ✓<br>' +
        '<span style="color:var(--err)">' + M('a² + b² = ' + (a * a + b * b)) + ' ✗ – es fehlen die beiden Rechtecke ' + M('2ab = ' + (2 * a * b)) + '</span>';
    }
    fa.addEventListener('input', area); fb2.addEventListener('input', area); area();

    /* --- Ergänzungs-Puzzle --- */
    var pb = $('#pzB'), filled = false;
    function puzzle() {
      var b = +pb.value, h = b / 2, X = 140, u = 14, H = h * u, ox = 30, oy = 24, inner = '';
      inner += svgCell(ox, oy, X, X, 'x²', 'h', 'tb');
      inner += svgCell(ox + X + 3, oy, H, X, H > 40 ? 'x·' + h : '', 'c');
      inner += svgCell(ox, oy + X + 3, X, H, 'x·' + h, 'c');
      inner += filled ? svgCell(ox + X + 3, oy + X + 3, H, H, H > 30 ? h + '²' : '', 'h', 'tb') : svgCell(ox + X + 3, oy + X + 3, H, H, '?', 'e', 'q');
      inner += svgText(ox + X / 2, 12, 'x', 's') + svgText(ox + X + 3 + H / 2, 12, String(h), 's');
      $('#pzFig').innerHTML = svgBox(ox + X + H + 20, oy + X + H + 14, inner, 'Ergänzung zum Quadrat');
      $('#pzOut').innerHTML = M('x² + ' + b + 'x = x² + 2·' + h + '·x') + (filled
        ? '<br>Ergänzt: ' + M('x² + ' + b + 'x + ' + (h * h) + ' = (x + ' + h + ')²') + '<br>Damit der Wert gleich bleibt: ' + M('x² + ' + b + 'x = (x + ' + h + ')² − ' + (h * h))
        : '<br>Es fehlt die Ecke mit Seitenlänge ' + h + ' – klicke auf „Ecke ergänzen“.');
    }
    pb.addEventListener('input', function () { filled = false; puzzle(); });
    $('#pzFill').addEventListener('click', function () { filled = !filled; this.textContent = filled ? 'Ecke entfernen' : 'Ecke ergänzen'; puzzle(); });
    puzzle();

    /* --- Schritt-für-Schritt-Rechner (mehrere Instanzen) --- */
    $$('.stepper').forEach(function (card) {
      var ia = $('.sa', card), ib = $('.sb', card), ic = $('.sc', card), list = $('.steps', card), f = $('.fb', card), steps = [], pos = 0;
      function build() {
        var a = parseInt(ia.value, 10), b = parseInt(ib.value, 10), c = parseInt(ic.value, 10);
        steps = []; pos = 0; list.innerHTML = ''; fbHide(f);
        if ([a, b, c].some(isNaN) || a === 0 || Math.abs(a) > 20 || Math.abs(b) > 99 || Math.abs(c) > 99) { fb(f, 'err', 'Bitte ganze Zahlen eingeben, a ≠ 0 (|a| ≤ 20, |b|, |c| ≤ 99).'); return false; }
        var ba = rDiv(b, a), d = rDiv(ba, 2), dd = rMul(d, d), e = rSub(c, rMul(a, dd));
        steps.push(['Normalform', 'f(x) = ' + poly(a, b, c)]);
        var inner = 'x²' + (ba.n ? signed(ba).replace(/(\d+\/\d+)$/, '$1') + (ba.d !== 1 ? '·' : '') + 'x' : '');
        if (a !== 1) steps.push(['Leitkoeffizient ' + M('a = ' + num(a)) + ' ausklammern (nur aus ' + M('x²') + ' und ' + M('x') + ')', 'f(x) = ' + aPre(a) + '(' + inner + ')' + signed(c)]);
        steps.push(['Hälfte des Koeffizienten von x quadrieren: ' + M('(' + rStr(ba) + ' / 2)² = ' + rPar(d) + '² = ' + rStr(dd)) + ' – addieren und wieder abziehen',
          'f(x) = ' + (a !== 1 ? aPre(a) + '(' : '') + inner + ' + ' + rStr(dd) + ' ' + MI + ' ' + rStr(dd) + (a !== 1 ? ')' : '') + signed(c)]);
        steps.push(['Binomische Formel anwenden', 'f(x) = ' + (a !== 1 ? aPre(a) + '(' : '') + binom(d) + ' ' + MI + ' ' + rStr(dd) + (a !== 1 ? ')' : '') + signed(c)]);
        if (a !== 1) steps.push(['Klammer auflösen: ' + M(num(a) + ' · (' + MI + rStr(dd) + ') = ' + rStr(rMul(-a, dd))), 'f(x) = ' + aPre(a) + binom(d) + signed(rMul(-a, dd)) + signed(c)]);
        steps.push(['Zusammenfassen → Scheitelpunktform', 'f(x) = ' + vform(a, d, e)]);
        steps.push(['Scheitelpunkt ablesen (Vorzeichen in der Klammer umkehren) – ' + (a > 0 ? 'Tiefpunkt, weil a > 0' : 'Hochpunkt, weil a < 0'), vertexStr(d, e)]);
        return true;
      }
      function next() {
        if (!steps.length && !build()) return;
        if (pos >= steps.length) return;
        var s = steps[pos++], li = document.createElement('li');
        li.innerHTML = '<span class="st"><span class="comment">' + s[0] + '</span><br>' + M(s[1]) + '</span>';
        list.appendChild(li);
        if (pos === steps.length) fb(f, 'ok', '<b>Fertig!</b> ' + M(steps[steps.length - 2][1]));
      }
      $('.sNext', card).addEventListener('click', next);
      $('.sAll', card).addEventListener('click', function () { if (!steps.length && !build()) return; while (pos < steps.length) next(); });
      $('.sReset', card).addEventListener('click', function () { steps = []; pos = 0; list.innerHTML = ''; fbHide(f); });
      [ia, ib, ic].forEach(function (i) { i.addEventListener('input', function () { steps = []; pos = 0; list.innerHTML = ''; fbHide(f); }); });
    });

    /* --- Parabel-Plotter --- */
    var pa = $('#plA'), pbb = $('#plB'), pc = $('#plC');
    function plot() {
      var a = +pa.value, b = +pbb.value, c = +pc.value;
      if (a === 0) { a = 0.5; pa.value = 0.5; }
      var aR = R(Math.round(a * 2), 2), d = rDiv(b, rMul(aR, 2)), e = rSub(c, rMul(aR, rMul(d, d))), xs = -rVal(d), ys = rVal(e);
      $('#plVals').textContent = 'a = ' + rStr(aR) + ', b = ' + num(b) + ', c = ' + num(c);
      $('#plFig').innerHTML = plotSVG([{ f: function (x) { return a * x * x + b * x + c; } }], [{ vline: xs }, { x: xs, y: ys, label: 'S' }]);
      var disc = rVal(e) / a, n = Math.abs(ys) < 1e-12 ? 1 : (ys < 0) === (a > 0) ? 2 : 0;
      $('#plOut').innerHTML = 'Normalform: ' + M('f(x) = ' + poly(aR, b, c)) + '<br>Scheitelpunktform: ' + M('f(x) = ' + vform(aR, d, e)) + '<br>Scheitelpunkt: ' + M(vertexStr(d, e)) + ' (' + (a > 0 ? 'Tiefpunkt' : 'Hochpunkt') + ')' +
        '<br>Nullstellen: <b>' + (n === 2 ? 'zwei' : n === 1 ? 'eine' : 'keine') + '</b>' + (Math.abs(ys) > 12 ? ' <span class="comment">Scheitelpunkt liegt außerhalb des Ausschnitts</span>' : '');
    }
    [pa, pbb, pc].forEach(function (i) { i.addEventListener('input', plot); });
    plot();
  }
};
