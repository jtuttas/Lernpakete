/* =====================================================================
   Byte-Jagd – Labyrinth-Spiel als SCORM-1.2-Paket (MMBbS-Design)
   Eigenes Spiel: Cursor-Bot sammelt Bits, Bugs jagen ihn, Patches drehen den Spieß um.
   Die Punktzahl wird nach jedem Spiel an Moodle gemeldet (bestes Ergebnis zählt).
   ===================================================================== */
(function () {
  'use strict';

  /* ---------- Konfiguration ---------- */
  var MAP = [
    '#####################',
    '#o........#........o#',
    '#.##.####.#.####.##.#',
    '#...................#',
    '#.##.#.#######.#.##.#',
    '#....#....#....#....#',
    '####.####.#.####.####',
    '####.#.........#.####',
    '####.#.###-###.#.####',
    '.......#GGGGG#.......',
    '####.#.#######.#.####',
    '####.#.........#.####',
    '####.#.#######.#.####',
    '#.........#.........#',
    '#o##.###..P..###.##o#',
    '#..#.....#.#.....#..#',
    '##.#.#.###.###.#.#.##',
    '#...................#',
    '#.######.###.######.#',
    '#...................#',
    '#####################'
  ];
  var COLS = 21, ROWS = 21, T = 24;
  var PTS = { bit: 10, patch: 50, level: 500, bug: [200, 400, 800, 1600] };
  var TARGET = 4500;          // Punkte für 100 % in Moodle (≈ Level 1 komplett + gutes Stück von Level 2)
  var PASS = 60;              // bestanden ab 60 % (= 2700 Punkte ≈ Level 1 komplett)
  var LIVES = 3;
  var DOOR = { x: 10, y: 8 }, EXIT = { x: 10, y: 7 };
  var C = { wall: '#bbdff7', line: '#145189', bit: '#1272ac', patch: '#fae561', player: '#145189', creme: '#fbf8f4',
    text: '#2b2b2b', fright: '#69727d', bg: '#ffffff' };
  var BUGS = [
    { name: 'Nullpointer', color: '#944261', corner: { x: 19, y: 0 } },
    { name: 'Deadlock', color: '#1272ac', corner: { x: 1, y: 0 } },
    { name: 'Overflow', color: '#fae561', corner: { x: 19, y: 20 } },
    { name: 'Race Condition', color: '#2e7d32', corner: { x: 1, y: 20 } }
  ];
  var DIRS = [{ x: 0, y: -1 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 1, y: 0 }];
  var NONE = { x: 0, y: 0 };

  /* ---------- Zustand ---------- */
  var cv = document.getElementById('game'), ctx = cv.getContext('2d');
  var DPR = Math.min(2, window.devicePixelRatio || 1);
  var VIEW = COLS * T;   // logische Zeichenfläche (504 × 504), wird auf die verfügbare Fläche skaliert
  var stage = document.getElementById('stage');
  function fit() {
    var w = stage.clientWidth, h = stage.clientHeight;
    if (!w || !h) return;
    var size = Math.max(200, Math.floor(Math.min(w, h)));
    cv.style.width = size + 'px'; cv.style.height = size + 'px';
    cv.width = Math.round(size * DPR); cv.height = Math.round(size * DPR);
    var k = cv.width / VIEW; ctx.setTransform(k, 0, 0, k, 0, 0);
  }
  if (window.ResizeObserver) new ResizeObserver(fit).observe(stage); else window.addEventListener('resize', fit);
  fit();
  /* Reiter */
  var tabGame = document.getElementById('tabGame'), tabInfo = document.getElementById('tabInfo');
  function showTab(info) {
    tabGame.setAttribute('aria-selected', String(!info)); tabInfo.setAttribute('aria-selected', String(info));
    document.getElementById('paneGame').hidden = info; document.getElementById('paneInfo').hidden = !info;
    if (info && phase === 'play') togglePause();
    if (!info) { fit(); cv.focus(); }
  }
  tabGame.addEventListener('click', function () { showTab(false); });
  tabInfo.addEventListener('click', function () { showTab(true); });
  var grid, bitsLeft, start, player, bugs, score, lives, level, mode, modeT, phase, phaseT, frightT, chain, want, msg, msgT, popups;
  var lms = SCORM.init();
  var saved = SCORM.loadState() || {};
  var best = saved.b || 0, games = saved.g || 0, history = saved.h || [];
  var $ = function (id) { return document.getElementById(id); };

  function wrapX(x) { return (x + COLS) % COLS; }
  function same(a, b) { return a.x === b.x && a.y === b.y; }
  function opposite(a, b) { return a.x === -b.x && a.y === -b.y && (a.x || a.y); }
  function cell(x, y) { if (y < 0 || y >= ROWS) return '#'; return grid[y][wrapX(x)]; }
  function blocked(x, y, who) {
    var c = cell(x, y);
    if (c === '#') return true;
    if (c === '-' || c === 'G') return who !== 'house';   // Tür und Bug-Haus nur für Bugs beim Verlassen
    return false;
  }

  function loadMap() {
    grid = MAP.map(function (r) { return r.split(''); });
    bitsLeft = 0;
    grid.forEach(function (r, y) { r.forEach(function (c, x) {
      if (c === '.' || c === 'o') bitsLeft++;
      if (c === 'P') { start = { x: x, y: y }; r[x] = ' '; }
    }); });
  }
  function resetActors() {
    player = { tx: start.x, ty: start.y, p: 0, dir: NONE, face: { x: -1, y: 0 }, mouth: 0 };
    want = null;
    bugs = BUGS.map(function (b, i) {
      var home = i === 0 ? { x: EXIT.x, y: EXIT.y } : { x: 9 + (i - 1), y: 9 };
      return { i: i, tx: home.x, ty: home.y, p: 0, dir: i === 0 ? { x: -1, y: 0 } : NONE, state: i === 0 ? 'out' : 'house',
        release: i === 0 ? 0 : 2 + i * 3.5, bob: Math.random() * 6 };
    });
    mode = 'scatter'; modeT = 6; frightT = 0; chain = 0; popups = [];
  }

  /* ---------- Steuerung ---------- */
  var KEYS = { ArrowUp: 0, KeyW: 0, ArrowLeft: 1, KeyA: 1, ArrowDown: 2, KeyS: 2, ArrowRight: 3, KeyD: 3 };
  function setWant(d) {
    want = d;
    // sofortiges Umkehren auch zwischen zwei Feldern
    if (player && opposite(d, player.dir) && player.p > 0) {
      player.tx = wrapX(player.tx + player.dir.x); player.ty += player.dir.y; player.p = 1 - player.p; player.dir = d; player.face = d;
    }
  }
  document.addEventListener('keydown', function (e) {
    if (document.getElementById('paneGame').hidden) return;   // im Info-Reiter nicht steuern
    if (e.code in KEYS) {
      if (phase === 'play' || phase === 'ready') e.preventDefault();
      setWant(DIRS[KEYS[e.code]]);
      if (phase === 'ready') begin();
    } else if (e.code === 'KeyP' || e.code === 'Escape') { if (phase === 'play' || phase === 'pause') togglePause(); }
    else if (e.code === 'Space' || e.code === 'Enter') {
      if (document.activeElement && document.activeElement.tagName === 'BUTTON') return;
      if (phase === 'title' || phase === 'over') { e.preventDefault(); newGame(); }
    }
  });
  Array.prototype.forEach.call(document.querySelectorAll('[data-dir]'), function (b) {
    var d = DIRS[+b.getAttribute('data-dir')];
    var go = function (ev) { ev.preventDefault(); setWant(d); if (phase === 'ready') begin(); };
    b.addEventListener('pointerdown', go);
  });
  var touch = null;
  cv.addEventListener('touchstart', function (e) { var t = e.touches[0]; touch = { x: t.clientX, y: t.clientY }; }, { passive: true });
  cv.addEventListener('touchmove', function (e) { if (phase === 'play') e.preventDefault(); }, { passive: false });
  cv.addEventListener('touchend', function (e) {
    if (!touch) return; var t = e.changedTouches[0], dx = t.clientX - touch.x, dy = t.clientY - touch.y; touch = null;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 20) return;
    setWant(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? DIRS[3] : DIRS[1]) : (dy > 0 ? DIRS[2] : DIRS[0]));
    if (phase === 'ready') begin();
  });
  $('btnStart').addEventListener('click', function () { newGame(); cv.focus(); });
  $('btnPause').addEventListener('click', togglePause);
  document.addEventListener('visibilitychange', function () { if (document.hidden && phase === 'play') togglePause(); });

  /* ---------- Spielablauf ---------- */
  function newGame() {
    score = 0; lives = LIVES; level = 1;
    loadMap(); resetActors();
    phase = 'ready'; msg = 'Bereit? Pfeiltaste drücken'; msgT = 0;
    $('btnPause').disabled = false; $('report').className = 'fb'; hud();
  }
  function begin() { phase = 'play'; msg = ''; }
  function togglePause() {
    if (phase === 'play') { phase = 'pause'; msg = 'Pause – P drücken'; $('btnPause').textContent = 'Weiter'; }
    else if (phase === 'pause') { phase = 'play'; msg = ''; $('btnPause').textContent = 'Pause'; }
  }
  function speeds() {
    return { player: Math.min(9, 7 + 0.35 * (level - 1)), bug: Math.min(9, 5.7 + 0.45 * (level - 1)), fright: 3.8, house: 3.5 };
  }
  function frightTime() { return Math.max(3, 8 - (level - 1) * 1.5); }

  function move(e, speed, dt, decide, onCenter) {
    var d = speed * dt, guard = 0;
    if (!e.dir.x && !e.dir.y) { var n0 = decide(e); if (!n0) return; e.dir = n0; }
    while (d > 0 && guard++ < 10) {
      var need = 1 - e.p;
      if (d < need) { e.p += d; d = 0; }
      else {
        d -= need; e.tx = wrapX(e.tx + e.dir.x); e.ty += e.dir.y; e.p = 0;
        if (onCenter) onCenter(e);
        var n = decide(e);
        if (!n) { e.dir = NONE; break; }
        e.dir = n;
      }
    }
  }
  function playerDecide(e) {
    if (want && !blocked(e.tx + want.x, e.ty + want.y, 'player')) { e.face = want; return want; }
    if ((e.dir.x || e.dir.y) && !blocked(e.tx + e.dir.x, e.ty + e.dir.y, 'player')) return e.dir;
    return null;
  }
  function eatAt(e) {
    var c = grid[e.ty][e.tx];
    if (c === '.') { grid[e.ty][e.tx] = ' '; score += PTS.bit; bitsLeft--; }
    else if (c === 'o') {
      grid[e.ty][e.tx] = ' '; score += PTS.patch; bitsLeft--;
      frightT = frightTime(); chain = 0;
      bugs.forEach(function (b) { if (b.state === 'out') { b.fright = true; if (b.p > 0) { b.tx = wrapX(b.tx + b.dir.x); b.ty += b.dir.y; b.p = 1 - b.p; } b.dir = { x: -b.dir.x, y: -b.dir.y }; } });
    }
    if (bitsLeft === 0) { phase = 'clear'; phaseT = 2.2; score += PTS.level; msg = 'Level ' + level + ' geschafft! +' + PTS.level; }
  }
  function px(e) { return { x: e.tx + e.dir.x * e.p, y: e.ty + e.dir.y * e.p }; }
  function target(b) {
    var p = player, pd = p.face;
    if (mode === 'scatter') return BUGS[b.i].corner;
    switch (b.i) {
      case 0: return { x: p.tx, y: p.ty };                                  // direkt auf den Spieler
      case 1: return { x: p.tx + 4 * pd.x, y: p.ty + 4 * pd.y };            // schneidet den Weg ab
      case 2: var a = bugs[0]; return { x: 2 * (p.tx + 2 * pd.x) - a.tx, y: 2 * (p.ty + 2 * pd.y) - a.ty }; // zangenartig
      default: var dx = b.tx - p.tx, dy = b.ty - p.ty; return dx * dx + dy * dy > 64 ? { x: p.tx, y: p.ty } : BUGS[b.i].corner; // scheu
    }
  }
  function bugDecide(b) {
    if (b.state === 'leave') {
      if (b.tx !== DOOR.x) return { x: b.tx < DOOR.x ? 1 : -1, y: 0 };
      if (b.ty > EXIT.y) return { x: 0, y: -1 };
      b.state = 'out'; b.fright = false;
    }
    var opts = DIRS.filter(function (d) { return !opposite(d, b.dir) && !blocked(b.tx + d.x, b.ty + d.y, 'bug'); });
    if (!opts.length) opts = [{ x: -b.dir.x, y: -b.dir.y }];
    if (b.fright) return opts[Math.floor(Math.random() * opts.length)];
    var t = target(b), bestD = 1e9, best = opts[0];
    opts.forEach(function (d) { var nx = b.tx + d.x - t.x, ny = b.ty + d.y - t.y, dd = nx * nx + ny * ny; if (dd < bestD) { bestD = dd; best = d; } });
    return best;
  }
  function bugToHouse(b) {
    b.tx = 10; b.ty = 9; b.p = 0; b.dir = NONE; b.state = 'house'; b.release = 2.5; b.fright = false;
  }

  function update(dt) {
    popups = popups.filter(function (q) { q.t -= dt; return q.t > 0; });
    if (phase === 'dying' || phase === 'clear') {
      phaseT -= dt;
      if (phaseT <= 0) {
        if (phase === 'clear') { level++; loadMap(); resetActors(); phase = 'ready'; msg = 'Level ' + level + ' – Pfeiltaste drücken'; }
        else if (lives <= 0) gameOver();
        else { resetActors(); phase = 'ready'; msg = 'Noch ' + lives + (lives === 1 ? ' Leben' : ' Leben') + ' – Pfeiltaste drücken'; }
        hud();
      }
      return;
    }
    if (phase !== 'play') return;
    var sp = speeds();
    // Modus-Wechsel Scatter/Chase (pausiert während Patch)
    if (frightT > 0) { frightT -= dt; if (frightT <= 0) bugs.forEach(function (b) { b.fright = false; }); }
    else { modeT -= dt; if (modeT <= 0) { mode = mode === 'scatter' ? 'chase' : 'scatter'; modeT = mode === 'chase' ? 20 : 5;
      bugs.forEach(function (b) { if (b.state === 'out' && (b.dir.x || b.dir.y)) { if (b.p > 0) { b.tx = wrapX(b.tx + b.dir.x); b.ty += b.dir.y; b.p = 1 - b.p; } b.dir = { x: -b.dir.x, y: -b.dir.y }; } }); } }
    // Spieler
    move(player, sp.player, dt, playerDecide, eatAt);
    if (player.dir.x || player.dir.y) player.mouth += dt * 10;
    if (phase !== 'play') { hud(); return; }
    // Bugs
    bugs.forEach(function (b) {
      if (b.state === 'house') { b.bob += dt * 6; b.release -= dt; if (b.release <= 0) { b.state = 'leave'; b.dir = NONE; } return; }
      var s = b.state === 'leave' ? sp.house : b.fright ? sp.fright : (b.ty === 9 && (b.tx < 4 || b.tx > 16) ? sp.bug * 0.6 : sp.bug);
      move(b, s, dt, bugDecide);
    });
    // Kollision
    var pp = px(player);
    bugs.forEach(function (b) {
      if (b.state !== 'out' && b.state !== 'leave') return;
      var bp = px(b), dx = Math.abs(bp.x - pp.x), dy = Math.abs(bp.y - pp.y);
      if (dx > COLS / 2) dx = COLS - dx;
      if (dx < 0.6 && dy < 0.6) {
        if (b.fright) {
          var pts = PTS.bug[Math.min(chain, 3)]; chain++; score += pts;
          popups.push({ x: bp.x, y: bp.y, txt: '+' + pts, t: 1 }); bugToHouse(b);
        } else if (phase === 'play') {
          lives--; phase = 'dying'; phaseT = 1.6; msg = lives > 0 ? 'Erwischt von „' + BUGS[b.i].name + '“!' : 'Spiel vorbei';
        }
      }
    });
    hud();
  }

  /* ---------- Moodle-Rückmeldung ---------- */
  function pct(s) { return Math.min(100, Math.round(100 * s / TARGET)); }
  function gameOver() {
    phase = 'over'; msg = 'Spiel vorbei – ' + score + ' Punkte';
    games++; history.unshift(score); history = history.slice(0, 5);
    var improved = score > best; if (improved) best = score;
    var p = pct(score), bp = pct(best);
    if (lms) {
      var n = parseInt(SCORM.get('cmi.interactions._count'), 10) || 0, k = 'cmi.interactions.' + n + '.';
      SCORM.set(k + 'id', 'spiel_' + games);
      SCORM.set(k + 'type', 'performance');
      SCORM.set(k + 'student_response', String(score));
      SCORM.set(k + 'result', p >= PASS ? 'correct' : 'wrong');
      SCORM.set(k + 'weighting', '1');
      SCORM.set('cmi.core.score.min', '0');
      SCORM.set('cmi.core.score.max', '100');
      SCORM.set('cmi.core.score.raw', String(bp));
      SCORM.set('cmi.core.lesson_status', bp >= PASS ? 'passed' : 'failed');
    }
    SCORM.saveState({ b: best, g: games, h: history });
    SCORM.commit();
    var r = $('report');
    r.className = 'fb show ' + (p >= PASS ? 'ok' : 'info');
    r.innerHTML = '<b>' + (p >= PASS ? 'Bestanden!' : 'Spiel beendet.') + '</b> Du hast <b>' + score.toLocaleString('de-DE') + ' Punkte</b> erreicht – das sind <b>' + p + ' %</b> von ' + TARGET.toLocaleString('de-DE') + ' Punkten. ' +
      (lms ? (improved ? 'Neues Bestergebnis – an Moodle übermittelt (' + bp + ' %).' : 'In Moodle bleibt dein Bestergebnis von ' + best.toLocaleString('de-DE') + ' Punkten (' + bp + ' %) gespeichert.')
           : 'Offline-Modus: Es wurde nichts an Moodle übermittelt.') +
      (p < PASS ? ' Für „bestanden“ brauchst du ' + Math.ceil(TARGET * PASS / 100).toLocaleString('de-DE') + ' Punkte.' : '');
    $('btnPause').disabled = true; $('btnStart').textContent = 'Neues Spiel';
    hud();
  }

  /* ---------- Anzeige ---------- */
  function hud() {
    $('hudScore').textContent = (score || 0).toLocaleString('de-DE');
    $('hudPct').textContent = pct(score || 0) + ' %';
    $('hudLives').textContent = lives > 0 ? '●'.repeat(lives) : '–'; $('hudLives').setAttribute('aria-label', (lives || 0) + ' Leben');
    $('hudLevel').textContent = level || 1;
    $('hudBest').textContent = best.toLocaleString('de-DE') + ' (' + pct(best) + ' %)';
    $('hudBits').textContent = bitsLeft === undefined ? '–' : bitsLeft;
    $('hudHist').textContent = history.length ? history.map(function (h) { return h.toLocaleString('de-DE'); }).join(' · ') : 'noch keine Spiele';
    var bar = $('pctBar'); bar.style.width = pct(score || 0) + '%';
  }
  function drawWalls() {
    ctx.fillStyle = C.bg; ctx.fillRect(0, 0, COLS * T, ROWS * T);
    for (var y = 0; y < ROWS; y++) for (var x = 0; x < COLS; x++) {
      var c = MAP[y][x];
      if (c === '#') {
        ctx.fillStyle = C.wall; ctx.fillRect(x * T, y * T, T, T);
        ctx.strokeStyle = C.line; ctx.lineWidth = 2; ctx.beginPath();
        var isW = function (xx, yy) { return yy < 0 || yy >= ROWS || xx < 0 || xx >= COLS || MAP[yy][xx] === '#'; };
        if (!isW(x, y - 1)) { ctx.moveTo(x * T, y * T + 1); ctx.lineTo(x * T + T, y * T + 1); }
        if (!isW(x, y + 1)) { ctx.moveTo(x * T, y * T + T - 1); ctx.lineTo(x * T + T, y * T + T - 1); }
        if (!isW(x - 1, y) && x > 0) { ctx.moveTo(x * T + 1, y * T); ctx.lineTo(x * T + 1, y * T + T); }
        if (!isW(x + 1, y) && x < COLS - 1) { ctx.moveTo(x * T + T - 1, y * T); ctx.lineTo(x * T + T - 1, y * T + T); }
        ctx.stroke();
      } else if (c === '-') {
        ctx.fillStyle = C.patch; ctx.fillRect(x * T, y * T + T / 2 - 3, T, 6);
        ctx.strokeStyle = C.line; ctx.lineWidth = 1; ctx.strokeRect(x * T + 0.5, y * T + T / 2 - 3.5, T - 1, 7);
      } else if (c === 'G') {
        ctx.fillStyle = '#ebf1f2'; ctx.fillRect(x * T, y * T, T, T);
      }
    }
  }
  function drawItems(time) {
    for (var y = 0; y < ROWS; y++) for (var x = 0; x < COLS; x++) {
      var c = grid[y][x], cx = x * T + T / 2, cy = y * T + T / 2;
      if (c === '.') { ctx.fillStyle = C.bit; ctx.fillRect(cx - 3, cy - 3, 6, 6); }
      else if (c === 'o') {
        var r = 7 + Math.sin(time * 6) * 1.5;
        ctx.fillStyle = C.patch; ctx.strokeStyle = C.line; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = C.line; ctx.font = 'bold 9px Roboto, Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('P', cx, cy + 0.5);
      }
    }
  }
  function drawPlayer() {
    var p = px(player), cx = p.x * T + T / 2, cy = p.y * T + T / 2, s = T * 0.78, f = player.face;
    if (phase === 'dying') { var k = Math.max(0, phaseT / 1.6); s *= k; }
    ctx.save(); ctx.translate(cx, cy);
    // Antenne
    ctx.strokeStyle = C.player; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, -s / 2); ctx.lineTo(0, -s / 2 - 5); ctx.stroke();
    ctx.fillStyle = C.patch; ctx.beginPath(); ctx.arc(0, -s / 2 - 6, 2.6, 0, Math.PI * 2); ctx.fill(); ctx.lineWidth = 1; ctx.stroke();
    // Körper (abgerundetes Quadrat)
    var r = 5, h = s / 2; ctx.fillStyle = C.player; ctx.beginPath();
    ctx.moveTo(-h + r, -h); ctx.lineTo(h - r, -h); ctx.quadraticCurveTo(h, -h, h, -h + r); ctx.lineTo(h, h - r); ctx.quadraticCurveTo(h, h, h - r, h);
    ctx.lineTo(-h + r, h); ctx.quadraticCurveTo(-h, h, -h, h - r); ctx.lineTo(-h, -h + r); ctx.quadraticCurveTo(-h, -h, -h + r, -h); ctx.fill();
    // Display-Augen, blicken in Laufrichtung
    ctx.fillStyle = C.creme; var ex = f.x * 2.5, ey = f.y * 2.5;
    ctx.fillRect(-6 + ex, -4 + ey, 4, 5); ctx.fillRect(2 + ex, -4 + ey, 4, 5);
    // Kauender Mund (Bit-Scanner)
    var m = Math.abs(Math.sin(player.mouth)) * 3;
    ctx.fillRect(-4 + ex, 3 + ey, 8, 1.5 + m);
    ctx.restore();
  }
  function drawBug(b, time) {
    var p = px(b), cx = p.x * T + T / 2, cy = p.y * T + T / 2 + (b.state === 'house' ? Math.sin(b.bob) * 2 : 0);
    var col = BUGS[b.i].color;
    if (b.fright) col = frightT < 2 && Math.floor(time * 8) % 2 ? C.bg : C.fright;
    var d = b.dir.x || b.dir.y ? b.dir : { x: 0, y: 1 }, ang = Math.atan2(d.y, d.x) - Math.PI / 2;
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(ang);
    // Beine (3 Paare, wackeln beim Laufen)
    var w = Math.sin(time * 18 + b.i) * 2;
    ctx.strokeStyle = C.text; ctx.lineWidth = 1.5; ctx.beginPath();
    [-4, 0, 4].forEach(function (yy, k) { var o = (k % 2 ? w : -w); ctx.moveTo(-5, yy); ctx.lineTo(-10, yy + o); ctx.moveTo(5, yy); ctx.lineTo(10, yy - o); });
    // Fühler
    ctx.moveTo(-2, 8); ctx.lineTo(-5, 12); ctx.moveTo(2, 8); ctx.lineTo(5, 12); ctx.stroke();
    // Körper und Kopf
    ctx.fillStyle = col; ctx.strokeStyle = C.text; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.ellipse(0, -1.5, 6.5, 8, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, -9); ctx.lineTo(0, 6); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 7.5, 3.8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    // Augen
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(-1.8, 8.5, 1.5, 0, Math.PI * 2); ctx.arc(1.8, 8.5, 1.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = C.text; ctx.beginPath(); ctx.arc(-1.8, 9.2, 0.7, 0, Math.PI * 2); ctx.arc(1.8, 9.2, 0.7, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  function drawOverlay() {
    popups.forEach(function (q) {
      ctx.fillStyle = C.line; ctx.font = 'bold 13px Roboto, Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(q.txt, q.x * T + T / 2, q.y * T + T / 2 - (1 - q.t) * 14);
    });
    var text = msg;
    if (phase === 'title') text = 'Byte-Jagd – „Spiel starten“ klicken';
    if (!text) return;
    ctx.font = 'bold 15px Roboto, Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    var w = Math.min(COLS * T - 20, ctx.measureText(text).width + 32), x = COLS * T / 2, y = 11 * T + T / 2;
    ctx.fillStyle = 'rgba(20,81,137,.92)'; ctx.fillRect(x - w / 2, y - 18, w, 36);
    ctx.fillStyle = C.patch; ctx.fillRect(x - w / 2, y + 15, w, 3);
    ctx.fillStyle = C.creme; ctx.fillText(text, x, y);
  }
  function draw(time) {
    drawWalls(); drawItems(time);
    if (phase !== 'title') { bugs.forEach(function (b) { drawBug(b, time); }); drawPlayer(); }
    drawOverlay();
  }

  var last = 0;
  function loop(ts) {
    var t = ts / 1000, dt = Math.min(0.05, last ? t - last : 0); last = t;
    if (grid) { update(dt); draw(t); }
    requestAnimationFrame(loop);
  }

  /* ---------- Start ---------- */
  $('lmsState').textContent = lms ? '● mit Moodle verbunden' : '○ Offline-Modus (ohne Bewertung)';
  $('targetPts').textContent = TARGET.toLocaleString('de-DE');
  $('passPts').textContent = Math.ceil(TARGET * PASS / 100).toLocaleString('de-DE');
  loadMap(); resetActors(); score = 0; lives = LIVES; level = 1; phase = 'title'; msg = '';
  hud();
  requestAnimationFrame(loop);
  window.addEventListener('pagehide', function () { SCORM.finish(); });
  window.addEventListener('beforeunload', function () { SCORM.finish(); });
})();
