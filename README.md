# Lernpakete

Sammlung interaktiver **SCORM-1.2-Lernpakete für Moodle** der Multi-Media Berufsbildenden Schulen (MMBbS) Hannover.
Jedes Paket enthält Infoseiten mit interaktiven Werkzeugen, Kurz-Checks, einen Aufgabenmix zum Üben und einen bewerteten Abschlusstest, dessen Ergebnis an Moodle übermittelt wird.

## Lernpakete

| Paket | Zielgruppe | Lernfeld | Kapitel | Testaufgaben | Download (RAW) | Beschreibung | Stand |
|---|---|---|---|---|---|---|---|
| **Ticketdaten auswerten – der Supportprozess in Zahlen** | FIDP | LF 11c – Prozesse analysieren und gestalten | 7 | 7 | [⬇ ZIP](https://raw.githubusercontent.com/RainerHorn/Lernpakete/main/pakete/ticketdaten-auswerten/Ticketdaten_Auswerten_SCORM.zip) | [Details](pakete/ticketdaten-auswerten/README.md) | 2026-12-04 |
| **Byte-Jagd (Labyrinth-Spiel)** | alle Klassen | Spiel / Motivation | 1 | 0 | [⬇ ZIP](https://raw.githubusercontent.com/jtuttas/Lernpakete/main/pakete/byte-jagd/Byte_Jagd_SCORM.zip) | [Details](pakete/byte-jagd/README.md) | 2026-12-04 |
| **Quadratische Ergänzung** | FIAE, FISI, FIDP | Mathematische Grundlagen | 8 | 16 | [⬇ ZIP](https://raw.githubusercontent.com/jtuttas/Lernpakete/main/pakete/quadratische-ergaenzung/Quadratische_Ergaenzung_SCORM.zip) | [Details](pakete/quadratische-ergaenzung/README.md) | 2026-12-03 |
| **Zahlensysteme: binär, oktal, hexadezimal** | FIAE, FISI, FIDP | Grundstufe (1. Ausbildungsjahr) | 11 | 16 | [⬇ ZIP](https://raw.githubusercontent.com/jtuttas/Lernpakete/main/pakete/zahlensysteme/Zahlensysteme_SCORM.zip) | [Details](pakete/zahlensysteme/README.md) | 2026-12-03 |

Anzahl Pakete: **4**

## In Moodle verwenden

1. ZIP über den Link **⬇ ZIP** herunterladen (nicht entpacken).
2. Im Moodle-Kurs Bearbeiten einschalten → *Aktivität oder Material anlegen* → **SCORM-Paket**.
3. ZIP als Paketdatei hochladen.
4. Empfohlen: *Bewertung* → Bewertungsmethode **Höchste Bewertung**; *Aktivitätsabschluss* → **Bestanden**.

Ein vorhandenes Paket wird aktualisiert, indem in den Einstellungen der SCORM-Aktivität die neue ZIP-Datei hochgeladen wird; bisherige Versuche bleiben erhalten.

Direkter Download per Kommandozeile:

```bash
curl -LO https://raw.githubusercontent.com/jtuttas/Lernpakete/main/pakete/<paket>/<Paket>_SCORM.zip
```

## Aufbau des Repositorys

```
pakete.json                     Verzeichnis aller Pakete (Quelle dieser README)
pakete/<paket>/<Name>_SCORM.zip  Download-Paket für Moodle
pakete/<paket>/src/              Quelltext (index.html, css/, js/, imsmanifest.xml)
pakete/<paket>/README.md         Beschreibung des Pakets
```

Technik: SCORM 1.2, reines HTML/CSS/JavaScript ohne externe Abhängigkeiten. Gemeldet werden Punktzahl (0–100), Status bestanden/nicht bestanden und jede Einzelantwort (cmi.interactions).

_Diese README wird automatisch aus `pakete.json` erzeugt – bitte nicht von Hand bearbeiten._
