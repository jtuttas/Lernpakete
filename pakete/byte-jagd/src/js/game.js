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
  var HUD_TOP = 46, HUD_BOT = 40;                       // Arcade-Leisten im Spielfeld
  var SIDE = 132;                                       // Breite der Seitenspalten im Querformat
  var MAZE = COLS * T;                                  // Labyrinth 504 × 504
  var layout = 'stack', OX = 0, OY = HUD_TOP;             // stack: Leisten oben/unten · side: Spalten links/rechts
  var VIEW_W = MAZE, VIEW_H = MAZE + HUD_TOP + HUD_BOT;
  var stage = document.getElementById('stage');
  function fit() {
    var w = stage.clientWidth, h = stage.clientHeight;
    if (!w || !h) return;
    // Anordnung wählen, bei der das Labyrinth am größten wird
    var kStack = Math.min(w / MAZE, h / (MAZE + HUD_TOP + HUD_BOT)), kSide = Math.min(w / (MAZE + 2 * SIDE), h / MAZE);
    if (kSide > kStack) { layout = 'side'; VIEW_W = MAZE + 2 * SIDE; VIEW_H = MAZE; OX = SIDE; OY = 0; }
    else { layout = 'stack'; VIEW_W = MAZE; VIEW_H = MAZE + HUD_TOP + HUD_BOT; OX = 0; OY = HUD_TOP; }
    var k = Math.max(0.4, Math.min(w / VIEW_W, h / VIEW_H));
    var cw = Math.floor(VIEW_W * k), ch = Math.floor(VIEW_H * k);
    cv.style.width = cw + 'px'; cv.style.height = ch + 'px';
    cv.width = Math.round(cw * DPR); cv.height = Math.round(ch * DPR);
    var s2 = cv.width / VIEW_W; ctx.setTransform(s2, 0, 0, s2, 0, 0);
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
  cv.addEventListener('click', function () {
    cv.focus();
    if (phase === 'title' || phase === 'over') newGame();
    else if (phase === 'ready') begin();
    else if (phase === 'play' || phase === 'pause') togglePause();
  });
  document.addEventListener('visibilitychange', function () { if (document.hidden && phase === 'play') togglePause(); });

  /* ---------- Spielablauf ---------- */
  function newGame() {
    score = 0; lives = LIVES; level = 1;
    loadMap(); resetActors();
    phase = 'ready'; msg = 'Bereit? Pfeiltaste drücken'; msgT = 0;
    hud();
  }
  function begin() { phase = 'play'; msg = ''; }
  function togglePause() {
    if (phase === 'play') { phase = 'pause'; msg = 'PAUSE – P oder Klick'; }
    else if (phase === 'pause') { phase = 'play'; msg = ''; }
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
    phase = 'over'; msg = '';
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
    result = { score: score, p: p, bp: bp, improved: improved };
    say((p >= PASS ? 'Bestanden. ' : 'Spiel vorbei. ') + score + ' Punkte, ' + p + ' Prozent. ' +
      (lms ? (improved ? 'Neues Bestergebnis an Moodle übermittelt.' : 'In Moodle bleibt dein Bestergebnis gespeichert.') : 'Offline-Modus, nichts an Moodle übermittelt.'));
    hud();
  }

  /* ---------- Anzeige ---------- */
  var result = null, lastSay = '';
  function say(t) { var el = $('sr'); if (el && t !== lastSay) { el.textContent = t; lastSay = t; } }
  function hud() { /* Anzeige erfolgt im Spielfeld (drawHud); hier nur Ansage für Screenreader */
    if (phase === 'play' || phase === 'ready') say('Level ' + level + ', ' + lives + ' Leben');
  }
  function fmt(n) { return (n || 0).toLocaleString('de-DE'); }
  function txt(t, x, y, size, color, align, weight) {
    ctx.font = (weight || 'bold') + ' ' + size + 'px Roboto, Arial, sans-serif'; ctx.fillStyle = color;
    ctx.textAlign = align || 'left'; ctx.textBaseline = 'middle'; ctx.fillText(t, x, y);
  }
  function miniBot(x, y, s) {
    ctx.fillStyle = C.creme; ctx.fillRect(x - s / 2, y - s / 2, s, s);
    ctx.fillStyle = C.player; ctx.fillRect(x - s / 4 - 1, y - s / 6, 3, 3); ctx.fillRect(x + s / 4 - 2, y - s / 6, 3, 3);
  }
  function drawHud(time) {
    if (layout === 'side') return drawHudSide(time);
    var W = VIEW_W, H = VIEW_H, yb = HUD_TOP + ROWS * T;
    // obere Leiste: Punkte · Bestwert · Level
    ctx.fillStyle = C.player; ctx.fillRect(0, 0, W, HUD_TOP);
    ctx.fillStyle = C.patch; ctx.fillRect(0, HUD_TOP - 3, W, 3);
    txt('PUNKTE', 12, 13, 10, C.wall); txt(fmt(score), 12, 30, 20, C.creme);
    txt('BESTWERT', W / 2, 13, 10, C.wall, 'center'); txt(fmt(best), W / 2, 30, 17, C.creme, 'center');
    txt('LEVEL', W - 12, 13, 10, C.wall, 'right'); txt(String(level || 1), W - 12, 30, 20, C.creme, 'right');
    // untere Leiste: Leben · Moodle-Fortschritt · Bits
    ctx.fillStyle = C.player; ctx.fillRect(0, yb, W, HUD_BOT);
    for (var i = 0; i < Math.max(0, lives); i++) miniBot(18 + i * 22, yb + HUD_BOT / 2, 14);
    var bx = 100, bw = 290, by = yb + 23, pc = pct(score || 0);
    txt('MOODLE ' + pc + ' %' + (pc >= PASS ? ' · BESTANDEN' : ' · BESTANDEN AB ' + PASS + ' %'), bx, yb + 11, 10, C.wall);
    ctx.fillStyle = 'rgba(251,248,244,.25)'; ctx.fillRect(bx, by, bw, 8);
    ctx.fillStyle = pc >= PASS ? '#dcefe0' : C.creme; ctx.fillRect(bx, by, bw * pc / 100, 8);
    ctx.fillStyle = C.patch; ctx.fillRect(bx + bw * PASS / 100 - 1, by - 3, 3, 14);
    txt('BITS', W - 12, yb + 11, 10, C.wall, 'right'); txt(String(bitsLeft), W - 12, yb + 27, 15, C.creme, 'right');
  }
  function drawHudSide(time) {
    var H = VIEW_H, L = 0, R = SIDE + MAZE, cx = SIDE / 2, pc = pct(score || 0);
    ctx.fillStyle = C.player; ctx.fillRect(L, 0, SIDE, H); ctx.fillRect(R, 0, SIDE, H);
    ctx.fillStyle = C.patch; ctx.fillRect(SIDE - 3, 0, 3, H); ctx.fillRect(R, 0, 3, H);
    // links: Punkte · Bestwert · Level
    txt('PUNKTE', cx, 40, 11, C.wall, 'center'); txt(fmt(score), cx, 66, 24, C.creme, 'center');
    txt('BESTWERT', cx, 130, 11, C.wall, 'center'); txt(fmt(best), cx, 154, 19, C.creme, 'center');
    txt('LEVEL', cx, 218, 11, C.wall, 'center'); txt(String(level || 1), cx, 246, 26, C.creme, 'center');
    txt('P = Pause', cx, H - 28, 10, C.wall, 'center', 'normal');
    // rechts: Leben · Moodle-Fortschritt (senkrecht) · Bits
    var rx = R + SIDE / 2;
    txt('LEBEN', rx, 40, 11, C.wall, 'center');
    for (var i = 0; i < Math.max(0, lives); i++) miniBot(rx - 24 + i * 24, 66, 16);
    txt('MOODLE', rx, 112, 11, C.wall, 'center'); txt(pc + ' %', rx, 134, 19, C.creme, 'center');
    var bw = 18, bh = 230, bx = rx - bw / 2, by = 154;
    ctx.fillStyle = 'rgba(251,248,244,.25)'; ctx.fillRect(bx, by, bw, bh);
    ctx.fillStyle = pc >= PASS ? '#dcefe0' : C.creme; ctx.fillRect(bx, by + bh * (1 - pc / 100), bw, bh * pc / 100);
    var my = by + bh * (1 - PASS / 100);
    ctx.fillStyle = C.patch; ctx.fillRect(bx - 6, my - 1, bw + 12, 3);
    txt(PASS + ' %', bx + bw + 8, my, 10, C.patch, 'left');
    txt(pc >= PASS ? 'BESTANDEN' : 'ZIEL ' + PASS + ' %', rx, by + bh + 16, 10, C.wall, 'center');
    txt('BITS', rx, H - 50, 11, C.wall, 'center'); txt(String(bitsLeft), rx, H - 28, 19, C.creme, 'center');
  }
  function panel(h) {   // halbtransparente Tafel über dem Labyrinth
    var w = 420, x = (MAZE - w) / 2, y = (ROWS * T - h) / 2;
    ctx.fillStyle = 'rgba(20,81,137,.94)'; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = C.patch; ctx.fillRect(x, y + h - 4, w, 4);
    return { x: x, y: y, w: w, cx: MAZE / 2 };
  }
  function drawTitle(time) {
    var b = panel(330), y = b.y + 34;
    txt('BYTE-JAGD', b.cx, y, 30, C.creme, 'center'); y += 34;
    txt('Sammle alle Bits – weiche den Bugs aus!', b.cx, y, 13, C.wall, 'center', 'normal'); y += 34;
    var rows = [['bit', 'Bit', '10'], ['patch', 'Patch (Bugs werden fangbar)', '50'], ['bug', 'Bug fangen', '200 · 400 · 800 · 1.600'], ['lvl', 'Level geschafft', '500']];
    rows.forEach(function (r) {
      var ix = b.x + 46;
      if (r[0] === 'bit') { ctx.fillStyle = C.wall; ctx.fillRect(ix - 3, y - 3, 6, 6); }
      if (r[0] === 'patch') { ctx.fillStyle = C.patch; ctx.beginPath(); ctx.arc(ix, y, 7, 0, Math.PI * 2); ctx.fill(); }
      if (r[0] === 'bug') { ctx.fillStyle = BUGS[0].color; ctx.beginPath(); ctx.ellipse(ix, y, 6, 8, 0, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = C.creme; ctx.lineWidth = 1; ctx.stroke(); }
      if (r[0] === 'lvl') { txt('★', ix, y, 14, C.patch, 'center'); }
      txt(r[1], ix + 20, y, 13, C.creme, 'left', 'normal'); txt(r[2], b.x + b.w - 24, y, 13, C.creme, 'right'); y += 28;
    });
    y += 6;
    txt('Moodle: ' + fmt(TARGET) + ' Punkte = 100 % · bestanden ab ' + fmt(Math.ceil(TARGET * PASS / 100)), b.cx, y, 12, C.wall, 'center', 'normal'); y += 34;
    if (Math.floor(time * 2) % 2 === 0) txt('LEERTASTE ODER KLICK ZUM STARTEN', b.cx, y, 14, C.patch, 'center');
    y += 24; txt('Pfeiltasten / W A S D · P = Pause', b.cx, y, 11, C.wall, 'center', 'normal');
  }
  function drawGameOver(time) {
    var r = result || { score: 0, p: 0, bp: 0 }, pass = r.p >= PASS, b = panel(250), y = b.y + 34;
    txt('SPIEL VORBEI', b.cx, y, 26, C.creme, 'center'); y += 40;
    txt(fmt(r.score) + ' PUNKTE', b.cx, y, 22, C.patch, 'center'); y += 30;
    txt(r.p + ' % der Moodle-Bewertung – ' + (pass ? 'bestanden' : 'noch nicht bestanden'), b.cx, y, 13, C.creme, 'center', 'normal'); y += 24;
    var line = lms ? (r.improved ? 'Neues Bestergebnis an Moodle übermittelt (' + r.bp + ' %)' : 'In Moodle zählt dein Bestwert: ' + fmt(best) + ' Punkte (' + r.bp + ' %)')
                   : 'Offline-Modus – nichts an Moodle übermittelt';
    txt(line, b.cx, y, 12, C.wall, 'center', 'normal'); y += 22;
    if (!pass) { txt('Bestanden ab ' + fmt(Math.ceil(TARGET * PASS / 100)) + ' Punkten', b.cx, y, 12, C.wall, 'center', 'normal'); }
    y += 34;
    if (Math.floor(time * 2) % 2 === 0) txt('LEERTASTE ODER KLICK: NEUES SPIEL', b.cx, y, 14, C.patch, 'center');
  }
  function drawWalls() {
    ctx.fillStyle = C.bg; ctx.fillRect(0, 0, COLS * T, ROWS * T);
    for (var y = 0; y < ROWS; y++) for (var x = 0; x < COLS; x++) {
      var c = MAP[y][x];
      if (c === '#') {
        ctx.fillStyle = C.wall; ctx.fillRect(x * T - 0.4, y * T - 0.4, T + 0.8, T + 0.8);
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
  function drawOverlay(time) {
    popups.forEach(function (q) { txt(q.txt, q.x * T + T / 2, q.y * T + T / 2 - (1 - q.t) * 14, 13, C.line, 'center'); });
    if (phase === 'title') { drawTitle(time); return; }
    if (phase === 'over') { drawGameOver(time); return; }
    if (!msg) return;
    ctx.font = 'bold 15px Roboto, Arial'; var w = Math.min(COLS * T - 20, ctx.measureText(msg).width + 32), x = COLS * T / 2, y = 11 * T + T / 2;
    ctx.fillStyle = 'rgba(20,81,137,.94)'; ctx.fillRect(x - w / 2, y - 18, w, 36);
    ctx.fillStyle = C.patch; ctx.fillRect(x - w / 2, y + 15, w, 3);
    txt(msg, x, y, 15, C.creme, 'center');
  }
  function draw(time) {
    ctx.save(); ctx.translate(OX, OY);
    drawWalls(); drawItems(time);
    if (phase !== 'title') { bugs.forEach(function (b) { drawBug(b, time); }); drawPlayer(); }
    drawOverlay(time);
    ctx.restore();
    drawHud(time);
  }

  var last = 0;
  function loop(ts) {
    var t = ts / 1000, dt = Math.min(0.05, last ? t - last : 0); last = t;
    if (grid) { update(dt); draw(t); }
    requestAnimationFrame(loop);
  }

  /* ---------- Start ---------- */
  $('lmsState').textContent = lms ? '● mit Moodle verbunden' : '○ Offline-Modus (ohne Bewertung)';
  loadMap(); resetActors(); score = 0; lives = LIVES; level = 1; phase = 'title'; msg = '';
  hud();
  requestAnimationFrame(loop);
  window.addEventListener('pagehide', function () { SCORM.finish(); });
  window.addEventListener('beforeunload', function () { SCORM.finish(); });
})();
