import type { Daypart, Location, Preference, TemplateExercise, WorkoutTemplate } from '../types.ts'
import { SEED_EXERCISE_BY_ID } from './exercises.ts'

interface Opt {
  /** Supersatz-Gruppe */
  ss?: string
  /** abweichender Wdh-Bereich, sonst der aus der Übungsdatenbank */
  reps?: [number, number]
  /** „max" */
  amrap?: boolean
  sets?: number
}

/** Ein Vorlagen-Eintrag. Wdh-Bereich kommt aus der Übungsdatenbank, wenn nicht angegeben. */
function x(exerciseId: string, opt: Opt = {}): TemplateExercise {
  const ex = SEED_EXERCISE_BY_ID.get(exerciseId)
  if (!ex) throw new Error(`Seed-Vorlage verweist auf unbekannte Übung: ${exerciseId}`)
  const entry: TemplateExercise = {
    exerciseId,
    sets: opt.sets ?? 2,
    repMin: opt.reps?.[0] ?? ex.repMin,
    repMax: opt.reps?.[1] ?? ex.repMax,
  }
  if (opt.amrap) entry.amrap = true
  if (opt.ss) entry.supersetGroup = opt.ss
  return entry
}

function standard(
  pos: number,
  name: string,
  location: Location,
  weekday: number,
  daypart: Daypart,
  exercises: TemplateExercise[],
  note?: string,
): WorkoutTemplate {
  return {
    id: `std-${pos}`,
    name,
    location,
    isStandard: true,
    standardPos: pos,
    preference: 'neutral',
    source: 'seed',
    preferredSlot: { weekday, daypart },
    note,
    exercises,
  }
}

function library(
  id: string,
  name: string,
  location: Location,
  exercises: TemplateExercise[],
  preference: Preference = 'neutral',
  note?: string,
): WorkoutTemplate {
  return { id, name, location, isStandard: false, preference, source: 'seed', note, exercises }
}

/**
 * Standardplan aus SPEC.md Abschnitt 2, mit drei Korrekturen:
 * - Beinbeuger sitzend von Workout 1 nach Workout 5: ein Oberkörper-Workout enthält keine Bein-Übung. Workout 1 bekommt dafür
 *   Trizepsdrücken am Kabel. Hamstrings bleiben bei 7 Wochensätzen, Trizeps steigt von 10 auf 12 (18.12.2026).
 * - Workout 1: Reverse Butterfly statt Trizeps Kabel (hintere Schulter 2 → 4 Sätze, Trizeps 12 → 10)
 * - Wadenheben zu Hause von Workout 4 (Do abends) nach Workout 2 (Di abends), weil Fr morgens
 *   im Gym wieder Waden dran sind und dazwischen nur 13 Stunden lägen.
 */
export const STANDARD_TEMPLATES: WorkoutTemplate[] = [
  standard(1, 'Oberkörper komplett', 'gym', 1, 'morning', [
    x('schulterdruecken-kurzhantel', { ss: 'A' }),
    x('latzug-breit', { ss: 'A' }),
    x('brustpresse-maschine', { ss: 'B' }),
    x('kabelrudern-eng', { ss: 'B' }),
    x('kurzhantel-curls', { ss: 'C' }),
    x('reverse-butterfly-maschine', { ss: 'C' }),
    x('trizepsdruecken-am-kabel', { ss: 'D' }),
    x('seitheben-kurzhantel', { ss: 'D' }),
  ]),
  standard(
    2,
    'Ziehen + Bizeps',
    'home',
    2,
    'evening',
    [
      x('klimmzuege-weste', { ss: 'A' }),
      x('hanging-leg-raises', { ss: 'A' }),
      x('rudern-unter-dem-tisch-weste', { ss: 'B' }),
      x('chin-ups-untergriff', { ss: 'B', amrap: true }),
      x('einbeiniges-wadenheben-weste'),
    ],
    'Gewichtsweste',
  ),
  standard(3, 'Beine + Drücken', 'gym', 3, 'morning', [
    x('kniebeuge-langhantel'),
    x('rumaenisches-kreuzheben-langhantel'),
    x('bankdruecken-langhantel', { ss: 'A' }),
    x('beinbeuger-liegend', { ss: 'A' }),
    x('schraegbankdruecken-kurzhantel', { ss: 'B' }),
    x('seitheben-kurzhantel', { ss: 'B' }),
    x('beinstrecker'),
  ]),
  standard(
    4,
    'Drücken + Trizeps',
    'home',
    4,
    'evening',
    [
      x('liegestuetze-weste', { ss: 'A' }),
      x('pike-push-ups', { ss: 'A' }),
      x('dips-zwischen-stuehlen-weste', { ss: 'B' }),
      x('diamond-liegestuetze', { ss: 'B', amrap: true }),
    ],
    'Gewichtsweste',
  ),
  standard(5, 'Beine + Ziehen', 'gym', 5, 'morning', [
    x('beinpresse'),
    x('bulgarian-split-squats-kurzhantel'),
    x('hip-thrust-langhantel', { ss: 'A' }),
    x('einarmiges-kurzhantelrudern', { ss: 'A' }),
    x('latzug-untergriff-eng', { ss: 'B' }),
    x('seitheben-kurzhantel', { ss: 'B' }),
    x('beinbeuger-sitzend'),
    x('wadenheben-stehend-maschine'),
  ]),
]

/** Bibliothek weiterer Kombinationen (SPEC.md 3.1). Übungslisten ohne Vorgabe in der Spec sind ein Vorschlag. */
export const LIBRARY_TEMPLATES: WorkoutTemplate[] = [
  library(
    'fav-push',
    'Push',
    'gym',
    [
      x('schraegbankdruecken-kurzhantel'),
      x('butterfly-maschine'),
      x('schulterpresse-maschine'),
      x('trizepsdruecken-am-kabel'),
      x('trizeps-overhead-am-kabel'),
    ],
    'gern',
    'Gym-Liebling',
  ),
  library(
    'fav-pull',
    'Pull',
    'gym',
    [
      x('latzug-breit'),
      x('kabelrudern-eng'),
      x('reverse-butterfly-maschine'),
      x('kurzhantel-curls'),
      x('hammer-curls'),
    ],
    'gern',
    'Gym-Liebling',
  ),
  library(
    'fav-upper',
    'Upper',
    'gym',
    [
      x('bankdruecken-langhantel'),
      x('schraegbankdruecken-kurzhantel'),
      x('latzug-breit'),
      x('kabelrudern-eng'),
      x('schulterpresse-maschine'),
      x('seitheben-kurzhantel'),
      x('kurzhantel-curls'),
      x('trizepsdruecken-am-kabel'),
    ],
    'gern',
    'Gym-Liebling',
  ),
  library(
    'fav-lower',
    'Lower',
    'gym',
    [
      x('beinpresse'),
      x('beinstrecker'),
      x('beinbeuger-liegend'),
      x('wadenheben-stehend-maschine'),
      x('hyperextensions'),
      x('bauchmaschine'),
    ],
    'gern',
    'Gym-Liebling',
  ),
  library('ganzkoerper-gym', 'Ganzkörper Gym', 'gym', [
    x('kniebeuge-langhantel'),
    x('rumaenisches-kreuzheben-langhantel'),
    x('bankdruecken-langhantel', { ss: 'A' }),
    x('latzug-breit', { ss: 'A' }),
    x('schulterdruecken-kurzhantel', { ss: 'B' }),
    x('kabelrudern-eng', { ss: 'B' }),
    x('seitheben-kurzhantel'),
    x('wadenheben-stehend-maschine'),
  ]),
  library(
    'ganzkoerper-home',
    'Ganzkörper Home',
    'home',
    [
      x('bulgarian-split-squats-weste'),
      x('liegestuetze-weste', { ss: 'A' }),
      x('klimmzuege-weste', { ss: 'A' }),
      x('einbeiniges-rumaenisches-kreuzheben-weste'),
      x('pike-push-ups'),
    ],
    'neutral',
    'Gewichtsweste',
  ),
  library(
    'express-gym',
    'Express Gym',
    'gym',
    [
      x('beinpresse'),
      x('bankdruecken-langhantel', { ss: 'A' }),
      x('latzug-breit', { ss: 'A' }),
      x('kabelrudern-eng', { ss: 'B' }),
      x('beinbeuger-liegend', { ss: 'B' }),
      x('seitheben-kurzhantel'),
    ],
    'neutral',
    'Nur Stammübungen',
  ),
  library(
    'express-home',
    'Express Home',
    'home',
    [x('klimmzuege-weste', { ss: 'A' }), x('liegestuetze-weste', { ss: 'A' }), x('rudern-unter-dem-tisch-weste')],
    'neutral',
    'Gewichtsweste',
  ),
  library(
    'oberkoerper-home',
    'Oberkörper Home',
    'home',
    [
      x('klimmzuege-weste', { ss: 'A' }),
      x('liegestuetze-weste', { ss: 'A' }),
      x('rudern-unter-dem-tisch-weste', { ss: 'B' }),
      x('dips-zwischen-stuehlen-weste', { ss: 'B' }),
      x('y-raises-baeuchlings-weste'),
    ],
    'neutral',
    'Gewichtsweste',
  ),
  library(
    'arme-schultern',
    'Arme + Schultern',
    'gym',
    [
      x('kurzhantel-curls', { ss: 'A' }),
      x('trizepsdruecken-am-kabel', { ss: 'A' }),
      x('hammer-curls', { ss: 'B' }),
      x('trizeps-overhead-am-kabel', { ss: 'B' }),
      x('seitheben-kurzhantel', { ss: 'C' }),
      x('reverse-butterfly-maschine', { ss: 'C' }),
    ],
    'neutral',
    'Pump',
  ),
  library('beine-gym-kompakt', 'Beine Gym kompakt', 'gym', [
    x('beinpresse'),
    x('rumaenisches-kreuzheben-langhantel'),
    x('hip-thrust-maschine'),
    x('beinstrecker', { ss: 'A' }),
    x('beinbeuger-liegend', { ss: 'A' }),
    x('wadenheben-stehend-maschine'),
  ]),
  library(
    'beine-home',
    'Beine Home',
    'home',
    [
      x('bulgarian-split-squats-weste'),
      x('einbeiniges-rumaenisches-kreuzheben-weste'),
      x('einbeiniges-hip-thrust-weste'),
      x('nordic-curls-negativ'),
      x('einbeiniges-wadenheben-weste'),
    ],
    'neutral',
    'Gewichtsweste. Hält die Beine auf Stand, baut nicht maximal auf.',
  ),
]

export const SEED_TEMPLATES: WorkoutTemplate[] = [...STANDARD_TEMPLATES, ...LIBRARY_TEMPLATES]
