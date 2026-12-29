# Pumpi: Übergabe für einen UI-Entwurf

Diese Datei beschreibt die App so, dass ein anderer Chat ohne Zugriff auf den Code eine Oberfläche dafür entwerfen kann. Stand: 29.12.2026 (App-Version `pumpi-v58`). Die Fassung davor war vom 24.12.2026; was seitdem dazukam, steht in Abschnitt 9.

## So benutzt du die Datei

Füge sie in den neuen Chat ein und schreibe dazu, was du willst, zum Beispiel:

> Entwirf auf Grundlage dieser Übergabe eine neue Oberfläche für [die ganze App / die Startseite / das Training]. Liefere klickbare Bildschirme als HTML oder React mit Tailwind. Halte dich an den Abschnitt „Rahmen für den Entwurf".

Wenn nur ein Teil neu gestaltet werden soll, nenne die Bildschirme aus Abschnitt 4 beim Namen.

## 1. Was die App ist

Pumpi ist eine Trainings-App fürs Handy (installierbare Web-App, läuft ohne Internet, alle Daten bleiben auf dem Gerät). Sie plant die Trainingswoche, schlägt für jeden Tag ein Workout vor, führt durch das Training (Sätze abhaken, Pause, Stoppuhr) und zeigt, ob die Wochenziele je Muskelgruppe erreicht sind.

Sportarten sind Module, die man im Profil wählt. Was nicht gewählt ist, taucht nirgends auf.

| Sportart | Was sie mitbringt |
|---|---|
| Kraftsport | Workouts für Gym und zu Hause, Wochenziele in Sätzen je Muskelgruppe |
| Calisthenics | eigene Workouts, 17 Skills als Leitern in Stufen, Workouts „Compression & Press" |
| Flexibility & Mobility (früher Stretching) | kurze Dehn-Routinen mit Timer, lange Workouts in Phasen, Ziele mit Messwerten, Generator, Editor |
| Pole Dance | 97 Figuren mit Zeichnung und eigenem Stand, 51 Workouts |
| Tanzen | Einheiten eintragen, 8 Workouts „Ballet Conditioning", Ballett-Ziele |
| Akrobatik | Ziele mit Messwerten (Radschlag, Bogengang, Needle, Scorpion, …) |

Ein Workout kann zu mehreren Sportarten gehören und steht dann unter jeder davon, zählt aber nur einmal.

## 2. Für wen

- Person A: trainiert seit Jahren Kraft, will Masse und Kraft, mag Zahlen und Auswertung, nutzt die ausführliche Ansicht.
- Person B: Einsteigerin beim Krafttraining, macht dazu Calisthenics, Pole Dance, Tanzen (Ballett), Akrobatik und viel Beweglichkeitstraining. Für sie gibt es die „einfache Ansicht".

**Regel für die einfache Ansicht:** Sie nimmt weder Funktionen noch Informationen weg. Der Unterschied liegt nur in der Aufbereitung: eine Hauptaktion je Bildschirm, Nebenwege eingeklappt, Erklärungen hinter einem ⓘ statt dauerhaft sichtbar. Die ausführliche Ansicht bleibt, wie sie ist.

Leitlinie für alles Neue: aus Sicht einer Person ohne Vorwissen bauen. Fachbegriffe erklären oder vermeiden.

## 3. Aufbau und Navigation

Hochformat, einhändig bedienbar, Zielbreite 360 bis 430 px. Unten eine schwebende Leiste mit sechs Zielen: Start, Woche, Plan, Stats, Übungen, Profil. Im laufenden Training verschwindet die Leiste; dort sitzt unten die Pausen-Uhr oder die Stoppuhr. Details öffnen sich als Blatt von unten (Bottom Sheet).

Die Seiten der Sportarten (Skills, Flexibility & Mobility, Pole Dance, Tanzen, Akrobatik) hängen nicht an der Leiste, sondern an den Karten „Deine Sportarten" auf der Startseite. Jede Unterseite hat oben einen Zurück-Link. Eine neue Seite beginnt oben; „Zurück" landet an der Stelle, an der man war.

## 4. Bildschirme

Je Bildschirm: Zweck, Inhalt, Hauptaktion.

### Allgemein und Krafttraining

**Start.** Zweck: heute trainieren. Inhalt: Begrüßung, das heutige Workout aus dem Wochenplan als große Karte (Name, Dauer, Ort, Muskeln), „Warum dieses Workout?" (aufklappbar), „Etwas anderes machen" (eingeklappt, mit Ort und Zeit), eine Leiste mit den Tagen der Woche zum Wischen, höchstens ein Tipp der Woche (z. B. „Arme nur nebenbei" mit der Taste „Aufnehmen"), „Volumen, letzte 7 Tage" (eingeklappt in der einfachen Ansicht), dann „Deine Sportarten": je Sportart eine Karte im selben Aufbau mit Inhalt, Stand und einem Plus zum Eintragen einer Einheit. Bei zwei Terminen am Tag zeigt die Seite den nächsten offenen. Läuft ein Training, steht oben „Weiter trainieren". Hauptaktion: „Workout starten"; daneben „Workout ansehen und anpassen".

**Vorschau (Workout ansehen und anpassen).** Zweck: vor dem Start prüfen und ändern. Inhalt: Chips mit Dauer und Ort, Bereich Warm-up (hinzufügen, 5/7/10 Min., anderer Vorschlag, entfernen), Liste der Übungen mit Sätzen und Wiederholungen, je Übung tauschen, entfernen, verschieben, Übung hinzufügen. Darunter „Wochenvolumen mit diesem Workout": Balken je Muskelgruppe, der bisherige Stand in Ampelfarbe, der Anteil dieses Workouts als blauer Abschnitt mit „+2"; dazu „Mit Reglern anpassen" (siehe Regler). Hauptaktion: „Training starten".

**Training.** Zweck: Sätze loggen. Inhalt: oben Name und laufende Zeit; optional Warm-up-Karte; je Übung ein Block mit Sätzen (Gewicht, Wiederholungen oder Sekunden, Haken), Info-Taste zur Anleitung (Skizze, Schritte, „Achte auf"), Übung tauschen. Bei Übungen auf Zeit „Stoppuhr starten"; am Ende ertönt ein Ton. Nach jedem Haken läuft unten die Pausen-Uhr. Hauptaktion: Satz abhaken; am Ende „Training beenden".

**Resümee.** Zweck: Abschluss. Inhalt: Dauer, Sätze, Chips, Bestleistungen, Frage nach der Anstrengung, Volumen-Balken mit dem blauen Anteil dieses Trainings. Hauptaktion: „Fertig".

**Woche.** Zweck: Termine der Woche. Inhalt: je Tag eine Kachel; mehrere Trainings eines Tages stehen zusammen in dieser einen Kachel. Je Termin Tageszeit, Ort, Dauer und zugeteiltes Workout; Status offen, erledigt, ausgelassen; Einheiten anderer Sportarten; Trainings ohne Termin; Fortschritt der Wochenziele. Ein Tag darf zwei Trainings haben. Flexibility-Termine haben „Ansehen" und „Anderes Workout"; ein selbst gewähltes Workout ist mit einer Nadel markiert. Aktionen: Termin anlegen, ändern, auslassen, „Workouts neu vorschlagen", unter „Weitere Aktionen" die Standardwoche speichern oder zurücksetzen.

**Kalender.** Monatsübersicht mit erledigten Trainings und Einheiten; Tipp auf einen Tag zeigt die Details.

**Plan.** Zweck: Workouts verwalten. Inhalt: Standardplan (was an welchem Platz der Woche, in zwei Schritten mit Vorschlag; mit Kraft und Calisthenics wählbar „Krafttraining", „Calisthenics" oder „die App wählt"), Liste aller Workouts, Workout anlegen oder bearbeiten (Name, Ort, Übungen, Sätze, Supersätze), „Wochenvolumen im Standardplan" mit Balken. Hauptaktion: Workout öffnen bzw. „Neues Workout".

**Regler (im Plan, im einzelnen Workout, in der Vorschau).** Je Muskelgruppe ein Regler für die Sätze pro Woche, in Schritten von 0,5. Alle Regler sind gesperrt, bis man eine Gruppe antippt; immer nur einer ist frei, daneben Tasten für einen halben Satz mehr oder weniger. Sobald einer bewegt ist, zeigt eine Vorschau je Workout, was sich ändert, und je Gruppe „vorher → nachher"; Warnung „Geht über die Zeit hinaus". Gespeichert wird mit „Aktualisieren", danach gibt es „Rückgängig".

**Volumen-Balken (kehren auf Start, Woche, Plan, Vorschau und Resümee wieder).** Je Muskelgruppe ein Balken gegen das Wochenziel (Minimum bis Maximum), Farbe grün, gelb oder rot. Bei Bizeps und Trizeps steht dabei „davon direkt X" (Sätze, in denen der Muskel Hauptmuskel ist). Was das aktuelle Workout beiträgt, ist blau.

**Stats.** Zwei Reiter. „Training": Sätze je Muskelgruppe gegen das Wochenziel, Körper-Grafik von vorn und hinten mit vierstufiger Farbskala, Verlauf je Übung, Belastung durch andere Sportarten. „Körper": Körpergewicht mit Verlauf; Körpermaße (Umfang in cm an acht Stellen) mit Messhinweis, Verlauf und Überblick.

**Übungen.** Bibliothek aller Übungen mit Suche und Muskelfilter; je Übung Anleitung mit Strichfigur-Skizzen, beteiligte Muskeln, Ort und Equipment. Eigene Übungen anlegen.

**Ziele (Krafttraining).** Wochenziele je Muskelgruppe (Sätze) und deren Reihenfolge nach Wichtigkeit.

**Profil und Einrichtung.** Name, Sportarten wählen, Ziel, Equipment zu Hause (Klimmzugstange, Liegestützgriffe, Parallettes, Turnringe, Sprossenwand oder senkrechte Stange, Bänder, Kurzhanteln, Ab-Wheel, Gewichtsweste), einfache Ansicht an/aus, Töne, Daten sichern und einspielen. Je Sportart ein Profil mit Wochenziel in Minuten und optional in Einheiten. Die Einrichtung führt beim ersten Start in wenigen Schritten durch dieselben Fragen.

### Calisthenics

**Skills (Übersicht).** Abschnitt „Daran arbeitest du gerade" mit deutlicher Überschrift: je Skill eine Kachel mit Zeichnung der aktuellen Stufe, großem Namen, „Stufe 2 von 6 · Übungsname", einem Balken in Abschnitten (erledigt, aktuell, kommend) und dem Ziel der Stufe oder grün „Ziel geschafft". Darunter die Calisthenics-Workouts, „Compression & Press" und der Weg zu „Ziele & Messwerte". Unten „Skill hinzufügen": Blatt mit der Bibliothek, gruppiert nach Anfänger, Mittel, Fortgeschritten, jeder Skill mit dem Bild seines Ziels; beim Hinzufügen wählt man die Einstiegsstufe. Hauptaktion: Kachel antippen.

**Skill (eigene Seite).** Die ganze Leiter: je Stufe Zeichnung, Name, was genau zu tun ist und wie viel, Ziel für den Aufstieg; Tipp auf eine Stufe öffnet die Anleitung der Übung. Aufklappbar „So lernst du den Skill" (was man braucht, wie man übt, wie lange es dauert, häufige Fehler, Sicherheit, Quellen). Aktionen: „Aufsteigen", „Eine Stufe zurück", „Nicht mehr üben".

### Flexibility & Mobility

**Übersicht.** Gegliedert in drei Arten: leichtes Stretching (kurze Routinen mit Timer), intensives Flexibilitätstraining, aktives Flexibilitäts- und Compression-Training. Oben „Für deine Ziele" und der Vorschlag für heute; Wochenziel in Minuten; Wege zu „Workout zusammenstellen", „Eigenes Workout bauen", „Sperren und Zubehör", „Ziele & Messwerte". Frei dehnen und eigene Routinen bleiben.

**Workout-Vorschau.** Dauer, Phasen als Überschriften (Warm-up, Mobilisation, Aktivierung, aktive Beweglichkeit, Kraft im großen Radius, gezieltes Dehnen, Skill, Cooldown), je Übung Sätze und Haltezeit mit Info-Taste. „Kurz / Normal / Lang", je Übung ein Minus zum Weglassen, „Als eigenes Workout speichern". Technik, Belastung, gedehnte und aktiv arbeitende Muskeln unter „Details zum Workout". Hinweise, wenn Übungen wegen einer Sperre oder fehlenden Zubehörs ersetzt wurden oder Muskeln noch nicht erholt sind. Der Sicherheitshinweis ist immer sichtbar. Hauptaktion: „Starten".

**Player für lange Workouts.** Der Trainings-Bildschirm ohne Gewichtsfeld. Stoppuhr als Countdown, zweizeilig: oben die Seite als Feld („Links"/„Rechts") und der Name, unten die Zeit groß mit „von 45 Sek."; nach der linken Seite läuft die rechte von selbst an. Nach jedem Satz die freiwillige Frage „leicht, mittel, stark". Schalter „Leichtere Variante". Im Menü der Übung „Beschwerden: abbrechen und Übung sperren".

**Player für kurze Routinen.** Eine Position je Schritt, Uhr mit Zeitbalken, nächste Position.

**Workout zusammenstellen (Generator).** Zeit (15 bis 60 Min.) und Schwerpunkte wählen; Ergebnis nach Phasen mit dem Hinweis, was weggelassen wurde. Starten oder speichern.

**Eigenes Workout bauen (Editor).** Übungen suchen und hinzufügen, Phase und Sätze ändern, innerhalb der Phase verschieben, entfernen, Name und Art ändern; Warnung, wenn das Warm-up fehlt.

**Sperren und Zubehör.** Einzelne Übungen und sieben Bewegungsmuster sperren (z. B. Stützen auf den Händen, Kopfüber, Rückbeugen); abhaken, welches Zubehör fehlt (Wand, Blöcke, Theraband, Pole-Stange, …).

**Ziele & Messwerte.** 23 Ziele in vier Gruppen (Flexibilität, Ballett, Akrobatik, Calisthenics). Kommt man von einer Sportart, steht deren Gruppe mit großer Überschrift ganz oben, darunter „Meine weiteren Ziele". Oben Einstufung (Erfahrung, aktueller Zustand) und Hinweise (Startwert fehlt, lange nicht gemessen, eine Seite schwächer, keine Verbesserung).

**Ziel (eigene Seite).** Messgröße mit Messanleitung (Abstand in cm, Winkel, Haltezeit, Wiederholungen), vier Meilensteine, Messwert eintragen (links und rechts getrennt, bei Pancake und Pike aktiv und passiv getrennt, Bemerkung zu Beschwerden), Verlauf als Diagramm, Voraussetzungen zum Abhaken, „So lernst du das", passende Workouts, Fotos.

**Workouts einer Sportart.** Liste der Workouts für Tanzen, Pole Dance oder Akrobatik, nach Kategorie gruppiert, mit Weg zu den Zielen dieser Sportart.

### Pole Dance

**Figuren-Bibliothek.** 97 Figuren in vier Stufen (Beginner, Intermediate, Advanced, Expert) und elf Kategorien (Spins, Holds, Climbs, Inverts, Leg Hangs, Strength, Flexibility, Balance, Dynamic Tricks, Transitions, Floorwork & Dance). Suche, Filter nach Stufe und Kategorie, „Meine Figuren", Empfehlung passender Workouts. Jede Figur mit kleiner Zeichnung.

**Figur (eigene Seite).** Zeichnung (ein bis zwei Bilder, mit Stange), andere Namen, Beschreibung, Ablauf, Hinweise, Sicherheit mit Kennzeichen (Matte, Hilfestellung, Betreuung), Voraussetzungen zum Abhaken, Stand je Seite (links, rechts) und Stangenart (Static, Spinning) in fünf Stufen (noch nicht, mit Hilfestellung, selbstständig, sicher, in Kombinationen), beste Haltedauer, Ausführung, Griffe und Ein-/Ausstiege zum Abhaken, Notiz, passende Workouts und Ziele, Fotos, aufklappbar Quellen und was unsicher bleibt.

**Pole-Workouts.** 51 Workouts in vier Gruppen (General Pole Conditioning, Skill-Specific Conditioning, Pole Flexibility & Mobility, Technique, Flow & Coordination), gekennzeichnet mit „mit Pole", „ohne Pole" oder „beides". Sie laufen in Vorschau und Player von Flexibility & Mobility.

## 5. Heutiges Aussehen (Stil „Glas")

Dunkler Grund mit drei weichen, stillstehenden Farbflecken (Blau oben links, Violett rechts, Orange unten links); darüber durchscheinende Karten.

| Rolle | Wert | Einsatz |
|---|---|---|
| Grund | `#0A0A0B` | App-Hintergrund |
| Fläche | `#17181A` | deckende Flächen: Blätter, Pausen-Leiste |
| Glas-Karte | Weiß 7 %, `rgba(255,255,255,0.07)` | Karten, Ecken 24 px |
| Erhöht | Weiß 10 %, `rgba(255,255,255,0.10)` | Chips, Tasten, Spur der Balken |
| Rand | Weiß 18 %, `rgba(255,255,255,0.18)` | Rahmen der Karten |
| Navigationsleiste | `rgba(30,32,38,0.60)` | weichgezeichnet, schwebend |
| Schrift | `#FFFFFF` | Text |
| Gedimmt | `#B4B9C1` | Nebentext, Abschnittstitel |
| Akzent (Strohgelb) | `#F6CB85` | gewählt, hervorgehoben |
| Blau | `#4AA3FF` | Anteil des aktuellen Workouts in den Volumen-Balken |
| Grün | `#4ADE80` | Ziel erreicht |
| Gelb (Orange) | `#FFA64D` | knapp daneben |
| Rot | `#FF7B72` | Warnung, unter dem Ziel |

Verläufe, beide im Winkel 100°:

| Verlauf | Stufen | Einsatz |
|---|---|---|
| „Anlauf" | `#2F8CF0` 0 % → `#4AA3FF` 28 % → `#8C6FE0` 52 % → `#F0894E` 76 % → `#F6CB85` 100 % | Erkennungszeichen, Rahmen der zweitwichtigsten Taste |
| „Warm" | `#F0894E` 0 % → `#F6CB85` 100 % | die eine Haupttaste je Bildschirm, dunkle Schrift |

Farbflecken im Hintergrund (weiche Kreise, die nach etwa 42 % der Fläche auslaufen, auf `#0A0A0B`):

| Fleck | Lage | Farbe |
|---|---|---|
| Blau | oben links | `rgba(47,140,240,0.42)` |
| Violett | rechts, Mitte | `rgba(140,111,224,0.36)` |
| Orange | unten links | `rgba(240,137,78,0.32)` |

Schrift: Inter für Text, Space Grotesk in Großbuchstaben für Seitentitel. Abschnittstitel klein, Großbuchstaben, gesperrt, gedimmt; wichtige Abschnitte (Skills in Arbeit, Ziele der eigenen Sportart) haben eine größere, fette Überschrift. Tasten sind Pillen, mindestens 48 px hoch. Je Bildschirm genau eine gefüllte warme Taste; die zweitwichtigste Aktion ist Glas mit Verlaufsrahmen, alles Weitere schlichtes Glas oder unterstrichener Text. Symbole: Lucide, Strichstärke Standard.

Zeichnungen: Strichfiguren von der Seite, helle Linien auf Glas, ein bis drei Bilder je Übung; Pole-Figuren mit der Stange als Linie, die Grätsche wird von vorn gezeichnet.

Ob der neue Entwurf diesen Stil weiterführt oder ersetzt, ist offen: bitte im neuen Chat dazusagen.

## 6. Rahmen für den Entwurf

- Technik: React 19, TypeScript, Tailwind CSS 3, Lucide-Symbole. Keine weitere UI-Bibliothek, keine Schriften oder Bilder von fremden Servern (die App läuft ohne Internet).
- Nur Hochformat fürs Handy, sichere Bereiche oben und unten beachten (Notch, Home-Balken).
- Tippflächen mindestens 44 × 44 px; Text mindestens 12 px, Fließtext 14 bis 16 px; Kontrast auf dunklem Grund ausreichend.
- Sprache der Oberfläche: Deutsch, Anrede „du", kurze Sätze. Namen von Figuren und Workouts bleiben englisch, wo sie in der Szene so heißen.
- Zahlen mit festen Ziffernbreiten (Uhr, Gewichte, Wiederholungen).
- Listen können lang werden: bis etwa 12 Übungen je Workout, mehrere hundert Übungen in der Bibliothek, 97 Pole-Figuren, über 70 Flexibility- und Pole-Workouts, 23 Ziele.
- Regler dürfen sich beim Scrollen nicht verstellen (erst antippen, dann verschieben).
- Leistung: wenig Weichzeichner; nur die Navigationsleiste ist weichgezeichnet.
- Leere Zustände mitdenken (kein Training geplant, noch nichts geloggt, kein Skill gewählt, keine Figur gewählt, noch kein Messwert).
- Sicherheitshinweise bleiben in beiden Ansichten sichtbar und werden nicht eingeklappt.

## 7. Beispieldaten für Entwürfe

- Workout „Calisthenics Pull", 40 Min., zu Hause: Klimmzüge Obergriff 2 × 5–10, Rudern unter dem Tisch 2 × 8–15, Front Lever Tuck (halten) 2 × 8–20 Sek., Hanging Leg Raises 2 × 8–15, Einbeiniges Wadenheben 2 × 12–20.
- Warm-up 7 Min.: Locker in Schwung kommen 2 Min., Armkreisen 10 je Richtung, Aktives Hängen 20 Sek., Katze-Kuh 8 Wdh, Einstieg: Klimmzüge mit halber Last.
- Skill-Kachel: „Grätsch-L-Sit in den Handstand", Stufe 2 von 6, Ziel der Stufe 5 Wiederholungen. Zweite Kachel: „Handstand", Stufe 1 von 3, Handstand an der Wand, Ziel 60 Sek.
- Flexibility-Workout „Front Split Intensive", ca. 40 Min.: Warm-up 5, aktive Beweglichkeit 8, Kraft 8, Dehnen 11, Skill 6, Cooldown 2.
- Ziel „Längsspagat links": Abstand zum Boden in cm, letzter Wert links 12 cm, rechts 18 cm, Hinweis „eine Seite deutlich schwächer".
- Pole-Figur „Gemini / Outside Leg Hang", Intermediate, Kategorien Inverts und Leg Hangs; Stand: rechts Static „sicher", links Static „mit Hilfestellung", Spinning „noch nicht"; Kennzeichen Matte.
- Woche: Mo Pole Dance 90 Min., Di Calisthenics Pull und abends Flexibility (zwei Trainings in einer Kachel), Do Calisthenics Push, Fr Tanzen 60 Min., So Flexibility & Mobility 40 Min.
- Volumen-Balken: Rücken 8 von 12 Sätzen, dazu +3 in Blau; Bizeps 10 Sätze, davon direkt 4; Brust 6 von 10; Beine 4 von 12.

## 8. Was ich zurück brauche

- Je Bildschirm eine Datei oder Komponente, mit den Beispieldaten gefüllt, ohne Anbindung an Daten.
- Farben, Abstände und Schriftgrößen als benannte Werte (Tailwind-Erweiterung), damit sie sich in die bestehende App übernehmen lassen.
- Kurze Notiz je Bildschirm: was die Hauptaktion ist und was eingeklappt wurde.

## 9. Neu seit der Fassung vom 24.12.2026

- **Flexibility & Mobility** ersetzt das alte Stretching: lange Workouts in Phasen, drei Arten, Vorschau mit Kurz/Normal/Lang, Player mit Seitenwechsel, Intensität je Satz, leichtere Variante, Generator, Editor, Sperren und Zubehör.
- **Ziele & Messwerte:** 23 Ziele mit Meilensteinen, Messverlauf, Voraussetzungen, Fotos; Einstieg direkt bei der Gruppe der Sportart.
- **Pole Dance:** Figuren-Bibliothek, Seite je Figur mit Stand je Seite und Stangenart, 51 Workouts.
- **Akrobatik** als eigene Sportart; **Ballet Conditioning** unter Tanzen.
- **Skills:** Übersicht mit Kacheln, eigene Seite je Skill, jede Stufe mit Zeichnung und Anweisung, 17 Skills (neu u. a. Back Lever, Human Flag, Iron Cross, L-Sit in den Handstand, Grätsch-L-Sit in den Handstand).
- **Woche:** zwei Trainings an einem Tag, alle Trainings eines Tages in einer Kachel, Flexibility-Termine mit konkretem Workout.
- **Plan:** Regler für das Wochenvolumen, Kraft und Calisthenics getrennt wählbar.
- **Volumen-Balken:** „davon direkt" bei Bizeps und Trizeps, Anteil des aktuellen Workouts in Blau; neuer Tipp „Arme nur nebenbei".
- **Einfache Ansicht:** nichts fehlt mehr, Erklärungen hinter ⓘ.
- **Startseite:** einheitliche Karten je Sportart.

## 10. Was fachlich noch offen ist

Die Inhalte stammen aus Recherche, nicht von einer Trainerin. Zum Gegenlesen:

- Pole: Zeichnungen der verdrehten Figuren (Bird of Paradise, Rainbow Marchenko, Eagle, Russian Split, Ballerina, Allegra) und der Gruppe „Knie-Haken plus Lehnen"; Namensfragen (Hood Ornament und Figurehead, Shooting Star und Jasmine, Shoulder Mount Flag, Cross Knee Sit, Pole Tuck, Aerial Handspring, Extreme Spatchcock); Einstufung von Ballerina Spin, Genie und Martini Sit; Sammelbegriffe (Flips, Drops, Regrips, Release Moves) sind noch nicht geteilt.
- Ballett: Turnout-Stufen (Quellen eher 90/110/130/150° als 180°), Stufenwerte der übrigen Ziele, „Einbeinstand mit geschlossenen Augen" im Workout mit 20 bis 30 Sek. wohl zu lang.
- Flexibility: Übungsauswahl, Sätze, Pausen und Einstufungen aller Workouts.
- Calisthenics: Ziel-Zahlen der beiden Handstand-Press-Leitern, Iron-Cross-Leiter, Pausenzeiten.
- Noch nicht gebaut: Pole-Workouts im Wochenplan vorschlagen, Zeichnungen für die Ballett-Ziele.
