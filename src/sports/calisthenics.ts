import type { Exercise, TemplateExercise, WorkoutTemplate } from '../types.ts'
import type { SportModule } from './index.ts'

type Seed = Omit<Exercise, 'source' | 'sports' | 'equipment' | 'locations'> & Partial<Pick<Exercise, 'locations'>>

/** Übungen, die es im Kraftsport-Bestand nicht gibt. Klimmzüge, Liegestütze usw. werden von dort mitgenutzt. */
const EXERCISES: Exercise[] = (
  [
    { id: 'cali-dips-barren', name: 'Dips (Barren oder Ringe)', primaryMuscles: ['brust', 'trizeps'], secondaryMuscles: ['schulter_vorne'], type: 'compound', repMin: 5, repMax: 12, minutesPerSet: 2.5, isStaple: true, unit: 'reps' },
    { id: 'cali-archer-liegestuetze', name: 'Archer-Liegestütze', primaryMuscles: ['brust'], secondaryMuscles: ['trizeps', 'schulter_vorne'], type: 'compound', repMin: 5, repMax: 12, minutesPerSet: 2, isStaple: false, unit: 'reps' },
    { id: 'cali-pseudo-planche-liegestuetze', name: 'Pseudo-Planche-Liegestütze', primaryMuscles: ['brust', 'schulter_vorne'], secondaryMuscles: ['trizeps'], type: 'compound', repMin: 5, repMax: 12, minutesPerSet: 2, isStaple: false, unit: 'reps' },
    { id: 'cali-handstand-wand', name: 'Handstand an der Wand', primaryMuscles: ['schulter_vorne'], secondaryMuscles: ['schulter_seite', 'trizeps', 'core'], type: 'compound', repMin: 20, repMax: 60, minutesPerSet: 2, isStaple: true, unit: 'seconds' },
    { id: 'cali-archer-klimmzuege', name: 'Archer-Klimmzüge', primaryMuscles: ['ruecken_lat'], secondaryMuscles: ['bizeps', 'ruecken_oben'], type: 'compound', repMin: 3, repMax: 8, minutesPerSet: 2.5, isStaple: false, unit: 'reps' },
    { id: 'cali-front-lever-tuck', name: 'Front Lever Tuck (halten)', primaryMuscles: ['ruecken_lat', 'core'], secondaryMuscles: ['ruecken_oben'], type: 'compound', repMin: 8, repMax: 20, minutesPerSet: 2, isStaple: false, unit: 'seconds' },
    { id: 'cali-pistol-squats', name: 'Pistol Squats', primaryMuscles: ['quads', 'glutes'], secondaryMuscles: ['adduktoren'], type: 'compound', repMin: 4, repMax: 10, minutesPerSet: 2.5, isStaple: true, unit: 'reps' },
    { id: 'cali-l-sit', name: 'L-Sit', primaryMuscles: ['core'], secondaryMuscles: ['quads', 'trizeps'], type: 'isolation', repMin: 10, repMax: 30, minutesPerSet: 1.5, isStaple: false, unit: 'seconds' },
    { id: 'cali-hollow-hold', name: 'Hollow Body Hold', primaryMuscles: ['core'], secondaryMuscles: [], type: 'isolation', repMin: 20, repMax: 60, minutesPerSet: 1.5, isStaple: false, unit: 'seconds' },
  ] satisfies Seed[]
).map((e) => ({ locations: ['home', 'gym'], ...e, equipment: 'bodyweight', source: 'seed', sports: ['calisthenics'] }))

// Wdh-Bereiche der mitgenutzten Übungen aus dem Kraftsport-Bestand
const SHARED: Record<string, [number, number]> = {
  'klimmzuege-obergriff': [5, 10],
  'rudern-unter-dem-tisch-weste': [8, 15],
  'hanging-leg-raises': [8, 15],
  'pike-push-ups': [6, 12],
  'diamond-liegestuetze': [8, 20],
  'einbeiniges-rumaenisches-kreuzheben-weste': [8, 12],
  'nordic-curls-negativ': [4, 8],
  'einbeiniges-wadenheben-weste': [12, 20],
}

function x(exerciseId: string, sets = 2, extra: Partial<TemplateExercise> = {}): TemplateExercise {
  const own = EXERCISES.find((e) => e.id === exerciseId)
  const range = own ? [own.repMin, own.repMax] : SHARED[exerciseId]
  if (!range) throw new Error(`Calisthenics-Vorlage verweist auf unbekannte Übung: ${exerciseId}`)
  return { exerciseId, sets, repMin: range[0], repMax: range[1], ...extra }
}

function template(id: string, name: string, exercises: TemplateExercise[], extra: Partial<WorkoutTemplate> = {}): WorkoutTemplate {
  return { id, name, location: 'home', isStandard: false, preference: 'neutral', source: 'seed', sport: 'calisthenics', exercises, ...extra }
}

const TEMPLATES: WorkoutTemplate[] = [
  template(
    'cali-pull',
    'Calisthenics Pull',
    [x('klimmzuege-obergriff'), x('rudern-unter-dem-tisch-weste'), x('cali-front-lever-tuck'), x('hanging-leg-raises'), x('einbeiniges-wadenheben-weste')],
    { preferredSlot: { weekday: 2, daypart: 'evening' }, standardPos: 2 },
  ),
  template(
    'cali-push',
    'Calisthenics Push',
    [x('cali-dips-barren'), x('cali-archer-liegestuetze'), x('pike-push-ups'), x('cali-handstand-wand'), x('diamond-liegestuetze', 2, { amrap: true })],
    { preferredSlot: { weekday: 4, daypart: 'evening' }, standardPos: 4 },
  ),
  template('cali-beine', 'Calisthenics Beine', [x('cali-pistol-squats'), x('einbeiniges-rumaenisches-kreuzheben-weste'), x('nordic-curls-negativ'), x('einbeiniges-wadenheben-weste')]),
  template('cali-ganzkoerper', 'Calisthenics Ganzkörper', [x('klimmzuege-obergriff'), x('cali-dips-barren'), x('cali-pistol-squats'), x('cali-hollow-hold')]),
  template('cali-skills', 'Calisthenics Skills', [x('cali-handstand-wand', 3), x('cali-front-lever-tuck', 3), x('cali-l-sit', 3), x('cali-hollow-hold')], {
    note: 'Halteübungen: Qualität vor Dauer, vor dem Kraftteil oder an einem eigenen Tag.',
  }),
]

export const CALISTHENICS: SportModule = {
  id: 'calisthenics',
  name: 'Calisthenics',
  summary: 'Training mit dem eigenen Körpergewicht: Klimmzüge, Dips, Pistol Squats, Halteübungen wie Handstand und Front Lever.',
  detail: 'Zählt in dieselben Muskel-Ziele wie Kraftsport. Bringt 9 Übungen und 5 Workouts mit; du brauchst eine Klimmzugstange, für Dips Barren, Ringe oder zwei stabile Stühle.',
  exercises: EXERCISES,
  templates: TEMPLATES,
  options: [
    { id: 'extra', label: 'Zur Auswahl', description: 'Dein Standardplan bleibt. Die Calisthenics-Workouts stehen als Alternative bereit.' },
    { id: 'replaceHome', label: 'Statt der Home-Workouts', description: 'Di und Do abends werden Calisthenics Pull und Push. Die bisherigen Home-Workouts bleiben in der Bibliothek.' },
  ],
}
