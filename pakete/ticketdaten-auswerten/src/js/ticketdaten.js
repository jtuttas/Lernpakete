/* Ticketdaten auswerten (FIDP LF11c, K03): sieben Schritte nach vorgegebenem Verfahren, Daten je Durchlauf neu (Startwert). */
(function () {
  'use strict';
  var TAGE = ['Mo', 'Di', 'Mi', 'Do', 'Fr'];
  var PUNKTE = [20, 14, 16, 10, 20, 10, 10];   // nur gerade Werte: der zweite Versuch gibt immer ganze Punkte
  var NAMEN = ['V1 Datenqualität', 'V2 Durchlaufzeit', 'V3 Median', 'V4 Anteil', 'V5 Engpass', 'V6 Darstellung', 'V7 Empfehlung'];
  var WARTE = ['W1 Warten auf Einordnung durch First-Level', 'W2 Warten auf Übernahme durch Second-Level',
    'W3 Warten auf Rückmeldung der meldenden Person (Funktionsprüfung)'];
  var GRUND = { offen: 'noch offen', unplausibel: 'Abschluss vor Eingang', doppelt: 'doppelt erfasst, zweites Vorkommen' };

  // ---------- Zufall mit Startwert (gleicher Startwert = gleiche Daten, auch nach dem Neuladen) ----------
  function prng(s) {
    return function () {
      s = (s + 0x6D2B79F5) | 0;
      var t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function erzeuge(seed) {
    var r = prng(seed);
    var z = function (a, b) { return a + Math.floor(r() * (b - a + 1)); };
    var n = z(8, 12), gueltig, k2;
    do {
      gueltig = []; k2 = 0;
      while (gueltig.length < n) {
        var zweit = r() < 0.35;
        var ein = z(0, 3) * 1440 + z(30, 63) * 15;                       // Mo–Do, 07:30–15:45
        var dauer = zweit ? z(16, 200) * 15 : (r() < 0.75 ? z(2, 32) * 15 : z(33, 110) * 15);
        var aus = ein + dauer;
        if (aus > 4 * 1440 + 18 * 60) continue;                           // spätestens Fr 18:00
        if (aus % 1440 < 7 * 60 || aus % 1440 > 19 * 60) continue;        // Abschluss in der Arbeitszeit
        if (gueltig.some(function (t) { return t.aus - t.ein === dauer; })) continue; // eindeutige Dauern
        gueltig.push({ ein: ein, aus: aus, stufe: zweit ? 2 : 1, typ: 'ok' });
        if (zweit) k2++;
      }
    } while (k2 < 2 || k2 > Math.ceil(n * 0.6));

    // Fehlerdatensätze: 2–4, mindestens zwei verschiedene Arten, jede Art höchstens zweimal
    var arten, nf = z(2, 4);
    do {
      arten = [];
      for (var i = 0; i < nf; i++) arten.push(['offen', 'unplausibel', 'doppelt'][z(0, 2)]);
      var anz = { offen: 0, unplausibel: 0, doppelt: 0 };
      arten.forEach(function (a) { anz[a]++; });
    } while ((anz.offen > 0) + (anz.unplausibel > 0) + (anz.doppelt > 0) < 2 || anz.offen > 2 || anz.unplausibel > 2 || anz.doppelt > 2);
    var alle = gueltig.slice();
    arten.forEach(function (a) {
      if (a === 'offen') alle.push({ ein: z(3, 4) * 1440 + z(44, 64) * 15, aus: null, stufe: r() < 0.5 ? 2 : 1, typ: 'offen' });
      if (a === 'unplausibel') {
        var e = 1440 * z(1, 3) + z(36, 60) * 15;
        alle.push({ ein: e, aus: e - 1440 + z(-8, 8) * 15, stufe: r() < 0.3 ? 2 : 1, typ: 'unplausibel' });
      }
    });
    alle.sort(function (a, b) { return a.ein - b.ein; });
    var basis = 1000 + z(10, 80) * 10;
    alle.forEach(function (t, j) { t.id = 'T-' + (basis + j); });
    var vorrat = gueltig.slice();
    arten.filter(function (a) { return a === 'doppelt'; }).forEach(function () {
      var orig = vorrat.splice(z(0, vorrat.length - 1), 1)[0];
      var p = alle.indexOf(orig);
      alle.splice(Math.min(p + 1 + z(1, Math.max(1, alle.length - p - 1)), alle.length), 0,
        { id: orig.id, ein: orig.ein, aus: orig.aus, stufe: orig.stufe, typ: 'doppelt' });
    });

    var dl = gueltig.map(function (t) { return (t.aus - t.ein) / 60; }).sort(function (a, b) { return a - b; });
    var median = n % 2 ? dl[(n - 1) / 2] : (dl[n / 2 - 1] + dl[n / 2]) / 2;
    var kandidaten = gueltig.filter(function (t) { return Math.floor(t.ein / 1440) !== Math.floor(t.aus / 1440); });
    var s2pool = kandidaten.length ? kandidaten : gueltig;
    var s2 = s2pool[z(0, s2pool.length - 1)];

    // Wartestellen: Fallzahl W1 = alle gültigen, W2 = Second-Level-Fälle, W3 = Funktionsprüfungen inkl. Wiederholungen.
    // Engpass zufällig; bei W1/W2 hat eine andere Stelle die größte Summe (Falle "Summe statt Mittel"),
    // bei W3 (meiste Fälle) ist das rechnerisch nicht möglich. Wartezeiten = 30–60 % der gesamten Durchlaufzeit.
    var gesamt = dl.reduce(function (a, b) { return a + b; }, 0);
    var faelle = [n, k2, n + z(1, 4)], summen, mittel, engpass, sumMax, ziel = z(0, 2), runden = 0;
    do {
      runden++;
      if (runden === 3000) ziel = 1;
      if (runden > 20000) break;                                           // Notbremse, im Test nie erreicht
      var m = [0, 1, 2].map(function (k) { return k === ziel ? 1 : 0.3 + r() * 0.68; });
      var roh = m.reduce(function (a, x, k) { return a + x * faelle[k]; }, 0);
      var f = gesamt * (0.3 + r() * 0.3) / roh;
      summen = m.map(function (x, k) { return Math.round(x * f * faelle[k] * 4) / 4; });
      mittel = summen.map(function (s, k) { return s / faelle[k]; });
      engpass = mittel.indexOf(Math.max.apply(null, mittel));
      sumMax = summen.indexOf(Math.max.apply(null, summen));
      var ms = mittel.slice().sort(function (a, b) { return b - a; });
      var ss = summen.slice().sort(function (a, b) { return b - a; });
    } while (engpass !== ziel || ms[0] - ms[1] < 0.5 || (ziel !== 2 && engpass === sumMax) || (engpass !== sumMax && ss[0] - ss[1] < 2));

    return { zeilen: alle, n: n, dl: dl, median: median, k2: k2, anteil: k2 / n * 100, s2: s2,
      faelle: faelle, summen: summen, mittel: mittel, engpass: engpass, sumMax: sumMax, v6: z(0, 2) };
  }

  // ---------- Hilfen ----------
  function zeit(abs) { var m = abs % 1440; return TAGE[Math.floor(abs / 1440)] + ' ' + zw(Math.floor(m / 60)) + ':' + zw(m % 60); }
  function zw(x) { return (x < 10 ? '0' : '') + x; }
  function de(x, st) { return x.toLocaleString('de-DE', { maximumFractionDigits: st === undefined ? 3 : st }); }
  function gerundet(x, st) { var f = Math.pow(10, st), g = Math.round(x * f) / f; return Math.abs(g - x) > 1e-9 ? de(x) + ' ≈ ' + de(g, st) : de(x); }
  function zahl(s) { var v = parseFloat(String(s).replace(/\s|h|%|Std\.?/gi, '').replace(',', '.')); return isNaN(v) ? null : v; }
  function el(id) { return document.getElementById(id); }
  function mischen(arr, r) { for (var i = arr.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)); var t = arr[i]; arr[i] = arr[j]; arr[j] = t; } return arr; }

  // ---------- Zustand ----------
  var st, D;
  function neu(seed) {
    st = { seed: seed || (Math.floor(Math.random() * 2147483646) + 1), schritt: 0, pkt: [0, 0, 0, 0, 0, 0, 0], vers: [0, 0, 0, 0, 0, 0, 0], erledigt: [] };
    D = erzeuge(st.seed);
  }
  function sichern() { MMBBS.speichern({ s: st.seed, n: st.schritt, p: st.pkt, v: st.vers, e: st.erledigt }); }
  function summe() { return st.pkt.reduce(function (a, b) { return a + b; }, 0); }
  function erledigt(i) { return st.erledigt.indexOf(i) >= 0; }

  // ---------- Darstellung: Fortschritt und Tabelle ----------
  function fortschritt() {
    var p = summe();
    el('punkte-text').textContent = p + ' von 100 Punkten';
    el('balken').setAttribute('aria-valuenow', p);
    el('balken').firstElementChild.style.width = p + '%';
    var b = MMBBS.bester();
    el('bester-text').textContent = b ? 'Bester Durchlauf: ' + b + ' %' + (b >= 60 ? ' – bestanden' : '') : '';
    el('schrittliste').innerHTML = NAMEN.map(function (name, i) {
      var k = erledigt(i) ? (st.pkt[i] === PUNKTE[i] ? 'voll' : (st.pkt[i] > 0 ? 'teil' : 'null')) : (i === st.schritt ? 'aktiv' : '');
      return '<li class="' + k + '">' + name + '</li>';
    }).join('');
  }

  function tabelle() {
    var auswahl = st.schritt === 0 && !erledigt(0);
    var nachV1 = erledigt(0), nachV2 = erledigt(1);
    var h = '<thead><tr><th>Ticket</th><th>Eingang</th><th>Abschluss</th><th>Bearbeitet von</th>'
      + (auswahl ? '<th>ausschließen?</th>' : '') + (nachV2 ? '<th class="zahl">Durchlaufzeit (h)</th>' : '') + '</tr></thead><tbody>';
    D.zeilen.forEach(function (t, i) {
      var aus = nachV1 && t.typ !== 'ok';
      h += '<tr' + (aus ? ' class="aus"' : '') + '><td>' + t.id + '</td><td>' + zeit(t.ein) + '</td><td>' + (t.aus === null ? '' : zeit(t.aus))
        + '</td><td>' + (t.stufe === 2 ? 'Second-Level' : 'First-Level') + '</td>'
        + (auswahl ? '<td class="wahl"><input type="checkbox" id="aus' + i + '" aria-label="' + t.id + ' (Zeile ' + (i + 1) + ') ausschließen"></td>' : '')
        + (nachV2 ? '<td class="zahl">' + (t.typ === 'ok' ? de((t.aus - t.ein) / 60) : '') + '</td>' : '') + '</tr>';
    });
    el('tickettabelle').innerHTML = h + '</tbody>';
    el('woche').textContent = '(fiktive Woche, ' + D.zeilen.length + ' Datensätze)';
  }

  // ---------- Skizzen und Diagramme (Skizzen nur mit Angaben der Aufgabe, Gesuchtes mit ?) ----------
  function skizzeZeitachse(t) {
    return '<figure class="mm-skizze"><svg viewBox="0 0 560 110" style="max-width:600px" role="img" aria-label="Zeitachse von Eingang bis Abschluss, Durchlaufzeit gesucht">'
      + '<line x1="40" y1="60" x2="520" y2="60" stroke="#1e3c72" stroke-width="3"/><polygon points="520,54 534,60 520,66" fill="#1e3c72"/>'
      + '<circle cx="90" cy="60" r="7" fill="#667eea"/><circle cx="470" cy="60" r="7" fill="#2e7d32"/>'
      + '<text x="90" y="40" text-anchor="middle" font-size="14" fill="#1f2933">Eingang ' + zeit(t.ein) + '</text>'
      + '<text x="470" y="40" text-anchor="middle" font-size="14" fill="#1f2933">Abschluss ' + zeit(t.aus) + '</text>'
      + '<line x1="90" y1="85" x2="470" y2="85" stroke="#ff9800" stroke-width="2" marker-start="url(#pf)" marker-end="url(#pf)"/>'
      + '<defs><marker id="pf" markerWidth="8" markerHeight="8" refX="4" refY="4" orient="auto-start-reverse"><path d="M0,0 L8,4 L0,8 z" fill="#ff9800"/></marker></defs>'
      + '<text x="280" y="104" text-anchor="middle" font-size="14" font-weight="bold" fill="#1f2933">Durchlaufzeit = ? h</text>'
      + '<text x="545" y="78" font-size="12" fill="#52606d">t</text></svg>'
      + '<figcaption>Skizze, nicht maßstäblich: Ticket ' + t.id + ' auf der Zeitachse.</figcaption></figure>';
  }

  function skizzeProzess() {
    var box = function (x, y, w, txt) {
      return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="38" rx="6" fill="#fff" stroke="#1e3c72" stroke-width="1.6"/>'
        + txt.split('|').map(function (s, i, a) { return '<text x="' + (x + w / 2) + '" y="' + (y + 24 - (a.length - 1) * 7 + i * 14) + '" text-anchor="middle" font-size="12" fill="#1f2933">' + s + '</text>'; }).join('');
    };
    var warte = function (x, y, k) { return '<circle cx="' + x + '" cy="' + y + '" r="15" fill="#fff3e0" stroke="#ff9800" stroke-width="2"/><text x="' + x + '" y="' + (y + 4) + '" text-anchor="middle" font-size="12" font-weight="bold" fill="#8a5300">W' + k + '</text>'; };
    var pfeil = function (x1, y1, x2, y2) { return '<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" stroke="#52606d" stroke-width="1.5" marker-end="url(#pp)"/>'; };
    return '<figure class="mm-skizze"><svg viewBox="0 0 760 190" role="img" aria-label="Vereinfachter Supportprozess mit den Wartestellen W1, W2 und W3">'
      + '<defs><marker id="pp" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="#52606d"/></marker></defs>'
      + box(5, 20, 110, 'Meldung|vollständig') + pfeil(115, 39, 140, 39) + warte(157, 39, 1) + pfeil(172, 39, 195, 39)
      + box(197, 20, 110, 'Einordnung|(First-Level)') + pfeil(307, 39, 335, 39)
      + box(337, 20, 120, 'Bearbeitung|First-Level')
      + pfeil(252, 58, 252, 120) + warte(252, 137, 2) + pfeil(267, 137, 335, 137)
      + box(337, 118, 120, 'Bearbeitung|Second-Level')
      + pfeil(457, 39, 490, 70) + pfeil(457, 137, 490, 108)
      + box(492, 70, 100, 'Lösung|dokumentiert') + pfeil(592, 89, 612, 89) + warte(629, 89, 3) + pfeil(644, 89, 660, 89)
      + box(662, 70, 92, 'Funktions-|prüfung')
      + '<text x="708" y="132" text-anchor="middle" font-size="11" fill="#52606d">danach: Ticket</text><text x="708" y="146" text-anchor="middle" font-size="11" fill="#52606d">schließen oder</text><text x="708" y="160" text-anchor="middle" font-size="11" fill="#52606d">erneut bearbeiten</text>'
      + '</svg><figcaption>Skizze des vereinfachten Supportprozesses; die Wartestellen W1–W3 sind orange markiert. '
      + 'Nachforderung fehlender Angaben ist hier weggelassen, weil die Tabelle dazu keine Wartezeiten enthält.</figcaption></figure>';
  }

  function figur(svg, breite, label, unterschrift) {
    return '<figure class="mm-skizze"><svg viewBox="0 0 520 190" style="max-width:' + breite + 'px" role="img" aria-label="' + label + '">' + svg
      + '</svg><figcaption>' + unterschrift + '</figcaption></figure>';
  }
  function saeulen(werte, beschriftung, achse, format) {
    var max = Math.max.apply(null, werte), b = 400 / werte.length, h = '<line x1="45" y1="140" x2="505" y2="140" stroke="#1f2933"/>';
    werte.forEach(function (w, i) {
      var hoehe = max ? w / max * 110 : 0, x = 55 + i * b;
      h += '<rect x="' + x + '" y="' + (140 - hoehe) + '" width="' + (b * 0.8) + '" height="' + hoehe + '" fill="#667eea"/>'
        + '<text x="' + (x + b * 0.4) + '" y="' + (134 - hoehe) + '" text-anchor="middle" font-size="12">' + format(w) + '</text>'
        + '<text x="' + (x + b * 0.4) + '" y="158" text-anchor="middle" font-size="11" fill="#52606d">' + beschriftung[i] + '</text>';
    });
    return h + '<text x="275" y="180" text-anchor="middle" font-size="12" fill="#1f2933">' + achse + '</text>';
  }
  function histogramm() {
    var n = [0, 0, 0, 0, 0, 0];
    D.dl.forEach(function (v) { n[Math.min(5, Math.floor(v / 8))]++; });
    return figur(saeulen(n, ['0–<8', '8–<16', '16–<24', '24–<32', '32–<40', '≥ 40'], 'Durchlaufzeit in Stunden (Anzahl Tickets je Klasse)', String),
      560, 'Histogramm der Durchlaufzeiten', 'Histogramm der gültigen Tickets dieses Durchlaufs.');
  }
  function kreis() {
    var a = D.k2 / D.n, w = a * 2 * Math.PI, x = 150 + 70 * Math.sin(w), y = 95 - 70 * Math.cos(w);
    var svg = '<circle cx="150" cy="95" r="70" fill="#c3cdf7"/>'
      + '<path d="M150,95 L150,25 A70,70 0 ' + (a > 0.5 ? 1 : 0) + ',1 ' + x.toFixed(1) + ',' + y.toFixed(1) + ' Z" fill="#764ba2"/>'
      + '<rect x="270" y="60" width="16" height="16" fill="#c3cdf7"/><text x="294" y="73" font-size="13">First-Level: ' + (D.n - D.k2) + ' Tickets</text>'
      + '<rect x="270" y="95" width="16" height="16" fill="#764ba2"/><text x="294" y="108" font-size="13">Second-Level: ' + D.k2 + ' Tickets</text>';
    return figur(svg, 520, 'Kreisdiagramm First-Level und Second-Level', 'Kreisdiagramm der gültigen Tickets dieses Durchlaufs.');
  }
  function saeulenWarte() {
    return figur(saeulen(D.mittel, ['W1', 'W2', 'W3'], 'Mittlere Wartezeit je Fall in Stunden', function (v) { return de(v, 2); }),
      520, 'Säulendiagramm der mittleren Wartezeit je Wartestelle', 'Säulendiagramm der mittleren Wartezeit je Fall in diesem Durchlauf.');
  }

  // Diagrammfrage V6: drei Varianten, Auswahl per Startwert
  var V6 = [
    { frage: '„Wie verteilen sich die Durchlaufzeiten unserer Tickets – sind die meisten schnell erledigt, und wie viele dauern sehr lange?“',
      richtig: 0, tipp: 'Gefragt ist nach der Verteilung einer Größe (Durchlaufzeit): Wie viele Tickets fallen in welchen Zeitbereich?',
      loesung: 'Das <b>Histogramm</b> zeigt, wie viele Tickets in welche Klasse der Durchlaufzeit fallen, also die Verteilung.', bild: histogramm },
    { frage: '„Welchen Anteil der gültigen Tickets haben First-Level und Second-Level jeweils bearbeitet? Beide zusammen ergeben alle Tickets.“',
      richtig: 1, tipp: 'Gefragt sind Teile eines Ganzen, die zusammen 100 % ergeben.',
      loesung: 'Das <b>Kreisdiagramm</b> zeigt Anteile eines Ganzen (zusammen 100 %).', bild: kreis },
    { frage: '„An welcher der drei Wartestellen wartet ein Fall im Mittel am längsten? Ich will die Stellen direkt vergleichen.“',
      richtig: 3, tipp: 'Gefragt ist ein Vergleich weniger Kategorien anhand eines Werts je Kategorie.',
      loesung: 'Das <b>Säulendiagramm der mittleren Wartezeit je Wartestelle</b> vergleicht die drei Kategorien direkt.', bild: saeulenWarte }
  ];
  var V6_OPTIONEN = [[0, 'Histogramm: Anzahl Tickets je Klasse der Durchlaufzeit (0 bis unter 8 h, 8 bis unter 16 h, …)'],
    [1, 'Kreisdiagramm: Anteil First-Level und Second-Level an allen gültigen Tickets'],
    [2, 'Liniendiagramm: Durchlaufzeit in der Reihenfolge der Ticketnummern'],
    [3, 'Säulendiagramm: mittlere Wartezeit je Fall für W1, W2 und W3']];

  // ---------- Schritte ----------
  var SCHRITTE = [
    { // V1
      text: function () {
        return '<p>Wende <b>V1</b> an: Markiere in der Tabelle oben alle Datensätze, die <b>nicht</b> in die Auswertung gehören, und prüfe dann.</p>';
      },
      pruefe: function () {
        return D.zeilen.every(function (t, i) { var c = el('aus' + i); return !!c && c.checked === (t.typ !== 'ok'); });
      },
      tipp: 'Prüfe jede Zeile gegen alle drei Regeln aus V1: Abschluss vorhanden? Abschluss nach dem Eingang? Ticketnummer schon weiter oben vorhanden?',
      loesung: function () {
        return 'Auszuschließen sind: ' + D.zeilen.filter(function (t) { return t.typ !== 'ok'; }).map(function (t) {
          return t.id + ' (' + GRUND[t.typ] + ')';
        }).join(', ') + '. Es bleiben ' + D.n + ' gültige Tickets.';
      }
    },
    { // V2
      text: function () {
        return '<p>Berechne nach <b>V2</b> die Durchlaufzeit von Ticket <b>' + D.s2.id + '</b> in Stunden. Gib das Ergebnis exakt an (Viertelstunden als ,25 / ,5 / ,75).</p>'
          + skizzeZeitachse(D.s2) + feld('Durchlaufzeit in h');
      },
      pruefe: function (v) { return v !== null && Math.abs(v - (D.s2.aus - D.s2.ein) / 60) < 0.01; },
      tipp: 'Zähle die Stunden vom Eingang bis Mitternacht, dann volle Tage dazwischen (je 24 h), dann die Stunden des Abschlusstags bis zur Abschlusszeit.',
      loesung: function () {
        var t = D.s2, tage = Math.floor(t.aus / 1440) - Math.floor(t.ein / 1440);
        if (tage === 0) return 'Abschluss − Eingang = ' + de((t.aus - t.ein) / 60) + ' h.';
        var bisMitternacht = (1440 - t.ein % 1440) / 60, zwischen = (tage - 1) * 24, letzter = (t.aus % 1440) / 60;
        return 'Bis Mitternacht ' + de(bisMitternacht) + ' h + ' + (tage > 1 ? (tage - 1) + (tage === 2 ? ' voller Tag' : ' volle Tage') + ' = ' + zwischen + ' h + ' : '') + 'am Abschlusstag ' + de(letzter)
          + ' h = <b>' + de((t.aus - t.ein) / 60) + ' h</b>.';
      },
      danach: 'Das Ticketsystem hat jetzt für alle gültigen Tickets die Durchlaufzeit ergänzt (Tabelle oben).'
    },
    { // V3
      text: function () {
        return '<p>Bestimme nach <b>V3</b> den <b>Median</b> der Durchlaufzeiten aller ' + D.n + ' gültigen Tickets (Spalte in der Tabelle oben). '
          + 'Runde auf zwei Nachkommastellen.</p>' + feld('Median in h');
      },
      pruefe: function (v) { return v !== null && Math.abs(v - Math.round(D.median * 100) / 100) < 1e-6; },
      tipp: function () {
        return 'Sortiere die ' + D.n + ' Werte der Größe nach. ' + (D.n % 2
          ? 'Bei einer ungeraden Anzahl ist der Median der Wert genau in der Mitte (der ' + ((D.n + 1) / 2) + '.).'
          : 'Bei einer geraden Anzahl ist der Median der Mittelwert der beiden mittleren Werte (des ' + (D.n / 2) + '. und ' + (D.n / 2 + 1) + '.).');
      },
      loesung: function () {
        var s = 'Sortiert: ' + D.dl.map(function (v) { return de(v); }).join(' · ') + '. ';
        if (D.n % 2) return s + 'Der ' + ((D.n + 1) / 2) + '. Wert ist der Median: <b>' + de(D.median) + ' h</b>.';
        return s + 'Median = (' + de(D.dl[D.n / 2 - 1]) + ' + ' + de(D.dl[D.n / 2]) + ') : 2 = <b>' + gerundet(D.median, 2) + ' h</b>.';
      }
    },
    { // V4
      text: function () {
        return '<p>Berechne nach <b>V4</b> den Anteil der gültigen Tickets, die der <b>Second-Level-Support</b> bearbeitet hat. '
          + 'Runde auf ganze Prozent.</p>' + feld('Anteil in %');
      },
      pruefe: function (v) { return v !== null && Math.abs(v - Math.round(D.anteil)) < 1e-6; },
      tipp: 'Zähle nur unter den gültigen Tickets: ausgeschlossene Datensätze zählen weder im Teil noch im Ganzen.',
      loesung: function () { return D.k2 + ' von ' + D.n + ' gültigen Tickets → ' + D.k2 + ' : ' + D.n + ' · 100 = <b>' + gerundet(D.anteil, 0) + ' %</b>.'; }
    },
    { // V5
      text: function () {
        var h = '<p>Für dieselben Tickets hat das System die <b>Wartezeiten</b> an drei Stellen des Prozesses zusammengefasst. '
          + 'Bestimme nach <b>V5</b> den Engpass.</p>' + skizzeProzess()
          + '<div class="mm-scroll"><table class="mm-tabelle"><thead><tr><th>Wartestelle</th><th class="zahl">Summe Wartezeit (h)</th><th class="zahl">Anzahl Fälle</th></tr></thead><tbody>';
        WARTE.forEach(function (w, i) { h += '<tr><td>' + w + '</td><td class="zahl">' + de(D.summen[i]) + '</td><td class="zahl">' + D.faelle[i] + '</td></tr>'; });
        h += '</tbody></table></div><p class="klein">W3 hat mehr Fälle als Tickets, weil nach einer erfolglosen Funktionsprüfung erneut geprüft wird.</p>';
        return h + optionen(WARTE.map(function (w, i) { return [i, w]; }), false);
      },
      pruefe: function (v) { return v === D.engpass; },
      tipp: function (v) {
        return v === D.sumMax ? 'Du hast die größte Summe gewählt. V5 verlangt die mittlere Wartezeit je Fall: Teile jede Summe durch ihre Fallzahl.'
          : 'Teile jede Summe durch ihre Fallzahl und vergleiche die drei Ergebnisse.';
      },
      loesung: function () {
        return 'Mittlere Wartezeit je Fall: ' + WARTE.map(function (w, i) { return w.slice(0, 2) + ' ' + de(D.summen[i]) + ' : ' + D.faelle[i] + ' ≈ ' + de(D.mittel[i], 2) + ' h'; }).join(' · ')
          + '. Engpass ist <b>' + WARTE[D.engpass] + '</b>.'
          + (D.sumMax !== D.engpass ? ' Die größte Summe hat ' + WARTE[D.sumMax].slice(0, 2) + ', aber nur, weil dort mehr Fälle warten.' : '');
      }
    },
    { // V6
      text: function () {
        return '<p>Die Teamleitung fragt: <i>' + V6[D.v6].frage + '</i> Welche Darstellung beantwortet diese Frage nach <b>V6</b> am besten?</p>'
          + optionen(V6_OPTIONEN, true);
      },
      pruefe: function (v) { return v === V6[D.v6].richtig; },
      tipp: function () { return V6[D.v6].tipp; },
      loesung: function () { return V6[D.v6].loesung + ' Die anderen Darstellungen beantworten andere Fragen; das Liniendiagramm passt nur zu einer sinnvollen Reihenfolge, etwa einer Entwicklung über die Zeit.'; },
      zusatz: function () { return V6[D.v6].bild(); }
    },
    { // V7
      text: function () {
        var o = [[0, 'Die Einordnung durch First-Level beschleunigen, z. B. feste Zeiten zum Sichten neuer Meldungen.'],
          [1, 'Die Übernahme durch Second-Level beschleunigen, z. B. feste Übergabezeiten und eine benannte Vertretung.'],
          [2, 'Die Funktionsprüfung beschleunigen, z. B. bei der Lösung gleich einen Prüftermin mit der meldenden Person vereinbaren.'],
          [3, 'Tickets ohne gemeinsame Funktionsprüfung schließen, um Zeit zu sparen.']];
        return '<p>Welche Empfehlung leitest du nach <b>V7</b> aus deiner Auswertung ab?</p>' + optionen(o, true);
      },
      pruefe: function (v) { return v === D.engpass; },
      tipp: function (v) {
        return v === 3 ? 'Das widerspricht dem Prozessmodell: Ein Ticket wird nur nach erfolgreicher Funktionsprüfung geschlossen.'
          : 'V7 verlangt eine Empfehlung, die am Ergebnis von V5 ansetzt.';
      },
      loesung: function () {
        return 'Engpass laut V5 ist ' + WARTE[D.engpass].slice(0, 2) + '; die passende Empfehlung setzt genau dort an. '
          + 'Ticket ohne Funktionsprüfung zu schließen widerspricht dem Prozessmodell.';
      }
    }
  ];

  function feld(label) {
    return '<div class="mm-feld"><label for="eingabe">' + label + ':</label><input id="eingabe" type="text" inputmode="decimal" autocomplete="off"></div>';
  }
  function optionen(liste, mischenJa) {
    var o = liste.slice();
    if (mischenJa) mischen(o, prng(st.seed + st.schritt * 7919));
    return '<div class="mm-optionen" role="radiogroup">' + o.map(function (x) {
      return '<label><input type="radio" name="wahl" value="' + x[0] + '"> <span>' + x[1] + '</span></label>';
    }).join('') + '</div>';
  }
  function wert() {
    var f = el('eingabe');
    if (f) return zahl(f.value);
    var r = document.querySelector('input[name=wahl]:checked');
    return r ? Number(r.value) : (st.schritt === 0 ? 0 : null);
  }
  function kopf(i) {
    return 'Schritt ' + (i + 1) + ' von 7 · ' + PUNKTE[i] + ' Punkte · ' + (erledigt(i) ? 'erledigt' : 'Versuch ' + (st.vers[i] + 1) + ' von 2');
  }

  // ---------- Ablauf ----------
  function zeigeSchritt() {
    tabelle(); fortschritt();
    if (st.schritt >= SCHRITTE.length) { zeigeEnde(); return; }
    var i = st.schritt, S = SCHRITTE[i];
    el('schritt').innerHTML = '<div class="schritt-kopf"><h2>' + NAMEN[i] + '</h2><span class="klein">' + kopf(i) + '</span></div>' + S.text()
      + '<div class="mm-leiste"><button class="mm-knopf" id="pruefen">Prüfen</button></div><div id="rueck" role="status"></div>';
    el('pruefen').addEventListener('click', pruefen);
    var f = el('eingabe');
    if (f) f.addEventListener('keydown', function (e) { if (e.key === 'Enter') pruefen(); });
    if (erledigt(i)) zeigeErgebnis(i, false);   // Wiederaufnahme: schon geprüfter Schritt bleibt geprüft
  }

  // Ergebnis eines erledigten Schritts anzeigen (direkt nach dem Prüfen oder nach dem Neuladen)
  function zeigeErgebnis(i, frisch) {
    var S = SCHRITTE[i], p = st.pkt[i], ok = p > 0;
    var text = ok ? (p === PUNKTE[i] ? 'Richtig! +' + p + ' Punkte.' : 'Richtig im zweiten Versuch: +' + p + ' Punkte.')
      : 'Leider wieder nicht richtig (0 Punkte). So geht es:';
    if (!frisch) text = 'Bereits geprüft. ' + text;
    text += '<div class="loesungsweg">' + S.loesung() + '</div>' + (S.zusatz ? S.zusatz() : '') + (S.danach ? '<p class="klein">' + S.danach + '</p>' : '');
    rueck(ok ? 'gut' : 'falsch', text);
    el('pruefen').disabled = true;
    Array.prototype.forEach.call(el('schritt').querySelectorAll('input'), function (x) { x.disabled = true; });
    var w = document.createElement('button'); w.className = 'mm-knopf'; w.textContent = i < 6 ? 'Weiter' : 'Zum Ergebnis';
    w.addEventListener('click', function () { st.schritt = i + 1; sichern(); zeigeSchritt(); el('schritt').scrollIntoView({ behavior: 'smooth' }); });
    el('schritt').querySelector('.mm-leiste').appendChild(w);
    if (frisch) w.focus();
  }

  function pruefen() {
    var i = st.schritt, S = SCHRITTE[i];
    if (erledigt(i)) return;                      // nie zweimal werten
    var v = wert();
    if (v === null) { rueck('halb', 'Bitte zuerst eine Antwort eingeben oder auswählen.'); return; }
    var ok = S.pruefe(v);
    if (ok || st.vers[i] >= 1) {
      st.pkt[i] = ok ? (st.vers[i] === 0 ? PUNKTE[i] : PUNKTE[i] / 2) : 0;
      st.erledigt.push(i);
      MMBBS.ergebnis(summe());                    // zuerst die Bestleistung aktualisieren, dann mit ihr speichern
      sichern();
      zeigeErgebnis(i, true);
      fortschritt(); tabelle();
      el('schritt').querySelector('.schritt-kopf .klein').textContent = kopf(i);
    } else {
      st.vers[i] = 1;
      sichern();
      var t = typeof S.tipp === 'function' ? S.tipp(v) : S.tipp;
      rueck('halb', 'Noch nicht richtig. Tipp: ' + t + ' Du hast noch einen Versuch (halbe Punkte).');
      el('schritt').querySelector('.schritt-kopf .klein').textContent = kopf(i);
    }
  }

  function rueck(art, html) { var r = el('rueck'); r.className = 'mm-rueck ' + art; r.innerHTML = html; }

  function zeigeEnde() {
    var p = summe(), b = MMBBS.ergebnis(p);
    el('schritt').innerHTML = '<h2>Ergebnis dieses Durchlaufs</h2><p class="ende-zahl">' + p + ' %</p>'
      + '<p>' + (p >= 60 ? 'Bestanden. ' : 'Noch nicht bestanden (ab 60 %). ') + 'Moodle erhält dein bestes Ergebnis: <b>' + b + ' %</b>.</p>'
      + '<table class="mm-tabelle"><thead><tr><th>Schritt</th><th class="zahl">Punkte</th></tr></thead><tbody>'
      + NAMEN.map(function (name, i) { return '<tr><td>' + name + '</td><td class="zahl">' + st.pkt[i] + ' / ' + PUNKTE[i] + '</td></tr>'; }).join('')
      + '</tbody></table><div class="mm-hinweis">Zum Weiterdenken: Der Median war ' + de(D.median) + ' h. Warum ist er für die Teamleitung '
      + 'aussagekräftiger als der Mittelwert, wenn einige Second-Level-Tickets sehr lange dauern?</div>'
      + '<div class="mm-leiste"><button class="mm-knopf" id="nochmal">Neuer Durchlauf mit neuen Daten</button></div>';
    el('nochmal').addEventListener('click', function () { neu(); sichern(); zeigeSchritt(); window.scrollTo(0, 0); });
    fortschritt();
  }

  // ---------- Reiter (Klick und Pfeiltasten) ----------
  var REITER = [['tab-auswertung', 'bereich-auswertung'], ['tab-verfahren', 'bereich-verfahren']];
  function reiter(aktiv, fokus) {
    REITER.forEach(function (p) {
      var an = p[0] === aktiv;
      el(p[0]).setAttribute('aria-selected', an ? 'true' : 'false');
      el(p[0]).tabIndex = an ? 0 : -1;
      el(p[1]).classList.toggle('mm-versteckt', !an);
    });
    if (fokus) el(aktiv).focus();
  }
  REITER.forEach(function (p, i) {
    el(p[0]).addEventListener('click', function () { reiter(p[0]); });
    el(p[0]).addEventListener('keydown', function (e) {
      var k = { ArrowRight: 1, ArrowLeft: -1, Home: -i, End: REITER.length - 1 - i }[e.key];
      if (k === undefined) return;
      e.preventDefault();
      reiter(REITER[(i + k + REITER.length) % REITER.length][0], true);
    });
  });
  reiter('tab-auswertung');

  // ---------- Start ----------
  MMBBS.start({ paket: 'fidp-lf11c-ticketdaten', bestehen: 60 });
  var alt = MMBBS.laden();
  if (alt && alt.s) {
    neu(alt.s); st.schritt = Math.min(alt.n || 0, 7); st.vers = alt.v || st.vers; st.erledigt = alt.e || [];
    // Punkte aus dem Verlauf neu berechnen statt übernehmen: Ein Zwischenstand älterer Versionen (andere Gewichtung,
    // z. B. v0.2 mit 15/15) ergäbe sonst mehr als 100 Punkte. Richtig = gespeicherte Punkte > 0.
    var altP = alt.p || [];
    st.pkt = PUNKTE.map(function (max, i) { return erledigt(i) && altP[i] > 0 ? (st.vers[i] ? max / 2 : max) : 0; });
  } else { neu(); sichern(); }
  zeigeSchritt();

  // Nur für automatische Tests (Adresse mit #selbsttest). Die Daten entstehen im Browser; ein echter Schutz ist das nicht.
  if (location.hash === '#selbsttest') window.__ticketTest = function () { return { median: D.median, anteil: D.anteil, s2: (D.s2.aus - D.s2.ein) / 60, engpass: D.engpass, sumMax: D.sumMax,
    v6: V6[D.v6].richtig, n: D.n, aus: D.zeilen.map(function (t) { return t.typ !== 'ok'; }) }; };
})();
