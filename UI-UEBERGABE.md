# Pumpi: Übergabe für einen UI-Entwurf

Diese Datei beschreibt die App so, dass ein anderer Chat ohne Zugriff auf den Code eine Oberfläche dafür entwerfen kann. Stand: 24.12.2026.

## So benutzt du die Datei

Füge sie in den neuen Chat ein und schreibe dazu, was du willst, zum Beispiel:

> Entwirf auf Grundlage dieser Übergabe eine neue Oberfläche für [die ganze App / die Startseite / das Training]. Liefere klickbare Bildschirme als HTML oder React mit Tailwind. Halte dich an den Abschnitt „Rahmen für den Entwurf".

Wenn nur ein Teil neu gestaltet werden soll, nenne die Bildschirme aus Abschnitt 4 beim Namen.

## 1. Was die App ist

Pumpi ist eine Trainings-App fürs Handy (installierbare Web-App, läuft ohne Internet, alle Daten bleiben auf dem Gerät). Sie plant die Trainingswoche, schlägt für jeden Tag ein Workout vor, führt durch das Training (Sätze abhaken, Pause, Stoppuhr) und zeigt, ob die Wochenziele je Muskelgruppe erreicht sind.

Sportarten sind Module, die man im Profil wählt: Kraftsport (Gym und zu Hause), Calisthenics (mit Skills in Stufen), Pole Dance, Tanzen, Stretching. Was nicht gewählt ist, taucht nirgends auf.

## 2. Für wen

- Person A: trainiert seit Jahren Kraft, will Masse und Kraft, mag Zahlen und Auswertung, nutzt die volle Ansicht.
- Person B: Einsteigerin beim Krafttraining, macht dazu Calisthenics, Pole Dance, Tanzen und Stretching. Für sie gibt es die „einfache Ansicht": weniger Zahlen, eine Hauptaktion je Bildschirm, Nebenwege eingeklappt.

Leitlinie für alles Neue: aus Sicht einer Person ohne Vorwissen bauen. Eine Hauptaktion je Bildschirm, Fachbegriffe erklären oder vermeiden, Nebenwege einklappen.

## 3. Aufbau und Navigation

Hochformat, einhändig bedienbar, Zielbreite 360 bis 430 px. Unten eine schwebende Leiste mit sechs Zielen: Start, Woche, Plan, Stats, Übungen, Profil. Im laufenden Training verschwindet die Leiste; dort sitzt unten die Pausen-Uhr oder die Stoppuhr. Details öffnen sich als Blatt von unten (Bottom Sheet).

## 4. Bildschirme

Je Bildschirm: Zweck, Inhalt, Hauptaktion.

**Start.** Zweck: heute trainieren. Inhalt: Begrüßung, das heutige Workout aus dem Wochenplan als große Karte (Name, Dauer, Ort, Muskeln), darunter „Etwas anderes machen" (eingeklappt, mit Ort und Zeit wählbar), eine Leiste mit den Tagen der Woche zum Wischen, dann „Deine Sportarten": Skills, Stretching, Einheiten (Pole, Tanzen). Läuft ein Training, steht oben „Weiter trainieren". Hauptaktion: „Workout starten"; daneben „Workout ansehen und anpassen".

**Vorschau (Workout ansehen und anpassen).** Zweck: vor dem Start prüfen und ändern. Inhalt: Chips mit Dauer und Ort, Bereich Warm-up („Warm-up hinzufügen"; wenn an: Schritte mit Hinweis und Dauer, Wahl 5/7/10 Min., „Anderer Vorschlag", „Entfernen"), Liste der Übungen mit Sätzen und Wiederholungen, je Übung tauschen, entfernen, verschieben, Übung hinzufügen. Hauptaktion: „Training starten".

**Training.** Zweck: Sätze loggen. Inhalt: oben Name und laufende Zeit; optional Warm-up-Karte (Schritte abhaken, Schritte auf Zeit mit Uhr-Taste); je Übung ein Block mit Sätzen (Gewicht, Wiederholungen oder Sekunden, Haken), Info-Taste zur Anleitung (Skizze, Schritte, „Achte auf"), Übung tauschen. Bei Übungen auf Zeit steht unter dem nächsten Satz „Stoppuhr starten". Nach jedem Haken läuft unten die Pausen-Uhr. Hauptaktion: Satz abhaken; am Ende „Training beenden".

**Resümee.** Zweck: Abschluss. Inhalt: Dauer, Sätze, Chips (z. B. „mit Warm-up"), Bestleistungen, Frage nach der Anstrengung. Hauptaktion: „Fertig".

**Woche.** Zweck: Termine der Woche. Inhalt: je Tag die Termine mit Tageszeit, Ort, Dauer und zugeteiltem Workout; Status offen, erledigt, ausgelassen; Einheiten anderer Sportarten; Fortschritt der Wochenziele. Aktionen: Termin anlegen, ändern, auslassen, „Workouts neu vorschlagen".

**Kalender.** Monatsübersicht mit erledigten Trainings und Einheiten; Tipp auf einen Tag zeigt die Details.

**Plan.** Zweck: Workouts verwalten. Inhalt: Standardplan (welches Workout an welchem Platz der Woche), Liste aller Workouts, Workout anlegen oder bearbeiten (Name, Ort, Übungen, Sätze, Supersätze). Hauptaktion: Workout öffnen bzw. „Neues Workout".

**Stats.** Zwei Reiter. „Training": Sätze je Muskelgruppe gegen das Wochenziel (Balken), Körper-Grafik von vorn und hinten mit vierstufiger Farbskala, Verlauf je Übung (Linie), Belastung durch andere Sportarten (Minuten, Kalorien). „Körper": Körpergewicht eintragen mit Verlauf; Körpermaße (Umfang in cm für Schultern, Brust, Taille, Hüfte, Oberarm, Unterarm, Oberschenkel, Wade) mit Stellenwahl, Messhinweis, Verlauf und einem Überblick aller Maße mit Änderung seit dem ersten Eintrag.

**Übungen.** Bibliothek aller Übungen mit Suche und Muskelfilter; je Übung Anleitung mit Strichfigur-Skizzen, beteiligte Muskeln, Ort und Equipment. Eigene Übungen anlegen.

**Skills.** Je eigenem Skill eine Karte mit der Leiter der Stufen (erledigt, aktuell, kommend, mit Ziel in Wdh oder Sek.), letzter Leistung, „Aufsteigen", „Eine Stufe zurück", „Nicht mehr üben". Unten „Skill hinzufügen": Blatt mit der Bibliothek, gruppiert nach Anfänger, Mittel, Fortgeschritten; Tipp auf einen Skill zeigt die Leiter mit der Frage „Wo steigst du ein?" und der Taste „Zu meinen Skills hinzufügen".

**Stretching.** Routinen wählen oder frei dehnen; Abspieler mit einer Position je Schritt, Uhr, nächster Position; Wochenziel in Minuten.

**Ziele.** Wochenziele je Muskelgruppe (Sätze) und deren Reihenfolge nach Wichtigkeit.

**Profil und Einrichtung.** Name, Sportarten wählen, Ziel, Equipment zu Hause (Klimmzugstange, Liegestützgriffe, Parallettes, Bänder, Kurzhanteln, Ab-Wheel, Gewichtsweste), einfache Ansicht an/aus, Töne, Daten sichern und einspielen. Die Einrichtung führt beim ersten Start in wenigen Schritten durch dieselben Fragen.

## 5. Heutiges Aussehen (Stil „Glas")

Dunkler Grund mit drei weichen, stillstehenden Farbflecken (Blau oben links, Violett rechts, Orange unten links); darüber durchscheinende Karten.

| Rolle | Wert |
|---|---|
| Grund | `#0A0A0B` |
| deckende Fläche (Blätter, Leisten) | `#17181A` |
| Glas-Karte | Weiß mit 7 % Deckkraft, Rand Weiß 18 %, Ecken 24 px |
| erhöhte Fläche (Chips, Tasten) | Weiß 10 % |
| Schrift | `#FFFFFF`, gedimmt `#B4B9C1` |
| Akzent (gewählt, hervorgehoben) | `#F6CB85` |
| Grün / Gelb / Rot | `#4ADE80` / `#FFA64D` / `#FF7B72` |
| Verlauf „Anlauf" (Erkennungszeichen, Rahmen) | 100°, `#2F8CF0` → `#4AA3FF` → `#8C6FE0` → `#F0894E` → `#F6CB85` |
| Verlauf „warm" (die eine Haupttaste) | 100°, `#F0894E` → `#F6CB85`, dunkle Schrift |

Schrift: Inter für Text, Space Grotesk in Großbuchstaben für Seitentitel. Abschnittstitel klein, Großbuchstaben, gesperrt, gedimmt. Tasten sind Pillen, mindestens 48 px hoch. Je Bildschirm genau eine gefüllte warme Taste; die zweitwichtigste Aktion ist Glas mit Verlaufsrahmen, alles Weitere schlichtes Glas oder unterstrichener Text. Symbole: Lucide, Strichstärke Standard.

Ob der neue Entwurf diesen Stil weiterführt oder ersetzt, ist offen: bitte im neuen Chat dazusagen.

## 6. Rahmen für den Entwurf

- Technik: React 19, TypeScript, Tailwind CSS 3, Lucide-Symbole. Keine weitere UI-Bibliothek, keine Schriften oder Bilder von fremden Servern (die App läuft ohne Internet).
- Nur Hochformat fürs Handy, sichere Bereiche oben und unten beachten (Notch, Home-Balken).
- Tippflächen mindestens 44 × 44 px; Text mindestens 12 px, Fließtext 14 bis 16 px; Kontrast auf dunklem Grund ausreichend.
- Sprache der Oberfläche: Deutsch, Anrede „du", kurze Sätze.
- Zahlen mit festen Ziffernbreiten (Uhr, Gewichte, Wiederholungen).
- Listen können lang werden (bis etwa 12 Übungen je Workout, über 150 Übungen in der Bibliothek).
- Leistung: wenig Weichzeichner; nur die Navigationsleiste ist weichgezeichnet.
- Leere Zustände mitdenken (kein Training geplant, noch nichts geloggt, kein Skill gewählt).

## 7. Beispieldaten für Entwürfe

- Workout „Calisthenics Pull", 40 Min., zu Hause: Klimmzüge Obergriff 2 × 5–10, Rudern unter dem Tisch 2 × 8–15, Front Lever Tuck (halten) 2 × 8–20 Sek., Hanging Leg Raises 2 × 8–15, Einbeiniges Wadenheben 2 × 12–20.
- Warm-up 7 Min.: Locker in Schwung kommen 2 Min., Armkreisen 10 je Richtung, Aktives Hängen 20 Sek., Katze-Kuh 8 Wdh, Einstieg: Klimmzüge mit halber Last.
- Skill „Handstand", Stufe 1 von 3: Handstand an der Wand (Ziel 60 Sek.), Handstand, Brust zur Wand (60 Sek.), Freier Handstand. Zuletzt: 35 · 30 · 28 Sek.
- Woche: Mo Pole Dance 90 Min., Di Calisthenics Pull, Do Calisthenics Push, Fr Tanzen 60 Min., So Stretching 20 Min.
- Wochenziel: Rücken 8 von 12 Sätzen, Brust 6 von 10, Beine 4 von 12.

## 8. Was ich zurück brauche

- Je Bildschirm eine Datei oder Komponente, mit den Beispieldaten gefüllt, ohne Anbindung an Daten.
- Farben, Abstände und Schriftgrößen als benannte Werte (Tailwind-Erweiterung), damit sie sich in die bestehende App übernehmen lassen.
- Kurze Notiz je Bildschirm: was die Hauptaktion ist und was eingeklappt wurde.
