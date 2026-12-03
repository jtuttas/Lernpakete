/* Minimaler SCORM-1.2-Wrapper mit Offline-Fallback (localStorage) */
var SCORM = (function () {
  'use strict';
  var api = null, active = false, finished = false, start = Date.now();
  var LS_KEY = 'mmbbs_zahlensysteme_state';

  function findIn(win) {
    var tries = 0;
    while (win && !win.API && win.parent && win.parent !== win && tries < 12) {
      tries++; win = win.parent;
    }
    return (win && win.API) ? win.API : null;
  }
  function locate() {
    var a = null;
    try { a = findIn(window); } catch (e) {}
    try { if (!a && window.opener) a = findIn(window.opener); } catch (e) {}
    try { if (!a && window.top && window.top.opener) a = findIn(window.top.opener); } catch (e) {}
    return a;
  }
  function init() {
    api = locate();
    if (!api) return false;
    var r = api.LMSInitialize('');
    active = (r === true || r === 'true');
    if (active) {
      var st = get('cmi.core.lesson_status');
      if (st === '' || st === 'not attempted') { set('cmi.core.lesson_status', 'incomplete'); commit(); }
    }
    return active;
  }
  function get(k) { if (!active) return ''; try { var v = api.LMSGetValue(k); return v == null ? '' : String(v); } catch (e) { return ''; } }
  function set(k, v) { if (!active) return false; try { var r = api.LMSSetValue(k, String(v)); return r === true || r === 'true'; } catch (e) { return false; } }
  function commit() { if (!active) return; try { api.LMSCommit(''); } catch (e) {} }
  function pad(n, l) { n = String(n); while (n.length < l) n = '0' + n; return n; }
  function sessionTime() {
    var s = Math.floor((Date.now() - start) / 1000);
    return pad(Math.floor(s / 3600), 4) + ':' + pad(Math.floor(s / 60) % 60, 2) + ':' + pad(s % 60, 2);
  }
  function finish() {
    if (!active || finished) return;
    finished = true;
    set('cmi.core.session_time', sessionTime());
    set('cmi.core.exit', 'suspend');
    commit();
    try { api.LMSFinish(''); } catch (e) {}
  }
  function loadState() {
    var raw = active ? get('cmi.suspend_data') : (function () { try { return localStorage.getItem(LS_KEY) || ''; } catch (e) { return ''; } })();
    try { return raw ? JSON.parse(raw) : null; } catch (e) { return null; }
  }
  function saveState(obj) {
    var raw = JSON.stringify(obj);
    if (active) { set('cmi.suspend_data', raw); commit(); }
    else { try { localStorage.setItem(LS_KEY, raw); } catch (e) {} }
  }
  return { init: init, get: get, set: set, commit: commit, finish: finish,
           loadState: loadState, saveState: saveState, isActive: function () { return active; } };
})();
