/* MMBbS-SCORM-Bibliothek: gemeinsame SCORM-1.2-Anbindung für alle Pakete der SCORM-Bibliothek.
 *
 * - Sucht die SCORM-API (iframe, Pop-up), sonst Offline-Modus mit localStorage (Vorschau ohne Moodle).
 * - Meldet Punkte immer als Prozent 0–100 (passt zu art: scorm mit punkte: 100).
 * - Der beste Durchlauf zählt: score.raw und Status werden nie verschlechtert.
 * - Speichert einen kleinen Zwischenstand (cmi.suspend_data, max. 4096 Zeichen in SCORM 1.2).
 *
 * Nutzung im Paket:
 *   MMBBS.start({ paket: 'fidp-lf11c-ticketdaten', bestehen: 60 });
 *   MMBBS.ergebnis(prozent);      // aktuellen Durchlauf melden (0–100)
 *   MMBBS.speichern(objekt);      // Zwischenstand
 *   var stand = MMBBS.laden();    // Zwischenstand oder null
 * Verbindungsanzeige: Element mit id="mmbbs-verbindung" (optional).
 */
var MMBBS = (function () {
  'use strict';
  var api = null, aktiv = false, beendet = false, beginn = Date.now();
  var cfg = { paket: 'paket', bestehen: 60 };
  var bester = 0;

  function suche(w) {
    for (var i = 0; w && i < 12; i++) {
      try { if (w.API) return w.API; } catch (e) { return null; }
      if (!w.parent || w.parent === w) break;
      w = w.parent;
    }
    return null;
  }
  function finde() {
    var a = suche(window);
    try { if (!a && window.opener) a = suche(window.opener); } catch (e) {}
    try { if (!a && window.top && window.top.opener) a = suche(window.top.opener); } catch (e) {}
    return a;
  }
  function wahr(r) { return r === true || r === 'true'; }
  function lies(k) { if (!aktiv) return ''; try { var v = api.LMSGetValue(k); return v == null ? '' : String(v); } catch (e) { return ''; } }
  function schreib(k, v) { if (!aktiv) return false; try { return wahr(api.LMSSetValue(k, String(v))); } catch (e) { return false; } }
  function sichere() { if (aktiv) { try { api.LMSCommit(''); } catch (e) {} } }
  function lsKey() { return 'mmbbs_scorm_' + cfg.paket; }
  function zweistellig(n, l) { n = String(n); while (n.length < l) n = '0' + n; return n; }
  function sitzungszeit() {
    var s = Math.floor((Date.now() - beginn) / 1000);
    return zweistellig(Math.floor(s / 3600), 4) + ':' + zweistellig(Math.floor(s / 60) % 60, 2) + ':' + zweistellig(s % 60, 2);
  }
  function anzeigen() {
    var el = document.getElementById('mmbbs-verbindung');
    if (!el) return;
    el.textContent = aktiv ? '● mit Moodle verbunden' : '○ Vorschau ohne Moodle (Ergebnis wird nur im Browser gespeichert)';
    el.className = aktiv ? 'mmbbs-verbunden' : 'mmbbs-offline';
  }

  function start(optionen) {
    for (var k in optionen) { if (Object.prototype.hasOwnProperty.call(optionen, k)) cfg[k] = optionen[k]; }
    api = finde();
    if (api) {
      aktiv = wahr(api.LMSInitialize(''));
      if (aktiv) {
        var st = lies('cmi.core.lesson_status');
        if (st === '' || st === 'not attempted') { schreib('cmi.core.lesson_status', 'incomplete'); sichere(); }
        bester = parseFloat(lies('cmi.core.score.raw')) || 0;
      }
    }
    if (!aktiv) { var s = laden(); bester = s && s._bester ? s._bester : 0; }
    anzeigen();
    window.addEventListener('pagehide', beenden);
    window.addEventListener('beforeunload', beenden);
    return aktiv;
  }

  function ergebnis(prozent) {
    var p = Math.max(0, Math.min(100, Math.round(prozent)));
    if (p < bester) return bester;   // bester Durchlauf zählt
    bester = p;
    if (aktiv) {
      schreib('cmi.core.score.min', '0');
      schreib('cmi.core.score.max', '100');
      schreib('cmi.core.score.raw', String(p));
      schreib('cmi.core.lesson_status', p >= cfg.bestehen ? 'passed' : 'incomplete');
      sichere();
    }
    return bester;
  }

  function speichern(obj) {
    obj = obj || {};
    obj._bester = bester;
    var roh = JSON.stringify(obj);
    if (roh.length > 4000 && window.console) console.warn('MMBBS: Zwischenstand zu groß für SCORM 1.2 (' + roh.length + ' Zeichen)');
    if (aktiv) { schreib('cmi.suspend_data', roh); sichere(); }
    else { try { localStorage.setItem(lsKey(), roh); } catch (e) {} }
  }

  function laden() {
    var roh = aktiv ? lies('cmi.suspend_data') : (function () { try { return localStorage.getItem(lsKey()) || ''; } catch (e) { return ''; } })();
    try { return roh ? JSON.parse(roh) : null; } catch (e) { return null; }
  }

  function beenden() {
    if (!aktiv || beendet) return;
    beendet = true;
    schreib('cmi.core.session_time', sitzungszeit());
    schreib('cmi.core.exit', 'suspend');
    sichere();
    try { api.LMSFinish(''); } catch (e) {}
  }

  return {
    start: start, ergebnis: ergebnis, speichern: speichern, laden: laden, beenden: beenden,
    istVerbunden: function () { return aktiv; }, bester: function () { return bester; },
    bestehen: function () { return cfg.bestehen; }
  };
})();
