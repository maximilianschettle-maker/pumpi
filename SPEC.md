# Trainings-App: Spezifikation für Claude Code

Arbeitstitel: **Volumen**. Diese Datei als `SPEC.md` und `exercises.seed.json` ins leere Projekt legen und Claude Code starten mit:

> Lies SPEC.md. Baue die App phasenweise (7 Phasen + optionale Phase 8), beginne mit Phase 1. Nach jeder Phase: kurz zusammenfassen, was fertig ist, und auf mein OK warten.

---

## 1. Ziel

Mobile App (installierbar aufs Handy), mit der ich mein Training plane, logge und auswerte:

- Steuert mein Training über **Volumen-Ziele pro Muskelgruppe**, nicht über feste Workouts
- Schlägt jederzeit vor, **was ich jetzt am sinnvollsten trainiere**, auch wenn ich eins auslasse oder eine Woche wenig Zeit habe
- Bringt ab und zu **Abwechslung** durch andere Workout-Kombinationen
- Loggt Sätze schnell im Gym (vorausgefüllt mit letzten Werten)
- Sagt mir, **wann ich steigern soll**
- Zeigt, **was ich oft ausfallen lasse** und warum

## 2. Mein Standardplan (Seed-Daten)

Diese 5 Workouts sind der **Standardplan**, also die bevorzugten Vorlagen, aber kein Zwang (siehe Abschnitt 3). 2 Sätze pro Übung, jeder Satz bis 0–1 Wdh. vor Versagen (RIR 0–1).

| Pos. | Ort | Workout | typischer Slot |
|---|---|---|---|
| 1 | Gym | Oberkörper komplett (+ Beinbeuger) | Mo morgens |
| 2 | Home | Ziehen + Bizeps | Di abends |
| 3 | Gym | Beine + Drücken | Mi morgens |
| 4 | Home | Drücken + Trizeps (+ Waden) | Do abends |
| 5 | Gym | Beine + Ziehen | Fr morgens |

Übungen (Format: Name, Sätze×Wdh-Bereich, Superset-Gruppe, Muskelgruppen):

**1 · Gym – Oberkörper komplett**
- [SS-A] Schulterdrücken 2×6–10 · Schultern, Trizeps
- [SS-A] Latzug 2×8–12 · Lat, Bizeps
- [SS-B] Brustpresse/Dips 2×8–12 · Brust, Trizeps
- [SS-B] Kabelrudern 2×8–12 · Rücken
- [SS-C] Bizeps-Curls 2×10–15 · Bizeps
- [SS-C] Trizeps Kabel 2×10–15 · Trizeps
- [SS-D] Beinbeuger sitzend 2×10–15 · Hamstrings
- [SS-D] Seitheben 2×12–20 · seitliche Schulter

**2 · Home – Ziehen + Bizeps** (Gewichtsweste)
- [SS-A] Klimmzüge (Weste) 2×5–10 · Rücken/Lat, Bizeps
- [SS-A] Hanging Leg Raises 2×8–15 · Core
- [SS-B] Rudern unter Tisch (Weste) 2×8–15 · Rücken, hintere Schulter
- [SS-B] Chin-ups 2×max · Bizeps, Lat

**3 · Gym – Beine + Drücken**
- Kniebeuge 2×5–8 · Quads, Glutes
- Rumänisches Kreuzheben 2×6–10 · Hamstrings, Glutes
- [SS-A] Bankdrücken 2×6–10 · Brust, Trizeps, vordere Schulter
- [SS-A] Beinbeuger 2×10–15 · Hamstrings
- [SS-B] Schrägbank KH 2×8–12 · Brust, vordere Schulter
- [SS-B] Seitheben 2×12–20 · seitliche Schulter
- Beinstrecker 2×12–15 · Quads

**4 · Home – Drücken + Trizeps** (Gewichtsweste)
- [SS-A] Liegestütze (Weste) 2×8–15 · Brust, Trizeps
- [SS-A] Pike Push-ups 2×6–12 · Schultern
- [SS-B] Dips (Weste) 2×6–12 · Brust, Trizeps
- [SS-B] Diamond-Liegestütze 2×max · Trizeps
- Einbeiniges Wadenheben (Weste) 2×12–20 · Waden

**5 · Gym – Beine + Ziehen**
- Beinpresse 2×8–12 · Quads
- Bulgarian Split Squats 2×8–12 je Bein · Quads, Glutes
- [SS-A] Hip Thrust 2×8–12 · Glutes
- [SS-A] Einarmiges KH-Rudern 2×8–12 · Rücken
- [SS-B] Latzug Untergriff 2×6–10 · Lat, Bizeps
- [SS-B] Seitheben 2×12–20 · seitliche Schulter
- Wadenheben 2×10–15 · Waden

**Ziel-Volumen pro Woche** (harte Sätze, rollierend über 7 Tage), in der App editierbar:

| Muskelgruppe | Ziel | Minimum |
|---|---|---|
| Rücken (Lat + oberer Rücken) | 12–14 | 8 |
| Brust | 10–12 | 6 |
| Quads | 8–10 | 6 |
| Hamstrings | 6–8 | 4 |
| Glutes | 6–8 | 4 |
| Seitliche Schulter | 6–8 | 4 |
| Hintere Schulter | 4–6 | 2 |
| Bizeps | 6–8 (inkl. indirekt) | 4 |
| Trizeps | 6–8 (inkl. indirekt) | 4 |
| Waden | 4 | 2 |
| Core | 2–4 | 0 |

Zählweise: Hauptmuskel einer Übung = 1 Satz, Nebenmuskel = 0,5 Satz. Vordere Schulter, Unterarme, Adduktoren und unterer Rücken werden mitgezählt und angezeigt, haben aber kein eigenes Ziel (kommen über Grundübungen ausreichend mit).

Plan und Übungen müssen in der App editierbar sein (Übung tauschen, Wdh-Bereich ändern, neue Übung, neue Vorlage).

## 3. Kernlogik: Volumen-Engine

Das eigentliche Ziel ist **Muskelaufbau über ausreichend Volumen pro Muskelgruppe**. Welche Workouts dafür sorgen, ist flexibel. Die 5 Standard-Workouts sind nur der bevorzugte Weg dahin.

### 3.1 Bausteine

- **Übungsdatenbank:** Seed aus `exercises.seed.json` mit 87 Übungen und 16 Muskelgruppen. Pro Übung: Haupt-/Nebenmuskeln, Ort (Gym/Home/beides), Equipment, Typ (Grund-/Isolationsübung), Wdh-Bereich, Dauer pro Satz inkl. Pause, Stammübung ja/nein.
  - Eigene Ansicht „Übungen": durchsuchbar, filterbar nach Muskelgruppe, Ort, Equipment; pro Übung die eigene Historie und Bestleistung.
  - Eigene Übungen anlegen und bestehende bearbeiten (z. B. Muskelzuordnung anpassen).
  - „Ähnliche Übung" = gleiche Hauptmuskeln und passender Ort; sortiert nach Equipment-Nähe.
  - Die in Abschnitt 2 und 3.1 genannten Übungen beim Seed auf die Einträge der Datenbank mappen (Namen sind dort leicht verkürzt).
- **Stammübungen:** pro Muskelgruppe 1–2 feste Hauptübungen (z. B. Kniebeuge, Bankdrücken, Klimmzüge). Die tauchen bevorzugt immer wieder auf, damit Progression messbar bleibt. Abwechslung kommt über die Zusatzübungen.
- **Workout-Vorlagen:** die 5 Standard-Workouts plus eine Bibliothek weiterer Kombinationen (Seed):
  - Ganzkörper Gym (45 Min.)
  - Ganzkörper Home mit Weste (25 Min.)
  - Express Gym (25 Min., nur Stammübungen)
  - Express Home (15 Min.)
  - Oberkörper Home mit Weste
  - Arme + Schultern (Pump, 20 Min.)
  - Beine Gym kompakt (25 Min.)
  - **Beine Home mit Weste (20 Min.):** Bulgarian Split Squats (Weste) 2×8–12 je Bein, einbeiniges rumänisches Kreuzheben (Weste) 2×8–12 je Bein, einbeiniges Hip Thrust (Weste) 2×10–15, Nordic Curls negativ 2×4–8, einbeiniges Wadenheben (Weste) 2×12–20. Nur vorschlagen, wenn im 7-Tage-Fenster kein Gym-Termin mit Beinen liegt oder Quads/Hamstrings rot sind. Ziel: Beine auf Stand halten, nicht maximal aufbauen.
  - **Meine Gym-Lieblinge** (als Favoriten markiert, 2 Sätze pro Übung):
    - **Push (ca. 30 Min.):** Schrägbankdrücken 2×8–12, Butterfly 2×10–15, Schulterpresse 2×6–10, Trizepsdrücken Kabel 2×10–15, Trizeps Overhead Kabel 2×10–15
    - **Pull (ca. 30 Min.):** Latzug 2×8–12, Kabelrudern 2×8–12, Reverse Butterfly 2×12–20, Kurzhantel-Curls 2×10–15, Hammer-Curls 2×10–15
    - **Upper (ca. 45–50 Min.):** Bankdrücken 2×6–10, Schrägbank KH 2×8–12, Latzug 2×8–12, Kabelrudern 2×8–12, Schulterpresse 2×6–10, Seitheben 2×12–20, Bizeps-Curls 2×10–15, Trizeps Kabel 2×10–15
    - **Lower (ca. 35–40 Min.):** Beinpresse 2×8–12, Beinstrecker 2×12–15, Beinbeuger 2×10–15, Wadenheben 2×10–15, Hyperextensions (unterer Rücken) 2×10–15, Bauchmaschine oder Kabel-Crunches 2×10–15
  - Eigene Vorlagen kann ich jederzeit anlegen.
- **Vorlieben pro Vorlage:** „gern", „neutral", „selten". Favoriten bekommen im Score einen Bonus und tauchen öfter als Empfehlung oder Alternative auf.
- **Generierte Workouts:** Passt keine Vorlage, stellt die App selbst eins aus dem Übungspool zusammen.

### 3.1b Workout-Editor

- Eigenes Workout bauen: Übungen aus dem Pool wählen (Filter nach Muskelgruppe und Ort), Reihenfolge per Drag & Drop, Supersätze gruppieren, Sätze und Wdh-Bereich pro Übung.
- Neue Übung anlegen: Name, Haupt-/Nebenmuskeln, Ort, Equipment, Wdh-Bereich.
- **Live-Vorschau beim Bauen:** geschätzte Dauer, Sätze pro Muskelgruppe und welcher Anteil vom Wochenziel damit abgedeckt ist.
- **Hinweise:** z. B. „Keine Stammübung für Brust drin", „Hamstrings 0 Sätze", „Ca. 55 Min., passt nicht in 40-Min.-Termine".
- Gespeicherte Workouts sind normale Vorlagen: sie laufen in `suggest` und im Wochenplaner mit, mit Vorliebe „gern/neutral/selten".
- Bestehende Vorlage duplizieren und abändern.

**Geführter Modus** (Standard beim Anlegen, freier Modus per Umschalter):

1. **Rahmen wählen:** Ort (Gym/Home), Dauer (15/20/30/45/60 Min.) und Muskelgruppen. Button „Vorschlag": die App wählt selbst die Muskelgruppen, die gerade Volumen brauchen und erholt sind (Logik aus 3.2). Optional Schnellwahl: Push, Pull, Beine, Oberkörper, Ganzkörper.
2. **Übungen pro Muskelgruppe:** Für jede gewählte Muskelgruppe passende Übungen aus der Datenbank, gefiltert nach Ort. Reihenfolge: Stammübungen zuerst, dann Grundübungen, dann Isolation; Übungen, die ich länger nicht gemacht habe, markiert als „Abwechslung". Die App schlägt die Anzahl Übungen pro Muskelgruppe vor, abgeleitet aus Dauer und Wochendefizit.
3. **Prüfen & Hinweise:** Vor dem Speichern eine Checkliste mit Ein-Tap-Lösungen:
   - Dauer passt nicht → „Isolationsübung X streichen?"
   - Gegenspieler fehlt (Brust ohne Rücken, Bizeps ohne Trizeps, Quads ohne Hamstrings) → passende Übung anbieten
   - Keine Grundübung drin → Stammübung anbieten
   - Muskelgruppe nicht erholt → Hinweis mit Zeitpunkt, ab wann sie wieder frei ist
   - Zwei Übungen sehr ähnlich (gleiche Hauptmuskeln + gleiches Equipment) → eine tauschen
   - Reihenfolge: Grundübungen vor Isolation, große vor kleinen Muskeln → automatisch sortieren
   - Supersatz-Vorschlag für Gegenspieler-Paare, um Zeit zu sparen
4. **Speichern** als Vorlage (mit Vorliebe) oder **direkt starten**.

Die Regeln für die Hinweise sind feste Regeln (keine KI). Mit optionaler Claude API (10b) kann Schritt 1 auch per Text gestartet werden.

### 3.2 `suggest(history, now, location, maxMinutes)`

Liefert **eine Empfehlung + 2 Alternativen**, jeweils mit Begründung in einem Satz (z. B. „Beine bisher 2 von 8 Sätzen diese Woche und seit 3 Tagen erholt").

1. **Defizit berechnen:** Zielvolumen minus Volumen der letzten 7 Tage pro Muskelgruppe.
2. **Erholung prüfen, mit Uhrzeit:** Beine mind. **48 h**, gleiche Oberkörper-Muskeln mind. **24 h** seit der letzten harten Belastung. Abend→Morgen sind nur ~13 h, deshalb immer mit Zeitstempeln rechnen.
3. **Kandidaten bewerten:** alle Vorlagen für den Ort, die in `maxMinutes` passen, plus ein generiertes Workout. Score:
   - wie viel Defizit wird gedeckt (erholte Muskeln mit größtem Defizit zählen am meisten)
   - Bonus für Standard-Workouts und Stammübungen (Konstanz für Progression)
   - Malus für Belastung nicht erholter Muskeln
   - Malus, wenn dieselbe Vorlage zu oft hintereinander kam (Abwechslung)
4. **Beine haben an Gym-Terminen Vorrang**, weil sie zu Hause kaum ausreichend belastbar sind. Fehlen Gym-Termine, kommt die Vorlage „Beine Home mit Weste" ins Spiel.
5. **Max. 1 Workout pro Tag**; nach 3 Trainingstagen am Stück Ruhetag empfehlen.

Ich kann eine Empfehlung annehmen, eine Alternative nehmen, **frei eine Vorlage wählen, auf die ich gerade Lust habe** (z. B. Push statt Ganzkörper; die App zeigt vorher kurz, wie sich das auf das Wochenvolumen auswirkt, und plant die restlichen Termine danach neu), einzelne Übungen tauschen („ähnliche Übung": gleiche Muskelgruppe, gleicher Ort) oder ein **freies Workout** loggen. Alles zählt für Volumen, Erholung und Statistik.

### 3.3 Ziele sind weich

- Volumenziele sind eine **Ampel**, keine Pflicht: grün ≥ Ziel, gelb ≥ Minimum, rot darunter.
- Eine Woche mit wenig Zeit ist **kein Fehlschlag**. Die App sagt nüchtern, was gefehlt hat, und plant die nächsten Einheiten entsprechend.
- **Kein Nachholen auf Teufel komm raus:** Durch das rollierende 7-Tage-Fenster verfällt altes Defizit automatisch. Max. 1 Workout pro Tag, keine Monster-Einheiten.
- Wenn wenig Zeit ist: Vorrang für Stammübungen und Muskelgruppen im roten Bereich.

### 3.4 Vorschläge & Abwechslung

Die App macht von sich aus Vorschläge, maximal einen pro Woche, ohne zu nerven:

- **Abwechslungs-Workout:** „Probier diese Woche mal Ganzkörper Home statt Drücken + Trizeps."
- **Übungstausch nach Block-Ende:** Übungen, die stagniert haben, gegen ähnliche tauschen.
- **Muster aus der Ausfall-Analyse:** z. B. „Do abends fällt oft aus, Grund meist ‚Keine Lust' → Express Home (15 Min.) statt 20 Min.?"
- **Schwachstellen:** Muskelgruppe 3 Wochen in Folge rot → passende Vorlage oder Zusatzübung vorschlagen.

### 3.5 Blöcke

- **Block = 30 Einheiten** (einstellbar), danach eine Deload-Woche (halbes Gewicht oder 1 Satz), danach die Frage, ob Übungen getauscht werden sollen.

Als **reine Funktionen** mit Unit-Tests: Workout ausgefallen, zwei in Folge ausgefallen, Gym-Termin zu Hause verbracht, Home am Vorabend vor Gym am Morgen, Woche mit nur 2 Terminen, lange Pause (Urlaub), nur 15 Minuten Zeit, Block-Ende → Deload.

## 3b. Wochenplaner

Ich gebe an, **wann ich trainieren kann**, die App verteilt die Workouts darauf.

- **Verfügbarkeit pro Woche:** Liste von Terminen mit Tag, Uhrzeit (oder morgens/abends), Ort (Gym/Home), max. Dauer. Standardvorlage: Mo/Mi/Fr morgens Gym (40 Min.), Di/Do abends Home (20 Min.). Pro Woche änderbar, Vorlage speicherbar.
- **Regelbasiert, keine KI nötig:** feste Regeln + Durchrechnen der Kombinationen reicht.
- **Zuteilung:** Die App belegt die Termine mit Vorlagen (bzw. generierten Workouts), sodass das Wochen-Volumen möglichst erreicht wird und die Regeln aus Abschnitt 3 eingehalten werden (Ort, Dauer, Erholung mit Uhrzeit, Beine an Gym-Terminen). Bei der Standard-Verfügbarkeit ergibt sich genau der Standardplan. Bei wenigen Terminen ruhig Brute Force bzw. Beam Search über die Vorlagen.
  - Bewertung: Volumen-Abdeckung, Vorlieben (Favoriten bevorzugt), längere Termine (≥45 Min.) dürfen Upper/Lower bekommen, jede Muskelgruppe möglichst ≥2× pro Woche, Stammübungen enthalten, gleichmäßige Abstände.
- **Zeit pro Termin:** Ich gebe pro Termin die max. Dauer an. Passt ein Workout nicht hinein, fallen zuerst Zusatzübungen weg, Stammübungen bleiben.
- **Beispiele, die funktionieren müssen (Tests):**
  - Standardwoche (Mo/Mi/Fr Gym, Di/Do Home) → ergibt den Standardplan
  - Mo/Di/Do/Fr (ein Gym-Termin weniger) → Mo und Fr werden Ganzkörper mit Beinen, Home-Termine übernehmen mehr Oberkörper
  - nur 3 Home-Termine → Oberkörper/Arme/Core verteilt, ein Termin „Beine Home mit Weste", Warnung, dass Beine nur gehalten werden
- **Neuplanung:** Fällt ein Termin aus oder ändere ich die Verfügbarkeit, werden die restlichen Termine der Woche automatisch neu belegt.
- **Warnungen:** z. B. „Diese Woche kein Gym-Termin → keine Beine", „Nur 3 Termine → Brust und Schultern unter Ziel, Vorschlag: 2× Ganzkörper", „Home am Vorabend kollidiert mit Gym am Morgen".
- **Ansicht:** Wochenansicht mit belegten Terminen; Workouts per Drag & Drop tauschbar, App warnt bei Regelverstoß.
- Später: Export der Termine als .ics in den Kalender.

## 4. Logging

- Workout starten → Übungen in Plan-Reihenfolge, Supersets visuell gruppiert
- Pro Satz: Gewicht (kg) **oder** Westengewicht (kg) bei Home, Wiederholungen, optional RIR
- **Vorausgefüllt** mit den Werten vom letzten Mal; Ziel-Hinweis daneben („letztes Mal 80 kg × 8/7 → heute 8/8 anpeilen")
- Große Buttons, mit einer Hand bedienbar, kein Tippen nötig für Standardfälle (+/- Buttons)
- Pausentimer startet automatisch nach Superset (Default 75 s, einstellbar)
- Übung überspringen oder Übung spontan ersetzen (wird vermerkt)
- Workout abbrechen/beenden; Dauer wird gespeichert
- Notizfeld pro Workout

## 5. Auslassen

- Button „Heute auslassen" auf dem Startbildschirm bzw. Termin im Wochenplaner absagen
- Grund wählen (ein Tap): Zeit, Müde/Schlecht geschlafen, Krank, Arbeit, Unterwegs, Keine Lust, Sonstiges
- Wird als Skip-Event gespeichert (Datum, Termin, geplantes Workout, Grund); danach Neuplanung der Woche

## 6. Progression

- Regel (Double Progression): Wenn in **beiden Sätzen** das **obere Ende** des Wdh-Bereichs erreicht wird → beim nächsten Mal Steigerung vorschlagen:
  - Langhantel/Maschine: +2,5 kg
  - Kurzhantel/Isolation: +1–2 kg bzw. nächste Stufe
  - Home: +1–2 kg Weste oder schwerere Variante
- Stagnation erkennen: 3 Einheiten in Folge ohne mehr Gewicht oder Wdh → Hinweis „Plateau" mit Vorschlag (Wdh-Bereich wechseln, Übung tauschen, Deload)
- **Deload** automatisch nach jedem Block (Standard 30 Einheiten, einstellbar): eine Woche mit halbem Gewicht bzw. 1 Satz

## 7. Auswertung (Stats-Tab)

1. **Progression pro Übung:** Linienchart Gewicht und geschätztes 1RM (Epley) über Zeit; PRs markieren
2. **Volumen pro Muskelgruppe:** harte Sätze pro Woche je Muskelgruppe vs. Ziel/Minimum (Ampel-Balken), Verlauf über Wochen
3. **Adhärenz:** angegebene Termine vs. absolvierte Einheiten pro Woche, Quote der letzten 4/12 Wochen, Fortschritt im aktuellen Block (z. B. 17/30), aktuelle Serie (Wochen mit ≥4 Einheiten)
4. **Ausfall-Analyse:**
   - welches Workout am häufigsten ausfällt
   - welcher Wochentag und welche Tageszeit (morgens/abends)
   - Gym vs. Home
   - häufigste Gründe
   - Klartext-Fazit, z. B. „Du lässt Do (Home) in 40 % der Wochen ausfallen, meist ‚Keine Lust'"
5. Optional: Körpergewicht-Eingabe + Verlauf

## 8. Technik

- **React + TypeScript + Vite**, als **PWA** (offline nutzbar, aufs Handy installierbar, Homescreen-Icon)
- Daten lokal in **IndexedDB via Dexie**
- **Export/Import als JSON** (Backup), Export als CSV für die Logs
- Charts: Recharts
- Styling: Tailwind, Dark Mode Standard, mobile-first
- Keine Accounts, kein Backend in v1
- Tests: Vitest für Volumen-Berechnung, `suggest`, den Wochenplaner und die Progression
- Hosting: statisch (z. B. GitHub Pages, Netlify oder Cloudflare Pages)

## 9. Datenmodell (Vorschlag)

```
Exercise    { id, name, primaryMuscles[], secondaryMuscles[], locations: ('gym'|'home')[], equipment: 'barbell'|'dumbbell'|'machine'|'cable'|'bodyweight'|'vest', repMin, repMax, sets, minutesPerSet, isCore }
WorkoutTemplate { id, name, location: 'gym'|'home', estMinutes, isStandard, preference: 'gern'|'neutral'|'selten', source: 'seed'|'user'|'generated', exercises: [{exerciseId, supersetGroup?, order}] }
VolumeTarget { muscle, targetMin, targetMax, minimum }
Session     { id, templateId?, isFreeWorkout, slotId?, blockNo, isDeload, startedAt, endedAt, location, notes, status: 'completed'|'aborted' }
AvailabilityTemplate { id, name, slots: [{weekday, time, location, maxMinutes}] }
Slot        { id, weekStart, start (Datum+Uhrzeit), location, maxMinutes, assignedTemplateId?, status: 'planned'|'done'|'skipped' }
SetLog      { id, sessionId, exerciseId, setNumber, weightKg, reps, rir?, substitutedFrom? }
SkipEvent   { id, date, slotId?, plannedTemplateId, reason, note? }
Tip         { id, date, type, text, status: 'open'|'accepted'|'dismissed' }
BodyWeight  { id, date, kg }
Settings    { restSeconds, blockLengthSessions (30), legRecoveryHours (48), upperRecoveryHours (24), defaultTemplateId }
```

## 10. Phasen

1. **Grundgerüst:** Projekt-Setup, PWA, Datenmodell, Seed mit meinem Plan, Plan-Ansicht
2. **Logging:** Workout starten, Sätze loggen mit Vorausfüllung, Pausentimer, Workout speichern
3. **Volumen-Engine:** Volumen-Berechnung, `suggest` inkl. Tests, Startbildschirm mit Empfehlung + 2 Alternativen, freies Workout, Auslassen mit Grund, Block-Zähler
4. **Vorlagen & Wochenplaner:** Vorlagen-Bibliothek, generierte Workouts, Verfügbarkeit, automatische Zuteilung inkl. Tests, Neuplanung, Warnungen, Wochenansicht
5. **Progression & Vorschläge:** Steigerungs-Hinweise, Plateau-Erkennung, Deload nach Block, Abwechslungs- und Muster-Vorschläge
6. **Stats:** Charts Progression, Volumen pro Muskel, Adhärenz, Ausfall-Analyse
7. **Feinschliff:** Workout-Editor, Export/Import, Körpergewicht, Deployment
8. **Optional – Claude API:** Proxy, Workout per Text, Wochenrückblick, Erklärungen

## 10b. Optional: Claude API (Phase 8)

Die Kernlogik (Volumen, Erholung, Planer, Progression) bleibt **regelbasiert und offline**. Die Claude API ist ein Extra für Dinge, die mit Sprache besser gehen:

- **Workout per Text erstellen:** „Mach mir ein 20-Min.-Home-Workout für Brust und Trizeps" → Claude liefert JSON nur mit Übungen aus meinem Pool; die App prüft es (Schema, Dauer, Erholung) und zeigt es im Workout-Editor zur Freigabe.
- **Wochenrückblick in Klartext:** Volumen-Ampel, Ausfälle, Progression → 3–4 Sätze Fazit plus ein konkreter Tipp.
- **Abwechslungs-Vorschläge** formulieren und begründen (die Auswahl selbst trifft die Engine).
- **„Warum so geplant?"** Planer-Entscheidungen in normalen Worten erklären.

Technik:
- API-Key **nicht im Browser**. Kleiner Proxy als Serverless Function (z. B. Cloudflare Worker), Key als Secret, einfacher Zugriffsschutz (Token).
- Strukturierte Ausgabe als JSON mit Schema-Validierung; bei ungültiger Antwort nichts übernehmen.
- Ohne Netz oder Key läuft die App vollständig weiter, die KI-Buttons sind dann ausgegraut.
- Kosten im Blick: günstiges Modell für Rückblick und Erklärungen, Aufrufe nur auf Knopfdruck.

**Abgeschaltet und zurückgestellt (10.12.2026):** Das Modul ist gebaut, aber über `AI_ENABLED = false` in `src/ai/client.ts` aus: kein Abschnitt unter Daten, keine KI-Knöpfe, kein Aufruf. Es steht am Ende der offenen Punkte. Zum Einschalten: Worker deployen, Secrets setzen, einen echten Claude-Aufruf testen, dann den Schalter auf `true`.

**Stand 10.12.2026 (gebaut, Worker noch nicht deployt):**
- Worker in `worker/` (`pumpi-ki`): `GET /api/status`, `POST /api/workout`, `/api/rueckblick`, `/api/erklaerung`. Jede Anfrage braucht `Authorization: Bearer <PUMPI_TOKEN>`; ohne gesetztes Token bleibt der Worker zu. Secrets: `PUMPI_TOKEN`, `ANTHROPIC_API_KEY`. Kein Tageslimit (bräuchte einen KV-Speicher), nur Größenlimit der Anfrage (60 KB) und Zeitlimit.
- Modelle: Workout aus Text mit `claude-opus-5-5`, Rückblick und Erklärung mit `claude-haiku-5-5`. Antworten als JSON nach Schema; lehnt das Modell ab, versucht die API ihr Ersatzmodell (`fallbacks: "default"`).
- Vertrag für beide Seiten in `src/ai/contract.ts`. Die App prüft jede Antwort gegen das Schema und das Workout zusätzlich gegen den eigenen Bestand (`checkWorkout` in `src/ai/workout.ts`): unbekannte, doppelte und am Ort nicht mögliche Übungen fliegen raus, Sätze höchstens 4. Angelegt wird erst nach Antippen, danach normale Prüfung im Editor.
- Fakten für Rückblick und Erklärung rechnet die App (`src/ai/facts.ts`), Claude formuliert nur.
- Zugang unter Daten → KI: Adresse und Token liegen in `localStorage` (`pumpi.ki`), nicht in der Datenbank und in keinem Backup.
- Abweichung von oben: Ohne eingerichteten Zugang sind die KI-Knöpfe ausgeblendet statt ausgegraut (die App soll für Leute ohne Worker schlank bleiben). Ausgegraut sind sie, wenn der Zugang da ist, aber das Netz fehlt.
- Nicht gebaut: Abwechslungs-Vorschläge von Claude formulieren lassen (der Tipp der Woche bleibt regelbasiert).

## 11. Später (nicht in v1)

- Sync zwischen Geräten (z. B. Supabase)
- Erinnerungs-Push (Abend vor Gym-Termin: „Tasche packen")
- Termine als .ics in den Kalender
- Apple Health / Google Fit
- **Garmin anbinden** (Wunsch vom 09.12.2026): Wir tracken alle Workouts mit Garmin-Uhren. Idee: Trainings mit Garmin abgleichen (Dauer, Puls, Kalorien übernehmen bzw. Workouts an die Uhr schicken). Vorher klären, welche Garmin-API für Privatnutzer zugänglich ist und ob dafür ein Backend nötig wird.

  - **Pausen von der Uhr steuern** (Wunsch vom 14.12.2026): Eine PWA kann nicht mit der Uhr sprechen. Dafür bräuchte es eine eigene Connect-IQ-App auf der Uhr und eine native Begleit-App oder einen Server dazwischen. Gebaut ist nur die Brücke über Handy-Mitteilungen (siehe 11b).

## 11b. Feedback vom 14.12.2026 (gebaut)

- **RIR nachtragen:** Jeder geloggte Satz ist antippbar und zeigt dann die RIR-Auswahl, nicht nur der zuletzt geloggte.
- **Vorschau vor dem Start (`/start`, `PreviewPage`):** Ein Vorschlag auf der Startseite oder ein Termin der Woche öffnet erst die Vorschau: Name, Dauer, Übungen, Einfluss aufs Wochenvolumen. Dort lässt sich das Workout für dieses eine Mal anpassen (Sätze, Wiederholungen, Reihenfolge, Supersatz, ersetzen, entfernen, hinzufügen; reine Funktionen in `src/engine/draft.ts`) und umbenennen, die Vorlage bleibt unverändert. Gestartet wird erst dort. Die Vorlagen-Seite startet weiter direkt und hat „Nur für heute anpassen".
- **Pause:** ohne Obergrenze, 0 schaltet den Timer ab. Im Training oben rechts einstellbar, Timer mit −15/+30. Richtwerte mit Quellen in `src/engine/rest.ts`.
- **Mitteilung am Pausenende** (Daten → Training, aus Standard): geht über den Service Worker, eine verbundene Uhr zeigt sie als Handy-Mitteilung. Nur solange Pumpi offen ist; auf Handy und Uhr ungeprüft.
- **Resümee nach dem Training** (`src/engine/review.ts`): je Übung Vergleich mit dem letzten Mal (gesteigert, gehalten, weniger, neu), Bestleistungen, bewegtes Gewicht gegen das letzte Mal mit derselben Vorlage, Einfluss aufs Wochenvolumen. Deload und nachgetragene Trainings ohne Vergleich.
- **Ziele:** „Mehrere auf einmal" mit Bereichen (Alle, Oberkörper, Unterkörper, Push, Pull, Beine, Po, Schultern, Arme, Rumpf) und einzeln an- und abwählbaren Gruppen; die Liste steht in Abschnitten (Drücken, Ziehen, Beine und Po, Rumpf).
- **Woche:** Jeder offene Termin hat „Workout ansehen" (auch nächste Woche). Eigener Name je Termin (`Slot.customName`), er geht ins Training über.
- **Nachtragen:** Für einen vergangenen Termin stehen alle Workouts zur Wahl, nicht nur die des Termin-Orts. Verpasste Termine lassen sich ändern.

## 12. Konzept: Mehrere Sportarten und Profil (Wunsch vom 09.12.2026, noch nicht gebaut)

**Ziel:** Jede Person wählt am Anfang ihre Sportarten (Kraftsport, Calisthenics, Stretching, Pole Dance, Tanzen) und kann das Profil jederzeit ändern. Plan, Ziele und Vorschläge richten sich danach.

### Grundgedanke: drei Arten von Sport

Die App rechnet bisher in harten Sätzen je Muskelgruppe. Das passt nicht auf jede Sportart, deshalb bekommt jede eine Art:

| Art | Sportarten | Was geloggt wird | Ziel |
|---|---|---|---|
| Kraft | Kraftsport, Calisthenics | Sätze, Wdh, Gewicht (wie heute) | Sätze je Muskelgruppe; bei Calisthenics zusätzlich Skills |
| Beweglichkeit | Stretching | gehaltene Sekunden je Position | Minuten pro Woche je Körperregion |
| Einheit | Pole Dance, Tanzen | Dauer und Anstrengung (1–5), optional geübte Figuren | Einheiten pro Woche |

- **Kraftsport und Calisthenics teilen sich einen Topf:** Ein Klimmzug ist ein Klimmzug. Beide zählen in dieselben Muskel-Ziele, die Ziele werden also nicht doppelt geführt. Calisthenics bringt eigene Übungen und Vorlagen mit (viele Körpergewichts-Übungen gibt es schon).
- **Skills (Calisthenics, Pole):** Ein Skill ist eine Leiter von Stufen, z. B. Front Lever: Tuck → Advanced Tuck → eine Bein gestreckt → voll. Die aktuelle Stufe ist eine normale Übung im Plan; wer sie sicher hält, steigt eine Stufe auf.
- **Einheiten belasten Muskeln mit:** Eine Stunde Pole belastet Griff, Schultern, Lat und Core. Jede Einheiten-Sportart bekommt ein Belastungsprofil (Satz-Äquivalente je Muskel und Stunde, mal Anstrengung). So legt der Planer kein schweres Zieh-Training auf den Morgen nach dem Pole-Kurs, und die Heatmap zeigt die Belastung mit.
- **Stretching blockiert nichts:** Es zählt weder als Volumen noch für die Erholung. Es wird als eigene kurze Einheit geplant oder an ein Workout angehängt (5–10 Min. für die gerade trainierten Muskeln).

### Profil

- Beim ersten Start: 1. Sportarten wählen, 2. je Sportart das Ziel (Kraft: Ziel je Muskelgruppe wie heute; Stretching: Regionen und Minuten; Pole/Tanzen: Einheiten pro Woche, feste Kurszeiten), 3. Verfügbarkeit. Daraus entsteht der erste Wochenplan.
- Jederzeit änderbar unter „Profil". Kommt eine Sportart dazu, fragt die App nach deren Ziel und zeigt, was das für die Woche heißt (Zeit-Check wie bei den Zielen). Fällt eine weg, bleiben ihre Daten erhalten, sie wird nur nicht mehr geplant.
- Kommt Calisthenics zu Kraftsport dazu, ändern sich die Muskel-Ziele nicht von selbst. Die App fragt: Gym-Übungen teilweise ersetzen (gleiche Ziele, andere Übungen) oder zusätzlich trainieren (Ziele anheben)?

### Datenmodell

- `Sport { id, name, kind: 'strength' | 'mobility' | 'activity', load?: Record<MuscleId, number> }` (fest in der App, später eigene möglich)
- `Settings.profile: { sportId, sessionsPerWeek?, minutesPerWeek? }[]`
- `Exercise.sports: SportId[]`, `WorkoutTemplate.sport`, `Session.sport`, bei Einheiten zusätzlich `Session.effort`
- Termine (`Slot`) bekommen optional eine Sportart: feste Kurse (Pole Di 19:00) sind gesetzt, freie Termine belegt der Planer.
- Der Standardplan wird je Profil erzeugt statt fest hinterlegt zu sein. Das ist der größte Umbau.

### Reihenfolge

1. Profil und Sportarten-Feld an Übungen und Vorlagen, Filter in Übungen/Plan, Calisthenics-Übungen und -Vorlagen. Standardplan je Profil erzeugen.
2. Einheiten (Pole, Tanzen): loggen, Belastungsprofil in Erholung, Heatmap und Wochenplan, feste Kurstermine.
3. Stretching: Positionen, Routinen, Minuten-Ziele, Anhängen an Workouts.
4. Skills mit Stufen.

### Offen

- Inhalte: Stretching-Positionen und Pole-Figuren müssen als Startbestand angelegt und von jemandem geprüft werden, der die Sportart kennt. Bei Pole-Figuren kann die App keine sichere Lernreihenfolge garantieren.
- Belastungsprofile für Pole und Tanzen sind Schätzwerte und sollten einstellbar sein.
- Garmin (Abschnitt 11) passt gut zu den Einheiten: Dauer und Puls kämen von der Uhr.

### Modularer Aufbau (Vorgabe vom 09.12.2026, Gerüst gebaut)

Jede Sportart ist ein Modul in `src/sports/`. Ein Modul bringt alles mit, was es braucht: Übungen, Vorlagen, Ziel-Art, Einstellungen, später eigene Karten und Tabs. Regeln:

- **Nicht gewählt heißt nicht vorhanden.** Übungen und Vorlagen eines Moduls kommen erst beim Aktivieren in die Datenbank. Listen, Empfehlung, Wochenplaner und Tipps sehen nur die Module aus dem Profil.
- **Abwählen blendet aus, löscht nichts.** Trainings, geänderte Vorlagen und Historie bleiben und sind nach dem Wieder-Aktivieren zurück.
- **Eigene Übungen und Vorlagen** gehören zu keinem Modul und sind immer da.
- **Der Kern kennt keine Sportart.** Er fragt nur `activeTemplates` und `exerciseActive` (`src/sports/profile.ts`). Ein neues Modul ist eine Datei plus ein Eintrag in `src/sports/index.ts`.
- **Ein Modul sagt selbst, wie es in den Plan greift** (Calisthenics: „zur Auswahl" oder „statt der Home-Workouts").

Stand 10.12.2026: Kraftsport, Calisthenics, Pole Dance, Tanzen und Stretching sind Module, Profil unter Daten → Profil.

- **Einheiten (Pole Dance, Tanzen):** eintragen mit Dauer und Anstrengung 1–5 (Startseite oder fester Termin in der Woche). Jedes Modul hat eine versteckte Belastungs-Übung mit Muskelprofil; die Einheit wird als geschätzte Sätze dieser Übung gespeichert (Satz-Äquivalente je Stunde × Anstrengung ÷ 3). Dadurch rechnen Volumen, Erholung, Heatmap und Planer sie ohne Sonderfall mit. Einheiten zählen nicht für Block und Progression und sperren keinen Trainingstermin.
- **Feste Termine:** Ein Termin kann einer Einheiten-Sportart gehören (Kurs). Der Planer belegt ihn nicht, rechnet seine Belastung aber voraus.
- **Stretching (Schritt 3, gebaut 10.12.2026):** Modul `src/sports/stretching.ts` mit 22 Positionen (Region, gedehnte Muskeln, Haltezeit, beidseitig, Hinweis) und 5 Routinen. Übersicht unter `/dehnen` (Startseiten-Karte), Timer unter `/dehnen/:id` mit 5 Sek. Umsetzen, Ton, Pause, Überspringen. Gespeichert wird die gehaltene Zeit je Position (`Session.stretch`), ohne Sätze: kein Volumen, keine Erholung, kein Block. Ziel in Minuten pro Woche im Profil (Standard 30), gezählt über die letzten 7 Tage, dazu Minuten je Region. Nach einem Krafttraining: „Passend dazu dehnen" stellt ca. 6 Min. für die trainierten Muskeln zusammen (`matchingRoutine`).
- **Skill-Stufen (Schritt 4, gebaut 10.12.2026):** Ein Modul kann `skills` mitbringen: Leitern von Übungen mit Ziel je Stufe (`src/sports/skills.ts`). Calisthenics hat vier: Front Lever (5 Stufen), Handstand (3), L-Sit (4), Pistol Squat (3). Die aktuelle Stufe steht in `Settings.skillStages`; auf- oder absteigen (`setSkillStage`) tauscht die Übung in allen Vorlagen. Reif für den Aufstieg: zwei Sätze der letzten Einheit erreichen das Ziel. Seite `/skills`, Karte auf der Startseite. Beim App-Start werden neue Inhalte gewählter Sportarten nachgezogen (`syncProfileContent`).
- **Ziel „Einheiten pro Woche" (gebaut 10.12.2026):** je Einheiten-Sportart im Profil einstellbar (`ProfileEntry.sessionsPerWeek`, Standard 1), gezählt über die letzten 7 Tage (`activityCount`), Fortschritt auf der Startseite.
- **Warnung Training vor dem Kurs (gebaut 10.12.2026):** Liegt ein Training am selben Tag vor einem festen Kurs und trifft mit mindestens 2 Sätzen einen Hauptmuskel der Sportart (Pole: Lat, Unterarme, Core; Tanzen: Waden), steht das als Hinweis in der Woche (`courseClashes` in `src/engine/planner.ts`). Der Planer ändert die Belegung deshalb nicht von selbst. Training nach dem Kurs meldet wie bisher die Erholungsprüfung.
- **Noch offen:** eigene Routinen und Haltezeiten, Dehn-Termine im Wochenplan, Ziele je Region; Pole-Figuren (auch als Skills); weitere Skills (Planche, Muscle-up).

## 11c. Kalender (14.12.2026, gebaut)

Monatsübersicht unter `/kalender`, erreichbar über die Taste „Kalender" in der Wochenansicht (kein eigener Tab).

- Raster Montag bis Sonntag, Monate vor und zurück ohne Grenze, „Zu heute".
- Punkte je Tag: Gym, Home, Einheit (Pole, Tanzen), Dehnen, dazu offene, verpasste und abgesagte Termine.
- Tag antippen: Trainings mit Uhrzeit, Dauer, Sätzen, Muskelgruppen und Übungen; Tippen öffnet das Training samt Resümee, der Rückweg führt in den Kalender.
- Offene Termine zeigen das Workout aus dem Wochenplaner und führen in die Wochenansicht.
- Monat im Überblick: Einheiten, Trainingstage, Zeit, längste Serie am Stück, Häufigkeit je Workout, verpasste und abgesagte Termine.
- Logik in `src/engine/calendar.ts`, Seite in `src/features/calendar/CalendarPage.tsx`. Auswahl steht in der Adresse (`?tag=`, `?monat=`).

## 11d. Übungs-Anleitungen, Muskelfilter, mehr Körpergewichts-Übungen (14.12.2026, gebaut)

- Info-Knopf an jeder Übung (Training, Vorschau, Vorlage, Übungsliste, Ersetzen-Fenster): zwei bis drei Strichfigur-Skizzen, Ablauf in zwei bis drei Schritten, ein Hinweis „Achte auf".
- Skizzen werden aus Haltungen gerechnet (`src/exerciseInfo/figure.ts`, `poses.ts`), Texte stehen in `src/exerciseInfo/info.ts`. Die Texte sind selbst geschrieben und nicht fachlich geprüft. Kontrollblatt aller Skizzen unter `/figuren` (nicht verlinkt).
- Ersetzen-Fenster: Filter nach Muskelgruppe (Hauptmuskel zuerst, danach „arbeitet mit"); die Vorschläge ohne Filter greifen weiter (anderer Hauptmuskel, Nebenmuskel), damit es zu Hause immer Alternativen gibt.
- 19 neue Körpergewichts-Übungen im Startbestand (u. a. Reverse Snow Angels, T- und W-Raises, Face Pulls mit Handtuch, Rudern unter dem Tisch breit und im Untergriff, Negative Klimmzüge, Hamstring Slides, Reverse Nordics, Cossack Squats, Copenhagen Plank), 5 neue im Calisthenics-Modul (Handstand-Liegestütze, Wall Walks, Planche Lean, Shrimp Squats, Dragon Flag negativ).
- Neue Übungen des Startbestands werden beim Start in bestehende Datenbanken nachgezogen (`syncSeedExercises`), ohne Vorhandenes zu überschreiben.

## 11e. Equipment zu Hause (14.12.2026, gebaut)

- Abfrage im Profil (Abschnitt „Equipment zu Hause"), Hinweis-Karte auf der Startseite, solange nichts angegeben ist: Klimmzugstange, Liegestützgriffe/Parallettes, Widerstandsbänder, Kurzhanteln, Ab-Wheel. Gespeichert in `settings.homeGear`.
- Ohne Angabe bleibt alles wie bisher. Mit Angabe fallen zu Hause Übungen weg, für die etwas fehlt (Vorschläge, Ersetzen, erzeugte Workouts); bestehende Vorlagen werden nicht verändert. Mit Kurzhanteln kommen zehn Gym-Übungen für zu Hause dazu. Logik in `src/engine/gear.ts`.
- 9 neue Übungen: an Griffen (Pike Push-ups, Pike Push-ups mit erhöhten Füßen, tiefe Liegestütze, Tuck-Sit) und mit Band (Seitheben, Face Pulls, Pull-Aparts, Curls, Trizepsdrücken). Neues Equipment „Band".

## 11f. Sportprofile: Kalorien, Muskelbelastung, Erholung (Anforderungen vom 14.12.2026, gebaut)

Ersetzt für Einheiten-Sportarten (Pole Dance, Tanzen) die frühere Rechnung mit Satz-Äquivalenten aus Abschnitt 12.

- **Sportprofil** je Sportart, als Daten in `src/sports/activities.ts`: Kategorie, MET je Intensität (leicht, mittel, intensiv, sehr intensiv), Standardintensität, Belastungsfaktor 0–1 je Muskel, Gewichtung 0–1 je Trainingsaspekt (Kraft, Kraftausdauer, Griffkraft, Koordination, Beweglichkeit, Gleichgewicht, Herz-Kreislauf, Explosivkraft), Regenerationsbedarf von–bis in Stunden. Pole Dance: Werte aus den Anforderungen (4,6 MET mittel nach Nicholas et al. 2019, Rest geschätzt). Tanzen: eigene grobe Schätzung. Alles Modellparameter, keine Messwerte.
- **Anpassbar ohne Programmänderung:** Profil → Sportart → „Kalorien- und Belastungswerte ansehen und anpassen" (`/sportprofil/:sport`), gespeichert in `Settings.sportProfiles`, zurücksetzbar. Die Rechen-Konstanten stehen in `SPORT_MODEL` (`src/engine/sportLoad.ts`).
- **Eintragen:** Sportart, Dauer, Intensität. Freiwillig: gefühlte Anstrengung 1–5 und besonders beanspruchte Muskeln. Funktioniert ohne Uhr oder Tracker.
- **Kalorien:** gesamt = MET × 3,5 × kg ÷ 200 × Min., aktiv = dasselbe mit MET − 1. Das Körpergewicht kommt aus Stats → Körpergewicht und wird beim Eintragen an der Einheit festgehalten. Eine Kalorienbilanz führt die App nicht; angezeigt werden aktive und gesamte Kalorien je Einheit und als Summe.
- **Belastungsindex je Muskel:** Faktor × Stunden × (MET der Intensität ÷ MET der Standardintensität) × Anstrengung (±10 % je Stufe um 3). Besonders beanspruchte Muskeln zählen wie Faktor 1.
- **Getrennt vom Krafttraining:** Einheiten erzeugen keine Sätze mehr und zählen nicht in die Satz-Ziele (der Index ist kein Maß für den Muskelaufbau-Reiz). Alte Satz-Äquivalente (`aktiv-*`) werden beim Start entfernt, die Einheiten bleiben. Anzeige: eigene Karte „Belastung durch Sport" (Start, Stats, Einheit); die Körper-Heatmap färbt Kraft-Sätze und Sport zusammen, weist beides beim Antippen getrennt aus.
- **Erholung:** Ab Index 0,5 gilt ein Muskel als stark beansprucht: Erholung von der unteren Grenze (Index 0,5) bis zur oberen (Index 1 und mehr), bei Pole 24–48 Std. In dieser Zeit stufen Empfehlung, Wochenplaner und zusammengestellte Workouts Übungen für diese Muskeln herunter (`MuscleBlock` in `src/engine/recovery.ts`). Kommende feste Kurse zählen mit Standardintensität voraus.
- **Muskelkater:** auf der Startseite meldbar; die gewählten Muskeln gelten 24 Std. als nicht erholt (`Settings.soreness`).
- **Neuer Muskel Hüftbeuger** (`hueftbeuger`): bisher nur in Sportprofilen, der Heatmap und einer Dehnposition, noch an keiner Kraftübung.
- **Weitere Sportarten** (Klettern, Schwimmen, Wandern, Yoga): je ein Profil plus Modul-Eintrag, keine Logik nötig. Noch nicht angelegt.
- **Offen:** Kalorienbilanz, allgemeine Ermüdung über den Muskelkater hinaus, Hüftbeuger an Kraftübungen (Beinheben), Prüfung der Tanzen-Werte.

## 11g. Profil, Einrichtung, schlankere Startseite (14.12.2026, gebaut)

- **Einrichtung beim ersten Start** (`/einrichtung`, `src/features/profile/SetupPage.tsx`): vier Schritte (Name und Körpergewicht, Sportarten, Equipment, Abschluss mit Wegen zu Zielen und Trainingstagen). Jeder Schritt ist freiwillig, „Überspringen" beendet sie. Sie erscheint nur, solange weder `Settings.setupDone` noch `goalsReviewed` gesetzt ist; bestehende Nutzer sehen sie nicht von selbst, finden sie aber im Profil.
- **Profil ist ein eigener Tab** (statt „Daten"): Name (`Settings.name`, für die Begrüßung), Körpergewicht, Sportarten, Equipment, dazu die Wege zu Zielen, zu „Einstellungen und Daten" (`/daten`) und zur Einrichtung. Sportarten- und Equipment-Auswahl liegen in `src/features/profile/sections.tsx` und werden von Profil und Einrichtung geteilt.
- **Startseite:** Begrüßung mit Namen; Skills, Stretching und Einheiten stehen unter „Deine Sportarten"; die Karte „Belastung durch Sport" steht nur noch in Stats (auf Start bleibt die Zeile mit Minuten und Kalorien samt Link); Muskelkater ist eine einzelne Taste, solange nichts gemeldet ist; „Letzte Trainings" zeigt drei, der Rest steht im Kalender.
- **Offen:** neues Design (drei Entwürfe liegen zur Auswahl vor), Datensicherung außerhalb des Geräts.

## 11h. Stil „Glas" (14.12.2026, gebaut)

Gewählt aus den Entwürfen (Reihe 7 der Entwurfs-Seite). Nur Aussehen, keine neue Logik außer dem Sofort-Start.

- **Grund:** Schwarz (`#0A0A0B`) mit drei weichen, feststehenden Farbflecken aus dem Anlauf-Verlauf (`.app-grund`).
- **Karten:** durchscheinendes Glas (`.karte`), stark gerundet. Bewusst ohne Weichzeichner, der Grund ist schon weich; nur die Navigation zeichnet weich (`.glas`).
- **Drei Stufen von Tasten:** gefüllt und warm (`.taste-akzent`, Kupfer zu Strohgelb) für die eine wichtigste Aktion je Bildschirm; Glas mit Verlaufsrahmen (`.taste-rahmen`, `.rahmen`) für die zweitwichtigste Aktion und für Hervorhebungen (heutiger Tag, nächster Termin, gewählte Sportart, laufende Pause); neutrales Glas (`.taste`) für alles andere.
- **Akzentfarbe** ist Strohgelb statt Blau. Karten mit `border-akzent` bekommen automatisch den Verlaufsrahmen.
- **Schrift:** Inter für Text, Space Grotesk für Seitentitel (Großbuchstaben) und große Zahlen. Beide liegen als Pakete in der App, damit sie offline funktionieren.
- **Navigation:** schwebende Glas-Leiste mit abgerundeten Enden; der aktive Tab ist eine helle Pille.
- **Startseite:** Datum und Begrüßung groß; die Empfehlung als große Karte mit „Starten" (startet sofort, ohne Umweg über die Vorschau) und „Workout ansehen und anpassen"; weitere Vorschläge als schlichte Zeilen; neue Wochenleiste Mo–So (heute mit Verlaufsrahmen, Punkt grün = erledigt, grau = geplant, rot = verpasst), führt zur Woche.
- **Pause im Training:** schwebende Karte mit Verlaufsrahmen statt Leiste am Rand.

## 11i. Standardplan frei gestalten (14.12.2026, gebaut)

Rückmeldung aus dem Test: Der Standardplan war fest eingebaut, man konnte nur Workouts wählen oder Übungen ändern.

- **Seite „Standardplan"** (`/standardplan`, erreichbar über Plan und Woche): die normale Woche als Liste von Einträgen. Je Eintrag Wochentag, Uhrzeit und was: ein bestimmtes Workout (alle Vorlagen der gewählten Sportarten und eigene), ein Training, bei dem die App wählt, oder eine andere Sportart aus dem Profil als fester Termin (Pole Dance, Tanzen, Stretching). Einträge hinzufügen und entfernen, beliebig viele.
- **Ein Modell statt zwei:** Die Einträge sind die Standardwoche (`AvailabilityTemplate`), ein Eintrag kann jetzt ein festes Workout tragen (`templateId`). Zum Standardplan gehören genau die fest eingetragenen Workouts; `isStandard`, Platz und Wunschtag der Vorlagen werden beim Speichern daraus abgeleitet.
- **Speichern** gilt für alle neuen Wochen und ab heute auch für die laufende und die nächste Woche. Vergangene Tage und geloggte Trainings bleiben; von Hand geänderte Termine dieser beiden Wochen werden ersetzt.
- Solange der Plan nie selbst gespeichert wurde, bleibt alles wie bisher (eingebauter Plan, Calisthenics-Tausch nach Profil). Danach (`Settings.standardCustom`) gilt nur noch der eigene Plan.
- Stretching kann jetzt ein fester Termin sein; erledigt ist er durch eine Dehn-Runde am selben Tag.
- Grenze: zwei Einträge derselben Art am selben Tag lassen sich nicht speichern, weil die App „erledigt" je Tag und Art erkennt.

## 11j. Standardplan in zwei Schritten mit Vorschlag (14.12.2026, gebaut)

Rückmeldung: Den Plan zu entwerfen war zu umständlich, die Vorschläge der App kamen nicht zur Geltung.

- **Schritt 1, „Wann kannst du was?":** Leiste Mo–So, ein Tipp nimmt einen Tag dazu. Je Eintrag nur noch: Training (Gym oder Home) oder andere Sportart, Uhrzeit, verfügbare Zeit. Kein Workout an dieser Stelle.
- **Schritt 2, „Workouts":** „Workouts vorschlagen lassen" belegt alle Trainingstermine auf einmal (`engine/standardPlan.ts`, rechnet mit dem Wochenplaner über zwei gleiche Wochen ohne Vorgeschichte und nimmt die zweite; andere Sportarten zählen für die Erholung). Je Termin steht das Workout mit dem, was es an Sätzen bringt; über die Auswahl darunter lässt es sich ändern oder auf „Die App wählt jede Woche neu" stellen.
- Darunter die Wochenbilanz: „Alle Wochenziele sind erreicht" oder welche Gruppen unter Ziel bleiben.
- Zur Auswahl je Termin stehen nur Workouts für den Ort des Termins.

## 11k. Nichts mehr auf feste Wochentage zugeschnitten (14.12.2026, gebaut)

- Die Calisthenics-Einstellung „Statt der Home-Workouts (Di und Do abends)" ist entfernt. Wo die Workouts einer Sportart stehen, bestimmt allein der Standardplan; im Profil führt eine Taste dorthin. Wer die alte Einstellung gespeichert und noch keinen eigenen Plan hat, behält ihr Verhalten, bis er einen Plan speichert.
- Die Einrichtung hat einen fünften Schritt „Deine Woche": derselbe Zwei-Schritte-Editor wie unter Plan, er beginnt leer. Wer ihn überspringt, startet mit der Beispielwoche (Mo, Mi, Fr Gym; Di, Do zu Hause) und bekommt das im letzten Schritt gesagt.

## 11l. Startseite folgt dem Plan (14.12.2026, gebaut)

- Steht heute eine andere Sportart im Plan (Tanzen, Pole Dance, Stretching), zeigt die Startseite sie oben unter „Heute im Plan" mit der großen Taste „Starten".
- **Starten** lässt bei Tanzen und Pole Dance die Zeit mitlaufen (nur die Startzeit wird auf dem Gerät gemerkt, übersteht Schließen der App am selben Tag). **Beenden und eintragen** öffnet das Formular mit der gemessenen Dauer; es fehlt nur noch die Intensität. „Ohne Timer eintragen" trägt mit der geplanten Dauer nach. Bei Stretching führt „Starten" zu den Routinen.
- **Dauer beim Stretching (21.12.2026):** Vor dem Start einer Routine lässt sich die Dauer in Minuten einstellen (1–90). Die Haltezeiten aller Positionen werden im gleichen Verhältnis angepasst, auf 5 Sek. gerundet, mindestens 10 Sek. je Position. Die Wahl wird je Routine auf dem Gerät gemerkt.
- **Freies Stretching (21.12.2026):** `/dehnen/frei` zählt Dehnen ohne feste Übungen: Stoppuhr (Start, Pause, Beenden und speichern) oder Minuten nachtragen. Regionen sind freiwillig wählbar; die Zeit zählt dann für diese Regionen (gleichmäßig verteilt), sonst nur fürs Wochenziel. Gespeichert als Position `frei` bzw. `frei:<Region>`.
- **Eigene Routinen (21.12.2026):** `/dehnen/eigene` stellt aus der Positions-Bibliothek eine Routine zusammen (Name, Reihenfolge = Reihenfolge des Antippens), bearbeiten und löschen über den Stift in der Liste. Abgelegt in den Einstellungen (`stretchRoutines`), damit im Backup enthalten; sie laufen im normalen Timer samt Dauer-Einstellung.
- Steht heute kein Training im Plan, schlägt die Startseite von sich aus kein Workout vor: nur die Sportart, danach „… ist für heute eingetragen", an freien Tagen „Heute steht nichts in deinem Plan". Ein Workout gibt es auf Wunsch über eine Taste. An freien Tagen gilt das nur mit selbst gespeichertem Plan.
- Stehen Training und andere Sportart am selben Tag an, erscheinen beide.

## 11m. Körper-Grafik im Stil „Platten" (15.12.2026, gebaut)

- Die Belastungs-Grafik (Startseite, Stats) zeigt eine muskulöse Figur aus Muskel-Platten mit schmalen Fugen, ohne Umrisslinie; die Farbe einer Platte ist die Belastung, graue Platten sind unbelastet. Antippen wie bisher.
- Zwei Figuren, männlich und weiblich; Auswahl „Körperform" im Profil und im ersten Schritt der Einrichtung (`Settings.bodyForm`, ohne Angabe männlich). Die Wahl ändert nur die Darstellung.
- Die Formen liegen fertig berechnet in `src/ui/bodyShapes.ts`.
- Farbskala (15.12.2026 geändert): statt des Verlaufs Blau–Violett–Orange–Gelb vier klare Stufen in einem Farbton, je heller desto mehr: grau (nichts), dunkles Braun (angefangen), Orange (ab der Hälfte des Wochenziels), helles Gelb (Ziel erreicht); Legende mit Worten.

## 11n. Neutraler Start (15.12.2026, gebaut)

Die App ist nicht mehr auf eine Person zugeschnitten. Gilt für neue Installationen und nach „Alles zurücksetzen"; vorhandene Daten bleiben, wie sie sind.

- Die Standardwoche fängt leer an (vorher Mo/Mi/Fr morgens Gym, Di/Do abends Home). Die Einrichtung fragt die Woche ab; ohne Plan schlägt die Startseite jeden Tag ein passendes Workout vor.
- Die mitgelieferten Workouts sind eine Bibliothek ohne festen Wochentag und ohne Vorliebe („gern").
- Die Wochenziele sind gleich verteilt: große Gruppen 8–10 Sätze (Rücken, Brust, Quads, Hamstrings, Glutes), mittlere 6–8, kleine 4–6. Schwerpunkte setzt jede Person unter Ziele.
- Plan und Ziele erklären den Zustand ohne Standardplan, statt eine Beispielwoche zu zeigen.
- Die frühere Beispielwoche und die ungleich verteilten Ziele leben nur noch als Test-Daten in `src/seed/example.ts`.
- Gewichtsweste (15.12.2026): steht in der Equipment-Liste. Ohne Weste heißen die Westen-Übungen ohne den Zusatz „(Weste)" und zählen als Körpergewicht („Zusatz kg"). Wer schon mit Zusatzgewicht an Westen-Übungen trainiert hat, bekommt die Weste beim nächsten Start einmalig von selbst angekreuzt (`Settings.vestChecked`).
- Startseite am Tag mit Training und Sport: oben steht, was laut Plan früher dran ist.

- Nachtrag 26.12.2026: Langhantel und SZ-Stange als Equipment für zu Hause. Langhantel schaltet zu Hause frei, was ohne Ständer und Bank geht (rumänisches Kreuzheben, Kreuzheben, vorgebeugtes Rudern, Military Press, Curls, Hip Thrust, French Press); SZ-Stange Curls und French Press. Kniebeuge und Bankdrücken bleiben im Gym.

## 11o. Workouts passen sich dem Equipment an (15.12.2026, gebaut)

- Mitgelieferte Home-Workouts zeigen keine Übung mehr, für die zu Hause das Equipment fehlt (`engine/fit.ts`). Sie wird gegen die ähnlichste machbare Übung getauscht, die noch nicht im Workout steht; Sätze bleiben, der Wiederholungsbereich kommt von der neuen Übung. Ohne Ersatz und bei Skill-Stufen (Front Lever ohne Stange) entfällt die Übung.
- Die Anpassung passiert beim Laden und wird nie gespeichert: mit dem Equipment im Profil kommt das Original zurück. Sie gilt überall (Startseite, Plan, Woche, Vorschlag für den Standardplan, Volumen, Tipps).
- Workout und Vorschau zeigen den Hinweis „An dein Equipment angepasst: …" mit Link zum Profil. Beim Bearbeiten sieht man das gespeicherte Original.
- Unberührt: eigene Workouts, Gym-Workouts, laufende und vergangene Trainings; ohne Equipment-Angabe bleibt alles, wie es ist.

## 11p. Anpassungen am Workout eines Termins bleiben (15.12.2026, gebaut)

Wunsch: Wer das heute anstehende Workout in der Vorschau anpasst und zurück zur Startseite geht, verlor die Änderung. Sie soll bleiben und in der Woche sichtbar aufs Wochenziel wirken.

- Gehört die Vorschau zu einem Termin (Empfehlung aus dem Wochenplan auf der Startseite, „Workout ansehen" in der Woche), wird jede Änderung an den Übungen sofort am Termin gespeichert (`Slot.custom`: das angepasste Workout und die Übungen davor). Die Vorlage bleibt unberührt.
- Der Wochenplaner nimmt das angepasste Workout für diesen Termin als gesetzt: Es wird weder getauscht noch gekürzt, und seine Sätze zählen in „Volumen am Ende der Woche" und in der Planung der übrigen Termine. Dauert es länger als der Termin, steht das als Hinweis in der Woche.
- Startseite und Woche kennzeichnen es mit „(angepasst)"; „Starten" beginnt das angepasste Workout.
- Zurück zur Vorlage: „Zurücksetzen" in der Vorschau oder „Anpassung verwerfen" am Termin. Die Anpassung fällt auch weg, wenn für den Termin ein anderes Workout festgelegt, wieder automatisch geplant oder der Ort gewechselt wird.
- Der Name aus der Vorschau wird ebenfalls am Termin gespeichert.
- Unverändert: Vorschläge ohne Termin (die weiteren Optionen auf der Startseite) lassen sich weiter nur für das eine Training anpassen.

## 11q. Startseite: Tage zum Wischen statt Muskelkater und „Letzte Trainings" (15.12.2026, gebaut)

- „Muskelkater melden" und „Letzte Trainings" stehen nicht mehr auf der Startseite.
- Statt der festen Wochenleiste gibt es „Deine Tage": eine Leiste zum Wischen, vier Wochen zurück bis Ende nächster Woche, wochenweise einrastend. Der Punkt zeigt gemacht (grün), geplant (grau) oder verpasst (rot).
- Ein Tipp auf einen Tag zeigt darunter seine Aktivität: Trainings und Einheiten mit Uhrzeit, Dauer und Sätzen bzw. Intensität (führt zum Training), dazu geplante, abgesagte und verpasste Termine (führt zur Woche). Heute ist vorgewählt.

## 11r. Supersätze nach Wunsch (15.12.2026, gebaut)

- Im Profil unter „Über dich": Supersätze Ja / Manchmal / Nein (`Settings.supersets`, ohne Angabe Ja).
- Ja: mitgelieferte Workouts behalten ihre Supersätze. Manchmal: je Workout bleibt nur der erste Supersatz, die übrigen Übungen laufen nacheinander. Nein: kein Supersatz.
- Übungen, Reihenfolge und Sätze bleiben gleich. Wie die Equipment-Anpassung wird nichts gespeichert, die Wahl lässt sich jederzeit ändern.
- Eigene Workouts und von Hand verbundene Supersätze (Vorschau, Bearbeiten) bleiben unberührt. Die Zeitschätzung rechnet Supersätze nicht ein und ändert sich deshalb nicht.

## 11s. Feedback vom 18.12.2026 (gebaut)

- **Beinbeuger raus aus „Oberkörper komplett":** Die Übung steht jetzt in „Beine + Ziehen" (vor dem Wadenheben), ihren Platz im Supersatz D nimmt Trizepsdrücken am Kabel ein. Wochensätze des Standardplans: Hamstrings weiter 7, Trizeps 12 statt 10. Vorhandene Datenbanken werden beim nächsten Start einmalig umgestellt (`syncUpperBodyTemplate`, `Settings.upperBodyFixed`), solange die beiden Workouts noch die mitgelieferten sind.
- **Zurück ins laufende Training:** Auf jeder Seite mit Navigation steht über der Leiste „Training läuft · Zeit · Name · Zurück" (`App.tsx`); die Startseite behält ihre eigene Karte.
- **Mitteilung im Hintergrund:** Läuft ein Training und die App ist nicht vorn, steht eine stille Mitteilung „Training läuft: …"; ein Tipp öffnet das Training (Service Worker schickt `pumpi-open` an die App). Das Training fragt einmal nach der Erlaubnis (`Settings.notifyAsked`), abschaltbar unter Daten → Training (`Settings.workoutNotify`). Nur im installierten Build, auf dem Handy ungeprüft.
- **RIR und „+ Satz" nicht mehr verdeckt:** Die Pausen-Leiste lag über dem Inhalt und fing Tipps auf RIR-Knöpfe und „+ Satz" ab. Sie steht jetzt in einem eigenen Platz unter dem scrollenden Inhalt (`#leiste-unten`), der zuletzt geloggte Satz samt RIR-Auswahl wird ins Bild gescrollt.
- **Filter als Auswahlliste:** Beim Ersetzen und Hinzufügen einer Übung ist die Muskelgruppe eine Auswahlliste statt einer Leiste zum Wischen.
- **Startseite ruhiger:** Unter der Empfehlung steht nur noch „Etwas anderes machen"; dahinter liegen die weiteren Vorschläge, „Heute auslassen", „Andere Vorlage" und „Freies Workout". Der Erklärsatz zu „Starten" ist entfallen.
- **Vorschläge ohne Überschuss:** Empfehlung und Wochenplaner zählten nur, was einer Gruppe zum Ziel fehlt; Sätze über die Obergrenze kosteten nichts. Mit hohen Zielen für Arme und Schultern landete der Rücken so bei 19–20 Sätzen (Ziel 12–16), während Brust und Trizeps unter Ziel blieben. Jetzt kostet jeder Satz über der Obergrenze (`W.overshoot` je Termin, `W_WEEK.overshoot` in der Wochenbewertung). Grenze: Die mitgelieferten Workouts haben 2 Sätze je Übung; Ziele wie 12 Sätze seitliche Schulter erreicht der Planer damit in 5 Terminen nicht, er fügt keine Sätze hinzu.
- **Feinabstimmung der Woche (`src/engine/tune.ts`):** Ziel ist, dass alle Muskelgruppen ähnlich nah an ihr Ziel kommen, statt dass eine voll ist und eine andere bei 60 % hängt. Das geht nicht über die Auswahl allein, weil die Workouts fest 2 Sätze je Übung haben. Nach der Auswahl legt der Wochenplaner deshalb Sätze nach: Immer die Gruppe, die im Verhältnis zu ihrem Ziel am weitesten zurückliegt, bekommt einen Satz bei einer Übung, die schon im Plan steht; fehlt eine passende Übung, kommt eine ans Ende eines Workouts. Grenzen: höchstens 4 Sätze je Übung, kein Workout länger als sein Termin, keine Gruppe über ihre Obergrenze, nichts für nicht erholte Muskeln oder die Hauptmuskeln eines Kurses später am selben Tag, neue Übungen nur in Workouts desselben Körperbereichs (keine Bein-Übung ins Oberkörper-Workout; Rumpf passt überall), bei selbst gewählten Workouts nur Sätze, von Hand angepasste Workouts bleiben unberührt. Sätze werden nie gestrichen. Nichts wird gespeichert (`WorkoutTemplate.tuned` nur zur Laufzeit); Woche, Startseite und Vorschau zeigen „Für deine Wochenziele ergänzt: …". Abschaltbar unter Daten → Training (`Settings.autoTune`). Gilt für den Wochenplan, nicht für Vorschläge ohne Termin auf der Startseite.
- **Woche, zweite Runde (18.12.2026):** Erledigte Termine haben „Training ansehen" bzw. „Einheit ansehen"; der Rückweg aus dem Training führt zur Woche. Ein für die Zeit gekürztes Workout bekommt von der Feinabstimmung nichts dazu, „(gekürzt)" und „(Sätze ergänzt)" stehen damit nie am selben Workout.
- **Workouts neu vorschlagen (Woche, 18.12.2026):** Knopf unter den Terminen. Die offenen Termine der Woche werden rein nach den Zielen geplant (`Settings.goalWeeks`, `optimizeWeek` in `db/week.ts`, `ScoreContext.goalsOnly`): Standardplan, fester Wochentag, Vorlieben und Wiederholungs-Abzug zählen nicht, frisch zusammengestellte Workouts sind gleichberechtigt; danach läuft die Feinabstimmung. Selbst gewählte und angepasste Workouts der offenen Termine fallen dabei weg (mit Rückfrage). Der Planer rechnet beide Varianten und übernimmt die neue nur, wenn sie die Ziele gleichmäßiger trifft (`unevenness`: Summe der quadrierten Anteile, die je Gruppe fehlen oder über der Obergrenze liegen) und die schwächste Gruppe dabei nicht schwächer wird; sonst bleibt der gewohnte Plan und die Woche sagt das. „Wieder wie gewohnt planen" nimmt es zurück. Der Plan bleibt wie immer berechnet, nicht gespeichert: Er passt sich weiter an, wenn ein Training dazukommt oder ausfällt.
- **Vergangenes Training bearbeiten (18.12.2026):** Das Resümee eines beendeten oder abgebrochenen Krafttrainings hat „Training bearbeiten". Es öffnet dieselbe Ansicht wie im Training, ohne Uhr, Pause und Mitteilungen: Sätze abhaken oder zurücknehmen, RIR setzen, Sätze und Übungen hinzufügen, überspringen, Notiz ändern. Nachgetragene Sätze bekommen als Zeitpunkt das Ende des Trainings, damit sie im richtigen Wochenfenster und bei der Erholung zählen. Einheiten (Pole, Tanzen) und Dehn-Runden lassen sich so nicht bearbeiten.
- **Zeit auf der Startseite (18.12.2026):** Auswahl von 15 bis 90 Minuten, bis 45 in 5er-Schritten, darüber in 10er-Schritten (vorher 15, 20, 30, 40, 60).

## 11t. Einfache Ansicht (18.12.2026, gebaut)

Anlass: Start, Woche und Plan zeigten überall Zahlen und Begründungen; wer die App nicht mit aufgebaut hat, war überfordert. Im Profil unter „Über dich" steht „Ansicht: Einfach / Ausführlich" (`Settings.simpleView`). Neue Installationen starten einfach, vorhandene bleiben ausführlich, bis man umschaltet. Nichts geht verloren: Was die einfache Ansicht weglässt, steht in der Vorschau des Workouts, unter Stats oder hinter einem Tipp.

- **Start:** Die Empfehlung zeigt nur Ort, Dauer, Name und Zahl der Übungen, ohne Begründung, Satz-Chips und Feinabstimmungs-Hinweis. Kommt sie aus dem Wochenplan, entfällt die Wahl von Ort und Zeit. Block-Zähler und „Volumen, letzte 7 Tage" entfallen.
- **Woche:** Termine zeigen Name, Zeit und Dauer, ohne Satz-Chips und ohne „(gekürzt)" / „(Sätze ergänzt)". Hinweise des Planers und „Volumen am Ende der Woche" sind eingeklappt. „Workouts neu vorschlagen", „Als Standardwoche speichern" und „Zurücksetzen" entfallen.
- **Plan:** „Wochenvolumen im Standardplan" ist eingeklappt.
- **Für beide Ansichten:** Die Bibliothek im Plan zeigt immer nur einen Ort (Gym oder Home), die Liste ist damit etwa halb so lang.

## 11u. Name für zusammengestellte Workouts (18.12.2026, gebaut)

Ein zusammengestelltes Workout heißt nicht mehr „Zusammengestellt", sondern nach seinem Inhalt (`workoutName` in `engine/generate.ts`). Gezählt werden die Hauptmuskeln der Übungen in sechs Bereichen (Beine, Rücken, Brust, Schultern, Arme, Core). Ein Bereich ab 60 % gibt den Namen allein: Leg Day, Back Day, Chest Day, Shoulder Day, Arm Day, Core Day. Zwei Bereiche ab zusammen 75 % heißen nach beiden, der größere zuerst, z. B. „Back + Shoulders" oder „Chest + Arms". Beine und Oberkörper mit je mindestens 25 % heißen „Leg Day + Pull", „Leg Day + Push" oder „Full Body"; ohne Beine „Pull Day", „Push Day" oder „Upper Body". Bereits gespeicherte Trainings behalten den alten Namen.

Geändert am 29.12.2026: Die Namen sind schlicht und englisch wie bei den mitgelieferten Workouts. Die früheren Spaßnamen (Breites Kreuz, Brustpanzer, Schulterfeuer, Armschmiede, Stahlmitte, V-Form, Klimmzug-Kraft, Brust & Kreuz, Breite Front, Strandfigur, Ärmelsprenger, Fundament, Rundumschlag, T-Shirt-Füller) entfallen.

Die mitgelieferten Workouts tragen schlichte englische Namen: Full Upper Body, Pull + Biceps, Legs + Push, Push + Triceps, Legs + Pull, Full Body Gym, Full Body Home, Upper Body Home, Arms + Shoulders, Quick Legs Gym, Legs Home; Push, Pull, Upper, Lower und Express bleiben. Vorhandene Datenbanken werden einmalig umbenannt (`syncTemplateNames`, Merker `Settings.namesRenamed`), aber nur, wo noch der alte Name steht.

## 11v. Reihenfolge der Muskelgruppen frei wählbar (18.12.2026, gebaut)

Unter Plan → Ziele gibt es den aufklappbaren Abschnitt „Reihenfolge der Muskelgruppen": Zeile gedrückt halten (0,3 s) und ziehen, oder die Pfeile benutzen (`ui/ReorderList.tsx`). Gespeichert wird in `VolumeTarget.order`; alle Volumen-Anzeigen folgen dieser Reihenfolge. Die Abschnitte der Ziele-Seite selbst (Drücken, Ziehen, Beine, Rumpf) bleiben fest. Neue Installationen starten mit Oberkörper vor Beinen: Brust, Rücken, Schultern, Bizeps, Trizeps, Quads, Hamstrings, Glutes, Waden, Core. Vorhandene behalten ihre Reihenfolge, bis man sie ändert.

Nachtrag am selben Tag: Dasselbe Halten und Ziehen geht direkt in den Volumen-Balken (`ui/VolumeBars.tsx`, gemeinsame Logik in `ui/useHoldReorder.ts`), also auf Start, Woche, Plan, in der Vorschau und im Resümee. Zeigt eine Ansicht nur einen Teil der Gruppen, tauschen nur die sichtbaren die Plätze (`reorderTargets`).

## 11w. Warm-up vor dem Workout (24.12.2026, gebaut)

In der Vorschau („Workout ansehen und anpassen") steht über den Übungen die Taste „Warm-up hinzufügen". Die App schlägt dann ein Warm-up vor, das zu den Übungen des Workouts passt (`engine/warmup.ts`, reine Funktion):

1. Puls hochbringen: im Gym Rudergerät, Crosstrainer oder Rad, zu Hause Hampelmänner, Laufen auf der Stelle oder Seilspringen (1:30 bis 3 Min.).
2. Bewegen, was gleich arbeitet: Die Muskeln des Workouts werden nach Sätzen gewichtet (Hauptmuskel 1, Nebenmuskel 0,5) und fünf Bereichen zugeordnet (Schulter, Rücken, Hüfte, Beine, Rumpf). Aus 19 Bewegungen kommen die passendsten, verteilt auf die Bereiche. Bewegungen mit Band oder Stange gibt es zu Hause nur mit dem Equipment.
3. Einstieg in die erste Übung: mit Gewicht ein bis zwei leichte Sätze (halbes Gewicht × 8, drei Viertel × 4), sonst ein lockerer Satz. Ist das Gewicht vom letzten Mal bekannt, stehen im Training die Kilos dabei (`rampWeights`).

Dauer wählbar: 5, 7 oder 10 Minuten (Standard 7). „Anderer Vorschlag" mischt die Auswahl. Der Vorschlag folgt der Übungsliste: Wer Übungen tauscht, bekommt das passende Warm-up. Die Wahl (an/aus, Dauer) merkt sich die App in `Settings.warmup`; wer es einmal dazugenommen hat, sieht es in der nächsten Vorschau gleich wieder.

Im Training steht das Warm-up als Karte über den Übungen: Schritte abhaken, die Karte klappt zu, wenn alles erledigt ist; „Warm-up weglassen" nimmt es heraus. Wer direkt startet (ohne Vorschau), kann es im Training dazunehmen, solange noch kein Satz geloggt ist. Gespeichert in `Session.warmup` (Schritte und Haken). Das Warm-up zählt nicht als Satz, nicht ins Volumen und nicht in die Progression; seine Zeit bleibt aus der gelernten Trainingsdauer heraus. Im Resümee steht „mit Warm-up".

Bewegungen, Umfänge und Hinweistexte sind ein Vorschlag von Claude und inhaltlich nicht vom Nutzer geprüft.

## 11x. Startseite zeigt immer das Workout aus dem Wochenplan (24.12.2026, gebaut)

Fehler aus dem Gebrauch: In der Woche stand „Calisthenics Skills", auf der Startseite „Upper Body Home". Ursache: Das Workout des heutigen Termins stand auf der Startseite nur vorn, solange Ort und Zeit der Startseite genau zum Termin passten. Wer dort am selben Tag einmal Ort oder Zeit angetippt hatte (die Wahl gilt bis Mitternacht), bekam stattdessen den freien Vorschlag der App, ohne Hinweis und teils ohne Weg zurück (Termin-Dauern, die nicht in der Auswahlliste stehen).

Jetzt gilt: Steht heute ein offener Trainingstermin im Wochenplan, ist dessen Workout immer die Empfehlung. Ort und Zeit stehen dann unter „Etwas anderes machen" und gelten nur für die anderen Vorschläge. Ohne Termin bleibt alles wie bisher.

## 11y. „Workouts neu vorschlagen" auch in der einfachen Ansicht (24.12.2026, gebaut)

Die Taste unter den Terminen der Woche war in der einfachen Ansicht ausgeblendet. Sie steht jetzt in beiden Ansichten da, samt Rückfrage bei selbst gewählten oder angepassten Workouts.

## 11z. Stoppuhr für alles auf Zeit (24.12.2026, gebaut)

Im Training gibt es eine Stoppuhr-Leiste am unteren Rand, am selben Platz wie die Pause (`features/session/Stopwatch.tsx`). Sie beginnt mit 3 Sekunden Vorlauf zum Hinstellen, gibt einen Ton beim Loslaufen und beim Ziel (wenn der Pausen-Ton an ist) und vibriert am Ziel.

- Übungen auf Zeit (`unit: 'seconds'`, z. B. Plank, Dead Hang, L-Sit, Handstand, Front Lever): Unter dem nächsten offenen Satz steht „Stoppuhr starten". Die Uhr zählt hoch, Ziel ist die eingestellte Sekundenzahl. „Stopp" trägt die gestoppte Zeit als Satz ein, danach läuft die Pause wie gewohnt. Von Hand eintragen geht weiter.
- Warm-up: Schritte auf Zeit (der lockere Teil am Anfang und alles mit Sekunden-Vorgabe) haben eine Uhr-Taste neben dem Haken. Die Uhr läuft herunter und hakt den Schritt am Ende von selbst ab; „Fertig" beendet früher.

Stretching hatte schon vorher eine eigene Uhr je Position (`StretchPlayerPage`, freies Dehnen).

## 11za. Skill-Bibliothek (24.12.2026, gebaut)

Wunsch: Auf der Skills-Seite unten eine Taste, mit der man Skills aus einer Bibliothek hinzufügt, sortiert von Anfänger bis Fortgeschritten.

- **Bibliothek:** Jeder Skill hat eine Schwierigkeit (`level`: Anfänger, Mittel, Fortgeschritten; gemeint ist das Ziel der Leiter) und einen Satz Beschreibung (`about`). Calisthenics bringt 10 Skills mit: Erster Klimmzug, Dips, L-Sit, Handstand (Anfänger); Pistol Squat, Handstand-Liegestütz, Dragon Flag (Mittel); Muscle-up, Front Lever, Planche (Fortgeschritten). Dafür 11 neue Übungen mit Anleitung und Skizze. Einstufung, Stufen und Ziele sind selbst gewählt und nicht von einer Trainerin oder einem Trainer geprüft.
- **Meine Skills:** `Settings.mySkills` hält die Skills, an denen man arbeitet. Fehlt der Wert, gilt die bisherige Auswahl (`starter`: L-Sit, Handstand, Pistol Squat, Front Lever); für bestehende Nutzer ändert sich nichts. Startseite, Aufstiegs-Hinweis und die Equipment-Anpassung (`engine/fit.ts`) arbeiten nur mit den eigenen Skills.
- **Hinzufügen:** „Skill hinzufügen" unten auf der Skills-Seite öffnet die Bibliothek (ohne die eigenen Skills, gruppiert nach Schwierigkeit). Ein Tipp auf einen Skill zeigt die Leiter mit der Frage „Wo steigst du ein?"; vorgewählt ist die erste Stufe bzw. die höchste, die schon in einem Workout steht. `addSkill` setzt die Stufe (tauscht dabei wie beim Aufsteigen vorhandene Stufen-Übungen in den Workouts) und hängt die Übung mit 3 Sätzen an „Calisthenics Skills" an, falls noch keine Stufe der Leiter in einem Workout steht.
- **Entfernen:** „Nicht mehr üben" auf der Karte. Die Stufe bleibt gemerkt; die Übung verschwindet nur aus „Calisthenics Skills", in anderen Workouts bleibt sie als normale Übung.
- **Noch offen:** Skizzen und Anleitung direkt in der Bibliothek ansehen; Skills für Pole; Back Lever, Human Flag, einarmiger Klimmzug.

## 11zb. Reiter „Körper" in Stats: Gewicht und Körpermaße (24.12.2026, gebaut)

- Stats hat oben zwei Reiter: „Training" (alles Bisherige) und „Körper".
- „Körper" enthält das Körpergewicht (unverändert, nur umgezogen) und neu die Körpermaße: Umfang in cm für Schultern, Brust, Taille, Hüfte, Oberarm, Unterarm, Oberschenkel, Wade. Stelle wählen, Wert eintragen; darunter Messhinweis, Verlauf als Linie und die letzten fünf Werte mit Löschen. „Alle Maße im Überblick" zeigt je Stelle den letzten Wert und die Änderung seit dem ersten Eintrag.
- Daten: neue Tabelle `bodyMeasures` (Datenbank-Version 2), ein Wert je Stelle und Tag. Sie steckt in der Sicherung; ältere Sicherungen ohne die Tabelle lassen sich weiter einspielen.
- Noch offen: links und rechts getrennt, Körperfett, Fotos.

## 11zc. Liegestützgriffe und Parallettes getrennt (24.12.2026, gebaut)

Im Equipment standen beide unter einem Punkt. Jetzt: „Liegestützgriffe" (`griffe`, niedrig) und „Parallettes oder Stützbarren" (`parallettes`, höher). Wer den alten Punkt angekreuzt hatte, hat weiter „Liegestützgriffe" und kreuzt Parallettes selbst an. Übungen „an Griffen" gehen mit einem von beiden (`HOME_NEEDS` kennt jetzt Alternativen). Noch keine Übung verlangt ausdrücklich Parallettes; das kommt mit Übungen, die die Höhe brauchen.

## 13. Flexibility & Conditioning (Fazit vom 26.12.2026, Phase 1 gebaut)

Wunsch (Fazit der Freundin, 19 Punkte): Das Stretching-Modul soll zu einem System für Beweglichkeit, aktive Flexibilität und sportartspezifische Kraft werden (Ballett, Akrobatik, Turnen, RSG, Pole Dance, Gardetanz). Die bisherigen Routinen sind zu kurz, zu einseitig und für Fortgeschrittene zu leicht. Es soll auf dem Vorhandenen aufbauen (Übungen, Generator, Editor, Player, Skills, Wochenplan, Auswertung, Historie) und keine zweite Übungsdatenbank brauchen.

**Was das Fazit verlangt, in Kürze:**

- **Methoden**, mehrere je Übung: passiv, aktiv, dynamisch, statisch, PNF, Kraft am Bewegungsende, exzentrisch, Dehnen unter Last, Kompression, Gelenkmobilität, isometrisch, Stabilität, Balance.
- **Übungen** (Ziel 100–150): deutscher und englischer Name, Ablauf, Fehler, Sicherheit, Methoden, Technik-Schwierigkeit und körperliche Belastung getrennt, Varianten, aktiv arbeitende und gedehnte Muskeln getrennt. Ein passiv gedehnter Muskel zählt nicht als trainiert.
- **Workouts** in Phasen (Warm-up, Mobilisation, Aktivierung, aktive Beweglichkeit, Kraft im großen Radius, gezieltes Dehnen, Skill, Cooldown), 15 bis 60 Minuten, Dauer aus Sätzen, Haltezeiten, Seitenwechseln und Pausen gerechnet. 16 Workouts sind genannt (Front Split, Middle Split, Pancake, Backbend, Ballet Feet, Turnout, …).
- **Ziele und Skills:** Beweglichkeitsziele im Profil (Spagate, Pancake, Brücke, Turnout, Point, …), Skill-Leitern mit parallelen Voraussetzungen, Aufstieg nicht nach Minuten.
- **Messwerte:** Bodenabstand, Winkel, aktive und passive Amplitude getrennt, links/rechts, Dehnintensität, Beschwerden, optional Fotos.
- **Einstufung getrennt:** Erfahrung, aktueller Trainingszustand, Intensität der Einheit.
- **Planung:** Generator nach Zielen, Zeit, Equipment und Erholung; Abstimmung mit Kraft, Calisthenics, Pole und Tanzen; Belastungsarten getrennt, keine Umrechnung von Dehn-Minuten in Sätze.
- **Sicherheit:** Übungen und Bewegungsmuster sperren, Alternativen, Abbruch bei Warnzeichen.
- **Reihenfolge laut Fazit:** 1 Grundlagen, 2 Inhalte, 3 Ziele und Fortschritt, 4 Planung, 5 Optimierung.

**Vorgabe des Nutzers (26.12.2026):** Am eigenen Krafttraining und an der eigenen Version ändert sich nichts. Alles Neue hängt am Stretching-Modul.

**Phase 1, gebaut:**

- **Eine Übungsdatenbank:** Flexibility-Übungen sind normale `Exercise`-Einträge mit dem Zusatzfeld `flex` (`FlexMeta`: Methoden, gedehnte Muskeln, Region, Seiten, Technik 1–5, Belastung 1–5, Pause, Ablauf, Hinweis, Sicherheit, englischer Name). Aktiv arbeitende Muskeln stehen in `primaryMuscles`/`secondaryMuscles` und zählen als Sätze, gedehnte nur in `flex.stretched` und zählen nicht.
- **Getrennt vom Krafttraining:** Übungen mit `flex` und Vorlagen mit `sport: 'stretching'` stehen in Kraft-Auswahl, Übungsliste, Plan, Empfehlung, Generator und Wochenplaner nicht zur Wahl (`exerciseActive`, `activeTemplates`). Sie kommen nur mit Stretching im Profil in die Datenbank.
- **Phasen:** `TemplateExercise.phase`; Vorschau und Player zeigen die Phasen als Überschriften.
- **Ein Player für alles:** Ein Flexibility-Workout läuft im Trainingsplayer. Für Übungen mit `flex`: kein Gewichtsfeld, keine RIR-Abfrage, eigener kurzer Hinweis (Methoden), eigene Pause je Übung, Stoppuhr als Countdown; bei beidseitigen Halteübungen läuft nach der linken Seite die rechte von selbst an, eingetragen wird ein Satz („je Seite"). Für Kraftübungen ist der Player unverändert.
- **Zählt als Stretching:** Die Einheit trägt `sport: 'stretching'` und von Anfang an `activity`; damit zählt sie nicht für Block, Deload, Trainingsquote und Termine des Krafttrainings. Beim Beenden oder Abbrechen stehen Dauer und geübte Zeit je Übung drin (`stretch`), das zählt ins Minuten-Ziel der Woche und in die Regionen. Wiederholungen gehen mit geschätzten Sekunden ein.
- **Inhalt zum Testen:** 16 Übungen und das Workout „Front Split Intensive" (ca. 40 Min.: Warm-up 5, aktive Beweglichkeit 8, Kraft 8, Dehnen 11, Skill 6, Cooldown 2). Auswahl, Zeiten und Einstufungen sind selbst gewählt und nicht von einer Trainerin oder einem Trainer geprüft.
- **Stretching-Seite:** neuer Bereich „Strength & Flexibility" mit Vorschau (Dauer, Phasen, gedehnte und aktiv arbeitende Muskeln, Anleitung je Übung).
- Keine Umstellung der lokalen Datenbank nötig: die bisherigen Dehn-Positionen und Routinen bleiben, wie sie sind.

**Noch offen:**

- Phase 1: Workout vor dem Start anpassen (Dauer, Übungen tauschen), im Player eine leichtere Variante wählen, Dehnintensität statt RIR abfragen, Skizzen zu den Übungen, die alten Dehn-Positionen in die Übungsdatenbank überführen.
- Phase 2: die übrigen Übungen und Workouts (Inhalte kommen von der Freundin oder werden von ihr geprüft), Editor für eigene Flexibility-Workouts.
- Phase 3 bis 5: Beweglichkeitsziele, Skills mit parallelen Voraussetzungen, Messwerte, Einstufung in drei Stufen, Sperren, Generator, Erholung und Wochenplanung.

### 13b. Ergänzungen der Freundin vom 26.12.2026 (drei Papiere), in den Plan eingeordnet

**Papier 1, Workouts und Zuordnung:**

- Calisthenics, „Compression & Press" (9): Compression Strength Basics (20 Min.), Pike Compression Intensive (30), Straddle Compression Intensive (30), L-Sit & V-Sit Training (30), Press to Handstand Preparation (35), Straddle Press Training (40), Pancake & Active Compression (35), Handstand Strength & Mobility (40), Advanced Compression & Press (45).
- Flexibility, „Active Flexibility & Compression" (6 davon): Compression Strength Basics, Pike Compression Intensive, Straddle Compression Intensive, Pancake & Active Compression, Press to Handstand Preparation, Handstand Strength & Mobility.
- Tanzen, „Ballet Conditioning" (8): Ballet Turnout – Kraft & Beweglichkeit, Ballet Point & Foot Strength, Relevé & Balance, Arabesque & Penché Training, Développé & Active Leg Flexibility, Grand Battement & Kick Training, Ballet Posture & Core Stability, Ballet Full Body Conditioning.
- Ein Workout kann mehreren Sportarten und Kategorien zugeordnet sein (Compression unter Calisthenics und Flexibility, Ballett unter Tanzen und ggf. Flexibility).

**Papier 2, Skills und Ziele:**

- Calisthenics: Pull-up, Muscle-up, L-Sit, V-Sit, Front Lever, Handstand, Press to Handstand, Pistol Squat.
- Flexibilität: Längsspagat links, Längsspagat rechts, Seitspagat, Pancake, Pike, aktive Beinbeweglichkeit, Schulterbeweglichkeit, Brücke.
- Ballett: Ballet Turnout, Ballet Point, Relevé Balance, Arabesque, Penché, Développé, Y-Scale.
- Akrobatik: Radschlag, Needle Scale, Scorpion, Bridge Kickover, Bogengang vorwärts, Bogengang rückwärts.

**Papier 3, Anpassung des Stretching-Moduls:**

- Umbenennung in „Flexibility & Mobility".
- Drei Arten: leichtes Stretching, intensives Flexibilitätstraining, aktives Flexibilitäts- bzw. Compression-Training.
- Muskelbelastung und Erholungsbedarf nach Methode und Intensität.
- Kraftwirksame Übungen zählen weiter ins Krafttrainingsvolumen.
- Workouts, die zu mehreren Sportarten gehören, zählen in der Statistik nur einmal.
- Kurze Dehn-Routinen nach dem Krafttraining bleiben.
- Wochenziel in Minuten bleibt, optional dazu ein Einheitenziel.
- Optional eigene Trainingsschwerpunkte wählen.
- Einfache Ansicht: ausführliche Erklärungen hinter ⓘ statt dauerhaft sichtbar.

**Einordnung in die Phasen:**

- **Phase 1 (Grundlagen), Schritt A, gebaut am 26.12.2026:**
  - Modul heißt „Flexibility & Mobility" (Profil, Startseite, Seite). Die Kennung im Code bleibt `stretching`, gespeicherte Daten bleiben gültig.
  - Drei Arten als `WorkoutTemplate.flexKind` (`intensiv`, `aktiv`); die Dehn-Routinen mit Timer sind das leichte Stretching. Die Seite ist danach gegliedert; die Erklärung je Art steht in der einfachen Ansicht hinter ⓘ, in der ausführlichen als Zeile darunter.
  - Mehrere Sportarten je Workout: `WorkoutTemplate.sports` (weitere Sportarten) und `category`. Das Workout gibt es nur einmal in der Datenbank und es wird als eine Einheit gespeichert, zählt also in jeder Statistik einmal (Minuten bei Flexibility & Mobility, Sätze der aktiv arbeitenden Muskeln im Wochenvolumen). Es kommt in die App, sobald eine seiner Sportarten im Profil steht. Unter Calisthenics steht es auf der Skills-Seite im Abschnitt „Compression & Press"; die Startseite, der Plan, die Empfehlung und der Wochenplaner ändern sich dadurch nicht.
  - Optionales Einheitenziel pro Woche neben dem Minuten-Ziel (`ProfileEntry.sessionsPerWeek`, 0 = aus).
  - Erster Inhalt: „Compression Strength Basics" (ca. 20 Min.).
  - Schon erfüllt: kraftwirksame Übungen zählen ins Volumen (nur aktiv arbeitende Muskeln); die kurze Dehn-Runde nach dem Krafttraining bleibt.
- **Phase 1, Schritt B, gebaut am 26.12.2026:**
  - **Intensität statt RIR:** Nach jedem Satz einer Flexibility-Übung fragt der Player „leicht, mittel, stark" (`SetLog.feel`), bei passiven Übungen als „Dehnung", bei aktiven als „Anstrengung". Freiwillig; Erklärung in der einfachen Ansicht hinter ⓘ.
  - **Leichtere Variante:** Übungen mit `flex.easier` haben im Player den Schalter „Leichtere Variante"; gewählt steht der Text darunter, gemerkt wird es für die Einheit (`Session.flexEasier`). Texte gibt es für alle Übungen mit Technik ab 2 oder Belastung ab 3.
  - **Vor dem Start anpassen:** In der Vorschau „Kurz / Normal / Lang" (kurz: je Übung ein Satz weniger, keine fällt weg; lang: ein Satz mehr bei aktiver Beweglichkeit, Kraft, Dehnen und Skill, höchstens 4) und je Übung ein Minus zum Weglassen (`adjustFlex`). Gilt nur für diese Einheit. Übungen tauschen geht wie bisher im Player.
  - **Als eigenes Workout speichern:** Die eingestellte Fassung lässt sich unter eigenem Namen speichern (`saveFlexCopy`, `source: 'user'`), steht unter „Eigene Workouts" und lässt sich löschen. Das ist der erste Schritt zum Editor.
  - **Erholung nach Methode und Intensität:** Eine Flexibility-Übung braucht nur dann Erholung wie ein Kraftsatz, wenn ihre Belastung mindestens 3 von 5 ist (`FLEX_RECOVERY_LOAD`) und der Satz nicht als „leicht" eingetragen wurde. Passives Dehnen hat keine arbeitenden Muskeln und blockiert nie. Für Kraftübungen ändert sich nichts.
  - **Einfache Ansicht:** Zähl-Hinweis, Zeiten-Hinweis und die Erklärung der drei Arten stehen hinter ⓘ; der Sicherheitshinweis bleibt sichtbar.
  - Noch offen aus Phase 1: Skizzen zu den Übungen, alte Dehn-Positionen in die Übungsdatenbank überführen.
- **Phase 2 (Inhalte), gebaut am 26.12.2026:**
  - Alle 9 Workouts „Compression & Press" (`src/sports/flexCompression.ts`, 41 Übungen) und alle 8 Workouts „Ballet Conditioning" (`src/sports/flexBallet.ts`, 46 Übungen). Format in `flexSeed.ts`; ein Test hält jede Zielzeit auf 3 Minuten ein.
  - Compression steht unter Flexibility & Mobility und unter Calisthenics (Skills-Seite), Ballett unter Flexibility & Mobility und unter Tanzen (Karte auf der Startseite, Seite `/workouts/tanzen`).
  - **Ungeprüft:** Übungsauswahl, Sätze, Pausen und Einstufungen stammen nicht von einer Trainerin. Bekannte Näherungen: Fußmuskeln zählen als Waden, Serratus/unterer Trapezius gibt es nicht als Muskel (Scapula-Übungen zählen bei vorderer Schulter bzw. Lat), Good Mornings im Grätschsitz zählen für den unteren Rücken. „Straddle Press Training" und „Advanced Compression & Press" setzen einen sicheren Handstand an der Wand voraus (steht nur im Text).
  - Noch offen aus Phase 2: die übrigen Workouts aus dem ersten Fazit (Middle Split, Pancake, Backbend, …; die vollständige Liste fehlt), ein Editor zum freien Zusammenstellen, Zusammenlegen ähnlicher Übungen (Schmetterling, Schulteröffnung gibt es doppelt).
- **Phase 3 (Ziele und Fortschritt), gebaut am 26.12.2026:** siehe 13c.
- **Phase 4 (Planung und Sicherheit) und Phase 5 (Optimierung), gebaut am 26.12.2026:** siehe 13d.

### 13c. Ziele mit Messwerten (Phase 3, 26.12.2026, gebaut)

Seite „Ziele & Messwerte" (`/beweglichkeit`, Detail `/beweglichkeit/:id`), erreichbar von Flexibility & Mobility, von der Tanzen-Workout-Seite und von der Skills-Seite. Inhalte in `src/sports/goals.ts`, Logik in `src/engine/flexGoals.ts`, Speicherung in den Einstellungen (`flexGoals`, `flexMeasures`, `flexChecks`, `flexLevel`; kein neues Datenbank-Schema, im Backup enthalten).

- **23 Ziele** aus Papier 2: Flexibilität 8 (Längsspagat links und rechts, Seitspagat, Pancake, Pike, aktive Beinbeweglichkeit, Schulterbeweglichkeit, Brücke), Ballett 7 (Turnout, Point, Relevé Balance, Arabesque, Penché, Développé, Y-Scale), Akrobatik 6 (Radschlag, Needle Scale, Scorpion, Bridge Kickover, Bogengang vorwärts und rückwärts), Calisthenics 2 (V-Sit, Press to Handstand). Die übrigen Calisthenics-Skills aus dem Papier (Pull-up, Muscle-up, L-Sit, Front Lever, Handstand, Pistol Squat) gibt es schon als Stufen-Leitern; die bleiben unverändert.
- **Sichtbar nach Sportart:** Flexibilität und Akrobatik mit Flexibility & Mobility, Ballett mit Tanzen oder Flexibility & Mobility, die zwei Calisthenics-Ziele mit Calisthenics. Akrobatik hat noch keine eigene Sportart (offen).
- **Aufstieg über Messwerte, nicht über Minuten:** Jedes Ziel hat eine Messgröße (Abstand in cm, Winkel in Grad, Haltezeit, saubere Wiederholungen) mit Messanleitung und vier Meilensteinen. Die Stufe folgt aus dem letzten Messwert.
- **Links und rechts getrennt:** Bei beidseitigen Zielen bestimmt die schwächere Seite die Stufe; ohne die zweite Seite gibt es noch keine. **Aktiv und passiv getrennt** bei Pancake und Pike: Die Stufe folgt dem passiven Wert, der aktive steht daneben.
- **Beschwerden:** freies Bemerkungsfeld je Messwert; Verlauf mit Löschen. Fotos gibt es nicht.
- **Parallele Voraussetzungen:** je Ziel zwei bis fünf Voraussetzungen ohne feste Reihenfolge, einzeln abzuhaken. Sie sperren nichts, sie sind eine Orientierung.
- **Trainingsschwerpunkte:** „Meine Ziele" sind die Schwerpunkte. Auf der Flexibility-Seite stehen die Workouts, die darauf hinarbeiten, oben unter „Für deine Ziele".
- **Einstufung getrennt:** Erfahrung (Anfänger, Mittel, Fortgeschritten) und aktueller Zustand (nach einer Pause, normal, gut in Form). „Nach einer Pause" startet die Workout-Vorschau in der kurzen Fassung; liegt die Technik eines Workouts über der Erfahrung, steht ein Hinweis in der Vorschau. Die Intensität der Einheit wird je Satz eingetragen (13b).
- **Ungeprüft:** Meilensteine, Messweisen und Voraussetzungen sind selbst gewählt. Für Brücke und die Akrobatik-Elemente gibt es noch kein eigenes Workout; verlinkt ist „Handstand Strength & Mobility" als Nächstliegendes.
- **Offen:** Fotos, Diagramm des Verlaufs, Ziel im Wochenplan berücksichtigen (Phase 4), Akrobatik als eigene Sportart, eigene Workouts für Rückbeuge und Akrobatik.

### 13d. Planung, Sperren und Hinweise (Phase 4 und 5, 26.12.2026, gebaut)

Logik in `src/engine/flexPlan.ts`. Am Krafttraining, an der Empfehlung und am Wochenplaner ist nichts geändert; die Abstimmung läuft über die gemeinsame Erholungsrechnung.

- **Generator** (`/dehnen/generator`, „Workout zusammenstellen"): Zeit (15 bis 60 Min.) und Schwerpunkte wählen. Die Übungen stammen aus den Workouts der gewählten Ziele, in der festen Reihenfolge der Phasen und mit festen Zeitanteilen je Phase; was in mehreren passenden Workouts steht, kommt zuerst. Draußen bleiben: Gesperrtes, Übungen über der Einstufung, fordernde Übungen (Belastung ab 3) für nicht erholte Muskeln; die Seite sagt, was weggelassen wurde. Starten oder als eigenes Workout speichern. Dehn-Minuten werden nicht in Sätze umgerechnet.
- **Equipment:** nicht berücksichtigt. Die Flexibility-Übungen tragen ihr Zubehör (Wand, Theraband, Blöcke, Stufe) nur im Text; dafür fehlt ein Feld je Übung.
- **Abstimmung mit Kraft, Calisthenics, Pole und Tanzen:** über die Erholung. Die Vorschau eines Workouts warnt, wenn es Muskeln fordert, die aus Krafttraining, Sport-Einheit oder Muskelkater noch nicht erholt sind. Umgekehrt blockieren fordernde Flexibility-Sätze diese Muskeln für das Krafttraining (13b). Der Wochenplaner belegt Flexibility-Termine weiterhin nicht selbst mit einem bestimmten Workout.
- **Vorschlag für heute** (Flexibility-Seite, nur mit gewählten Zielen): aus den Workouts der Schwerpunkte das, was am längsten nicht dran war und keine nicht erholten Muskeln fordert; sonst der Rat zu leichtem Stretching.
- **Sperren** (`/dehnen/sperren`, `Settings.flexLocks`): einzelne Übungen und sieben Bewegungsmuster (Stützen auf den Händen, Kopfüber, Rückbeugen, tiefe Spagat- und Grätschdehnung, schwungvolle Kicks, Balance auf einem Bein, Fuß strecken und Relevé). Die Muster hängen an den Kennungen und Methoden der Übungen (`FLEX_PATTERNS`), nicht an einem eigenen Feld. Gesperrtes wird in jeder Workout-Vorschau ersetzt (gleiche Region, gleiche Art, gemeinsame Methode, nicht schwerer) oder entfällt; die Vorschau listet die Änderungen. Der Generator nimmt Gesperrtes nicht auf.
- **Abbruch bei Warnzeichen:** Im Player hat jede Flexibility-Übung im Menü „Beschwerden: abbrechen und Übung sperren" (überspringt die Übung und sperrt sie). Der Sicherheitshinweis in der Vorschau bleibt.
- **Hinweise (Phase 5)** auf „Ziele & Messwerte": Startwert fehlt, letzter Messwert älter als 28 Tage, eine Seite deutlich schwächer, seit drei Messungen keine Verbesserung, beim passiven Dehnen oft „stark" eingetragen.
- **Offen:** Equipment je Übung, Flexibility-Workouts fest im Wochenplan, Diagramm des Messverlaufs, Fotos, Skizzen, freier Editor, Akrobatik als eigene Sportart. Die Zuordnung der Bewegungsmuster und alle Schwellen sind selbst gewählt und ungeprüft.

### 13e. Nachträge zu den offenen Punkten (26.12.2026, gebaut)

- **Zubehör:** Sieben Arten (Wand, Stuhllehne oder Stange, Blöcke, Theraband, Erhöhung, Griffe, glatter Boden mit Tuch), erkannt am Ablauf-Text jeder Übung (`flexNeeds`, überschreibbar mit `flex.needs`). „Wand oder Stuhllehne" gilt als Auswahl. Unter „Sperren und Zubehör" hakt man ab, was fehlt (`flexLocks.noGear`); solche Übungen werden wie gesperrte ersetzt oder entfallen, in Vorschau und Generator.
- **Freier Editor** (`/dehnen/editor/:id`): „Eigenes Workout bauen" legt ein leeres eigenes Workout an. Übungen suchen und hinzufügen (mit vorgeschlagener Phase), Phase und Sätze ändern, innerhalb der Phase verschieben, entfernen, Name und Art ändern. Die App hält die Phasen-Reihenfolge ein und warnt, wenn das Warm-up fehlt. Mitgelieferte Workouts bleiben unveränderlich; gespeicherte eigene Fassungen und Generator-Ergebnisse lassen sich genauso bearbeiten.
- **Messverlauf als Diagramm** auf der Zielseite, je Seite bzw. je Art (aktiv, passiv) eine Linie.
- **Fotos** je Ziel: verkleinert auf 900 Pixel, in der neuen Tabelle `flexPhotos` (Datenbank-Version 3, in der Sicherung enthalten, in älteren Sicherungen darf sie fehlen).
- **Akrobatik als eigene Sportart** (`akrobatik`, Art „skills"): bringt nur Ziele mit Messwerten und das geteilte Workout „Handstand Strength & Mobility" mit, kein Wochenziel und keine Kraft-Workouts. Karte auf der Startseite. Die Akrobatik-Ziele stehen weiterhin auch unter Flexibility & Mobility.
- **Flexibility-Tag im Plan:** Steht Flexibility & Mobility heute im Plan, zeigt die Startseite den Vorschlag für heute (aus den Workouts der eigenen Ziele) mit direktem Weg zum Workout und zum Generator. Der Kraft-Wochenplaner ist nicht geändert.
- **Skizzen:** Flexibility-Übungen haben Strichfigur-Skizzen aus gemeinsamen Grundhaltungen (`src/exerciseInfo/flexFigures.ts`, Kontrollblatt unter `/figuren?flex=1`).
- **Nicht gemacht:** Die alten Dehn-Positionen der kurzen Routinen bleiben eine eigene kleine Liste (22 Positionen mit eigenem Timer-Player). Eine Überführung in die Übungsdatenbank würde den Routinen-Player und gespeicherte eigene Routinen umbauen, ohne dass sich für Nutzer etwas ändert. Die übrigen Workouts aus dem ersten Fazit (Middle Split, Backbend, …) fehlen, weil die vollständige Liste nicht vorliegt.

### 13f. Flexibility im Wochenplan, weitere intensive Workouts, zwei Trainings am Tag (26.12.2026, gebaut)

**Rückmeldung der Freundin:** Die langen Flexibility-Workouts sind intensives Training; sie sollen ins Trainingsvolumen zählen und im Wochenplan vorgeschlagen werden. Der Text im Profil („Dehn-Routinen zählen weder als Trainingsvolumen noch für die Erholung") klang, als gälte das für alles.

- **Text im Profil** unterscheidet jetzt: Die langen Workouts zählen (aktiv arbeitende Muskeln als Sätze, fordernde Übungen für die Erholung); nur die kurzen Dehn-Routinen zählen nicht.
- **Flexibility-Termine im Wochenplan:** Steht Flexibility & Mobility im Standardplan, belegt die App jeden offenen Termin mit einem konkreten Workout (`planFlexWeek`): aus den Workouts der eigenen Ziele, ohne Ziele aus allem, was zur Erfahrung passt; reihum, zuerst was am längsten nicht dran war, und nur was in die Zeit des Termins passt. Die Woche zeigt das Workout am Termin, die Startseite am Tag selbst (fordert es heute nicht erholte Muskeln, nimmt sie stattdessen den Vorschlag ohne diese Muskeln).
- **Workout am Termin selbst wählen (26.12.2026, Rückmeldung der Freundin):** In der Woche hat jeder offene Flexibility-Termin „Ansehen" und „Anderes Workout". Im Termin-Dialog steht das aktuelle Workout mit „Ansehen und anpassen" (Länge, Übungen weglassen, eigene Fassung) und darunter die Auswahl aller Flexibility-Workouts, zuerst die, die in die Zeit passen. Ein gewähltes Workout steht fest am Termin (`Slot.assignedTemplateId`, mit Nadel markiert) und fällt aus der Reihum-Belegung der App heraus; „Wieder die App wählen lassen" nimmt es zurück. Im Standardplan lässt sich an einem Flexibility-Eintrag ein festes Workout eintragen, das dann jede Woche an diesem Termin steht.
- **Volumen:** Die Sätze zählen, sobald sie geloggt sind, in Wochenvolumen und Erholung, auch für die Kraft-Empfehlung. In die Vorausrechnung des Kraft-Planers („Volumen am Ende der Woche") gehen geplante Flexibility-Workouts nicht ein; der Kraft-Planer selbst ist dafür nicht umgebaut.
- **Weitere intensive Workouts** in `src/sports/flexIntensive.ts`: Middle Split, Pancake, Pike & Hamstring, Backbend & Bridge, Shoulder Flexibility, Hip Opening, Needle & Scorpion Preparation. Ungeprüft wie die übrigen Inhalte. 46 neue Übungen und 30 neue Skizzen; die Ziele (Seitspagat, Pancake, Pike, Brücke, Schulterbeweglichkeit, Needle, Scorpion, Kickover, Bogengang) verweisen jetzt zuerst auf ihr eigenes Workout. Bekannte Schwächen: Dehnzeit für Adduktoren und Beinrückseite liegt mit 5 bis 6 Minuten über dem Richtwert von 4; Brücke halten steht nach dem passiven Dehnen; Faszienrolle, Besenstiel und Gürtel kennt die Zubehör-Liste nicht.
- **Zwei Trainings an einem Tag (Wunsch des Nutzers):** Im Standardplan und in der Woche darf ein Tag zwei Trainings haben (Knopf „Zweites Training an diesem Tag"; gesperrt ist nur dieselbe Art zur selben Uhrzeit). Der Planer belegt beide Termine mit verschiedenen Workouts (bisher blieb der zweite leer). Erledigt wird der Reihe nach: das erste Training des Tages erledigt den ersten Termin, das zweite den zweiten (`dayRanks`). Für Tage mit einem Termin ändert sich nichts.

## 14. Einfache Ansicht ohne Verlust und Regler im Volumenplan (26.12.2026, gebaut)

**Einfache Ansicht (Fazit der Freundin):** Sie darf weder Funktionen noch Informationen wegnehmen; der Unterschied liegt nur in der Aufbereitung. Die ausführliche Ansicht bleibt, wie sie war. In der einfachen Ansicht ist jetzt alles erreichbar, was vorher fehlte:

- **Start:** Unter der Empfehlung klappt „Warum dieses Workout?" Begründung, Ergänzungen für die Wochenziele, Gekürztes und die Satz-Chips auf. „Volumen, letzte 7 Tage" (Körper oder Balken) ist eingeklappt statt weg, darin steht auch der Block-Zähler.
- **Woche:** „Diese Termine als Standardwoche speichern" und „Auf Standardwoche zurücksetzen" stehen unter „Weitere Aktionen". Im Termin-Dialog stehen zusätzlich, was für die Zeit gekürzt wurde, und die Satz-Chips.
- **Plan:** Der eingeklappte Volumenplan zeigt jetzt auch die Erklärzeile und die Muskeln ohne eigenes Ziel.
- **Fachbegriffe:** Ein ⓘ neben RIR und Supersatz (im Training), Deload-Woche und Block (Start) sowie Volumen (Start, Woche, Plan) öffnet eine kurze Erklärung (`src/ui/Term.tsx`). Nur in der einfachen Ansicht.
- **Flexibility-Vorschau:** Technik, Belastung, gedehnte und aktiv arbeitende Muskeln stehen unter „Details zum Workout"; der Sicherheitshinweis bleibt immer sichtbar.
- Noch offen: Übungsliste, Ziele, Stats und Vorlagen-Editor sind in beiden Ansichten gleich und noch nicht auf „weniger Text, mehr Aufklapper" durchgesehen.

**Regler im Volumenplan (Wunsch des Nutzers):** Im Plan unter „Wochenvolumen im Standardplan" öffnet „Plan mit Reglern anpassen" je Muskelgruppe einen Regler für die gewünschten Sätze pro Woche (`features/plan/PlanSliders.tsx`, `engine/shape.ts`).

- **Vorschau zuerst:** Sobald ein Regler bewegt ist, zeigt die App je Workout, was sich ändern würde (mit der neuen Dauer), und je Gruppe „vorher → nachher". Gespeichert wird erst mit „Aktualisieren"; danach gibt es „Rückgängig".
- **In der Vorschau vor dem Training (26.12.2026, Wunsch des Nutzers):** Unter „Wochenvolumen mit diesem Workout" stehen dieselben Regler („Mit Reglern anpassen", mit „Anpassen" gleich offen). Sie formen nur dieses eine Training bzw. diesen Termin (`PlanSliders` mit `draft`): Die Vorlage und die Wochenziele bleiben unberührt; an einem Termin wird die Anpassung wie jede andere dort gespeichert und zählt im Wochenplan mit. Die Zeit-Warnung nimmt die Länge des Termins.
- **Erst antippen, dann verschieben (26.12.2026, Rückmeldung des Nutzers):** Alle Regler sind gesperrt, bis man die Muskelgruppe antippt; immer nur einer ist frei. So verstellt man beim Scrollen nichts aus Versehen. Am freien Regler stehen Tasten für einen halben Satz mehr oder weniger.
- **Halbe Sätze (26.12.2026, Rückmeldung des Nutzers):** Die Regler gehen in Schritten von 0,5, weil ein Nebenmuskel einen halben Satz zählt. Von 8,5 aus sind 9 und 10 erreichbar: Bleibt nach den ganzen Sätzen genau ein halber offen, legt eine Übung einen Satz zu oder ab, bei der die Gruppe Nebenmuskel ist (kleinste Nebenwirkung zuerst; ihr Hauptmuskel bewegt sich um einen Satz mit, die Vorschau zeigt es). Geht das nicht, steht es als nicht erreicht da.
- **Auch im einzelnen Workout (26.12.2026):** Auf der Seite eines Workouts öffnet „Workout mit Reglern anpassen" dieselbe Maske. Dort zählt der Regler die Sätze dieses einen Workouts; die Wochenziele bleiben, wie sie sind. Geht mit jedem Workout, auch außerhalb des Standardplans.
- **Die Zeit ist keine Grenze mehr (26.12.2026, Wunsch des Nutzers):** Der Regler gilt. Wird ein Workout dadurch länger als sein Termin, steht in der Vorschau „Geht über die Zeit hinaus" mit den Minuten und dem Hinweis, einen anderen Regler herunterzuziehen. „Aktualisieren" geht trotzdem.
- **Mehr Sätze:** wie die Feinabstimmung der Woche: erst ein Satz mehr bei einer Übung, die schon im Plan steht (höchstens 4 je Übung), sonst eine neue Übung in einem Workout desselben Körperbereichs. Workouts mit Luft im Termin werden zuerst aufgefüllt.
- **Weniger Sätze:** zuerst dort, wo es andere Gruppen am wenigsten trifft, dann bei Isolationsübungen und Übungen mit vielen Sätzen; hat eine Übung nur noch einen Satz, entfällt sie. Ein Workout behält mindestens zwei Übungen.
- **Andere Gruppen:** Nicht bewegte Gruppen werden geschont (erster Versuch: höchstens ein Satz mehr, nichts unter ihr Ziel). Geht der Wunsch so nicht auf, dürfen sie sich mitbewegen; die Vorschau zeigt es. Eine Gruppe, die selbst bewegt wurde, wird nie unter ihren Wunsch gedrückt und steigt nebenbei um höchstens einen Satz.
- **Ziel folgt dem Regler (nur im Plan):** Das Ziel der bewegten Gruppe wird auf den Wunsch gesetzt („Eigene Werte", die Spanne bleibt), damit Wochenplaner und Balken dazu passen.
- **Geht ein Wunsch nicht auf,** sagt die Vorschau, wie weit sie kommt und warum.
- **Grenzen:** Die Regler ändern Sätze und Übungen in den vorhandenen Workouts. Sie legen kein neues Workout an, verschieben keine Übungen zwischen Workouts und ändern keine Termine. Geändert werden die gespeicherten Workouts, auch die mitgelieferten.

## 15. Rückmeldung vom Handy-Test und fachliche Prüfung (26.12.2026, gebaut)

- **Stoppuhr lesbar:** Bei Flexibility-Übungen ist die Leiste zweizeilig: oben die Seite als Feld („Links"/„Rechts") und der volle Name, unten die Zeit groß, darunter „von 45 Sek.", rechts die Tasten (`Stopwatch`, `stacked`). Im Krafttraining bleibt die Leiste, wie sie war.
- **Haltezeit schrumpft nicht mehr:** Ein früh gestoppter Satz drückte die Vorgabe der nächsten Sätze (12 statt 45 Sek.). Bei Flexibility-Übungen fällt die Vorgabe jetzt nie unter das Minimum der Übung.
- **Startseite, „Deine Sportarten":** Jede Sportart hat eine Karte im selben Aufbau: oben die Sportart (Calisthenics, Strength & Flexibility, Pole Dance, Tanzen), darunter Inhalt und Stand. Skills stehen damit sichtbar unter Calisthenics, Stretching unter Strength & Flexibility. Eine Einheit trägt man über das Plus an der Karte ein.
- **Inhalte folgen Updates:** Mitgelieferte Flexibility-Übungen und -Workouts werden beim Start auf den aktuellen Stand gebracht (sie lassen sich in der App noch nicht bearbeiten). Kraftübungen und eigene Inhalte bleiben unangetastet.

**Fachliche Prüfung gegen veröffentlichte Arbeiten** (nur Recherche, keine Prüfung durch eine Trainerin oder einen Trainer):

- **Reihenfolge stimmt:** erst allgemein aufwärmen, dann dynamisch (Behm & Chaouachi 2011); lange statische Halte ab etwa 60 Sek. senken kurzzeitig die Maximalkraft (Kay & Blazevich 2012), deshalb stehen aktive Beweglichkeit und Kraft vor dem passiven Dehnen.
- **Kraft am Bewegungsende ist belegt:** Exzentrisches Training verbessert die Beweglichkeit der Beine (O'Sullivan 2012); Krafttraining über den vollen Radius wirkt im Mittel wie Dehnen (Afonso 2021); bei Tänzerinnen brachten Kraft am Bewegungsende und Dehnen mit niedriger Intensität mehr aktive Beweglichkeit als intensives Dehnen (Wyon 2013).
- **Haltezeiten und Menge:** 30–60 Sek. je Halt passen. Entscheidend ist die Dehnzeit je Muskel pro Woche (Richtwert mindestens 5 Min., Thomas 2018); über etwa 4 Min. je Einheit bzw. 10 Min. je Woche zeigte eine Auswertung von 2025 keinen Zusatznutzen. Das Workout liegt für hintere Oberschenkel und Hüftbeuger bei rund 4 Min. je Seite: mehr Halte wären ohne Nutzen, zwei bis drei Einheiten pro Woche reichen.
- **PNF:** 3–6 Sek. Anspannung mit 20–75 % der Kraft, dann 10–30 Sek. dehnen (ACSM 2011); die Übung liegt mit 6 und 12 Sek. darin. PNF ist dem statischen Dehnen nicht klar überlegen und steht als Abwechslung drin.
- **Geändert:** allgemeines Aufwärmen 2–3 statt 1,5–2 Min.; Hinweise auf leichten bis mittleren Zug statt „deutliches Ziehen"; Hinweis „zwei bis drei Einheiten pro Woche" am Workout; drei Pausen 15 statt 20 Sek., damit es bei rund 40 Min. bleibt.
- **Alte Dehn-Routinen:** Haltezeiten (30–60 Sek.) passen. Sie sind mit 5–8 Min. kurz: Ein Muskel kommt je Runde auf 1–2 Min., das Wochenziel von 5 Min. je Muskel braucht also drei bis vier Runden.
- **Nicht durch Studien entscheidbar:** die genaue Auswahl der Übungen, Satzzahlen der aktiven Übungen, die Einstufungen Technik und Belastung und ob die Schwierigkeit zu einer bestimmten Person passt.

## 13g. Kraft und Calisthenics getrennt wählbar, Handstand Einstieg (26.12.2026, gebaut)

- Standardplan, Liste „Was": Mit Kraft und Calisthenics im Profil gibt es drei Einträge: „Krafttraining", „Calisthenics" und „Kraft oder Calisthenics (die App wählt)". Gespeichert als `kind` am Termin (`AvailabilitySlot`, `Slot`). Schritt 2, der Vorschlag und der Wochenplaner wählen dann nur aus Workouts dieser Art; eigene Workouts ohne Sportart passen immer. Gibt es an dem Ort keines der Art, entfällt die Einschränkung, damit der Termin nicht leer bleibt.
- Calisthenics-Termine stehen auf „Home" (dort liegen die Workouts), der Ort-Schalter entfällt.
- Mit nur einer der beiden Sportarten im Profil bleibt alles wie bisher.
- Neues Calisthenics-Workout „Handstand Einstieg" (ca. 14 Min.): Hollow Body Hold, Wall Walks, Handstand an der Wand.
- Nachtrag: Mit Kraft und Calisthenics im Profil stehen alle Calisthenics-Workouts unter Start → Calisthenics (Abschnitt „Calisthenics-Workouts"), nicht mehr in der Bibliothek der Plan-Seite; dort und unter „Etwas anderes machen" auf der Startseite führt ein Link hin. Mit nur Calisthenics im Profil bleiben sie zusätzlich in der Bibliothek.
- Nachtrag: Die Calisthenics-Workouts unter Start → Calisthenics öffnen die Vorschau vor dem Start (optionales Warm-up, Anpassen für heute); der Stift daneben führt zum dauerhaften Bearbeiten.

## 13h. Zweites Workout am selben Tag (26.12.2026, gebaut)

- Startseite: Bei zwei Trainingsterminen am Tag gilt der nächste offene. Nach dem ersten Training steht das Workout des zweiten Termins direkt da (mit dessen Ort und Zeit). Ohne zweiten Termin: Hinweis und Knopf „Zweites Workout vorschlagen".
- Erholung am selben Tag: Ein Muskel mit höchstens 3 Sätzen als Hauptmuskel an diesem Tag gilt für ein zweites Workout noch nicht als belastet (`LIGHT_SETS_SAME_DAY` in `engine/recovery.ts`). Ab dem nächsten Tag zählt die normale Erholung wie bisher. Gilt für Empfehlung und Wochenplaner, nicht für die Erholungs-Anzeigen.
- Nachtrag: Die Sätze werden dabei nach RIR gewichtet (`setFatigue`): mit 3 oder mehr Wiederholungen in Reserve zählt ein Satz halb, sonst ganz, ohne Angabe ganz. Hintergrund: Laut Studienlage bestimmt die Nähe zum Muskelversagen die Erholungszeit mindestens so stark wie die Satzzahl; die Zahlen selbst sind Faustwerte.

## 16. Pole Dance: Figuren, Workouts, Fortschritt (Konzept von Anni vom 27.12.2026, Schritte 1 bis 6 am 27.12.2026 gebaut, Inhalte ungeprüft)

Anni hat ein fachliches Konzept für Pole Dance geliefert (acht Abschnitte, dazu der Wunsch: bei jeder Figur im Info-Knopf eine Zeichnung mit Beschreibung und Hinweisen). Es beschreibt Inhalte und Funktionen, keine Technik. Schwierigkeitsgrade sind vorläufig; Trainingsinhalte, Progressionen, Sätze, Pausen und Zeiten werden laut Konzept getrennt ausgearbeitet.

### Was das Konzept verlangt

- **Figuren-Bibliothek, vier Stufen** (Beginner, Intermediate, Advanced, Expert; bisher kennt die App drei):
  - Beginner (23): Pole Walk, Step Around, Fireman Spin, Front Hook Spin, Back Hook Spin, Chair Spin, Carousel Spin, Attitude Spin, Ballerina Spin, Basic Climb, Side Climb, Pole Sit, Cross Knee Sit, Upright Crucifix, Jasmine, Genie, Martini Sit, Hello Boys, Fan Kick, Pole Tuck, Pirouette, Basic Floorwork, Body Wave.
  - Intermediate (33): Basic Invert, Chopper / Inverted V, Gemini / Outside Leg Hang, Scorpio / Inside Leg Hang, Inverted Crucifix, Butterfly, Extended Butterfly, Flatline Scorpio, Superman, Side Superman, Jade Split, Allegra, Ballerina, Remi Sit, Remi Layback, Cross Knee Release, Cross Ankle Release, Figurehead, Apprentice, Cupid, Brass Monkey, Shoulder Mount, Aerial Invert, Aerial Chopper, Pole Handstand, Iguana Mount, Stargazer, Hood Ornament, Seahorse, Shooting Star, Reverse Grab Spin, Caterpillar, Teddy.
  - Advanced (27): Ayesha (True, Cup und Twisted Grip), Handspring, Iron X, Janeiro, Phoenix, Aerial Shoulder Mount, Shoulder Mount Flag, Human Flag, Iguana Split, Russian Split, Russian Layback, Rainbow Marchenko, Spatchcock, Bird of Paradise, Broken Doll, Cocoon, Eagle, Titanic, Pegasus, Dragon Tail, Sneaky V, Marion Amber, Allegra Split, Ballerina Split, Brass Monkey Split, Fonji, Reiko Split.
  - Expert (14): Deadlift to Ayesha, Deadlift to Iron X, One Arm Ayesha, Pole Planche, Pole Human Flag Press, Aerial Handspring, Rainbow Marchenko Oversplit, Extreme Spatchcock, Bird of Paradise Oversplit, One Arm Spin, Pole Flips, Dynamic Regrips, Advanced Drops, Advanced Release Moves. Sammelbegriffe (Flips, Drops, Regrips, Release Moves) werden später in einzelne Figuren geteilt.
  - Andere Namen derselben Figur und Varianten gehören dazu (z. B. Chopper = Inverted V, Gemini = Outside Leg Hang).
- **Kategorien, mehrfach zuordenbar** (11): Spins, Holds, Climbs, Inverts, Leg Hangs, Strength, Flexibility, Balance, Dynamic Tricks, Transitions, Floorwork & Dance.
- **Workout-Bibliothek** in On-Pole, Off-Pole und kombiniert, vier Gruppen: General Pole Conditioning (14), Skill-Specific Conditioning (19), Pole Flexibility & Mobility (10), Technique, Flow & Coordination (8). Keine pauschalen Dauern. Die Namen stehen im Papier; Inhalte fehlen noch.
- **Übungen:** 19 On-Pole (z. B. Pole Pull-ups, Pike Climbs, Controlled Invert Negatives, Shoulder Mount Tabletop, Crucifix Squats), 16 Off-Pole (z. B. Scapular Pull-ups, Hollow Body Holds, Hanging Leg Raises, Compression Lifts, Relevés). Vorhandene Übungen werden mitgenutzt.
- **Verknüpfung über Sportarten:** Figuren zeigen auf passende Ziele und Workouts anderer Sportarten (Jade Split → Längsspagat, Chopper → Compression und Zugkraft, Ayesha → Schulterkraft, Iron X → Human Flag, Eagle → Rückbeuge, Pole Point → Ballet Point, Pole Handstand → Handstand). Gewählte Pole-Figuren fließen in die Workout-Empfehlung ein.
- **Fortschritt je Figur:** links und rechts, Static und Spinning, Haltedauer, Griffvarianten, Kontaktpunkte, Ein- und Ausstiege, Ausführungsqualität, Stand (mit Hilfestellung, selbstständig, sicher, in Kombinationen), optionale Fotos.
- **Belastung und Sicherheit:** Belastung wie im bestehenden Konzept, nichts doppelt zählen; Kraft, Flexibilität und Technik unterscheiden; Schultern, Handgelenke, Griff beachten; Voraussetzungen für schwere Figuren; Kennzeichnung für Hilfestellung, Matte, Betreuung; beide Seiten trainieren.
- **Ansicht:** Die einfache Ansicht bietet dasselbe; Zusätze über Info-Symbole und aufklappbare Bereiche.
- **Quellen laut Papier:** The Pole Physio (Grip), The Pole PT (Shoulder Mount), Pole Rage, The Pole Dancer (Curriculum), PolePedia, Spin City Beginners Pole Manual.

### Was das für die App heißt

- Pole ist bisher eine Sportart, bei der man nur Dauer und Intensität einträgt (`sports/activities.ts`: keine Übungen, keine Workouts, keine Skills).
- Ein Skill ist bisher eine Leiter aus Übungen mit Wiederholungs- oder Sekundenziel (`sports/skills.ts`). Eine Pole-Figur passt da nicht hinein: Ihr Fortschritt ist ein Stand je Seite und Stangenart, kein Satz mit Zahl. Es braucht eine zweite Art Skill („Figur") neben der Leiter.
- Die Skizzen sind Strichfiguren von der Seite, aus Winkeln gerechnet (`exerciseInfo/figure.ts`). Die Stange lässt sich als Linie dazuzeichnen. Einfache Figuren (Climb, Sit, Invert, Chopper, Crucifix) gehen damit; verdrehte Figuren (Jade Split, Bird of Paradise, Rainbow Marchenko) sind als Strichfigur von der Seite kaum zu erkennen.
- Beschreibungen, Hinweise, Voraussetzungen und Zeichnungen kämen von Claude und wären ungeprüft. Bei Figuren über Kopf ist das ein Sicherheitsthema: Anni oder eine Trainerin muss sie gegenlesen.

### Vorschlag für die Reihenfolge

1. **Figuren-Bibliothek, erst Beginner:** Daten (Name, andere Namen, Stufe, Kategorien, Beschreibung, Hinweise, Voraussetzungen, Kennzeichen für Hilfestellung/Matte), Ansicht unter Pole Dance mit Filter nach Stufe und Kategorie, „Meine Figuren", Stand je Seite und Stangenart. Dazu die 23 Beginner-Figuren mit Zeichnung, damit Anni die Zeichnungen beurteilt, bevor 74 weitere entstehen.
2. Intermediate, Advanced, Expert nachziehen.
3. Übungen On-Pole und Off-Pole, Stange als Equipment, vorhandene Übungen zuordnen.
4. Workouts, sobald die Inhalte ausgearbeitet sind.
5. Verknüpfung mit anderen Sportarten und Empfehlung nach gewählten Figuren.
6. Erweiterter Fortschritt: Haltedauer, Griffe, Kontaktpunkte, Ein- und Ausstiege, Fotos.

### Gebaut am 27.12.2026 (Zweig `pole-figuren`)

Anni wollte alles auf einmal: Zeichnungen für alle Figuren, auch die schweren, und ausgearbeitete Workouts mit Recherche. Stand:

- **Figuren:** 97 Figuren in `src/sports/pole/figures*.ts` (Typ `PoleFigure` in `types.ts`): Name, andere Namen, Stufe, Kategorien, Beschreibung, Ablauf, Hinweise, Sicherheit (Text und Kennzeichen Matte, Hilfestellung, Betreuung), Voraussetzungen, Themen, Griffe, Kontaktpunkte, Ein- und Ausstiege, ein bis zwei Zeichnungen. Sammelbegriffe (Flips, Drops, Regrips, Release Moves) tragen `collective`.
- **Seiten:** `/pole` (Bibliothek mit Suche, Filter nach Stufe und Kategorie, „Meine Figuren", Empfehlung) und `/pole/:id` (Zeichnung, Ablauf, Sicherheit, Voraussetzungen mit Haken, Stand, Workouts, Ziele, Fotos). Einstieg über die Startseite und über Workouts → Pole Dance.
- **Stand:** `Settings.poleProgress` je Figur: Stufe (noch nicht, mit Hilfestellung, selbstständig, sicher, in Kombinationen) je Seite und für Static und Spinning, beste Haltedauer, Ausführung, abgehakte Griffe und Ein-/Ausstiege, Notiz. Fotos liegen in `flexPhotos` unter der ID der Figur. Hinweis, wenn eine Seite hinterherhinkt.
- **Workouts:** 51 Workouts als Workouts von Flexibility & Mobility mit `sports: ['pole']` und `poleSetting` (mit Pole, ohne Pole, beides): `flexPoleConditioning.ts` (General 14, Skill-Specific 19, 68 neue Übungen) und `flexPoleFlow.ts` (Flexibility & Mobility 10, Technique, Flow & Coordination 8, 58 neue Übungen). Rund 100 vorhandene Übungen werden mitgenutzt. Sie zählen wie alle Flexibility-Workouts einmal als Einheit; aktiv arbeitende Muskeln zählen ins Wochenvolumen. Zubehör „Pole-Stange" und „Klimmzugstange" kommen zu den Sperren dazu.
- **Verknüpfung:** `sports/pole/links.ts` ordnet Figuren und Themen Workouts zu, auch denen anderer Sportarten (Längsspagat, Compression, Handstand), und Themen den Zielen mit Messwerten. Die Empfehlung auf `/pole` zählt, wie vielen Figuren in Arbeit ein Workout dient.
- **Recherche:** Die Web-Suche lieferte Auswahl und Voraussetzungen (The Pole Physio, The Pole PT, Pole Rage, einzelne Tutorial-Seiten), aber kaum Sätze, Wiederholungen oder genaue Figurenbeschreibungen; PolePedia und der Curriculum-Guide waren nicht erreichbar oder leer. Dosierung und viele Figurentexte stammen deshalb aus allgemeinem Wissen.
- **Zu prüfen (Anni oder Trainerin):** unbelegte Figuren (u. a. Seahorse, Stargazer, Apprentice, Shooting Star, Hood Ornament, Martini Sit, Carousel Spin, Ballerina Spin, Reiko Split, Sneaky V, Shoulder Mount Flag, Spatchcock, Rainbow Marchenko Oversplit, One Arm Ayesha), alle Einstufungen, die Voraussetzungen in den Workout-Notizen, Shoulder Roll im Floorwork.
- **Schwache Zeichnungen:** verdrehte Figuren (Bird of Paradise, Rainbow Marchenko, Eagle, Russian Split, Ballerina, Allegra) und die Gruppe „Knie-Haken plus Lehnen" (Apprentice, Cupid, Shooting Star, Hood Ornament), die sich ähneln. Übersichtsbild zum Prüfen: `node scripts/pole-sheet.ts alle bild.png`.
- **Offen:** Foot Point Exercises stehen in keinem Conditioning-Workout (nur in Pole Point & Leg Lines und Foot & Ankle); Sammelbegriffe in einzelne Figuren teilen; Pole-Workouts im Wochenplan vorschlagen.

### Recherche-Durchgang vor dem Veröffentlichen (27.12.2026, auf Wunsch des Nutzers)

Der erste Stand war zu großen Teilen aus allgemeinem Wissen geschrieben. Vor dem Push wurde jede Figur und jede Übung gegen schriftliche Quellen geprüft.

- **Figuren:** Alle 97 tragen jetzt `sources` (nur Seiten, die wirklich geöffnet und gelesen wurden), 49 dazu `doubt` (ein Satz, was unsicher bleibt; steht in der App bei der Figur). Die Quellen sind auf der Figurenseite aufklappbar. Hauptquellen: IPSF Code of Points 2021–2024 und APAC Code of Points (Kontaktpunkte und Körperhaltung je Element), „Pole 101, Pole Fitness Instructor Manual" (Gravity Vertical Education, 2013), The Pole Physio, PoleFreaks, PolePlace, PolePedia, StudioVeena, DanceBibles.
- **Was falsch war und korrigiert ist (Text und Zeichnung):** Bird of Paradise, Rainbow Marchenko (auch Oversplit), Spatchcock, Fonji, Russian Layback, Russian Split, Titanic, Brass Monkey Split, Reiko Split, Apprentice (ist die Jamilla), Figurehead, Side Superman, Stargazer, Seahorse, Ballerina, Teddy, Brass Monkey (inneres Bein hakt), Pole Handstand (Gesicht zur Stange), Jasmine, Martini Sit, Ballerina Spin, One Arm Ayesha, One Arm Spin, Back Hook Spin, Chair Spin. Unbestätigte Zweitnamen sind entfernt.
- **Übungen:** Conditioning 67 Übungen (41 belegt, 13 nur im Prinzip, 11 ohne schriftliche Quelle), Flexibility und Technik 56 (38 belegt, 18 teilweise oder nicht). Die Listen und alle Quellen stehen im Kopf von `flexPoleConditioning.ts` und `flexPoleFlow.ts`. „Belegt" heißt: Übung, Griff oder Kernpunkte stehen in der Quelle; viele Pole-Seiten zeigen die Ausführung nur im Video.
- **Entfernt, weil nichts sie ohne Anleitung stützt:** Shoulder Roll, Rückbeuge im Kniestand an der Stange, kleiner Absprung in den Tuck, Bodenübung zum Brass Monkey.
- **Korrigierte Voraussetzungen und Griffe:** Invert-Griff (innerer Arm auf Kinnhöhe, zweite Hand darüber), Split Grip (oberer Arm trägt, unterer Zeigefinger nach unten), Human Flag und Iron X setzen Ayesha und Handspring voraus, Butterfly setzt Invert und Outside Leg Hang voraus, Brass Monkey den Shoulder Mount. Pausen der schwersten Übungen 120–150 Sek.; zehn Workouts dauern 5 Min. länger.
- **Risiko-Übungen ohne Beleg** sagen im Sicherheitshinweis, dass man sie sich erst vor Ort zeigen lassen soll.
- **Offene Namensfragen für Anni:** Hood Ornament und Figurehead sind laut Quelle fast dieselbe Form; Shooting Star gilt bei StudioVeena als anderer Name für Jasmine; „Shoulder Mount Flag", „Cross Knee Sit", „Pole Tuck", „Aerial Handspring" und „Extreme Spatchcock" kommen unter diesem Namen in keiner Quelle vor und sind dem nächstliegenden beschriebenen Element zugeordnet; Ballerina Spin, Genie und Martini Sit führen die Quellen eher als Intermediate; Pole Planche ist an der Stange praktisch unbelegt.
- **Weiter ungeprüft:** die mitgenutzten älteren Übungen von Flexibility & Mobility, alle Stufen (`level`, `load`) und Haltezeiten ohne Quelle. Eine Trainerin ersetzt das nicht.

## 17. Scrollen beim Seitenwechsel (27.12.2026, gebaut, im Browser ungeprüft)

Der Inhalt scrollt in `<main>`, nicht im Fenster; der Browser setzte die Position beim Seitenwechsel deshalb nicht zurück, und eine neue Seite öffnete sich an der Scroll-Stelle der alten. `useScrollMemory` in `App.tsx`: neue Seite beginnt oben, „Zurück" landet an der alten Stelle (die Position wird je Verlaufseintrag gemerkt und nachgezogen, bis der Inhalt geladen ist), und fällt der Inhalt nach einem Tipp kurz zusammen, kehrt die Ansicht an die alte Stelle zurück statt oben zu bleiben.

## 18. Skills für Einsteiger: Calisthenics und Ballett (28.12.2026, gebaut, `pumpi-v54`)

Wunsch: Calisthenics- und Ballett-Skills so überarbeiten, dass man als Einsteiger genau versteht, was zu tun ist; bei Calisthenics immer mit Strichzeichnung; dazu alle Skills der Liste auf fitloop.app/skills einarbeiten. Inhalte vor dem Veröffentlichen gegen gelesene Quellen geprüft.

- **Anzeige (`features/skills/SkillGuide.tsx`):** Jede Stufe zeigt ihre Strichzeichnung (letztes Bild der Übung), den Namen, `todo` (was genau tun und wie viel) und das Ziel für den Aufstieg; ein Tipp öffnet die Anleitung der Übung. Je Skill aufklappbar „So lernst du den Skill" (`Skill.guide`: was man braucht, wie man übt, wie lange es dauert, häufige Fehler, Sicherheit, Quellen). In der Bibliothek hat jeder Skill das Bild seines Ziels; beim Hinzufügen wählt man die Einstiegsstufe in der Leiter mit Zeichnungen.
- **15 Skills, 5 davon neu:** einarmiger Liegestütz, Back Lever, Human Flag, einarmiger Klimmzug, Iron Cross (schwerster Skill, braucht Ringe). 23 neue Übungen, 33 neue Skizzen; jede Stufe hat jetzt eine eigene Skizze. Fitloop behandelt zehn Skills und nennt vier weitere; alle 14 sind abgedeckt (Handstand-Liegestütz gab es schon).
- **Bestehende Leitern:** nichts eingefügt oder umsortiert (der Stand wird als Index gespeichert), nur angehängt: Klimmzüge mit Zusatzgewicht nach dem ersten Klimmzug (Skill heißt jetzt „Klimmzug"), Pistol Squat mit Gewicht. Frühere Zwischenschritte aus den Quellen (Band-Klimmzüge, Stützhalten, Wall Walks) stehen in „So übst du". Der Handstand beginnt in der App mit dem Rücken zur Wand, die Quellen lehren zuerst Brust zur Wand; die Anleitung erklärt das.
- **Berichtigte Anleitungen:** Handstand (Blickrichtung zur Wand), Dragon Flag Tuck, Dips-Tiefe, Handstand-Liegestütz (Kopf landet vor den Händen), Muscle-up.
- **Equipment:** neu „Turnringe" und „Sprossenwand oder senkrechte Stange" (`engine/gear.ts`); die neuen Stangen-, Ring- und Flag-Übungen stehen in `HOME_NEEDS`.
- **Ballett-Ziele (`sports/goals.ts`):** alle sieben in Alltagssprache, Messanleitung für zu Hause, Voraussetzungen mit Bestehens-Kriterium, neuer Block „So lernst du das" (`FlexGoal.guide`: Begriffe erklärt, Üben Schritt für Schritt, häufige Fehler, Quellen). Nach Quellen geändert: Einbeinstand mit geschlossenen Augen 15 statt 20 Sek. (Normwert), Turnout-Stufe 180° heißt „Bühnen-Ideal".
- **Quellen:** fitloop (Liste und zehn Detailseiten), fitnessvolt, nerdfitness, Antranik, StrongFirst, Steven Low und Coach Sommer zum Iron Cross; für Ballett ABT Ballet Dictionary, Übersichtsarbeit zur Turnout-Messung, Studien-Abstracts, Pointe Magazine, Dance Teacher, The Ballet Blog. Nicht erreichbar: GMB, reddit (Recommended Routine), IADMS.
- **Unbelegt und zu prüfen:** Pausenzeiten, die zusammengesetzte Iron-Cross-Leiter und ihr 10-Sek.-Ziel mit Band, Griff beim Back Lever (Quellen uneins), Dauer-Angaben zu Dips und Human Flag; bei Ballett die Stufenwerte von Point, Relevé, Arabesque, Penché, Développé, Y-Scale (keine Normen). Manna (nach dem V-Sit) nicht aufgenommen: keine brauchbare Beschreibung.
- **Offen:** Turnout-Stufen laut Quellen eher 90/110/130/150°; „Einbeinstand mit geschlossenen Augen" im Ballet-Workout mit 20 bis 30 Sek. zu hoch für Einsteiger (10 bis 20 wären passender); Zeichnungen für die Ballett-Ziele.

## 19. Skills-Übersicht, zwei Press-Skills, direkte Arm-Sätze, Einstieg bei den Zielen (28.12.2026, gebaut)

- **Skills-Seite:** Übersicht „Daran arbeitest du gerade" mit einer Kachel je Skill (Name groß, Bild der aktuellen Stufe, Fortschritt, Ziel). Die ganze Leiter steht auf einer eigenen Seite `/skills/:id` (`features/skills/SkillPage.tsx`).
- **Neue Skills (fortgeschritten):** `l-sit-handstand` „L-Sit in den Handstand" (6 Stufen) und `straddle-l-handstand` „Grätsch-L-Sit in den Handstand" (6 Stufen), je Stufe eigene Übung, Zeichnung und Anleitung. Reihenfolge nach gelesenen Quellen (in `guide.sources`); die Ziel-Zahlen sind eigene Setzung.
- **Direkte Arm-Sätze:** Die Zählweise bleibt (Hauptmuskel 1, Nebenmuskel 0,5). `countVolume` liefert zusätzlich `direct` je Zielgruppe (nur Übungen mit der Gruppe als Hauptmuskel). Bei Bizeps und Trizeps (`DIRECT_GROUPS`) steht in den Volumen-Balken auf Start, Plan, Standardplan und Woche „davon direkt X".
- **Tipp „Arme nur nebenbei"** (`directTip`, Art `direct`): Liegt Bizeps oder Trizeps 3 normale Wochen in Folge nicht unter dem Minimum, hat aber im Schnitt weniger als `DIRECT_MIN` = 4 direkte Sätze pro Woche, schlägt die App vor, eine Isolationsübung mit 2 Sätzen in das Workout aufzunehmen, in dem der Muskel bisher am meisten nur mitarbeitet (Standardplan zuerst, passend zu Ort und Equipment). Erst „Aufnehmen" ändert die Vorlage. Die Schwelle 4 ist eine eigene Setzung, keine Norm.
- **Ziele & Messwerte:** Der Einstieg von einer Sportart aus (`?gruppe=akrobatik`, `?sport=tanzen`) stellt deren Ziele ganz nach oben.

## 20. Einfache Ansicht „Warm & Focused" (Entwurf von Anni vom 29.12.2026, gebaut, im Browser ungesehen)

Vorlage: `data/Pumpi_UI_Uebergabe_Warm_and_Focused.md` (Antwort auf `UI-UEBERGABE.md`). Die einfache Ansicht bekommt ein eigenes, ruhigeres Aussehen und eine eigene Anordnung; die ausführliche Ansicht bleibt unverändert (per Code-Durchsicht geprüft). Umgeschaltet wird wie bisher im Profil (`Settings.simpleView`). An Engine, Datenbank und Inhalten ist dafür nichts geändert.

- **Grundlage:** `App.tsx` setzt bei einfacher Ansicht die Klasse `ansicht-einfach` am `<html>`; `index.css` überschreibt darunter Grund (fast ohne Farbflecken), Karten (deckend `#17181A`), Titel (normale Schreibweise), Balken (6 px). Die Karten-Regeln stehen mit `:where` im Components-Layer, damit Warnfarben und Supersatz-Balken sichtbar bleiben. Bausteine in `ui/simple.tsx`: `useSimple`, `sportColor`/`SportStripe` (Kraft und Tanzen orange, Calisthenics blau, Flexibility strohgelb, Pole und Akrobatik violett), `FocusCard` (warme Karte, Klassen `fokus`, `taste-dunkel`, `taste-fokus-neben`), `ChoiceCards` (gleich große Auswahlkarten).
- **Start:** heutiges Workout als warme Fokuskarte, „Weiter trainieren" hat Vorrang, spätere Einheiten als ruhige Karte, Sportarten im zweispaltigen Raster mit Farbstreifen, Tagesleiste mit Punkten je Sportart.
- **Woche und Kalender:** Wochenfortschritt als warme Karte, Liste Mo bis So mit einer Kachel je Tag und Farbstreifen je Termin, Plus je Tag; Kalender mit Punkten in Sportfarbe.
- **Plan und Regler:** Standardwoche zuerst, „Trainingsplan bearbeiten", kleiner aufklappbarer Hinweis bei Gruppen unter dem Minimum (vorhandene Ampel), geplantes Wochenvolumen offen; Regler mit beschriftetem Schloss.
- **Vorschau, Training, Resümee:** Warm-up-Dauer als Auswahlkarten; im Training ist nur eine Übung aufgeklappt, die übrigen sind antippbare Zeilen (freie Reihenfolge), Fortschritt in Segmenten; Stoppuhr für Flexibility mit Ring; „Beschwerden: abbrechen und Übung sperren" sichtbar, mit Rückfrage; Resümee mit großen Zahlen.
- **Flexibility & Mobility, Ziele:** Übersicht mit Wochenziel, Fokuskarte für den vorhandenen Vorschlag, drei Arten als Karten, „Selbst gestalten"; Vorschau mit Kurz/Normal/Lang als Karten und aufklappbaren Phasen; Ziele mit Fokuskarte aus den vorhandenen Hinweisen (Rückbeuge-Ziele nie als Fokus, wenn das Muster gesperrt ist), Listen je Gruppe; Zielseite mit großen Werten und Status je Meilenstein.
- **Skills, Pole, Stats, Übungen, Profil:** Skills mit Fokuskarte „Länger nicht geübt" (ab 2 aktiven Skills und 7 Tagen, eigene Setzung), Skill-Seite mit warmem Kopf; Pole mit Reitern „Meine Figuren / Alle Figuren", Fokuskarte aus `weakerSide`, Figurenseite mit Sicherheit oben und Karten Links/Rechts; Stats mit Wochenkarte und Zeit je Sportart; Profil mit zwei beschrifteten Ansichts-Optionen.
- **Nicht gebaut:** „Aktive Pause" (neue Inhalte, erst zu recherchieren), Pole-Workouts im Wochenplan (Eingriff in den Planer), manuelle Zeitkorrektur am Timer, Bestätigung beim Sperren auf der Sperren-Seite, Sportart-Akzent je Übung in der Bibliothek, Equipment nach Sportart gruppiert.
- **Bekannt:** Erledigte Calisthenics-Trainings erscheinen in Woche und Kalender orange statt blau (`Session.sport` fehlt dort). Die Stoppuhr mit Ring ist rund 300 px hoch.

## 21. Dips nur mit Holmen oder Ringen, keine zwei Fassungen derselben Bewegung (29.12.2026, gebaut)

- `cali-dips-barren` und `cali-dips-negativ` stehen in `HOME_NEEDS` (Parallettes/Stützbarren oder Ringe). Ohne beides gibt es sie zu Hause nicht mehr; „Dips zwischen Stühlen" bleibt. Vorher fehlte der Eintrag, die Übung wurde ohne Barren vorgeschlagen.
- `sameMove` (`engine/similar.ts`): Dips-Fassungen und Klimmzug-Fassungen gelten als dieselbe Bewegung. Die Feinabstimmung der Woche (`tune.ts`) und der Generator (`generate.ts`) nehmen keine zweite Fassung in dasselbe Workout; mehr Volumen kommt dann über mehr Sätze oder eine andere Übung. Liegestütz-Fassungen sind bewusst nicht erfasst.

## 22. Startseite: Sportarten-Karten untereinander, Stoppuhr auf der Skill-Seite (29.12.2026, gebaut, im Browser ungesehen)

- **Sportarten-Karten:** In der einfachen Ansicht stehen die Karten unter „Deine Sportarten" untereinander über die volle Breite statt in zwei Spalten; die feste Mindesthöhe entfällt.
- **Stoppuhr auf der Skill-Seite:** Ist die aktuelle Stufe eine Halteübung (`unit: 'seconds'`), steht auf `/skills/<id>` in beiden Ansichten „Stoppuhr starten". Dieselbe Leiste wie im Training (`Stopwatch`, 3 Sekunden Vorlauf, Ton beim Loslaufen und am Ziel, zählt hoch). Ziel ist die Vorgabe für den Aufstieg, auf der letzten Stufe die beste Zeit vom letzten Mal (mindestens 10 Sek.).
- **Trägt nichts ein:** Die Uhr ist zum Üben zwischendurch. Nach „Stopp" steht die gehaltene Zeit auf der Seite; für den Aufstieg zählen weiter nur die Sätze aus dem Workout (dort gibt es die Stoppuhr seit 11z).

## 23. Profil in der einfachen Ansicht: Aufteilung nach Annis Entwurf (29.12.2026, gebaut, im Browser ungesehen)

Vorlage: Abschnitt 11.1 in `data/Pumpi_UI_Uebergabe_Warm_and_Focused.md`. Gilt nur für die einfache Ansicht; die ausführliche bleibt, wie sie war.

- **Reihenfolge:** Über dich und Ziele (Name, Körperform, Weg zu den Zielen je Muskelgruppe) · Sportarten · Darstellung · Trainingseinstellungen · Daten & Datenschutz.
- **Trainingseinstellungen** als eigener Punkt: Supersätze, Körpergewicht, Weg zu Pause/Töne/Block/Deload (`/daten`), gesperrte Dehnübungen (nur mit Flexibility & Mobility), darunter Equipment zu Hause (`GearSection` mit `nested`).
- **Daten & Datenschutz** ganz unten: Hinweis, dass alles auf dem Gerät liegt, Weg zum Backup mit Datum des letzten Backups, Einrichtung noch einmal durchgehen. Export und Import bleiben auf `/daten` mit ihren Warnungen.
- **Sportarten-Karten:** Im Profil zeigt die Karte nur noch Name und Häkchen. Die Erklärung steht hinter „Was ist das?", Wochenziel und Links hinter einer Zeile mit dem aktuellen Ziel (z. B. „Ziel: 60 Min. pro Woche"). In der Einrichtung (`compact`) bleibt alles offen.

## 24. Equipment: Flexibility übernimmt das Profil, Skills zeigen, was fehlt (29.12.2026, gebaut, im Browser ungesehen)

Anlass: Prüfung, ob Übungen ohne das nötige Gerät gezeigt werden. Kraft und Calisthenics waren sauber, zwei Lücken blieben.

- **Flexibility:** Klimmzugstange, Bänder und Griffe/Parallettes gibt man nur noch im Profil an. `flexLocksOf` (`engine/flexPlan.ts`) ergänzt die Sperren um das, was laut `homeGear` fehlt (`FLEX_GEAR_FROM_PROFILE`: `klimmzug` ← `stange`, `band` ← `baender`, `griffe` ← `griffe` oder `parallettes`). Für diese drei gilt nur das Profil; auf „Sperren und Zubehör" sind sie ausgegraut mit „aus dem Profil". Ohne Angabe im Profil bleibt alles wie bisher. Wand, Stuhl, Blöcke, Erhöhung, Pole-Stange und glatter Boden kennt weiter nur die Sperren-Seite.
- **Skills:** In der Bibliothek, in der Einstiegs-Ansicht und auf den eigenen Skill-Karten steht „Braucht zu Hause: Turnringe", wenn für eine Stufe das Equipment fehlt (`missingHomeGear` in `engine/gear.ts`). Der Skill bleibt wählbar, weil er im Gym geht.
- Offen: „Pistol Squats mit Gewicht" hat keine Equipment-Bedingung.

## 25. Bewegtes Gewicht mit Körpergewicht (29.12.2026, gebaut, im Browser ungesehen)

Im Resümee zählt beim bewegten Gewicht das eigene Körpergewicht mit, wo man es selbst bewegt (`bodyShare`, `bodyTonnage`, `tonnage` in `engine/review.ts`). Das eingetragene Gewicht ist dort der Zusatz und kommt obendrauf. Gilt zu Hause wie im Gym, auch für den Vergleich mit dem letzten Mal.

- **Anteile** (`BODY_SHARE`): Die Zahl dient der Motivation, nicht der Messung.
  - 1: Klimmzüge, Chin-ups, Muscle-up, Dips am Barren, Handstand-Liegestütze, Skin the Cat, Press in den Handstand, Wadenheben (der ganze Körper hängt, stützt oder hebt sich).
  - 0,64 Liegestütze, 0,70 mit erhöhten Füßen. **Beleg:** Anteil des Körpergewichts auf den Händen, gemessen auf der Kraftmessplatte: normal 0,64, Füße 30 cm erhöht 0,70, 61 cm erhöht 0,74, auf den Knien 0,49 („Kinetic Analysis of Several Variations of Push-Ups", https://ojs.ub.uni-konstanz.de/cpa/article/view/4457, am 29.12.2026 über die Websuche gelesen, nicht im Volltext).
  - **Geschätzt, ohne Quelle** (Wunsch des Nutzers am 29.12.2026: plausible Größen reichen): 0,88 Kniebeugen-Fassungen und Step-ups · 0,8 Dips zwischen Stühlen, Dragon Flag, Pike Push-ups mit erhöhten Füßen · 0,7 Pike Push-ups, Wall Walks · 0,6 Rudern unter dem Tisch, Nordic Curls, einbeiniges Kreuzheben · 0,5 Bankdips, Hip Thrust, Hyperextensions, Ab-Wheel, Trizeps-Extensions am Tisch · 0,4 Übungen mit Handtuch an der Tür, Hamstring Slides · 0,3 Beinheben, Reverse Hyperextensions.
  - 0: Halteübungen, Scapula-Klimmzüge, Raises bäuchlings, Superman (nur Schultern oder Arme bewegen sich).
- **Körpergewicht:** der letzte Eintrag bis zum Tag des Satzes, sonst der erste danach. Ohne Eintrag bleibt es beim Zusatzgewicht.
- Die Verlaufskurven unter Stats (schwerster Satz, 1RM) rechnen weiter nur mit dem eingetragenen Gewicht.

## 26. Übungen abwählen, Skill-Stufen erst nach Erreichen (29.12.2026, gebaut, im Browser ungesehen)

- **Abwählen:** Im Training hat das Menü einer Übung „Vorerst nicht vorschlagen" (4 Wochen, `MUTE_WEEKS`) und „Nie mehr vorschlagen"; abgewählt steht dort „Wieder vorschlagen". Dasselbe unter „Übungen" in der aufgeklappten Zeile, mit Marke „abgewählt". Gespeichert in `Settings.exerciseMutes` (`'immer'` oder Ende als ISO-Zeitpunkt, `engine/mute.ts`, `db/mute.ts`). Nicht für Flexibility-Übungen, die haben ihre Sperren.
- **Wirkung:** Abgewähltes fehlt im zusammengestellten Workout, in der Feinabstimmung der Woche, in Tipps, im Schnell-Entwurf eines neuen Workouts und unter „Ähnliche Übungen" beim Ersetzen. In mitgelieferten Workouts wird es wie fehlendes Equipment getauscht (`fitTemplates`, jetzt auch im Gym), solange es abgewählt ist. Eigene Workouts und das laufende Training bleiben. Über Suche und Muskel-Filter kann man die Übung weiter von Hand wählen.
- **Skill-Stufen:** Übungen, die ein Sportarten-Modul als Stufe einer Leiter mitbringt (German Hang, Front Lever Tuck …), schlägt die App nur vor, wenn man den Skill übt und die Stufe höchstens die aktuelle ist (`skillNotReached`). Ausnahmen: Übungen aus dem Kraft-Bestand (Klimmzüge, Pike Push-ups) und Stammübungen aus Anfänger-Leitern (Dips am Barren, Handstand an der Wand). Ohne gespeicherte Stufe gilt die erste. Bestehende Workouts ändert das nicht; es betrifft nur neue Vorschläge.

## 27. Skill „Kopfstand" (29.12.2026, gebaut, im Browser ungesehen)

Neuer Calisthenics-Skill in der Bibliothek, Stufe „Mittel", keine Start-Auswahl. Gemeint ist der Kopfstand auf den Unterarmen (Finger verschränkt, Hinterkopf in den Händen), nicht der Dreipunkt-Kopfstand auf den Händen.

- **Leiter** (alles Halteübungen): Delfin (Ziel 30 Sek.) → Kopfstand-Vorstufe, Füße heranlaufen (20 Sek.) → Kopfstand mit angezogenen Knien (20 Sek.) → Kopfstand. Übungen `cali-kopfstand-delfin`, `-vorstufe`, `-tuck`, `cali-kopfstand`; Anleitungen in `exerciseInfo/info.ts`, Skizzen `delfin`, `kopfstandVor`, `kopfstandTuck`, `kopfstand` in `poses.ts`.
- **Quellen** (am 29.12.2026 gelesen): https://www.healthline.com/health/how-to-do-a-headstand-safely (Aufbau, Schritte, 5 Sekunden halten, Absteigen in die Kindhaltung, Gegenanzeigen, Sichern), https://www.onepeloton.com/blog/yoga-headstand (Ellbogen schulterbreit, Unterarme drücken, ein Fuß nach dem anderen, „ein paar Atemzüge" bis 30 Sekunden, Matte etwa 30 cm vor der Wand, nicht hochspringen, Fehler, Dauer), https://www.yogainternational.com/article/view/headstand (Scheitel leicht aufsetzen, Hüfte über die Schultern, Ellbogen nicht nach außen, riskanter für den Nacken als Handstand).
- **Eigene Festlegungen, nicht aus den Quellen:** die Ziele der Stufen (30/20/20 Sek.), 3 Sätze mit 1 bis 2 Minuten Pause (wie bei den anderen Skills), die Aufteilung in genau diese vier Stufen und die Muskel-Zuordnung (Schulter vorn und Core, dazu oberer Rücken und Trizeps).
- **Weggelassen:** Healthline rät auch während der Periode ab; das steht nicht in der App. Der Dreipunkt-Kopfstand gilt bei Peloton als schwerere Variante und ist keine Stufe.
- Braucht kein Equipment. Zählt nicht ins bewegte Gewicht (Halteübungen).

## 28. „Einstellungen und Daten" in zwei Teilen (29.12.2026, gebaut, im Browser ungesehen)

Anlass: Im Profil der einfachen Ansicht führten „Pause, Töne, Block und Deload" und „Backup" auf dieselbe Seite; hinter „Backup" standen so auch die Trainingseinstellungen. `/daten?teil=training` zeigt jetzt nur den Abschnitt Training (Titel „Trainingseinstellungen"), `/daten?teil=daten` nur Backup, Speicher und Zurücksetzen (Titel „Daten & Datenschutz"). Der Backup-Hinweis auf der Startseite führt ebenfalls nur zum Daten-Teil. Ohne Angabe (Link aus der ausführlichen Ansicht) zeigt die Seite wie bisher alles.

## 29. Favoriten selbst setzen (30.12.2026, gebaut, im Browser ungesehen)

Der Stern stand bisher nur an den mitgelieferten Stammübungen. Jetzt lässt er sich bei jeder Übung setzen und wegnehmen: unter „Übungen" als Stern-Taste in jeder Zeile, im Training im Menü der Übung („Als Favorit markieren" / „Favorit entfernen"). Der Stern ist weiter `Exercise.isStaple` (`setFavorite` in `db/exercises.ts`), also nicht nur eine Markierung: Favoriten werden beim Zusammenstellen, Ersetzen und in Entwürfen bevorzugt und beim Kürzen zuletzt gestrichen. Flexibility-Übungen haben keinen Stern. Im Formular für eigene Übungen heißt das Feld jetzt „Favorit (wird bevorzugt vorgeschlagen)".

Nebenwirkung: Stufen aus Anfänger-Leitern (Abschnitt 26) gelten mit Stern als normale Übung und dürfen vorgeschlagen werden.

## 30. Flexibility: ein Plan für Start, Woche und Flexibility-Seite; Zusatzgewicht; Abwählen (30.12.2026, gebaut, im Browser ungesehen)

- **Ein Workout für heute:** Start und Woche zeigten am Flexibility-Tag verschiedene Workouts, weil die Startseite bei müden Muskeln für sich auswich. Das Ausweichen sitzt jetzt in `planFlexWeek` (`engine/flexPlan.ts`, Parameter `today`) und gilt nur für den heutigen Termin; das Ausweich-Workout muss in die Zeit des Termins passen, ein selbst festgelegtes Workout bleibt stehen. Start, Woche und die Karte der Flexibility-Seite („Heute im Plan“) lesen dasselbe Ergebnis aus `useWeekPlan`. Ohne Termin heute bleibt auf der Flexibility-Seite der freie „Vorschlag für heute“.
- **Hinweis beim Ausweichen:** `WeekSlot.flexSwap` nennt das Workout, das an der Reihe wäre, und die noch nicht erholten Muskeln. Die Erholung rechnet auf die Stunde: Läuft die Frist im Lauf des Tages ab, springt der Plan zurück und der Hinweis verschwindet. Ein Festhalten des Vorschlags über den Tag wurde angeboten und vom Nutzer abgelehnt.
- **Beschwerden-Taste:** In der einfachen Ansicht steht „Beschwerden: abbrechen und Übung sperren“ nur noch im Drei-Punkte-Menü der Übung; die sichtbare Taste samt Rückfrage ist weg (ändert Abschnitt 20).
- **Zusatzgewicht bei Flexibility-Übungen:** `flexTakesWeight` (`engine/flex.ts`) schaltet im Training das Feld „Zusatz kg“ frei (Start 0, Schritte von 0,5 kg, merkt sich den letzten Wert): alles mit Beinheben, Hanging Leg/Knee Raises, Good Mornings, Pancake-Vorbeuge mit Gewicht, einbeiniges Kreuzheben, Cossack Squat, Kniebeugen und Ausfallschritte aus dem Pole-Conditioning. Die Auswahl über Beinheben und Good Mornings hinaus ist selbst gewählt. Das Gewicht zählt ins bewegte Gewicht.
- **Favorit und Abwählen bei Flexibility:** Stern, „Vorerst nicht vorschlagen“ und „Nie mehr vorschlagen“ stehen im Menü jetzt auch bei Flexibility-Übungen. Abgewählte Übungen trägt `flexLocksOf` als `FlexLocks.muted` ein (nicht gespeichert); sie fallen wie gesperrte aus Workouts und Generator, von Hand bleiben sie wählbar. Favoriten kommen im Generator und als Ersatz zuerst dran.
