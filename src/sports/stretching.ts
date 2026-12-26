import type { StretchPosition, StretchRoutine } from '../engine/stretch.ts'
import { FLEX_EXERCISES, FLEX_TEMPLATES } from './flex.ts'
import type { SportModule } from './index.ts'

export const STRETCH_POSITIONS: StretchPosition[] = [
  { id: 'hueftbeuger', name: 'Hüftbeuger im Ausfallschritt', region: 'huefte', muscles: ['hueftbeuger', 'quads'], seconds: 45, sides: true, hint: 'Hinteres Knie am Boden, Becken nach vorn schieben, Oberkörper aufrecht. Gedehnt wird die Seite des hinteren Beins.' },
  { id: 'taube', name: 'Taube', region: 'huefte', muscles: ['glutes'], seconds: 45, sides: true, hint: 'Vorderes Bein angewinkelt vor dir ablegen, hinteres Bein lang nach hinten. Oberkörper nach vorn sinken lassen.' },
  { id: 'liegende-vier', name: 'Liegende Vier', region: 'huefte', muscles: ['glutes'], seconds: 40, sides: true, hint: 'Auf dem Rücken: einen Knöchel auf das andere Knie legen und das untere Bein zu dir ziehen.' },
  { id: 'schmetterling', name: 'Schmetterling', region: 'huefte', muscles: ['adduktoren'], seconds: 60, sides: false, hint: 'Im Sitzen die Fußsohlen aneinander, Knie nach außen sinken lassen, Rücken lang.' },
  { id: 'graetsche', name: 'Grätschsitz mit Vorbeuge', region: 'huefte', muscles: ['adduktoren', 'hamstrings'], seconds: 60, sides: false, hint: 'Beine weit geöffnet, Zehen zeigen nach oben. Mit langem Rücken nach vorn wandern.' },
  { id: 'tiefe-hocke', name: 'Tiefe Hocke halten', region: 'huefte', muscles: ['adduktoren', 'waden'], seconds: 60, sides: false, hint: 'Fersen am Boden, Ellbogen drücken die Knie leicht nach außen. Bei Bedarf an etwas festhalten.' },
  { id: 'vorbeuge-sitzend', name: 'Vorbeuge im Sitzen', region: 'beine', muscles: ['hamstrings'], seconds: 60, sides: false, hint: 'Beine gestreckt, aus der Hüfte nach vorn kippen. Der Rücken bleibt lang, die Knie dürfen leicht gebeugt sein.' },
  { id: 'halber-spagat', name: 'Halber Spagat', region: 'beine', muscles: ['hamstrings'], seconds: 45, sides: true, hint: 'Aus dem Kniestand das vordere Bein strecken, Zehen anziehen, Hüfte nach hinten schieben.' },
  { id: 'laengsspagat', name: 'Längsspagat', region: 'beine', muscles: ['hamstrings', 'quads'], seconds: 45, sides: true, hint: 'Nur so tief, wie du es kontrolliert halten kannst. Hände auf Blöcke oder den Boden stützen, Hüfte gerade nach vorn.' },
  { id: 'couch-stretch', name: 'Oberschenkel-Vorderseite an der Wand', region: 'beine', muscles: ['quads'], seconds: 45, sides: true, hint: 'Knie an die Wand, Schienbein nach oben, anderes Bein vorn aufstellen. Gesäß anspannen und aufrichten.' },
  { id: 'waden-wand', name: 'Waden an der Wand', region: 'beine', muscles: ['waden'], seconds: 40, sides: true, hint: 'Hände an die Wand, hinteres Bein gestreckt, Ferse in den Boden drücken.' },
  { id: 'kindhaltung', name: 'Kindhaltung mit langen Armen', region: 'ruecken', muscles: ['ruecken_lat', 'unterer_ruecken'], seconds: 60, sides: false, hint: 'Gesäß zu den Fersen, Arme weit nach vorn, Stirn ablegen und ruhig atmen.' },
  { id: 'katze-kuh', name: 'Katze und Kuh', region: 'ruecken', muscles: ['unterer_ruecken'], seconds: 60, sides: false, hint: 'Im Vierfüßlerstand langsam zwischen rundem Rücken und Hohlkreuz wechseln. Bewegen, nicht halten.' },
  { id: 'kobra', name: 'Kobra', region: 'ruecken', muscles: ['core'], seconds: 40, sides: false, hint: 'Bauchlage, Hände unter den Schultern, Brust anheben. Die Hüfte bleibt am Boden.' },
  { id: 'drehung-liegend', name: 'Drehung im Liegen', region: 'ruecken', muscles: ['unterer_ruecken', 'glutes'], seconds: 40, sides: true, hint: 'Auf dem Rücken ein Knie über den Körper zur Seite sinken lassen, beide Schultern bleiben am Boden.' },
  { id: 'lat-tuerkante', name: 'Lat an der Türkante', region: 'ruecken', muscles: ['ruecken_lat'], seconds: 30, sides: true, hint: 'Mit einer Hand an Türrahmen oder Stange festhalten, Hüfte nach hinten und zur Seite schieben, bis die Flanke zieht.' },
  { id: 'brust-tuerrahmen', name: 'Brust am Türrahmen', region: 'schultern', muscles: ['brust', 'schulter_vorne'], seconds: 40, sides: true, hint: 'Unterarm senkrecht an den Rahmen, Ellbogen auf Schulterhöhe, Oberkörper langsam wegdrehen.' },
  { id: 'arm-quer', name: 'Arm quer vor die Brust', region: 'schultern', muscles: ['schulter_hinten', 'schulter_seite', 'ruecken_oben'], seconds: 30, sides: true, hint: 'Gestreckten Arm mit dem anderen Arm zur Brust ziehen. Die Schulter bleibt tief.' },
  { id: 'herz-zum-boden', name: 'Herz zum Boden', region: 'schultern', muscles: ['schulter_vorne', 'ruecken_lat'], seconds: 45, sides: false, hint: 'Aus dem Vierfüßlerstand die Hände weit nach vorn laufen lassen. Die Hüfte bleibt über den Knien, die Brust sinkt.' },
  { id: 'trizeps-ueberkopf', name: 'Trizeps über Kopf', region: 'arme', muscles: ['trizeps'], seconds: 30, sides: true, hint: 'Hand zwischen die Schulterblätter, mit der anderen Hand den Ellbogen sanft nach hinten führen.' },
  { id: 'bizeps-wand', name: 'Bizeps an der Wand', region: 'arme', muscles: ['bizeps'], seconds: 30, sides: true, hint: 'Gestreckten Arm auf Schulterhöhe mit der Handfläche an die Wand, Oberkörper wegdrehen.' },
  { id: 'handgelenke', name: 'Handgelenke am Boden', region: 'arme', muscles: ['unterarme'], seconds: 40, sides: false, hint: 'Im Kniestand die Hände aufsetzen, Finger zeigen zu den Knien. Gewicht vorsichtig nach hinten verlagern.' },
]

export const STRETCH_ROUTINES: StretchRoutine[] = [
  { id: 'ganzkoerper', name: 'Ganzkörper kurz', summary: 'Einmal durch alles: Hüfte, Beine, Rücken, Brust.', positions: ['hueftbeuger', 'vorbeuge-sitzend', 'schmetterling', 'kindhaltung', 'brust-tuerrahmen'] },
  { id: 'huefte-beine', name: 'Hüfte und Beine', summary: 'Nach dem Beintag oder nach langem Sitzen.', positions: ['hueftbeuger', 'taube', 'halber-spagat', 'couch-stretch', 'schmetterling', 'waden-wand'] },
  { id: 'oberkoerper', name: 'Schultern, Brust und Rücken', summary: 'Nach dem Oberkörper-Training.', positions: ['brust-tuerrahmen', 'herz-zum-boden', 'lat-tuerkante', 'arm-quer', 'trizeps-ueberkopf', 'handgelenke'] },
  { id: 'spagat', name: 'Spagat-Vorbereitung', summary: 'Für Pole Dance und Tanzen. Nur aufgewärmt dehnen.', positions: ['hueftbeuger', 'halber-spagat', 'couch-stretch', 'taube', 'graetsche', 'laengsspagat'] },
  { id: 'ruecken', name: 'Rücken lockern', summary: 'Kurze Runde für zwischendurch.', positions: ['katze-kuh', 'kindhaltung', 'drehung-liegend', 'kobra'] },
]

export const STRETCH_POSITION_BY_ID = new Map(STRETCH_POSITIONS.map((p) => [p.id, p]))
/** Region je Position und je Flexibility-Übung: für die Minuten je Region auf der Stretching-Seite. */
export const STRETCH_REGION_BY_ID = new Map<string, { region: StretchPosition['region'] }>([
  ...STRETCH_POSITIONS.map((p) => [p.id, { region: p.region }] as const),
  ...FLEX_EXERCISES.flatMap((e) => (e.flex ? [[e.id, { region: e.flex.region }] as const] : [])),
])
export const DEFAULT_STRETCH_MINUTES = 30
/** Länge der Runde „passend zum Workout" in Sekunden. */
export const AFTER_WORKOUT_SECONDS = 6 * 60

export const STRETCHING: SportModule = {
  id: 'stretching',
  name: 'Flexibility & Mobility',
  kind: 'mobility',
  summary: 'Leichtes Stretching mit Timer, intensives Flexibilitätstraining und aktive Flexibilität mit Compression. Ziel in Minuten pro Woche.',
  detail: 'Die längeren Workouts (aktive Flexibilität, Compression und intensives Flexibilitätstraining) sind richtiges Training: Übungen, bei denen Muskeln aktiv arbeiten, zählen als Sätze in dein Wochenvolumen, fordernde Übungen brauchen Erholung, und an Flexibility-Tagen deines Standardplans schlägt die App ein passendes Workout vor. Nur die kurzen Dehn-Routinen (leichtes Stretching) zählen weder als Volumen noch für die Erholung; nach einem Krafttraining schlägt die App eine kurze Runde für die trainierten Muskeln vor.',
  exercises: FLEX_EXERCISES,
  templates: FLEX_TEMPLATES,
}
