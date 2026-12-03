/* =====================================================================
   util.js – allgemeine Hilfsfunktionen (KERN – nicht themenspezifisch)
   ===================================================================== */
var $ = function (s, r) { return (r || document).querySelector(s); };
var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
function sup(n) { return String(n).split('').map(function (c) { return '⁰¹²³⁴⁵⁶⁷⁸⁹'[+c] || c; }).join(''); }
function sub(n) { return String(n).split('').map(function (c) { return '₀₁₂₃₄₅₆₇₈₉'[+c] || c; }).join(''); }
function rnd(a, b) { return a + Math.floor(Math.random() * (b - a + 1)); }
function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function fb(el, cls, html) { el.className = 'fb show ' + cls; el.innerHTML = html; }
function fbHide(el) { el.className = 'fb'; el.innerHTML = ''; }
function L(i) { return String.fromCharCode(97 + i); }
function distinct(count, lo, hi, minGap) {
  var a = [], guard = 0;
  while (a.length < count && guard++ < 1000) {
    var n = rnd(lo, hi);
    if (a.every(function (x) { return Math.abs(x - n) >= (minGap || 1); })) a.push(n);
  }
  return a;
}

/* ---------- SVG-Bausteine für Hilfegrafiken (Farben kommen aus style.css) ----------
   Klassen: rect.c (Zelle), rect.h (Kopfzelle), rect.e (leeres Feld zum Ausfüllen, gestrichelt),
            text.t (zentriert), text.s (klein, gedämpft), text.l (linksbündig), line.a/path.a (Pfeil, Akzent) */
var svgSeq = 0;
function svgBox(w, h, inner, label) {
  var id = 'arr' + (++svgSeq) + Math.random().toString(36).slice(2, 6);   // eindeutige Marker-ID je Grafik
  inner = inner.replace(/#ARR/g, '#' + id);
  return '<svg class="qsvg" viewBox="0 0 ' + w + ' ' + h + '" width="' + w + '" style="max-width:100%;height:auto" role="img" aria-label="' + esc(label || 'Hilfegrafik') + '">' +
    '<defs><marker id="' + id + '" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" class="ah"/></marker></defs>' + inner + '</svg>';
}
function svgCell(x, y, w, h, txt, cls, tcls) {
  return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="3" class="' + (cls || 'c') + '"/>' +
    (txt !== undefined && txt !== '' ? '<text x="' + (x + w / 2) + '" y="' + (y + h / 2) + '" class="' + (tcls || 't') + '">' + txt + '</text>' : '');
}
function svgText(x, y, txt, cls) { return '<text x="' + x + '" y="' + y + '" class="' + (cls || 'l') + '">' + txt + '</text>'; }
function svgArrow(x1, y1, x2, y2) { return '<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" class="a" marker-end="url(#ARR)"/>'; }
function svgPath(d) { return '<path d="' + d + '" class="a" fill="none" marker-end="url(#ARR)"/>'; }
