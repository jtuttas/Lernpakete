/* =====================================================================
   core.js – SCORM-Lernmodul-Kern (Navigation, Aufgaben-Engine, Test)
   KERN – nicht themenspezifisch. Inhalte stehen in content.js + index.html
   ===================================================================== */
(function () {
'use strict';

/* ================= Zustand / SCORM ================= */
var lms = SCORM.init();
var state = SCORM.loadState() || {};
state.v = state.v || [];          // besuchte Seiten
if (typeof state.b !== 'number') state.b = -1;   // bestes Testergebnis in %
function save() { SCORM.saveState(state); }
$('#lmsState').textContent = lms ? '● mit Moodle verbunden' : '○ Offline-Modus (ohne Bewertung)';

/* ================= Navigation ================= */
var pages = $$('.page');
// Texte je Theme: <body data-theme="mmbbs"> = sachlich (Design System MMBbS), sonst Terminal-Look (Matrix)
var MM = document.body.getAttribute('data-theme') === 'mmbbs';
var UI = {
  hdr: function (i) { return MM ? 'Kapitel ' + i + ' von ' + pages.length : '--kapitel=' + i; },
  chap: function (i, g) { return MM ? 'Kapitel ' + i + ' · ' + g : '&gt; load --kapitel=' + i + ' // ' + g; },
  best: MM ? 'Dein bisher bestes Ergebnis' : '&gt; cat ./bestes_ergebnis'
};
var cur = 0;
(function buildToc() {
  var ol = $('#tocList'), lastGroup = '';
  pages.forEach(function (p, i) {
    var g = p.getAttribute('data-group');
    if (g !== lastGroup) { var s = document.createElement('li'); s.className = 'sep'; s.textContent = g; ol.appendChild(s); lastGroup = g; }
    var li = document.createElement('li');
    var b = document.createElement('button');
    b.innerHTML = '<span class="num">' + (i + 1) + '</span><span>' + p.getAttribute('data-title') + '</span><span class="chk"></span>';
    b.addEventListener('click', function () { go(i); $('#toc').classList.remove('open'); });
    li.appendChild(b); ol.appendChild(li);
  });
})();
var tocBtns = $$('#tocList button');
// Kapitel-Banner im Stil der Abschnittsköpfe des Kurses
pages.forEach(function (p, i) {
  if (i === 0) return;
  var h2 = $('h2', p); if (h2) h2.classList.add('hidden');
  var d = document.createElement('div'); d.className = 'chap';
  d.innerHTML = '<div class="circle">' + (i + 1) + '</div><div><div class="c1">' + UI.chap(i + 1, p.getAttribute('data-group')) + '</div>' +
    '<div class="c2">' + p.getAttribute('data-title') + '</div><div class="c3">' + (p.getAttribute('data-sub') || '') + '</div></div>';
  p.insertBefore(d, p.firstChild);
});
function updateNav() {
  tocBtns.forEach(function (b, i) {
    b.classList.toggle('active', i === cur);
    b.querySelector('.chk').textContent = state.v.indexOf(i) >= 0 ? '✓' : '';
  });
  $('#progressBar').style.width = Math.round(100 * state.v.length / pages.length) + '%';
  $('#prevBtn').style.visibility = cur === 0 ? 'hidden' : 'visible';
  $('#nextBtn').style.visibility = cur === pages.length - 1 ? 'hidden' : 'visible';
}
function go(i) {
  if (i < 0 || i >= pages.length) return;
  pages[cur].classList.remove('active');
  cur = i;
  pages[cur].classList.add('active');
  $('#hdrPage').innerHTML = UI.hdr(i + 1);
  if (state.v.indexOf(i) < 0) state.v.push(i);
  SCORM.set('cmi.core.lesson_location', String(i));
  save();
  updateNav();
  window.scrollTo(0, 0);
}
$('#prevBtn').addEventListener('click', function () { go(cur - 1); });
$('#nextBtn').addEventListener('click', function () { go(cur + 1); });
$('#menuBtn').addEventListener('click', function () { $('#toc').classList.toggle('open'); });
/* ================= Themenspezifische Werkzeuge (content.js) ================= */
if (typeof MODULE.init === 'function') MODULE.init({ state: state, save: save, lms: lms });

/* ================= Aufgaben-Engine (Test, Kurz-Checks, Aufgabenmix) ================= */
var TYPE_LABEL = { tf: 'Wahr / Falsch', single: 'Single Choice', multi: 'Multiple Choice', numeric: 'Zahleneingabe', fill: 'Eingabe',
  match: 'Zuordnung', seq: 'Reihenfolge', perf: 'Bitschalter', cloze: 'Lückentext', likert: 'Selbsteinschätzung' };
var SCORM_TYPE = { tf: 'true-false', single: 'choice', multi: 'choice', numeric: 'numeric', fill: 'fill-in', match: 'matching',
  seq: 'sequencing', perf: 'performance', cloze: 'fill-in', likert: 'likert' };
var uid = 0;

if (MODULE.typeLabels) Object.keys(MODULE.typeLabels).forEach(function (k) { TYPE_LABEL[k] = MODULE.typeLabels[k]; });

function makeItem(name) {
  if (!MODULE.gen[name]) throw new Error('Unbekannter Aufgabengenerator: ' + name);
  var it = MODULE.gen[name](); it.id = name; it.scored = it.type !== 'likert'; return it;
}
function normText(s) { return String(s).trim().toLowerCase().replace(/\s+/g, ' '); }
function defaultCheck(it, v) {
  if (it.type === 'numeric') {
    var x = parseFloat(String(v).replace(/\s/g, '').replace(',', '.'));
    if (isNaN(x)) return { ok: false, msg: 'Bitte gib eine Zahl ein.' };
    return { ok: Math.abs(x - it.ans) <= (it.tol || 0) };
  }
  var n = normText(v);
  return { ok: [].concat(it.ans).some(function (a) { return normText(a) === n; }) };
}

function renderItem(it, box, num) {
  var nm = 'it' + (++uid), h = '';
  it.box = box; it.name = nm; it.touched = false;
  box.className = 'q';
  var qtext = it.type === 'cloze' ? 'Wähle in jeder Lücke den passenden Begriff.' : it.q;
  if (it.type === 'multi') qtext += ' <span class="hint">(mehrere Antworten möglich)</span>';
  h += '<div class="qh">' + (num ? '<span class="qn">' + num + '</span>' : '') + '<span class="qtype">' + TYPE_LABEL[it.type] + '</span><br>' + qtext + '</div>';
  if (it.fig) h += '<details class="qfig"' + (it.figOpen ? ' open' : '') + '><summary>Hilfegrafik</summary><div class="figbox">' + it.fig + '</div>' +
    (it.figNote ? '<div class="hint">' + it.figNote + '</div>' : '') + '</details>';
  if (it.type === 'tf') {
    h += '<div class="tfrow"><label class="opt"><input type="radio" name="' + nm + '" value="t"> Wahr</label><label class="opt"><input type="radio" name="' + nm + '" value="f"> Falsch</label></div>';
  } else if (it.type === 'single' || it.type === 'multi') {
    it.view = shuffle(it.opts.slice());
    it.view.forEach(function (o, k) {
      h += '<label class="opt"><input type="' + (it.type === 'single' ? 'radio' : 'checkbox') + '" name="' + nm + '" value="' + k + '"><span class="mono">' + L(k) + ')</span> ' + o.t + '</label>';
    });
  } else if (it.type === 'numeric' || it.type === 'fill') {
    h += '<div class="row"><input type="text" class="mono" name="' + nm + '" size="22" autocomplete="off" placeholder="' + esc(it.placeholder || 'Antwort') + '"><span class="mono">' + (it.suffix || it.unit || '') + '</span></div>';
  } else if (it.type === 'match') {
    it.right = shuffle(it.pairs.map(function (p) { return p.r; }).concat(it.extra || []));
    it.pairs.forEach(function (p, k) {
      h += '<div class="mrow"><span class="ml mono">' + p.l + '</span><span class="arr">▸</span><select data-k="' + k + '"><option value="">– wählen –</option>' +
        it.right.map(function (r, j) { return '<option value="' + j + '">' + r + '</option>'; }).join('') + '</select></div>';
    });
  } else if (it.type === 'seq') {
    do { it.order = shuffle(it.items.map(function (_, i) { return i; })); } while (it.order.every(function (v, i) { return v === i; }));
    h += '<ol class="seq"></ol>';
  } else if (it.type === 'perf') {
    h += '<div class="perf-area"></div>';
  } else if (it.type === 'cloze') {
    h += '<p class="cloze">' + it.parts.map(function (p, k) {
      if (typeof p === 'string') return p;
      return '<select data-k="' + k + '"><option value="">…</option>' + shuffle(p.o.slice()).map(function (o) { return '<option>' + o + '</option>'; }).join('') + '</select>';
    }).join('') + '</p>';
  } else if (it.type === 'likert') {
    h += '<div class="likert">' + it.scale.map(function (s, k) { return '<label class="opt"><input type="radio" name="' + nm + '" value="' + k + '"> ' + s + '</label>'; }).join('') + '</div>';
  }
  box.innerHTML = h + '<div class="fb"></div>';
  if (it.type === 'seq') renderSeq(it);
  if (it.type === 'perf') it.render($('.perf-area', box), it);
}
function renderSeq(it) {
  var ol = $('.seq', it.box);
  ol.innerHTML = it.order.map(function (idx, pos) {
    return '<li><span class="st">' + it.items[idx] + '</span><span class="mv"><button type="button" data-p="' + pos + '" data-d="-1" aria-label="nach oben"' + (pos === 0 || it.locked ? ' disabled' : '') + '>▲</button>' +
      '<button type="button" data-p="' + pos + '" data-d="1" aria-label="nach unten"' + (pos === it.order.length - 1 || it.locked ? ' disabled' : '') + '>▼</button></span></li>';
  }).join('');
  $$('button', ol).forEach(function (b) {
    b.addEventListener('click', function () {
      var p = +b.dataset.p, q = p + (+b.dataset.d), t = it.order[p];
      it.order[p] = it.order[q]; it.order[q] = t; it.touched = true; renderSeq(it);
    });
  });
}
function evalItem(it) {
  var box = it.box, r = { answered: false, ok: false, resp: '', pattern: '', html: '' };
  var good = '<b>Richtig!</b> ', bad = '<b>Leider falsch.</b> ';
  if (it.type === 'tf') {
    var c = $('input[name=' + it.name + ']:checked', box);
    r.pattern = it.truth ? 't' : 'f';
    if (c) { r.answered = true; r.resp = c.value; r.ok = (c.value === 't') === it.truth; }
    r.html = (r.ok ? good : (r.answered ? bad : '<b>Nicht beantwortet.</b> ')) + 'Die Aussage ist <b>' + (it.truth ? 'wahr' : 'falsch') + '</b>. ' + it.expl;
  } else if (it.type === 'single') {
    var s = $('input[name=' + it.name + ']:checked', box), ci = it.view.findIndex(function (o) { return o.ok; });
    r.pattern = L(ci);
    if (s) { r.answered = true; r.resp = L(+s.value); r.ok = !!it.view[+s.value].ok; }
    r.html = r.ok ? good + it.view[ci].fb : (r.answered ? bad + it.view[+s.value].fb + '<br>' : '<b>Nicht beantwortet.</b> ') + 'Richtig ist: <b>' + it.view[ci].t + '</b>' + (r.answered ? '' : ' – ' + it.view[ci].fb);
  } else if (it.type === 'multi') {
    var ch = $$('input[name=' + it.name + ']', box).map(function (i) { return i.checked; });
    r.answered = ch.some(Boolean);
    r.resp = ch.map(function (v, k) { return v ? L(k) : null; }).filter(Boolean).join(',');
    r.pattern = it.view.map(function (o, k) { return o.ok ? L(k) : null; }).filter(Boolean).join(',');
    var mist = it.view.map(function (o, k) {
      if (!!o.ok === ch[k]) return null;
      return '<li>' + (o.ok ? '<b>Fehlt:</b> ' : '<b>Falsch gewählt:</b> ') + o.t + ' – ' + o.fb + '</li>';
    }).filter(Boolean);
    r.ok = r.answered && !mist.length;
    r.html = r.ok ? good + 'Du hast genau die zutreffenden Antworten gewählt.<ul>' + it.view.filter(function (o) { return o.ok; }).map(function (o) { return '<li>' + o.t + ' – ' + o.fb + '</li>'; }).join('') + '</ul>'
      : (r.answered ? '<b>Leider nicht ganz.</b>' : '<b>Nicht beantwortet.</b>') + '<ul>' + mist.join('') + '</ul>';
  } else if (it.type === 'numeric' || it.type === 'fill') {
    var v = $('input[name=' + it.name + ']', box).value, way = it.way ? '<div class="way">' + it.way + '</div>' : '';
    var solution = it.solution || (it.type === 'numeric' ? String(it.ans).replace('.', ',') + (it.unit ? ' ' + it.unit : '') : esc([].concat(it.ans)[0]));
    r.pattern = it.pattern || (it.type === 'numeric' ? String(it.ans) : String([].concat(it.ans)[0]));
    if (v.trim() !== '') {
      r.answered = true; r.resp = v.slice(0, 200);
      var res = it.check ? it.check(v) : defaultCheck(it, v);
      r.ok = !!res.ok;
      r.html = r.ok ? good + (res.msg || '') + way
        : bad + (res.msg ? res.msg + ' ' : '') + '<br>Richtig ist: <b class="mono">' + solution + '</b>' + way;
    } else r.html = '<b>Nicht beantwortet.</b> Richtig ist: <b class="mono">' + solution + '</b>' + way;
  } else if (it.type === 'match') {
    var sel = $$('select', box).map(function (s) { return s.value; });
    r.answered = sel.some(function (x) { return x !== ''; });
    var wrong = [];
    it.pairs.forEach(function (p, k) {
      var cj = it.right.indexOf(p.r);
      r.pattern += (k ? ',' : '') + (k + 1) + '.' + L(cj);
      if (sel[k] !== '') r.resp += (r.resp ? ',' : '') + (k + 1) + '.' + L(+sel[k]);
      if (sel[k] === '' || +sel[k] !== cj) wrong.push('<li><span class="mono">' + p.l + '</span> ▸ <b>' + p.r + '</b>' + (sel[k] !== '' ? ' (nicht ' + it.right[+sel[k]] + ')' : '') + ' – ' + p.why + '</li>');
    });
    r.ok = !wrong.length;
    r.html = r.ok ? good + 'Alle Paare stimmen.' : (r.answered ? bad : '<b>Nicht beantwortet.</b> ') + 'Korrekt wäre:<ul>' + wrong.join('') + '</ul>';
  } else if (it.type === 'seq') {
    r.answered = it.touched;
    r.resp = it.order.map(L).join(','); r.pattern = it.items.map(function (_, i) { return L(i); }).join(',');
    r.ok = it.order.every(function (v, i) { return v === i; });
    r.html = r.ok ? good + it.why : (r.answered ? bad : '<b>Nicht bearbeitet.</b> ') + 'Richtige Reihenfolge:<ol>' + it.items.map(function (t) { return '<li>' + t + '</li>'; }).join('') + '</ol>' + it.why;
  } else if (it.type === 'perf') {
    var pr = it.evaluate(it);
    r.answered = !!pr.answered; r.ok = !!pr.ok; r.resp = pr.resp || ''; r.pattern = pr.pattern || '';
    r.html = (r.ok ? good : (r.answered ? bad : '<b>Nicht bearbeitet.</b> ')) + (pr.html || '');
  } else if (it.type === 'cloze') {
    var vals = [], wr = [], n = 0;
    $$('select', box).forEach(function (s) {
      var p = it.parts[+s.dataset.k]; n++;
      vals.push(s.value); if (s.value !== '') r.answered = true;
      if (s.value !== p.a) wr.push('<li>Lücke ' + n + ': richtig ist <b>' + p.a + '</b>' + (s.value ? ' (nicht „' + s.value + '“)' : '') + '</li>');
    });
    r.resp = vals.join(','); r.pattern = it.parts.filter(function (p) { return typeof p !== 'string'; }).map(function (p) { return p.a; }).join(',');
    r.ok = !wr.length;
    r.html = r.ok ? good + 'Alle Lücken sind korrekt gefüllt.' : (r.answered ? bad : '<b>Nicht beantwortet.</b> ') + '<ul>' + wr.join('') + '</ul>';
  } else if (it.type === 'likert') {
    var lk = $('input[name=' + it.name + ']:checked', box);
    r.answered = !!lk; r.ok = null; r.resp = lk ? String(+lk.value + 1) : '';
    r.html = lk ? '<b>Danke für deine Einschätzung!</b> ' + it.fbs[+lk.value] + ' <i>(wird nicht bewertet)</i>' : 'Keine Angabe – die Selbsteinschätzung ist freiwillig.';
  }
  return r;
}
function showResult(it, r) {
  it.locked = true;
  if (it.type !== 'likert') it.box.classList.add(r.ok ? 'correct' : 'wrong');
  fb($('.fb', it.box), it.type === 'likert' ? 'info' : (r.ok ? 'ok' : 'err'), r.html);
  $$('input,select', it.box).forEach(function (i) { i.disabled = true; });
  $$('button', it.box).forEach(function (b) { b.disabled = true; });
}

/* --- Übungskarten: Kurz-Checks und Aufgabenmix --- */
var mixStats = { ok: 0, total: 0 };
function practiceCard(card, poolFn, onResult) {
  var slot = $('.slot', card), chk = $('.chkBtn', card), nxt = $('.nextBtn', card), it = null, done = false;
  function next() {
    var pool = poolFn();
    if (!pool.length) { slot.innerHTML = '<div class="fb show err">Bitte mindestens einen Aufgabentyp auswählen.</div>'; it = null; return; }
    var name, guard = 0; do { name = pool[rnd(0, pool.length - 1)]; } while (it && pool.length > 1 && name === it.id && guard++ < 5);
    it = makeItem(name); done = false; renderItem(it, slot, 0); chk.disabled = false;
  }
  function check() {
    if (!it) return;
    if (done) { next(); return; }
    var r = evalItem(it);
    if (!r.answered) { fb($('.fb', it.box), 'info', 'Bitte bearbeite die Aufgabe zuerst.'); return; }
    done = true; showResult(it, r); chk.disabled = true;
    if (onResult) onResult(r);
  }
  chk.addEventListener('click', check); nxt.addEventListener('click', next);
  slot.addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target.tagName === 'INPUT') { e.preventDefault(); check(); } });
  next();
  return { next: next };
}
$$('.card.check').forEach(function (card) {
  var pools = card.getAttribute('data-pools').split(',');
  practiceCard(card, function () { return pools; });
});
(function () {
  var box = $('#mixTypes'); if (!box) return;
  Object.keys(MODULE.typeGens).forEach(function (k) {
    var l = document.createElement('label');
    l.innerHTML = '<input type="checkbox" value="' + k + '" checked>' + TYPE_LABEL[k];
    box.appendChild(l);
  });
  var pc = practiceCard($('#mixCard'), function () {
    return $$('#mixTypes input:checked').reduce(function (a, c) { return a.concat(MODULE.typeGens[c.value]); }, []);
  }, function (r) {
    mixStats.total++; if (r.ok) mixStats.ok++;
    $('#mixOk').textContent = mixStats.ok; $('#mixTotal').textContent = mixStats.total;
  });
  box.addEventListener('change', function () { pc.next(); });
})();


/* ================= Abschlusstest ================= */
var test = { items: [], submitted: false, confirmUnanswered: false };
var PASS = MODULE.passPct || 60;
function showBest() {
  var el = $('#bestInfo');
  if (state.b >= 0) { el.style.display = 'block'; el.innerHTML = '<strong>' + UI.best + '</strong>' + state.b + ' % – ' + (state.b >= PASS ? 'bestanden ✓' : 'noch nicht bestanden'); }
}
function testBuild() {
  test = { items: [], submitted: false, confirmUnanswered: false };
  var form = $('#testForm'); form.innerHTML = '';
  shuffle(MODULE.testSet.slice()).concat(MODULE.testExtra || []).forEach(function (name, i) {
    var it = makeItem(name), div = document.createElement('div');
    form.appendChild(div); renderItem(it, div, it.scored ? i + 1 : '★'); test.items.push(it);
  });
  $('#testResult').innerHTML = ''; fbHide($('#testWarn'));
  $('#testSubmit').style.display = ''; $('#testSubmit').textContent = 'Test abgeben';
  $('#testRetry').style.display = 'none';
  showBest();
}
function testSubmit() {
  if (test.submitted) return;
  var results = test.items.map(evalItem);
  var unanswered = results.filter(function (r, i) { return test.items[i].scored && !r.answered; }).length;
  if (unanswered && !test.confirmUnanswered) {
    test.confirmUnanswered = true;
    fb($('#testWarn'), 'err', '<b>Hinweis:</b> Du hast noch <b>' + unanswered + '</b> Aufgabe' + (unanswered > 1 ? 'n' : '') + ' nicht bearbeitet. Unbearbeitete Aufgaben zählen als falsch.');
    $('#testSubmit').textContent = 'Trotzdem abgeben'; return;
  }
  fbHide($('#testWarn'));
  test.submitted = true;
  var points = 0, max = 0, nInter = parseInt(SCORM.get('cmi.interactions._count'), 10) || 0;
  test.items.forEach(function (it, i) {
    var r = results[i];
    if (it.scored) { max++; if (r.ok) points++; }
    showResult(it, r);
    var p = 'cmi.interactions.' + (nInter + i) + '.';
    SCORM.set(p + 'id', 'q_' + it.id);
    SCORM.set(p + 'type', SCORM_TYPE[it.type]);
    if (it.scored) SCORM.set(p + 'correct_responses.0.pattern', r.pattern);
    SCORM.set(p + 'student_response', r.resp);
    SCORM.set(p + 'result', it.scored ? (r.ok ? 'correct' : 'wrong') : 'neutral');
    SCORM.set(p + 'weighting', it.scored ? '1' : '0');
  });
  var pct = Math.round(100 * points / max), pass = pct >= PASS, improved = pct > state.b;
  if (improved) state.b = pct;
  SCORM.set('cmi.core.score.min', '0');
  SCORM.set('cmi.core.score.max', '100');
  SCORM.set('cmi.core.score.raw', String(state.b));
  SCORM.set('cmi.core.lesson_status', state.b >= PASS ? 'passed' : 'failed');
  save(); SCORM.commit();
  $('#testResult').innerHTML = '<div class="result ' + (pass ? 'pass' : 'fail') + '"><span class="big">' + points + ' / ' + max + ' Punkte (' + pct + ' %)</span>' +
    (pass ? 'Glückwunsch, du hast den Test bestanden!' : 'Leider noch nicht bestanden (ab ' + PASS + ' %). Schau dir das Feedback an, übe im Aufgabenmix und versuche es erneut.') +
    '<br><small>' + (lms ? (improved ? 'Ergebnis wurde an Moodle übermittelt.' : 'In Moodle bleibt dein besseres Ergebnis von ' + state.b + ' % gespeichert.') : 'Offline-Modus: Es wurde nichts an Moodle übermittelt.') + '</small></div>';
  $('#testSubmit').style.display = 'none'; $('#testRetry').style.display = '';
  showBest();
  $('#testResult').scrollIntoView({ behavior: 'smooth', block: 'center' });
}
$('#testSubmit').addEventListener('click', testSubmit);
$('#testRetry').addEventListener('click', function () { testBuild(); window.scrollTo(0, 0); });
function resetConfirm() { if (test.confirmUnanswered) { test.confirmUnanswered = false; $('#testSubmit').textContent = 'Test abgeben'; fbHide($('#testWarn')); } }
$('#testForm').addEventListener('input', resetConfirm);
$('#testForm').addEventListener('click', resetConfirm);
testBuild();

/* ================= Matrix-Regen (Startseite) ================= */
(function () {
  var cv = $('#rainCanvas'); if (!cv || !cv.getContext) return;
  var ctx = cv.getContext('2d'), chars = MODULE.rainChars || '01010101ﾊﾐｦｱﾝｷｺﾘｿﾅ0123456789ABCDEF', fs = 15, cols = 0, drops = [];
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function size() {
    var w = cv.clientWidth || 900, h = cv.clientHeight || 210;
    cv.width = w; cv.height = h; cols = Math.ceil(w / fs);
    drops = []; for (var i = 0; i < cols; i++) drops.push(Math.random() * h / fs);
    ctx.fillStyle = '#020a02'; ctx.fillRect(0, 0, w, h);
  }
  function frame() {
    ctx.fillStyle = 'rgba(2,10,2,0.14)'; ctx.fillRect(0, 0, cv.width, cv.height);
    ctx.font = fs + 'px "Courier New", monospace';
    for (var i = 0; i < cols; i++) {
      var c = chars[Math.floor(Math.random() * chars.length)], y = drops[i] * fs;
      ctx.fillStyle = Math.random() < 0.06 ? '#b8ffc9' : '#00ff41';
      ctx.globalAlpha = 0.55; ctx.fillText(c, i * fs, y); ctx.globalAlpha = 1;
      if (y > cv.height && Math.random() > 0.975) drops[i] = 0;
      drops[i] += 0.5;
    }
  }
  var timer = null;
  function run() {
    var visible = pages[0].classList.contains('active');
    if (visible && !timer) { size(); if (reduce) { for (var k = 0; k < 60; k++) frame(); } else timer = setInterval(frame, 55); }
    if (!visible && timer) { clearInterval(timer); timer = null; }
  }
  window.addEventListener('resize', function () { if (pages[0].classList.contains('active')) size(); });
  var mo = new MutationObserver(run); mo.observe(pages[0], { attributes: true, attributeFilter: ['class'] });
  setTimeout(run, 50);
})();


/* ================= Selbsttest (index.html?selftest) ================= */
function autoSolve(it) {
  var box = it.box, q = function (s) { return $$(s, box); };
  if (it.type === 'tf') $('input[value=' + (it.truth ? 't' : 'f') + ']', box).checked = true;
  if (it.type === 'single' || it.type === 'multi') q('input').forEach(function (i, j) { i.checked = !!it.view[j].ok; });
  if (it.type === 'numeric' || it.type === 'fill') $('input', box).value = it.answer != null ? it.answer : String([].concat(it.ans)[0]);
  if (it.type === 'match') q('select').forEach(function (s) { s.value = String(it.right.indexOf(it.pairs[+s.dataset.k].r)); });
  if (it.type === 'seq') { it.order = it.items.map(function (_, i) { return i; }); it.touched = true; }
  if (it.type === 'perf') it.autoSolve(it);
  if (it.type === 'cloze') q('select').forEach(function (s) { s.value = it.parts[+s.dataset.k].a; });
  if (it.type === 'likert') q('input')[0].checked = true;
}
function figLeak(it, pattern) {
  // Text der Grafik (ohne Tags) darf die Lösung nicht enthalten
  var txt = ' ' + String(it.fig).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ') + ' ';
  var cand = [];
  if (it.type === 'numeric' || it.type === 'fill' || it.type === 'perf') cand = [pattern, it.solution && String(it.solution).replace(/<[^>]+>/g, '')].concat(it.type === 'fill' && !it.check ? [].concat(it.ans) : []);
  if (it.type === 'single') {
    // Lösung gilt nur als verraten, wenn die richtige Option, aber keine falsche in der Grafik steht
    var hit = function (t) { t = String(t).replace(/<[^>]+>/g, '').trim(); return t.length > 1 && txt.indexOf(t) >= 0; };
    var okT = it.opts.filter(function (o) { return o.ok; }).map(function (o) { return o.t; });
    if (okT.some(hit) && !it.opts.some(function (o) { return !o.ok && hit(o.t); })) return 'nur die richtige Option steht in der Grafik';
  }
  for (var i = 0; i < cand.length; i++) {
    var c = String(cand[i] == null ? '' : cand[i]).replace(/<[^>]+>/g, '').trim();
    if (c.length < 2) continue;
    var re = new RegExp('(^|[^0-9A-Za-z])' + c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '($|[^0-9A-Za-z])', 'i');
    if (re.test(txt)) return '„' + c + '“ steht in der Grafik';
  }
  if (it.type === 'seq' && it.items.length > 2) {
    var pos = it.items.map(function (t) { return txt.indexOf(String(t).replace(/<[^>]+>/g, '')); });
    if (pos.every(function (x) { return x >= 0; }) && pos.every(function (x, k) { return !k || x > pos[k - 1]; })) return 'Reihenfolge in der Grafik';
  }
  return '';
}
function selftest(rounds) {
  var figs = {}, issues = [], box = document.createElement('div'), names = Object.keys(MODULE.gen);
  document.body.appendChild(box);
  MODULE.testSet.concat(MODULE.testExtra || []).forEach(function (n) { if (!MODULE.gen[n]) issues.push('testSet: unbekannter Generator ' + n); });
  Object.keys(MODULE.typeGens || {}).forEach(function (t) { MODULE.typeGens[t].forEach(function (n) { if (!MODULE.gen[n]) issues.push('typeGens: unbekannter Generator ' + n); }); });
  $$('.card.check').forEach(function (c) { c.getAttribute('data-pools').split(',').forEach(function (n) { if (!MODULE.gen[n]) issues.push('Kurz-Check: unbekannter Generator ' + n); }); });
  names.forEach(function (name) {
    for (var k = 0; k < (rounds || 30); k++) {
      try {
        var it = makeItem(name); renderItem(it, box, 1);
        if (!TYPE_LABEL[it.type]) { issues.push(name + ': unbekannter Typ ' + it.type); break; }
        var r0 = evalItem(it);
        if (it.type !== 'likert' && (r0.answered || r0.ok)) issues.push(name + ': leere Antwort wird als beantwortet/richtig gewertet');
        autoSolve(it);
        var r = evalItem(it);
        if (!r.answered || (it.type !== 'likert' && !r.ok)) { issues.push(name + ': korrekte Lösung wird nicht als richtig erkannt'); break; }
        if (r.resp.length > 255 || r.pattern.length > 255) issues.push(name + ': Antwort/Pattern > 255 Zeichen (SCORM 1.2)');
        if (it.fig) {
          figs[name] = true;
          var leak = figLeak(it, r.pattern);
          if (leak) { issues.push(name + ': Hilfegrafik verrät die Lösung (' + leak + ')'); break; }
        }
      } catch (e) { issues.push(name + ': Fehler ' + e.message); break; }
    }
  });
  box.remove();
  return { generators: names.length, withFigure: Object.keys(figs).length, issues: issues };
}
if (/[?&]selftest/.test(location.search)) {
  window.__selftest = selftest(30);
  window.__solveTest = function () { test.items.forEach(function (it) { if (!it.locked) autoSolve(it); }); };
  console.log('SELFTEST ' + JSON.stringify(window.__selftest));
}

/* ================= Formeln (LaTeX via KaTeX, offline im Paket) ================= */
// Formeln im Text als \( … \) (inline) oder \[ … \] bzw. $$ … $$ (abgesetzt). Auch dynamisch
// erzeugte Inhalte (Aufgaben, Feedback, Werkzeuge) werden automatisch gesetzt.
var MATH_OPTS = { delimiters: [{ left: '$$', right: '$$', display: true }, { left: '\\[', right: '\\]', display: true }, { left: '\\(', right: '\\)', display: false }],
  throwOnError: false, ignoredTags: ['script', 'noscript', 'style', 'textarea', 'pre', 'code', 'option', 'select', 'svg'] };
function renderMath(el) {
  if (typeof renderMathInElement !== 'function' || !el || el.nodeType !== 1) return;
  if (!/\\\(|\\\[|\$\$/.test(el.textContent)) return;
  try { renderMathInElement(el, MATH_OPTS); } catch (e) {}
}
if (typeof renderMathInElement === 'function') {
  renderMath(document.body);
  var mathObs = new MutationObserver(function (muts) {
    var targets = [];
    muts.forEach(function (m) {
      Array.prototype.forEach.call(m.addedNodes, function (n) {
        var el = n.nodeType === 3 ? n.parentNode : n;          // per innerHTML gesetzter Text: Elternelement setzen
        if (el && el.nodeType === 1 && !(el.closest && el.closest('.katex')) && targets.indexOf(el) < 0) targets.push(el);
      });
    });
    targets.forEach(renderMath);
  });
  mathObs.observe(document.body, { childList: true, subtree: true });
}

/* ================= Start ================= */
var startPage = parseInt(SCORM.get('cmi.core.lesson_location'), 10);
if (isNaN(startPage) && !lms && typeof state.p === 'number') startPage = state.p;
pages[0].classList.add('active');
go(startPage >= 0 && startPage < pages.length ? startPage : 0);
window.addEventListener('pagehide', function () { state.p = cur; save(); SCORM.finish(); });
window.addEventListener('beforeunload', function () { state.p = cur; save(); SCORM.finish(); });
})();
