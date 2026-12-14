import type { Exercise, TemplateExercise, WorkoutTemplate } from '../types.ts'
import type { SportModule } from './index.ts'
import type { Skill } from './skills.ts'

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
    // weitere Stufen der Skills
    { id: 'cali-front-lever-adv-tuck', name: 'Front Lever Advanced Tuck (halten)', primaryMuscles: ['ruecken_lat', 'core'], secondaryMuscles: ['ruecken_oben'], type: 'compound', repMin: 6, repMax: 15, minutesPerSet: 2, isStaple: false, unit: 'seconds' },
    { id: 'cali-front-lever-ein-bein', name: 'Front Lever, ein Bein gestreckt (halten)', primaryMuscles: ['ruecken_lat', 'core'], secondaryMuscles: ['ruecken_oben'], type: 'compound', repMin: 5, repMax: 10, minutesPerSet: 2, isStaple: false, unit: 'seconds' },
    { id: 'cali-front-lever-straddle', name: 'Front Lever Straddle (halten)', primaryMuscles: ['ruecken_lat', 'core'], secondaryMuscles: ['ruecken_oben'], type: 'compound', repMin: 5, repMax: 10, minutesPerSet: 2, isStaple: false, unit: 'seconds' },
    { id: 'cali-front-lever', name: 'Front Lever (halten)', primaryMuscles: ['ruecken_lat', 'core'], secondaryMuscles: ['ruecken_oben'], type: 'compound', repMin: 3, repMax: 10, minutesPerSet: 2, isStaple: false, unit: 'seconds' },
    { id: 'cali-handstand-brust-wand', name: 'Handstand, Brust zur Wand', primaryMuscles: ['schulter_vorne'], secondaryMuscles: ['schulter_seite', 'trizeps', 'core'], type: 'compound', repMin: 20, repMax: 60, minutesPerSet: 2, isStaple: false, unit: 'seconds' },
    { id: 'cali-handstand-frei', name: 'Freier Handstand', primaryMuscles: ['schulter_vorne'], secondaryMuscles: ['schulter_seite', 'trizeps', 'core'], type: 'compound', repMin: 5, repMax: 30, minutesPerSet: 2, isStaple: false, unit: 'seconds' },
    { id: 'cali-l-sit-tuck', name: 'L-Sit Tuck (Knie angezogen)', primaryMuscles: ['core'], secondaryMuscles: ['quads', 'trizeps'], type: 'isolation', repMin: 10, repMax: 20, minutesPerSet: 1.5, isStaple: false, unit: 'seconds' },
    { id: 'cali-l-sit-ein-bein', name: 'L-Sit, ein Bein gestreckt', primaryMuscles: ['core'], secondaryMuscles: ['quads', 'trizeps'], type: 'isolation', repMin: 10, repMax: 20, minutesPerSet: 1.5, isStaple: false, unit: 'seconds' },
    { id: 'cali-v-sit', name: 'V-Sit', primaryMuscles: ['core'], secondaryMuscles: ['quads', 'trizeps'], type: 'isolation', repMin: 5, repMax: 15, minutesPerSet: 1.5, isStaple: false, unit: 'seconds' },
    { id: 'cali-pistol-gestuetzt', name: 'Pistol Squats mit Festhalten', primaryMuscles: ['quads', 'glutes'], secondaryMuscles: ['adduktoren'], type: 'compound', repMin: 5, repMax: 10, minutesPerSet: 2.5, isStaple: true, unit: 'reps' },
    { id: 'cali-pistol-box', name: 'Pistol Squats auf eine Box', primaryMuscles: ['quads', 'glutes'], secondaryMuscles: ['adduktoren'], type: 'compound', repMin: 5, repMax: 10, minutesPerSet: 2.5, isStaple: true, unit: 'reps' },
    { id: 'cali-hollow-hold', name: 'Hollow Body Hold', primaryMuscles: ['core'], secondaryMuscles: [], type: 'isolation', repMin: 20, repMax: 60, minutesPerSet: 1.5, isStaple: false, unit: 'seconds' },
    // weitere Übungen als Alternativen
    { id: 'cali-handstand-liegestuetze-wand', name: 'Handstand-Liegestütze an der Wand', primaryMuscles: ['schulter_vorne'], secondaryMuscles: ['trizeps', 'schulter_seite'], type: 'compound', repMin: 3, repMax: 8, minutesPerSet: 2.5, isStaple: false, unit: 'reps' },
    { id: 'cali-wall-walks', name: 'Wall Walks', primaryMuscles: ['schulter_vorne'], secondaryMuscles: ['core', 'trizeps'], type: 'compound', repMin: 3, repMax: 6, minutesPerSet: 2.5, isStaple: false, unit: 'reps' },
    { id: 'cali-planche-lean', name: 'Planche Lean (halten)', primaryMuscles: ['schulter_vorne'], secondaryMuscles: ['core', 'brust'], type: 'compound', repMin: 15, repMax: 40, minutesPerSet: 1.5, isStaple: false, unit: 'seconds' },
    { id: 'cali-shrimp-squats', name: 'Shrimp Squats', primaryMuscles: ['quads', 'glutes'], secondaryMuscles: [], type: 'compound', repMin: 4, repMax: 10, minutesPerSet: 2.5, isStaple: false, unit: 'reps' },
    { id: 'cali-dragon-flag-negativ', name: 'Dragon Flag (negativ)', primaryMuscles: ['core'], secondaryMuscles: ['ruecken_lat'], type: 'isolation', repMin: 3, repMax: 8, minutesPerSet: 2, isStaple: false, unit: 'reps' },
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
  template('cali-beine', 'Calisthenics Beine', [x('cali-pistol-gestuetzt'), x('einbeiniges-rumaenisches-kreuzheben-weste'), x('nordic-curls-negativ'), x('einbeiniges-wadenheben-weste')]),
  template('cali-ganzkoerper', 'Calisthenics Ganzkörper', [x('klimmzuege-obergriff'), x('cali-dips-barren'), x('cali-pistol-gestuetzt'), x('cali-hollow-hold')]),
  template('cali-skills', 'Calisthenics Skills', [x('cali-handstand-wand', 3), x('cali-front-lever-tuck', 3), x('cali-l-sit-tuck', 3), x('cali-hollow-hold')], {
    note: 'Halteübungen: Qualität vor Dauer, vor dem Kraftteil oder an einem eigenen Tag.',
  }),
]

const SKILLS: Skill[] = [
  {
    id: 'front-lever',
    name: 'Front Lever',
    sport: 'calisthenics',
    stages: [
      { exerciseId: 'cali-front-lever-tuck', goal: 20 },
      { exerciseId: 'cali-front-lever-adv-tuck', goal: 15 },
      { exerciseId: 'cali-front-lever-ein-bein', goal: 10 },
      { exerciseId: 'cali-front-lever-straddle', goal: 10 },
      { exerciseId: 'cali-front-lever' },
    ],
  },
  {
    id: 'handstand',
    name: 'Handstand',
    sport: 'calisthenics',
    stages: [{ exerciseId: 'cali-handstand-wand', goal: 60 }, { exerciseId: 'cali-handstand-brust-wand', goal: 60 }, { exerciseId: 'cali-handstand-frei' }],
  },
  {
    id: 'l-sit',
    name: 'L-Sit',
    sport: 'calisthenics',
    stages: [{ exerciseId: 'cali-l-sit-tuck', goal: 20 }, { exerciseId: 'cali-l-sit-ein-bein', goal: 20 }, { exerciseId: 'cali-l-sit', goal: 30 }, { exerciseId: 'cali-v-sit' }],
  },
  {
    id: 'pistol-squat',
    name: 'Pistol Squat',
    sport: 'calisthenics',
    stages: [{ exerciseId: 'cali-pistol-gestuetzt', goal: 10 }, { exerciseId: 'cali-pistol-box', goal: 10 }, { exerciseId: 'cali-pistol-squats' }],
  },
]

export const CALISTHENICS: SportModule = {
  id: 'calisthenics',
  name: 'Calisthenics',
  summary: 'Training mit dem eigenen Körpergewicht: Klimmzüge, Dips, Pistol Squats, Halteübungen wie Handstand und Front Lever.',
  detail: `Zählt in dieselben Muskel-Ziele wie Kraftsport. Bringt ${EXERCISES.length} Übungen, 5 Workouts und 4 Skills mit Stufen mit (Front Lever, Handstand, L-Sit, Pistol Squat); du brauchst eine Klimmzugstange, für Dips Barren, Ringe oder zwei stabile Stühle.`,
  exercises: EXERCISES,
  templates: TEMPLATES,
  skills: SKILLS,
  options: [
    { id: 'extra', label: 'Zur Auswahl', description: 'Dein Standardplan bleibt. Die Calisthenics-Workouts stehen als Alternative bereit.' },
    { id: 'replaceHome', label: 'Statt der Home-Workouts', description: 'Di und Do abends werden Calisthenics Pull und Push. Die bisherigen Home-Workouts bleiben in der Bibliothek.' },
  ],
}
