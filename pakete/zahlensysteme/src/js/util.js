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
