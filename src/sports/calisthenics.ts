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
    // weitere Stufen für die Skill-Bibliothek
    { id: 'cali-dips-negativ', name: 'Negative Dips', primaryMuscles: ['brust', 'trizeps'], secondaryMuscles: ['schulter_vorne'], type: 'compound', repMin: 3, repMax: 6, minutesPerSet: 2.5, isStaple: false, unit: 'reps' },
    { id: 'cali-handstand-liegestuetze-negativ', name: 'Negative Handstand-Liegestütze an der Wand', primaryMuscles: ['schulter_vorne'], secondaryMuscles: ['trizeps', 'schulter_seite'], type: 'compound', repMin: 2, repMax: 5, minutesPerSet: 2.5, isStaple: false, unit: 'reps' },
    { id: 'cali-klimmzuege-hoch', name: 'Hohe Klimmzüge (Brust zur Stange)', primaryMuscles: ['ruecken_lat'], secondaryMuscles: ['bizeps', 'ruecken_oben'], type: 'compound', repMin: 3, repMax: 8, minutesPerSet: 2.5, isStaple: false, unit: 'reps' },
    { id: 'cali-muscle-up-negativ', name: 'Negativer Muscle-up', primaryMuscles: ['ruecken_lat', 'trizeps'], secondaryMuscles: ['brust', 'bizeps'], type: 'compound', repMin: 2, repMax: 5, minutesPerSet: 3, isStaple: false, unit: 'reps', locations: ['gym', 'home'] },
    { id: 'cali-muscle-up', name: 'Muscle-up', primaryMuscles: ['ruecken_lat', 'trizeps'], secondaryMuscles: ['brust', 'bizeps'], type: 'compound', repMin: 1, repMax: 5, minutesPerSet: 3, isStaple: false, unit: 'reps' },
    { id: 'cali-planche-tuck', name: 'Tuck Planche (halten)', primaryMuscles: ['schulter_vorne'], secondaryMuscles: ['core', 'brust'], type: 'compound', repMin: 5, repMax: 15, minutesPerSet: 2, isStaple: false, unit: 'seconds' },
    { id: 'cali-planche-adv-tuck', name: 'Advanced Tuck Planche (halten)', primaryMuscles: ['schulter_vorne'], secondaryMuscles: ['core', 'brust'], type: 'compound', repMin: 5, repMax: 10, minutesPerSet: 2, isStaple: false, unit: 'seconds' },
    { id: 'cali-planche-straddle', name: 'Straddle Planche (halten)', primaryMuscles: ['schulter_vorne'], secondaryMuscles: ['core', 'brust'], type: 'compound', repMin: 3, repMax: 8, minutesPerSet: 2, isStaple: false, unit: 'seconds' },
    { id: 'cali-planche', name: 'Planche (halten)', primaryMuscles: ['schulter_vorne'], secondaryMuscles: ['core', 'brust'], type: 'compound', repMin: 3, repMax: 8, minutesPerSet: 2, isStaple: false, unit: 'seconds' },
    { id: 'cali-dragon-flag-tuck', name: 'Dragon Flag mit angezogenen Knien (negativ)', primaryMuscles: ['core'], secondaryMuscles: ['ruecken_lat'], type: 'isolation', repMin: 3, repMax: 8, minutesPerSet: 2, isStaple: false, unit: 'reps' },
    { id: 'cali-dragon-flag', name: 'Dragon Flag', primaryMuscles: ['core'], secondaryMuscles: ['ruecken_lat'], type: 'isolation', repMin: 3, repMax: 8, minutesPerSet: 2, isStaple: false, unit: 'reps' },
    // Stufen der Skills, die mit der Überarbeitung für Einsteiger dazukamen
    { id: 'cali-pistol-gewicht', name: 'Pistol Squats mit Gewicht', primaryMuscles: ['quads', 'glutes'], secondaryMuscles: ['adduktoren'], type: 'compound', repMin: 3, repMax: 6, minutesPerSet: 2.5, isStaple: false, unit: 'reps' },
    { id: 'cali-liegestuetze-uneven', name: 'Liegestütze, eine Hand erhöht', primaryMuscles: ['brust'], secondaryMuscles: ['trizeps', 'schulter_vorne'], type: 'compound', repMin: 3, repMax: 8, minutesPerSet: 2, isStaple: false, unit: 'reps' },
    { id: 'cali-einarm-liegestuetz-erhoeht', name: 'Einarmiger Liegestütz, Hand erhöht', primaryMuscles: ['brust', 'trizeps'], secondaryMuscles: ['schulter_vorne', 'core'], type: 'compound', repMin: 3, repMax: 8, minutesPerSet: 2.5, isStaple: false, unit: 'reps' },
    { id: 'cali-einarm-liegestuetz', name: 'Einarmiger Liegestütz', primaryMuscles: ['brust', 'trizeps'], secondaryMuscles: ['schulter_vorne', 'core'], type: 'compound', repMin: 1, repMax: 5, minutesPerSet: 2.5, isStaple: false, unit: 'reps' },
    { id: 'cali-skin-the-cat', name: 'Skin the Cat', primaryMuscles: ['ruecken_lat', 'core'], secondaryMuscles: ['schulter_vorne', 'bizeps'], type: 'compound', repMin: 3, repMax: 5, minutesPerSet: 2.5, isStaple: false, unit: 'reps' },
    { id: 'cali-german-hang', name: 'German Hang (halten)', primaryMuscles: ['schulter_vorne'], secondaryMuscles: ['bizeps', 'brust'], type: 'isolation', repMin: 10, repMax: 30, minutesPerSet: 1.5, isStaple: false, unit: 'seconds' },
    { id: 'cali-back-lever-tuck', name: 'Back Lever Tuck (halten)', primaryMuscles: ['ruecken_lat', 'core'], secondaryMuscles: ['schulter_vorne', 'bizeps', 'unterer_ruecken'], type: 'compound', repMin: 5, repMax: 20, minutesPerSet: 2, isStaple: false, unit: 'seconds' },
    { id: 'cali-back-lever-adv-tuck', name: 'Back Lever Advanced Tuck (halten)', primaryMuscles: ['ruecken_lat', 'core'], secondaryMuscles: ['schulter_vorne', 'bizeps', 'unterer_ruecken'], type: 'compound', repMin: 5, repMax: 15, minutesPerSet: 2, isStaple: false, unit: 'seconds' },
    { id: 'cali-back-lever-straddle', name: 'Back Lever Straddle (halten)', primaryMuscles: ['ruecken_lat', 'core'], secondaryMuscles: ['schulter_vorne', 'bizeps', 'unterer_ruecken'], type: 'compound', repMin: 3, repMax: 10, minutesPerSet: 2, isStaple: false, unit: 'seconds' },
    { id: 'cali-back-lever', name: 'Back Lever (halten)', primaryMuscles: ['ruecken_lat', 'core'], secondaryMuscles: ['schulter_vorne', 'bizeps', 'unterer_ruecken'], type: 'compound', repMin: 3, repMax: 10, minutesPerSet: 2, isStaple: false, unit: 'seconds' },
    { id: 'cali-einarm-klimmzug-handtuch', name: 'Einarmiger Klimmzug mit Handtuch-Hilfe', primaryMuscles: ['ruecken_lat', 'bizeps'], secondaryMuscles: ['unterarme', 'ruecken_oben'], type: 'compound', repMin: 2, repMax: 5, minutesPerSet: 3, isStaple: false, unit: 'reps' },
    { id: 'cali-einarm-klimmzug-negativ', name: 'Einarmiger Klimmzug (negativ)', primaryMuscles: ['ruecken_lat', 'bizeps'], secondaryMuscles: ['unterarme', 'ruecken_oben'], type: 'compound', repMin: 1, repMax: 3, minutesPerSet: 3, isStaple: false, unit: 'reps' },
    { id: 'cali-einarm-klimmzug', name: 'Einarmiger Klimmzug', primaryMuscles: ['ruecken_lat', 'bizeps'], secondaryMuscles: ['unterarme', 'ruecken_oben'], type: 'compound', repMin: 1, repMax: 3, minutesPerSet: 3, isStaple: false, unit: 'reps' },
    { id: 'cali-flag-vertikal', name: 'Vertikale Flagge (halten)', primaryMuscles: ['schulter_vorne', 'ruecken_lat'], secondaryMuscles: ['core', 'unterarme'], type: 'compound', repMin: 10, repMax: 30, minutesPerSet: 2, isStaple: false, unit: 'seconds' },
    { id: 'cali-flag-tuck', name: 'Human Flag Tuck (halten)', primaryMuscles: ['ruecken_lat', 'core'], secondaryMuscles: ['schulter_vorne', 'unterarme'], type: 'compound', repMin: 3, repMax: 15, minutesPerSet: 2, isStaple: false, unit: 'seconds' },
    { id: 'cali-flag-ein-bein', name: 'Human Flag, ein Bein gestreckt (halten)', primaryMuscles: ['ruecken_lat', 'core'], secondaryMuscles: ['schulter_vorne', 'unterarme'], type: 'compound', repMin: 3, repMax: 10, minutesPerSet: 2, isStaple: false, unit: 'seconds' },
    { id: 'cali-flag-straddle', name: 'Human Flag Straddle (halten)', primaryMuscles: ['ruecken_lat', 'core'], secondaryMuscles: ['schulter_vorne', 'unterarme'], type: 'compound', repMin: 3, repMax: 10, minutesPerSet: 2, isStaple: false, unit: 'seconds' },
    { id: 'cali-human-flag', name: 'Human Flag (halten)', primaryMuscles: ['ruecken_lat', 'core'], secondaryMuscles: ['schulter_vorne', 'unterarme'], type: 'compound', repMin: 3, repMax: 10, minutesPerSet: 2, isStaple: false, unit: 'seconds' },
    { id: 'cali-ring-stuetz', name: 'Stütz an den Ringen (halten)', primaryMuscles: ['trizeps', 'schulter_vorne'], secondaryMuscles: ['brust', 'core'], type: 'compound', repMin: 20, repMax: 60, minutesPerSet: 2, isStaple: false, unit: 'seconds' },
    { id: 'cali-ring-stuetz-rto', name: 'Stütz an den Ringen, Ringe ausgedreht (halten)', primaryMuscles: ['trizeps', 'schulter_vorne'], secondaryMuscles: ['brust', 'bizeps', 'core'], type: 'compound', repMin: 15, repMax: 60, minutesPerSet: 2, isStaple: false, unit: 'seconds' },
    { id: 'cali-cross-pullouts', name: 'Cross-Pullouts, Fersen auf der Kiste', primaryMuscles: ['brust', 'ruecken_lat'], secondaryMuscles: ['bizeps', 'schulter_vorne'], type: 'compound', repMin: 5, repMax: 8, minutesPerSet: 4, isStaple: false, unit: 'reps' },
    { id: 'cali-cross-band', name: 'Iron Cross mit Band (halten)', primaryMuscles: ['brust', 'ruecken_lat'], secondaryMuscles: ['bizeps', 'schulter_vorne'], type: 'compound', repMin: 3, repMax: 10, minutesPerSet: 4, isStaple: false, unit: 'seconds' },
    { id: 'cali-iron-cross', name: 'Iron Cross (halten)', primaryMuscles: ['brust', 'ruecken_lat'], secondaryMuscles: ['bizeps', 'schulter_vorne'], type: 'compound', repMin: 2, repMax: 5, minutesPerSet: 4, isStaple: false, unit: 'seconds' },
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
  template('cali-handstand-einstieg', 'Handstand Einstieg', [x('cali-hollow-hold'), x('cali-wall-walks'), x('cali-handstand-wand', 3)], {
    note: 'Kurz, 10 bis 15 Minuten, auch direkt vor dem Oberkörper-Training. Vorher die Handgelenke aufwärmen: kreisen, auf allen Vieren vor und zurück lehnen. Wall Walks nur so hoch, wie du sicher wieder herunterkommst. Hör frisch auf, nicht bis zur Erschöpfung.',
  }),
]

// In der Reihenfolge der Bibliothek: je Schwierigkeit vom Leichteren zum Schwereren.
// Leitern, Zahlen und Hinweise sind an den Quellen in `guide.sources` geprüft; wo sie sich widersprechen, gilt die vorsichtigere Angabe.
// Die Reihenfolge bestehender Stufen bleibt fest: der Stand der Nutzer ist als Index gespeichert. Neue Stufen kommen nur ans Ende.
const FITLOOP = 'https://fitloop.app/skills'
const SKILLS: Skill[] = [
  {
    id: 'klimmzug',
    name: 'Klimmzug',
    sport: 'calisthenics',
    level: 'anfaenger',
    about: 'Du hängst an einer Stange und ziehst dich hoch, bis das Kinn über der Stange ist.',
    guide: {
      needs: [
        'Eine stabile Klimmzugstange, an der du mit gestreckten Armen frei hängen kannst. Eine Türstange reicht.',
        'Schultern und Ellbogen ohne Schmerzen. Tut es weh, wenn du die Arme über den Kopf hebst, kläre das zuerst.',
        'Für Stufe 3 einen Stuhl oder eine Kiste unter der Stange.',
      ],
      practice: [
        'Übe 2 bis 3 Mal pro Woche, mit mindestens einem Tag Pause dazwischen, und immer als erste Übung, solange du frisch bist.',
        'Mach 3 Sätze auf deiner Stufe und dazwischen 2 Minuten Pause. Hör einen Satz auf, bevor die Bewegung unsauber wird.',
        'Weiter geht es, wenn du in einer Einheit in 2 Sätzen das Ziel der Stufe schaffst. Dann schlägt dir die App die nächste Stufe vor.',
        'Hilfreich nebenher: Rudern unter dem Tisch für den Rücken. Klimmzüge im Untergriff (Handflächen zu dir) fallen vielen am Anfang leichter.',
      ],
      mistakes: [
        'Mit Schwung aus den Beinen hochschleudern. Das baut keine Kraft auf und belastet die Schultern.',
        'Nur aus den Armen ziehen. Zieh zuerst die Schulterblätter nach unten, dann beugen die Arme.',
        'Halbe Wiederholungen. Jede beginnt mit gestreckten Armen und endet mit dem Kinn über der Stange.',
        'Bei den negativen Klimmzügen nach unten fallen statt langsam abzulassen.',
      ],
      caution: 'Spring nie von oben in die gestreckten Arme, das reißt an Schultern und Ellbogen. Wer viel wiegt, lässt sich bei den negativen Klimmzügen besonders langsam ab und setzt lieber früher die Füße auf.',
      time: 'Der erste saubere Klimmzug dauert meist 2 bis 6 Monate, bei höherem Körpergewicht eher 6 bis 12 Monate.',
      sources: [`${FITLOOP}/pull-up`, 'https://www.nerdfitness.com/blog/do-a-pull-up/'],
    },
    stages: [
      { exerciseId: 'dead-hang', goal: 30, todo: 'Häng dich mit gestreckten Armen an die Stange und halte dich fest. 3 Sätze, so lange du sauber hängen kannst, bis du 30 Sekunden schaffst.' },
      {
        exerciseId: 'scapula-klimmzuege',
        goal: 10,
        todo: 'Im Hang nur die Schulterblätter (lateinisch Scapula) nach unten ziehen, die Arme bleiben gestreckt. Der Körper hebt sich dabei nur wenige Zentimeter. 3 Sätze mit 8 bis 10 Wiederholungen.',
      },
      {
        exerciseId: 'klimmzuege-negativ',
        goal: 6,
        todo: 'Negativ heißt: nur der Weg nach unten. Steig vom Stuhl aus nach oben, Kinn über die Stange, und lass dich in 3 bis 5 Sekunden ab, bis die Arme gestreckt sind. 3 Sätze mit 3 bis 6 Wiederholungen.',
      },
      { exerciseId: 'klimmzuege-obergriff', goal: 8, todo: 'Ganze Klimmzüge: aus dem ruhigen Hang hochziehen, bis das Kinn über der Stange ist, und langsam ablassen. 3 Sätze mit so vielen sauberen Wiederholungen, wie gehen, bis du 8 schaffst.' },
      { exerciseId: 'klimmzuege-weste', todo: 'Klimmzüge mit Zusatzgewicht, etwa Weste oder Rucksack. Fang mit 1 bis 2 kg an, 3 Sätze mit 5 Wiederholungen. Erst wenn alle Sätze sauber sind, kommen 1 bis 2 kg dazu.' },
    ],
  },
  {
    id: 'dips',
    name: 'Dips',
    sport: 'calisthenics',
    level: 'anfaenger',
    about: 'Du stützt dich auf zwei Holmen, senkst den Körper durch Beugen der Arme und drückst dich wieder hoch.',
    guide: {
      needs: [
        'Für Stufe 1 eine stabile Bank oder einen Stuhl, der nicht wegrutscht.',
        'Ab Stufe 2 einen Barren, einen Dip-Ständer oder zwei stabile Stühle Lehne an Lehne. Ringe sind wackelig und für den Einstieg nicht geeignet.',
        'Schultern ohne Schmerzen. Du solltest 10 saubere Liegestütze schaffen.',
      ],
      practice: [
        'Übe 2 Mal pro Woche, 3 Sätze auf deiner Stufe, dazwischen 2 Minuten Pause.',
        'Bevor du mit Stufe 2 beginnst, übe den Stütz: auf den Holmen mit gestreckten Armen halten, Schultern weg von den Ohren, bis du 20 bis 30 Sekunden ruhig stehst. Stütz heißt: Die gestreckten Arme tragen dein ganzes Gewicht.',
        'Weiter geht es, wenn du in einer Einheit in 2 Sätzen das Ziel der Stufe schaffst.',
      ],
      mistakes: [
        'Die Schultern rollen nach vorn oder ziehen zu den Ohren. Brust raus, Schultern nach hinten unten.',
        'Zu tief gehen. Schluss ist, wenn die Schultern etwa auf Höhe der Ellbogen sind.',
        'Die Ellbogen stehen weit nach außen ab. Sie zeigen schräg nach hinten.',
        'Oben die Arme nicht ganz strecken.',
      ],
      caution: 'Dips belasten die Schulter vorn. Zieht oder sticht es dort, geh weniger tief oder zurück auf die leichtere Stufe. Bei Bankdips sind die Hände hinter dem Körper, das mögen manche Schultern nicht: Dann geh nur so tief, wie es schmerzfrei bleibt, und dreh die Finger leicht nach außen.',
      time: 'Von Bankdips bis zu den ersten ganzen Dips vergehen meist einige Wochen bis wenige Monate. Eine verlässliche Zahl nennen die Quellen nicht.',
      sources: ['https://bibleofcalisthenics.substack.com/p/dips-progression-from-beginner-to', 'https://stronglifts.com/dips/'],
    },
    stages: [
      { exerciseId: 'bankdips-weste', goal: 15, todo: 'Hände hinter dir auf eine Bank, Füße am Boden, Po dicht an der Kante senken und hochdrücken. 3 Sätze mit 8 bis 15 Wiederholungen. Mit angewinkelten Knien ist es leichter, mit gestreckten Beinen schwerer.' },
      { exerciseId: 'cali-dips-negativ', goal: 6, todo: 'Nur der Weg nach unten: oben in den Stütz steigen und dich in 4 bis 8 Sekunden senken. Unten die Füße aufsetzen und wieder nach oben steigen. 3 Sätze mit 3 bis 6 Wiederholungen.' },
      { exerciseId: 'cali-dips-barren', todo: 'Ganze Dips: senken, bis die Schultern etwa auf Höhe der Ellbogen sind, und hochdrücken, bis die Arme gestreckt sind. 3 Sätze, arbeite dich auf 10 bis 12 Wiederholungen hoch.' },
    ],
  },
  {
    id: 'l-sit',
    name: 'L-Sit',
    sport: 'calisthenics',
    level: 'anfaenger',
    about: 'Du stützt dich auf die Hände und hältst die gestreckten Beine waagerecht vor dir, der Körper bildet ein L.',
    starter: true,
    guide: {
      needs: [
        'Zwei niedrige Griffe, Parallettes, zwei stabile Stühle oder einfach der Boden. Auf Griffen ist es leichter, weil die Beine mehr Platz haben.',
        'Du solltest im Stütz mit gestreckten Armen 30 Sekunden halten können: Hände auf den Griffen, Füße in der Luft.',
        'Bewegliche Oberschenkelrückseiten. Sind sie sehr fest, kommen die gestreckten Beine nicht bis in die Waagerechte.',
      ],
      practice: [
        'Übe 3 bis 4 Mal pro Woche. Mach 4 bis 6 kurze Sätze von 5 bis 10 Sekunden, später weniger und längere Sätze. Dazwischen 1 bis 2 Minuten Pause.',
        'Zum Einstieg, falls die erste Stufe noch nicht geht: Setz dich auf den Boden, Hände neben die Hüfte, und drück nur den Po hoch. Die Fersen bleiben am Boden.',
        'Weiter geht es, wenn du in einer Einheit in 2 Sätzen das Ziel der Stufe hältst.',
        'Dehne nebenher die Oberschenkelrückseite, am besten täglich ein paar Minuten.',
      ],
      mistakes: [
        'Die Schultern sacken zu den Ohren. Drück dich aktiv nach oben, bis der Hals lang ist.',
        'Die Knie beugen, damit die Beine oben bleiben. Dann ist es wieder die Tuck-Stufe.',
        'Die Beine nur kurz hochschleudern statt ruhig zu halten.',
        'Die Ellbogen beugen. Die Arme bleiben durchgestreckt.',
      ],
      caution: 'Wärm am Boden vorher die Handgelenke auf. Tut das Handgelenk oder die Schulter weh, wechsle auf Griffe. Krämpfe vorn in der Hüfte sind am Anfang normal: absetzen, ausschütteln, kürzer halten. Stühle müssen sicher stehen und dürfen nicht kippen.',
      time: 'Die Tuck-Stufe klappt meist nach 2 bis 4 Wochen, der ganze L-Sit nach 2 bis 6 Monaten. Der V-Sit dauert oft 9 bis 18 Monate länger.',
      sources: [`${FITLOOP}/l-sit`, 'https://fitnessvolt.com/calisthenics/l-sit/', 'https://antranik.org/bodyweight-training/'],
    },
    stages: [
      { exerciseId: 'cali-l-sit-tuck', goal: 20, todo: 'Tuck heißt: Knie angezogen. Stütz dich mit gestreckten Armen auf, zieh die Knie zur Brust und heb beide Füße vom Boden. 4 bis 6 Sätze, so lange du ruhig hältst, bis du 20 Sekunden schaffst.' },
      { exerciseId: 'cali-l-sit-ein-bein', goal: 20, todo: 'Aus der Tuck-Haltung ein Bein gerade nach vorn strecken, das andere bleibt angezogen. Nach der halben Zeit das Bein wechseln. 4 Sätze, bis du insgesamt 20 Sekunden hältst.' },
      { exerciseId: 'cali-l-sit', goal: 30, todo: 'Beide Beine gestreckt und waagerecht nach vorn, Knie durchgedrückt. Fang mit Sätzen von 5 bis 10 Sekunden an, 4 bis 6 Sätze, und arbeite dich auf 30 Sekunden hoch.' },
      { exerciseId: 'cali-v-sit', todo: 'Aus dem L-Sit die gestreckten Beine höher heben und die Hüfte nach vorn schieben, bis Körper und Beine ein V bilden. 3 Sätze mit 3 bis 5 Sekunden. Braucht sehr bewegliche Beinrückseiten.' },
    ],
  },
  {
    id: 'handstand',
    name: 'Handstand',
    sport: 'calisthenics',
    level: 'anfaenger',
    about: 'Du stehst kopfüber auf den Händen, der Körper ist eine gerade Linie. Erst an der Wand, dann frei.',
    starter: true,
    guide: {
      needs: [
        'Eine freie Wand und etwa 2 Meter Platz davor, ohne Möbel in Fallrichtung.',
        'Einen festen Boden. Auf einer weichen Matte knicken die Handgelenke stärker ab.',
        'Schultern ohne Verletzung und einen Unterarmstütz (Plank) von 30 Sekunden.',
      ],
      practice: [
        'Übe lieber oft und kurz: 3 bis 6 Mal pro Woche 5 bis 10 Minuten bringen mehr als eine lange Einheit. Handstand ist vor allem Übung für das Gleichgewicht.',
        'Wärm vorher 3 bis 5 Minuten Handgelenke und Schultern auf: Handgelenke kreisen, auf allen Vieren vor und zurück lehnen, Arme kreisen.',
        'Mach 3 Sätze auf deiner Stufe mit 1 bis 2 Minuten Pause und komm herunter, solange die Linie noch sauber ist. Weiter geht es, wenn du in einer Einheit in 2 Sätzen das Ziel der Stufe hältst.',
        'Wenn dir das Hochschwingen in Stufe 1 noch zu wild ist, fang mit Wall Walks an: aus dem Liegestütz mit den Füßen die Wand ein Stück hochlaufen und wieder zurück.',
        'Übe in Stufe 2 das Aussteigen, bevor du frei stehst: eine Hand zur Seite setzen, die Hüfte drehen und wie beim Rad seitlich auf den Füßen landen.',
      ],
      mistakes: [
        'Hohlkreuz: Die Hüfte kippt, die Füße fallen über den Kopf. Bauch und Po anspannen, Rippen einziehen.',
        'Die Schultern sacken ein. Schieb den Boden weg, die Schultern gehen Richtung Ohren.',
        'Nur mit dem Rücken zur Wand üben. Dort gewöhnt man sich das Hohlkreuz an, die Stufe mit der Brust zur Wand bringt die gerade Linie.',
        'Zu fest hochschwingen. Schwing so sanft, dass die Fersen die Wand nur antippen.',
        'Bis zur Erschöpfung halten. Müde Versuche enden im Fallen.',
      ],
      caution: 'Die Handgelenke tragen das ganze Gewicht in starker Streckung. Steigere langsam und hör bei Schmerzen im Handgelenk auf: In einer Befragung von 321 Handstand-Übenden berichtete mehr als die Hälfte von dauerhaften Handgelenkschmerzen. Übe frei erst, wenn du sicher seitlich aussteigen kannst. Ein Druck im Kopf am Anfang ist normal und lässt nach, atme ruhig weiter.',
      time: 'An der Wand sicher stehen dauert 1 bis 3 Monate. Die ersten freien Sekunden kommen meist nach 4 bis 9 Monaten mit fast täglichem Üben, 30 Sekunden frei nach 9 bis 18 Monaten.',
      sources: [`${FITLOOP}/handstand`, 'https://fitnessvolt.com/calisthenics/handstand/', 'https://antranik.org/bodyweight-training/', 'https://www.mdpi.com/2411-5142/10/4/372'],
    },
    stages: [
      {
        exerciseId: 'cali-handstand-wand',
        goal: 60,
        todo: 'Rücken zur Wand: Hände eine Handbreit vor die Wand, mit einem Bein hochschwingen, bis die Fersen an der Wand lehnen. 3 Sätze, so lange die Arme gestreckt und der Bauch fest bleiben, bis du 60 Sekunden hältst.',
      },
      {
        exerciseId: 'cali-handstand-brust-wand',
        goal: 60,
        todo: 'Brust zur Wand: aus dem Liegestütz mit den Füßen die Wand hochlaufen und mit den Händen nah heran, bis nur noch die Zehen die Wand berühren. 3 Sätze, bis du 60 Sekunden hältst. Übe hier auch das seitliche Aussteigen.',
      },
      {
        exerciseId: 'cali-handstand-frei',
        todo: 'Ohne Wand: sanft hochschwingen und mit den Fingern ausgleichen. Fällst du Richtung Rücken, drück die Fingerspitzen in den Boden. Viele kurze Versuche von 3 bis 10 Sekunden, etwa 5 bis 10 pro Einheit.',
      },
    ],
  },
  {
    id: 'pistol-squat',
    name: 'Pistol Squat',
    sport: 'calisthenics',
    level: 'mittel',
    about: 'Die tiefe Kniebeuge auf einem Bein, das andere Bein bleibt gestreckt vor dir in der Luft.',
    starter: true,
    guide: {
      needs: [
        'Einen Türrahmen oder Pfosten zum Festhalten und einen stabilen Stuhl oder eine Kiste.',
        'Du solltest 20 tiefe Kniebeugen auf beiden Beinen schaffen, bei denen die Fersen am Boden bleiben.',
        'Bewegliche Sprunggelenke. Test: Fuß 10 cm vor eine Wand stellen und das Knie zur Wand schieben, ohne dass die Ferse abhebt.',
      ],
      practice: [
        'Übe 2 Mal pro Woche, 3 bis 4 Sätze je Bein mit etwa 5 Wiederholungen, dazwischen 2 Minuten Pause. Fang mit dem schwächeren Bein an.',
        'Alle Angaben gelten je Bein. Weiter geht es, wenn du in einer Einheit in 2 Sätzen das Ziel der Stufe schaffst.',
        'Bei der Box-Stufe wird die Sitzfläche Schritt für Schritt niedriger, etwa 10 cm alle zwei Wochen: Sofa, Stuhl, Hocker, niedrige Stufe.',
        'Klappt der freie Pistol Squat noch nicht ganz, hilft ein kleines Gewicht (2 bis 5 kg) in den vorgestreckten Händen als Gegengewicht.',
      ],
      mistakes: [
        'Die Ferse hebt ab. Dann fehlt Beweglichkeit im Sprunggelenk: weniger tief gehen und die Wade dehnen.',
        'Das Knie fällt nach innen. Es zeigt die ganze Zeit zur Fußspitze.',
        'Unten in die Hocke fallen und herausfedern. Senke dich langsam und halte unten kurz an.',
        'Zu früh frei versuchen. Erst wenn 5 saubere Wiederholungen auf eine niedrige Sitzfläche gehen.',
      ],
      caution: 'Hör bei Schmerzen im Knie auf und geh eine Stufe zurück. Mit bekannten Knieproblemen sprich vorher mit einer Ärztin oder einem Physiotherapeuten. Ein Zwicken vorn im Sprunggelenk heißt: weniger tief. Stuhl und Kiste dürfen nicht rutschen.',
      time: 'Bis zur niedrigen Box dauert es meist 4 bis 8 Wochen, bis zum freien Pistol Squat 3 bis 6 Monate. Mit steifen Sprunggelenken eher 9 bis 12 Monate.',
      sources: [`${FITLOOP}/pistol-squat`, 'https://fitnessvolt.com/calisthenics/pistol-squat/', 'https://barbend.com/are-pistol-squats-bad-for-your-knees'],
    },
    stages: [
      { exerciseId: 'cali-pistol-gestuetzt', goal: 10, todo: 'Halt dich am Türrahmen fest, geh auf einem Bein langsam tief in die Hocke und steh wieder auf. Die Hände helfen nur so viel wie nötig. 3 Sätze mit 5 bis 10 Wiederholungen je Bein.' },
      { exerciseId: 'cali-pistol-box', goal: 10, todo: 'Ohne Festhalten: auf einem Bein langsam auf einen Stuhl setzen, kurz sitzen, ohne Schwung wieder aufstehen. 3 Sätze mit 5 bis 10 Wiederholungen je Bein. Danach eine niedrigere Sitzfläche nehmen.' },
      { exerciseId: 'cali-pistol-squats', goal: 5, todo: 'Frei: auf einem Bein ganz in die Hocke und wieder hoch, die Arme zum Ausgleich nach vorn. 3 Sätze mit so vielen sauberen Wiederholungen je Bein, wie gehen, bis du 5 schaffst.' },
      { exerciseId: 'cali-pistol-gewicht', todo: 'Pistol Squats mit einem Gewicht vor der Brust, etwa Kurzhantel oder voller Rucksack. Fang mit 5 kg an, 3 Sätze mit 3 bis 5 Wiederholungen je Bein, und steigere in kleinen Schritten.' },
    ],
  },
  {
    id: 'handstand-liegestuetz',
    name: 'Handstand-Liegestütz',
    sport: 'calisthenics',
    level: 'mittel',
    about: 'Im Handstand an der Wand senkst du den Kopf bis zum Boden und drückst dich wieder hoch.',
    guide: {
      needs: [
        'Eine freie Wand und einen festen Boden.',
        'Ab Stufe 2 muss der Handstand an der Wand 30 Sekunden sicher stehen, und du musst allein wieder herunterkommen.',
        'Saubere Dips und 10 Liegestütze helfen sehr. Schultern, Nacken und Handgelenke ohne Beschwerden.',
      ],
      practice: [
        'Übe 2 Mal pro Woche, 3 Sätze auf deiner Stufe, dazwischen 2 bis 3 Minuten Pause. Vorher Handgelenke und Schultern aufwärmen.',
        'Mach die Pike Push-ups nach und nach schwerer, bevor du an die Wand gehst: Stell die Füße auf einen Stuhl, die Hüfte steht dann fast über den Schultern. Schaffst du so 10 Wiederholungen, bist du bereit für Stufe 2.',
        'Weiter geht es, wenn du in einer Einheit in 2 Sätzen das Ziel der Stufe schaffst.',
      ],
      mistakes: [
        'Auf den Kopf fallen lassen. Der Kopf tippt den Boden nur an.',
        'Unten auf dem Kopf ausruhen. Sofort wieder hochdrücken.',
        'Der Kopf landet zwischen den Händen. Er gehört ein Stück vor die Hände, Kopf und Hände bilden ein Dreieck.',
        'Die Ellbogen fallen weit nach außen. Sie zeigen schräg nach hinten.',
        'Hohlkreuz an der Wand. Bauch und Po fest, Beine zusammen.',
      ],
      caution: 'Der Nacken trägt hier nichts: Wer die letzten Zentimeter fällt, staucht die Halswirbelsäule. Senke dich immer langsam und hör bei Nackenschmerzen sofort auf. Übe die negativen Wiederholungen erst, wenn du sicher aus dem Handstand herunterkommst.',
      time: 'Vom Pike Push-up bis zum ersten Handstand-Liegestütz an der Wand vergehen oft 1 bis 2 Jahre. Das hängt stark von deiner Kraft beim Drücken über Kopf ab.',
      sources: ['https://asdjflk.github.io/r/bodyweightfitness/wiki/exercises/hspu', 'https://www.crossfit.com/essentials/hspu-and-you-master-the-movement', 'https://fitnessvolt.com/calisthenics/handstand-push-up/', `${FITLOOP}/handstand`],
    },
    stages: [
      { exerciseId: 'pike-push-ups', goal: 12, todo: 'Hände und Füße am Boden, Hüfte hoch wie ein umgedrehtes V. Den Kopf vor den Händen zum Boden senken und hochdrücken. 3 Sätze mit 6 bis 12 Wiederholungen.' },
      {
        exerciseId: 'cali-handstand-liegestuetze-negativ',
        goal: 5,
        todo: 'Nur der Weg nach unten: im Handstand mit dem Rücken zur Wand den Kopf in 3 bis 5 Sekunden zum Boden senken. Dann die Füße absetzen und neu hochschwingen. 3 Sätze mit 2 bis 5 Wiederholungen.',
      },
      { exerciseId: 'cali-handstand-liegestuetze-wand', todo: 'Im Handstand an der Wand langsam senken, bis der Kopf den Boden antippt, und hochdrücken, bis die Arme gestreckt sind. 3 Sätze mit 3 bis 5 Wiederholungen.' },
    ],
  },
  {
    id: 'dragon-flag',
    name: 'Dragon Flag',
    sport: 'calisthenics',
    level: 'mittel',
    about: 'Du liegst auf einer Bank, hältst dich hinter dem Kopf fest und hebst und senkst den gestreckten Körper, nur die Schultern liegen auf.',
    guide: {
      needs: [
        'Eine stabile Bank oder etwas Festes am Boden, das du hinter dem Kopf greifen kannst, etwa einen schweren Schrankfuß oder Pfosten.',
        'Einen Hollow Body Hold von 60 Sekunden. Hollow Body heißt: auf dem Rücken liegen, den unteren Rücken in den Boden drücken, Schultern und gestreckte Beine leicht anheben.',
        '10 saubere Wiederholungen Beinheben im Liegen. Rücken, Nacken und Schultern ohne Beschwerden.',
      ],
      practice: [
        'Übe 2 bis 3 Mal pro Woche, 3 Sätze mit wenigen, sauberen Wiederholungen, dazwischen 2 Minuten Pause.',
        'Jede Wiederholung dauert nach unten 3 bis 5 Sekunden. Knickt die Hüfte ein oder geht der Rücken ins Hohlkreuz, ist der Satz zu Ende.',
        'Weiter geht es, wenn du in einer Einheit in 2 Sätzen das Ziel der Stufe schaffst.',
        'Als Vorübung: Beinheben im Liegen und am Ende die Hüfte von der Bank heben, bis du auf den Schultern stehst (Kerze).',
      ],
      mistakes: [
        'Das Gewicht liegt auf dem Nacken. Es gehört auf die Schultern und den oberen Rücken, der Kopf drückt nicht in die Bank.',
        'Die Hüfte knickt ein. Dann ist die Stufe noch zu schwer.',
        'Hohlkreuz beim Ablassen. Po und Bauch bleiben fest wie im Hollow Body.',
        'Mit Schwung arbeiten oder unten durchfallen.',
        'Von der Tuck-Stufe direkt zur ganzen Dragon Flag springen.',
      ],
      caution: 'Nicht üben mit Nacken- oder Schulterproblemen. Spürst du Druck im Nacken, bring das Gewicht weiter auf die Schultern oder hör auf. Mit früheren Verletzungen am unteren Rücken sehr vorsichtig steigern.',
      time: 'Die Tuck-Stufe dauert meist 2 bis 3 Monate, die ganze Dragon Flag 6 bis 12 Monate.',
      sources: [`${FITLOOP}/dragon-flag`, 'https://www.boxrox.com/dragon-flag-benefits-how-to-muscles-progressions/', 'https://breakingmuscle.com/enter-the-dragon-flag-4-simple-progressions-for-success/'],
    },
    stages: [
      { exerciseId: 'cali-dragon-flag-tuck', goal: 8, todo: 'Mit angezogenen Knien (Tuck) auf die Schultern rollen und den Rücken in 3 bis 5 Sekunden als Ganzes ablassen. Die Knie bleiben an der Brust. 3 Sätze mit 3 bis 8 Wiederholungen.' },
      { exerciseId: 'cali-dragon-flag-negativ', goal: 8, todo: 'Nur der Weg nach unten: gestreckt auf die Schultern, dann den Körper als eine gerade Linie in 3 bis 5 Sekunden ablassen. Zum Hochkommen die Knie anziehen. 3 Sätze mit 3 bis 8 Wiederholungen.' },
      { exerciseId: 'cali-dragon-flag', todo: 'Gestreckt ablassen, bis der Körper knapp über der Bank ist, und gestreckt wieder nach oben heben. 3 Sätze mit 3 bis 5 Wiederholungen.' },
    ],
  },
  {
    id: 'einarm-liegestuetz',
    name: 'Einarmiger Liegestütz',
    sport: 'calisthenics',
    level: 'mittel',
    about: 'Ein Liegestütz auf nur einer Hand, die andere liegt auf dem Rücken.',
    guide: {
      needs: [
        'Nur den Boden, dazu einen Stuhl, einen Ball oder Bücherstapel und eine Bank oder Tischkante für die Zwischenstufen.',
        '20 saubere Liegestütze am Stück und 60 Sekunden Unterarmstütz (Plank).',
        'Schultern und Handgelenke ohne Beschwerden.',
      ],
      practice: [
        'Übe 2 bis 3 Mal pro Woche, 3 bis 5 Sätze auf deiner Stufe, dazwischen 2 bis 3 Minuten Pause. Am Anfang der Einheit, wenn du frisch bist.',
        'Ab Stufe 3 gelten alle Angaben je Seite. Fang mit der schwächeren Seite an und mach mit der stärkeren nie mehr.',
        'Weiter geht es, wenn du in einer Einheit in 2 Sätzen das Ziel der Stufe schaffst.',
        'In Stufe 5 wird die Unterlage nach und nach niedriger: Tischkante, Stuhl, niedrige Stufe, Boden.',
      ],
      mistakes: [
        'Der Körper dreht sich auf. Hüfte und Schultern bleiben parallel zum Boden.',
        'Die Hüfte hängt durch oder kippt zur Seite. Bauch und Po fest wie im Plank.',
        'Die Füße zu eng. Am Anfang stehen sie gut schulterbreit oder etwas weiter.',
        'Der Ellbogen steht weit ab. Er bleibt nah am Körper.',
        'Die Stufe mit den Archer-Liegestützen überspringen.',
      ],
      caution: 'Ein Handgelenk und eine Schulter tragen fast das ganze Gewicht. Wärm beide vorher auf und üb nicht durch Schmerzen im Handgelenk hindurch, sondern warte, bis es ganz weg ist.',
      time: 'Ab 20 sauberen Liegestützen meist 6 bis 12 Monate, bei höherem Körpergewicht oder für Frauen oft 9 bis 18 Monate.',
      sources: [`${FITLOOP}/one-arm-pushup`, 'https://www.strongfirst.com/four-progressions-to-conquer-the-one-arm-pushup/', 'https://fitnessvolt.com/ONE-ARM-PUSHUP-PROGRESSION/'],
    },
    stages: [
      { exerciseId: 'liegestuetze-fuesse-erhoeht-weste', goal: 10, todo: 'Liegestütze mit den Füßen auf einem Stuhl, ohne Zusatzgewicht. 3 Sätze mit 8 bis 10 Wiederholungen.' },
      { exerciseId: 'diamond-liegestuetze', goal: 10, todo: 'Liegestütze mit den Händen eng unter der Brust, Daumen und Zeigefinger berühren sich. 3 Sätze mit 8 bis 10 Wiederholungen.' },
      { exerciseId: 'cali-archer-liegestuetze', goal: 5, todo: 'Hände sehr breit. Senke dich zu einer Hand, der andere Arm bleibt gestreckt und stützt nur leicht. 3 Sätze mit 3 bis 5 Wiederholungen je Seite.' },
      { exerciseId: 'cali-liegestuetze-uneven', goal: 5, todo: 'Eine Hand am Boden, die andere auf einem Ball oder Bücherstapel. Die Hand am Boden leistet die Arbeit. 3 Sätze mit 3 bis 5 Wiederholungen je Seite.' },
      { exerciseId: 'cali-einarm-liegestuetz-erhoeht', goal: 5, todo: 'Einarmig, aber die Hand steht erhöht auf einer Bank oder Tischkante, die freie Hand liegt auf dem Rücken. 3 Sätze mit 3 bis 5 Wiederholungen je Seite. Dann eine niedrigere Unterlage nehmen.' },
      { exerciseId: 'cali-einarm-liegestuetz', todo: 'Einarmig am Boden, Füße breit. 3 Sätze mit 1 bis 3 Wiederholungen je Seite. Wenn das sicher geht, stell die Füße nach und nach enger.' },
    ],
  },
  {
    id: 'muscle-up',
    name: 'Muscle-up',
    sport: 'calisthenics',
    level: 'fortgeschritten',
    about: 'Aus dem Hang ziehst du dich in einem Zug über die Stange und drückst dich oben in den Stütz.',
    guide: {
      needs: [
        'Eine fest montierte Stange mit Platz nach oben und nach vorn. Am Ende ist dein Oberkörper über der Stange. Türstangen sind dafür auf Dauer nicht gemacht.',
        '10 saubere Klimmzüge und 8 bis 10 saubere Dips.',
        'Schultern, Ellbogen und Handgelenke ohne Beschwerden.',
      ],
      practice: [
        'Übe 2 Mal pro Woche mit mindestens einem Tag Pause, 3 bis 5 Sätze mit wenigen Wiederholungen, dazwischen 3 Minuten Pause. Klimmzüge und Dips laufen normal weiter.',
        'Hang heißt: mit gestreckten Armen an der Stange hängen. Stütz heißt: über der Stange auf gestreckten Armen stehen.',
        'Übe nebenher den oberen Teil an einer niedrigen Stange (etwa Brusthöhe): Dips auf der einen Stange, und mit den Füßen am Boden den Übergang von unter der Stange nach über der Stange, beide Ellbogen gleichzeitig.',
        'Weiter geht es, wenn du in einer Einheit in 2 Sätzen das Ziel der Stufe schaffst. Teste den ganzen Muscle-up nur frisch und nur wenige Male.',
      ],
      mistakes: [
        'Nur bis zum Kinn ziehen. Die Stange muss zur Brust, besser Richtung Bauch.',
        'Ein Ellbogen kommt zuerst über die Stange. Das belastet einseitig, beide kommen gleichzeitig.',
        'Zu früh nach vorn kippen, bevor die Brust über der Stange ist.',
        'Gerade nach oben ziehen. Zieh dich in einem Bogen um die Stange herum.',
        'Mit viel Schwung arbeiten. Der Start ist ein ruhiger Hang.',
      ],
      caution: 'Lerne zuerst, dich von oben kontrolliert abzulassen (Stufe 2). Schnelles Fallen aus dem Stütz in den Hang belastet Ellbogen und Schultern stark. Hör auf bei Schmerzen in Ellbogen oder Schulter, bei Taubheit oder wenn der Griff nachlässt.',
      time: 'Ab 10 sauberen Klimmzügen meist 6 bis 12 Monate bis zum ersten Muscle-up ohne Schwung.',
      sources: [`${FITLOOP}/muscle-up`, 'https://fitnessvolt.com/calisthenics/muscle-up/', 'https://www.strengthlog.com/bar-muscle-up/'],
    },
    stages: [
      { exerciseId: 'cali-klimmzuege-hoch', goal: 8, todo: 'Klimmzüge, bei denen du so hoch und kräftig ziehst, dass die Brust die Stange berührt. 3 Sätze mit 3 bis 8 Wiederholungen. Lieber wenige hohe als viele halbe.' },
      { exerciseId: 'cali-muscle-up-negativ', goal: 5, todo: 'Nur der Weg nach unten: von einer Kiste in den Stütz über der Stange steigen und dich langsam durch den Übergang bis in den Hang ablassen. 3 Sätze mit 2 bis 5 Wiederholungen.' },
      { exerciseId: 'cali-muscle-up', todo: 'Aus dem ruhigen Hang kräftig hochziehen, die Brust über die Stange kippen und in den Stütz drücken. 3 bis 5 Sätze mit 1 bis 3 Wiederholungen.' },
    ],
  },
  {
    id: 'back-lever',
    name: 'Back Lever',
    sport: 'calisthenics',
    level: 'fortgeschritten',
    about: 'Du hängst an Stange oder Ringen und hältst den gestreckten Körper waagerecht, der Bauch zeigt zum Boden, die Arme sind hinter dem Rücken.',
    guide: {
      needs: [
        'Eine Stange, unter der du dich rückwärts durchdrehen kannst, oder Turnringe. Ringe können sich mitdrehen und sind für Ellbogen und Schultern angenehmer. Leg eine Matte darunter.',
        '5 saubere Klimmzüge und einen Hollow Body Hold von 60 Sekunden (auf dem Rücken liegen, unterer Rücken am Boden, Schultern und Beine leicht angehoben).',
        'Gesunde, stabile Schultern und Ellbogen. Mit einer instabilen oder verletzten Schulter ist der Back Lever nichts.',
      ],
      practice: [
        'Übe 2 bis 3 Mal pro Woche mit einem Tag Pause dazwischen. Wärm Schultern und Ellbogen vorher 10 Minuten auf.',
        'Mach 4 bis 6 kurze Sätze und sammle so pro Einheit bis zu 60 Sekunden Haltezeit. Dazwischen 2 bis 3 Minuten Pause.',
        'Geh in jede neue Haltung zuerst von oben hinein: aus dem Hang kopfüber drehen und langsam bis in die Waagerechte ablassen. Halten kommt erst, wenn das Ablassen sauber geht.',
        'Weiter geht es, wenn du in einer Einheit in 2 Sätzen das Ziel der Stufe hältst. Bleib beim Lernen bei einem Griff: Die meisten Quellen starten im Obergriff wie beim Klimmzug.',
      ],
      mistakes: [
        'Den German Hang erzwingen oder hineinfallen. Der Weg wird über Wochen größer, nicht an einem Tag.',
        'Die Ellbogen beugen. Sie bleiben von der ersten Stufe an gestreckt.',
        'Die Schultern hängen passiv durch. Bleib aktiv und drück die Hände Richtung Hüfte.',
        'Die Hüfte knickt ein oder hängt durch, ohne dass du es merkst. Lass jemanden schauen oder film dich.',
        'Stufen überspringen. Sehnen und Gelenkkapsel brauchen Monate.',
      ],
      caution: 'Der Back Lever dehnt die Schulter vorn und den Bizeps unter voller Last. Spürst du beim Skin the Cat oder im German Hang etwas im Ellbogen oder vorn in der Schulter, bist du für die Halte-Stufen noch nicht bereit. Lass dich nie in die unterste Stellung fallen. Bei Schmerzen eine Stufe zurück, hält er an, zum Arzt.',
      time: 'Die Tuck-Stufe dauert meist 2 bis 4 Monate, der ganze Back Lever 12 bis 18 Monate. Er gilt als leichter als der Front Lever.',
      sources: [`${FITLOOP}/back-lever`, 'https://fitnessvolt.com/calisthenics/back-lever/', 'https://breakingmuscle.com/how-to-build-up-to-the-back-lever/', 'https://gymnasticbodies.com/forum/topic/17208-quick-skin-the-cat-question'],
    },
    stages: [
      {
        exerciseId: 'cali-skin-the-cat',
        goal: 5,
        todo: 'Aus dem Hang die Knie anziehen, die Füße zwischen den Armen durchführen und dich hinten langsam ablassen, so weit es ohne Schmerz geht. Auf demselben Weg zurück. 3 Sätze mit 3 bis 5 Wiederholungen.',
      },
      { exerciseId: 'cali-german-hang', goal: 30, todo: 'Die Endstellung vom Skin the Cat halten: Du hängst mit den Armen hinter dem Rücken, die Füße zeigen zum Boden. 2 bis 3 Sätze. Zähl nur schmerzfreie Sekunden, bis du 30 schaffst.' },
      { exerciseId: 'cali-back-lever-tuck', goal: 20, todo: 'Tuck heißt: Knie eng an der Brust. Kopfüber drehen, dann mit gestreckten Armen ablassen, bis der Rücken waagerecht ist und der Bauch zum Boden zeigt. 4 bis 6 Sätze mit 5 bis 15 Sekunden.' },
      { exerciseId: 'cali-back-lever-adv-tuck', goal: 15, todo: 'Advanced Tuck heißt: Der Rücken ist gerade, die Oberschenkel zeigen im rechten Winkel nach unten, die Knie bleiben gebeugt. 4 bis 6 Sätze mit 5 bis 10 Sekunden.' },
      { exerciseId: 'cali-back-lever-straddle', goal: 10, todo: 'Straddle heißt: Beine gestreckt und weit gegrätscht. Von oben in die Waagerechte ablassen und halten. 4 bis 6 Sätze mit 3 bis 10 Sekunden. Je weiter die Grätsche, desto leichter.' },
      { exerciseId: 'cali-back-lever', todo: 'Beine geschlossen und gestreckt, der Körper ist eine Linie vom Nacken bis zu den Zehen. Po anspannen. 3 bis 5 Sätze mit 3 bis 5 Sekunden.' },
    ],
  },
  {
    id: 'front-lever',
    name: 'Front Lever',
    sport: 'calisthenics',
    level: 'fortgeschritten',
    about: 'Du hängst an der Stange und hältst den gestreckten Körper waagerecht, das Gesicht zeigt nach oben.',
    starter: true,
    guide: {
      needs: [
        'Eine Klimmzugstange oder Turnringe.',
        '8 bis 10 saubere Klimmzüge und einen Hollow Body Hold von 60 Sekunden (auf dem Rücken liegen, unterer Rücken am Boden, Schultern und Beine leicht angehoben).',
        'Schultern und unterer Rücken ohne Verletzung.',
      ],
      practice: [
        'Übe 2 bis 3 Mal pro Woche. Wärm die Schultern vorher auf.',
        'Mach 4 bis 6 kurze Sätze und sammle so pro Einheit 60 bis 90 Sekunden Haltezeit, zum Beispiel 6 Mal 10 Sekunden. Dazwischen 2 bis 3 Minuten Pause.',
        'Geh aus dem ruhigen Hang in die Haltung oder lass dich von oben langsam hinein, nie mit Schwung. Weiter geht es, wenn du in einer Einheit in 2 Sätzen das Ziel der Stufe hältst.',
        'Klimmzüge und Rudern laufen nebenher weiter. Nur Halten allein reicht nicht.',
      ],
      mistakes: [
        'Die Hüfte hängt durch, die Beine sinken unter die Schultern. Dann die Stufe leichter machen.',
        'Die Ellbogen beugen. Dann wird es Rudern. Arme durchstrecken und die Stange Richtung Hüfte drücken.',
        'Die Schultern rutschen zu den Ohren. Schulterblätter nach unten und hinten ziehen.',
        'Hohlkreuz. Bauch und Po bleiben fest wie im Hollow Body.',
        'Mit Schwung in die Haltung gehen.',
      ],
      caution: 'Halten mit gestreckten Armen belastet Ellbogen und Bizepssehne. Steigere die Haltezeit langsam. Ein Ziehen am Ellbogen oder Schmerz in der Schulter heißt: aufhören und eine Stufe zurück.',
      time: 'Die Tuck-Stufe dauert meist 3 bis 6 Monate, Straddle 12 bis 18 Monate, der ganze Front Lever 2 bis 3 Jahre. Große und schwere Menschen brauchen länger.',
      sources: [`${FITLOOP}/front-lever`, 'https://fitnessvolt.com/calisthenics/front-lever/', 'https://www.12minuteathlete.com/front-lever-progressions/'],
    },
    stages: [
      { exerciseId: 'cali-front-lever-tuck', goal: 20, todo: 'Tuck heißt: Knie eng an der Brust. Im Hang die Knie anziehen und nach hinten kippen, bis der Rücken waagerecht ist. Arme gestreckt. 4 bis 6 Sätze mit 5 bis 15 Sekunden.' },
      { exerciseId: 'cali-front-lever-adv-tuck', goal: 15, todo: 'Advanced Tuck heißt: Der Rücken ist gerade und waagerecht, die Oberschenkel stehen im rechten Winkel dazu, die Knie bleiben gebeugt. 4 bis 6 Sätze mit 5 bis 10 Sekunden.' },
      { exerciseId: 'cali-front-lever-ein-bein', goal: 10, todo: 'Ein Bein ganz strecken, das andere bleibt angezogen. Bei jedem Satz das Bein wechseln. 4 bis 6 Sätze mit 5 bis 10 Sekunden.' },
      { exerciseId: 'cali-front-lever-straddle', goal: 10, todo: 'Straddle heißt: beide Beine gestreckt und weit gegrätscht. Körper waagerecht halten. 4 bis 6 Sätze mit 3 bis 10 Sekunden. Je weiter die Grätsche, desto leichter.' },
      { exerciseId: 'cali-front-lever', todo: 'Beine geschlossen und gestreckt, der Körper ist eine waagerechte Linie. Po anspannen, Zehen strecken. 3 bis 5 Sätze mit 3 bis 5 Sekunden.' },
    ],
  },
  {
    id: 'human-flag',
    name: 'Human Flag',
    sport: 'calisthenics',
    level: 'fortgeschritten',
    about: 'Du hältst dich mit beiden Händen an einer senkrechten Stange und streckst den Körper seitlich waagerecht in die Luft, wie eine Fahne.',
    guide: {
      needs: [
        'Eine fest verankerte senkrechte Stange, eine Sprossenwand oder zwei Stangen übereinander. Prüf vor jeder Einheit, dass sich nichts dreht oder bewegt. Zu Hause gibt es das selten, eher im Calisthenics-Park oder Gym.',
        '8 saubere Klimmzüge und 10 Pike Push-ups. Noch besser sind 3 Sätze mit 5 Handstand-Liegestützen an der Wand, denn der untere Arm drückt wie beim Drücken über Kopf.',
        'Schultern, Ellbogen und Handgelenke ohne Beschwerden.',
      ],
      practice: [
        'Übe 2 bis 3 Mal pro Woche mit einem Tag Pause dazwischen. Wärm Schultern, Ellbogen und Handgelenke auf.',
        'Griff: Die obere Hand fasst etwa auf Kopfhöhe oder höher und zieht. Die untere Hand fasst etwa auf Hüfthöhe und drückt. Die Hände sind etwas weiter als schulterbreit auseinander, beide Arme bleiben gestreckt.',
        'Geh immer von oben in die Flagge: erst in die vertikale Flagge, dann langsam seitlich ablassen. Nicht vom Boden hineinspringen.',
        'Mach 3 bis 5 kurze Sätze je Seite mit 2 bis 3 Minuten Pause. Alle Angaben gelten je Seite. Weiter geht es, wenn du in einer Einheit in 2 Sätzen das Ziel der Stufe hältst.',
      ],
      mistakes: [
        'Der untere Arm ist gebeugt. Er muss durchgestreckt sein und die Stange wegdrücken.',
        'Die Hüfte hängt durch, die Beine sinken. Dann die Beine anziehen und erst die Linie halten lernen.',
        'Nur die starke Seite üben. Die schwache Seite braucht eher mehr.',
        'Mit Schwung in die Flagge springen. Das verdeckt, was noch fehlt.',
        'Die Hände zu weit auseinander. Das macht es schwerer und belastet die Schultern.',
      ],
      caution: 'Die Stange muss absolut fest sein, eine drehende oder wackelnde Stange ist gefährlich. Unter dir sollte weicher Boden oder eine Matte liegen. Hör bei Schmerzen in Schulter oder Ellbogen auf und geh eine Stufe zurück.',
      time: 'Eine verlässliche Zeitangabe nennen die Quellen nicht. Rechne mit vielen Monaten bis über ein Jahr, je nach Kraft und Körpergewicht.',
      sources: ['https://antranik.org/human-flag-tutorial/', 'https://fitnessvolt.com/calisthenics/human-flag/', 'https://calisthenics-family.com/articles/human-flag-progression-exercises/', FITLOOP],
    },
    stages: [
      { exerciseId: 'cali-flag-vertikal', goal: 20, todo: 'Seitlich an die Stange, Griff setzen, Arme strecken und hochschwingen, bis der Körper kopfüber senkrecht neben der Stange steht. 3 Sätze je Seite, bis du 20 Sekunden hältst.' },
      { exerciseId: 'cali-flag-tuck', goal: 10, todo: 'Tuck heißt: Knie angezogen. Aus der vertikalen Flagge mit angezogenen Knien langsam seitlich ablassen, bis der Rumpf waagerecht ist, und halten. 3 bis 5 Sätze je Seite mit 3 bis 10 Sekunden.' },
      { exerciseId: 'cali-flag-ein-bein', goal: 5, todo: 'Wie die Tuck-Stufe, aber ein Bein ist gestreckt, das andere bleibt angezogen. 3 bis 5 Sätze je Seite mit 3 bis 5 Sekunden.' },
      { exerciseId: 'cali-flag-straddle', goal: 5, todo: 'Straddle heißt: beide Beine gestreckt und weit gegrätscht. Waagerecht halten. 3 bis 5 Sätze je Seite mit 3 bis 5 Sekunden. Je weiter die Grätsche, desto leichter.' },
      { exerciseId: 'cali-human-flag', todo: 'Beine geschlossen und gestreckt, der Körper waagerecht. Mit dem unteren Arm kräftig drücken, Po anspannen. 3 bis 5 Sätze je Seite mit 3 bis 5 Sekunden.' },
    ],
  },
  {
    id: 'einarm-klimmzug',
    name: 'Einarmiger Klimmzug',
    sport: 'calisthenics',
    level: 'fortgeschritten',
    about: 'Ein Klimmzug an nur einem Arm, aus dem ruhigen Hang bis mit dem Kinn über die Stange.',
    guide: {
      needs: [
        'Eine feste Klimmzugstange und ein stabiles Handtuch. Für Stufe 3 eine Kiste unter der Stange.',
        '15 saubere Klimmzüge am Stück. Gut ist außerdem, wenn du schon mit Zusatzgewicht trainiert hast.',
        'Ellbogen und Schultern, die im normalen Klimmzugtraining nie wehtun. Sonst ist es zu früh.',
      ],
      practice: [
        'Übe höchstens 2 Mal pro Woche mit 2 bis 3 Tagen Pause dazwischen. Die Sehnen erholen sich langsamer als die Muskeln.',
        'Wärm 10 Minuten auf: Arme kreisen, Scapula-Klimmzüge, ein paar leichte Klimmzüge. Dann 3 Sätze auf deiner Stufe mit 3 Minuten Pause.',
        'Alle Angaben gelten je Arm. Weiter geht es, wenn du in einer Einheit in 2 Sätzen das Ziel der Stufe schaffst.',
        'Übe nebenher das Hängen an einem Arm, 20 bis 30 Sekunden, mit aktiver Schulter. Steigere alles in kleinen Schritten.',
      ],
      mistakes: [
        'Bei den negativen Wiederholungen die Kontrolle verlieren und in den gestreckten Arm fallen. Vorher mit der zweiten Hand zugreifen oder den Fuß aufsetzen.',
        'Die Hilfe nie kleiner machen. Die Handtuch-Hand wandert jede Woche etwas tiefer.',
        'Mit Schwung oder Drehung starten. Jede Wiederholung beginnt im ruhigen Hang.',
        'Zu schnell mehr Sätze machen. Finger, Ellbogen und Schulter brauchen Zeit.',
      ],
      caution: 'Der einarmige Klimmzug überlastet leicht die Sehnen am Ellbogen und die Bizepssehne. Dumpfe Müdigkeit im Muskel ist in Ordnung, ein stechender Schmerz an einer Stelle heißt sofort aufhören. Tut der Ellbogen am nächsten Tag weh, geh eine Stufe zurück und mach weniger.',
      time: 'Ab 15 sauberen Klimmzügen meist 6 bis 18 Monate gezieltes Üben, vom ersten Klimmzug an gerechnet 2 bis 5 Jahre. Viele schaffen ihn nie.',
      sources: [`${FITLOOP}/pull-up`, 'https://fitnessvolt.com/calisthenics/one-arm-pull-up/', 'https://bullbarfit.com/blogs/q-as/how-do-i-progress-to-one-arm-pull-ups-safely'],
    },
    stages: [
      { exerciseId: 'cali-archer-klimmzuege', goal: 5, todo: 'Sehr breit greifen und dich zu einer Hand hochziehen, der andere Arm bleibt gestreckt auf der Stange und hilft nur wenig. 3 Sätze mit 3 bis 5 Wiederholungen je Seite.' },
      {
        exerciseId: 'cali-einarm-klimmzug-handtuch',
        goal: 3,
        todo: 'Häng ein Handtuch über die Stange. Eine Hand greift die Stange und zieht, die andere hält das Handtuch 30 bis 45 cm tiefer und hilft nur mit. 3 Sätze mit 2 bis 3 Wiederholungen je Arm.',
      },
      {
        exerciseId: 'cali-einarm-klimmzug-negativ',
        goal: 3,
        todo: 'Nur der Weg nach unten: mit beiden Händen nach oben, eine Hand lösen und dich an einem Arm in 7 bis 10 Sekunden ablassen. Ein Fuß ist bereit für die Kiste. 3 Sätze mit 1 bis 3 Wiederholungen je Arm.',
      },
      { exerciseId: 'cali-einarm-klimmzug', todo: 'Aus dem ruhigen Hang an einem Arm hochziehen, bis das Kinn über der Stange ist, und kontrolliert ablassen. Wenige frische Versuche, 3 Sätze mit 1 Wiederholung je Arm.' },
    ],
  },
  {
    id: 'planche',
    name: 'Planche',
    sport: 'calisthenics',
    level: 'fortgeschritten',
    about: 'Du stützt dich nur auf die Hände und hältst den gestreckten Körper waagerecht über dem Boden, die Füße in der Luft.',
    guide: {
      needs: [
        'Nur den Boden. Parallettes oder Liegestützgriffe entlasten die Handgelenke.',
        '20 saubere Liegestütze, besser auch 30 Sekunden Handstand an der Wand.',
        'Handgelenke, die Stützen gewohnt sind: mindestens 2 Monate regelmäßiges Stützen und Aufwärmen, bevor du ernsthaft anfängst.',
      ],
      practice: [
        'Übe höchstens 3 Mal pro Woche. Wärm die Handgelenke vorher 5 Minuten auf.',
        'Mach 4 bis 6 kurze Sätze und sammle so pro Einheit 60 bis 90 Sekunden Haltezeit. Sechs Mal 10 Sekunden sind besser als zwei Mal 20 am Limit. Dazwischen 2 bis 3 Minuten Pause.',
        'Weiter geht es, wenn du in einer Einheit in 2 Sätzen das Ziel der Stufe hältst.',
        'Zwischen Stufe 1 und 2 hilft die Krähe: in der Hocke die Knie auf die Rückseite der Oberarme legen und nach vorn lehnen, bis die Füße abheben. Leg ein Kissen vor dich.',
      ],
      mistakes: [
        'Die Ellbogen beugen. Mit gebeugten Armen ist es eine andere, leichtere Übung.',
        'Nicht weit genug nach vorn lehnen. Die Schultern müssen deutlich vor den Händen sein, sonst heben die Füße nicht ab.',
        'Die Schultern sacken ein. Drück den Boden weg, der obere Rücken wird rund.',
        'Jeden Tag üben. Sehnen und Gelenke kommen dann nicht hinterher.',
        'Zur nächsten Stufe gehen, bevor die aktuelle sicher steht.',
      ],
      caution: 'Die Planche belastet Handgelenke, Ellbogen und Bizepssehne stark. Tun die Handgelenke weh, nimm Griffe, dreh die Hände nach außen oder lehn dich weniger weit vor. Mehr als 3 bis 4 Einheiten pro Woche führen leicht zu einer gereizten Bizepssehne. Übe nicht durch Schmerzen hindurch.',
      time: 'Die Tuck-Stufe dauert meist 6 bis 12 Monate, Straddle 2 bis 3 Jahre, die ganze Planche 3 bis 5 Jahre und mehr. Viele erreichen sie nie, die Tuck-Stufe ist schon ein gutes Ziel.',
      sources: [`${FITLOOP}/planche`, 'https://fitnessvolt.com/calisthenics/planche/', 'https://www.mdpi.com/2411-5142/10/4/372'],
    },
    stages: [
      { exerciseId: 'cali-planche-lean', goal: 40, todo: 'Im Liegestütz mit gestreckten Armen die Schultern weit vor die Hände schieben und halten. Die Füße bleiben am Boden. 3 bis 4 Sätze mit 15 bis 30 Sekunden, bis du 40 schaffst.' },
      { exerciseId: 'cali-planche-tuck', goal: 15, todo: 'Tuck heißt: Knie an der Brust. Hände aufsetzen, Arme strecken, nach vorn lehnen, bis die Füße abheben. Der Rücken ist rund. 4 bis 6 Sätze mit 5 bis 15 Sekunden.' },
      { exerciseId: 'cali-planche-adv-tuck', goal: 10, todo: 'Advanced Tuck heißt: Der Rücken ist gerade und waagerecht, die Hüfte auf Schulterhöhe, die Knie bleiben gebeugt unter dem Körper. 4 bis 6 Sätze mit 5 bis 10 Sekunden.' },
      { exerciseId: 'cali-planche-straddle', goal: 8, todo: 'Straddle heißt: beide Beine nach hinten gestreckt und weit gegrätscht. Waagerecht halten. 4 bis 6 Sätze mit 3 bis 8 Sekunden. Je weiter die Grätsche, desto leichter.' },
      { exerciseId: 'cali-planche', todo: 'Beine geschlossen und gestreckt, der ganze Körper waagerecht. Bring die Beine aus der Grätsche nach und nach zusammen. 3 bis 5 Sätze mit 3 bis 5 Sekunden.' },
    ],
  },
  {
    id: 'iron-cross',
    name: 'Iron Cross',
    sport: 'calisthenics',
    level: 'fortgeschritten',
    about: 'Du hängst an Turnringen mit seitlich waagerecht gestreckten Armen, der Körper bildet ein Kreuz. Der schwerste Skill in dieser Bibliothek.',
    guide: {
      needs: [
        'Turnringe, sicher aufgehängt und in der Höhe verstellbar. Ohne Ringe geht der Iron Cross nicht.',
        'Für die Zwischenstufen eine stabile Kiste und ein kräftiges Widerstandsband.',
        'Viel Vorarbeit: 8 bis 10 saubere Klimmzüge, sichere Dips an den Ringen und der Back Lever. Reichen die Ellbogen für den Back Lever noch nicht, ist der Iron Cross kein Thema.',
        'Ellbogen und Schultern ganz ohne Beschwerden. Ein leichter Körper hat es deutlich einfacher.',
      ],
      practice: [
        'Übe 3 Mal pro Woche mit einem Tag Pause dazwischen. Wärm dich mindestens 15 Minuten auf, bis du leicht schwitzt, mit Stützen und Hängen an den Ringen.',
        'Mach 3 bis 5 Sätze mit 3 bis 5 Minuten Pause. Senke dich immer langsam und kontrolliert.',
        'Weiter geht es, wenn du in einer Einheit in 2 Sätzen das Ziel der Stufe schaffst. Bei den Stufen mit Kiste und Band wird zuerst die Hilfe kleiner: die Kiste weiter weg, das Band dünner.',
        'Nimm alle 5 bis 6 Wochen eine Woche mit halbem Umfang oder Pause.',
      ],
      mistakes: [
        'Die Ellbogen beugen. Das ist der häufigste Fehler und kaum wieder abzugewöhnen. Die Arme bleiben immer durchgestreckt.',
        'Die Hände wandern hinter den Körper. Sie bleiben leicht vor dem Rumpf, du siehst sie aus dem Augenwinkel.',
        'Die Schultern rutschen zu den Ohren. Drück sie so fest wie möglich nach unten.',
        'Durch anhaltende Schmerzen hindurch üben.',
        'Die Stütz-Stufen abkürzen. Sie bereiten Ellbogen und Bizeps vor.',
      ],
      caution: 'Der Iron Cross belastet Ellbogen, Bizepssehne und Schultern extrem. Selbst mit guter Technik bekommen laut Steven Low die meisten zwischendurch Beschwerden an Ellbogen oder Schulter. Ein leichtes Ziehen, das im Training verschwindet, ist in Ordnung. Schmerz, der nach dem Training und an Ruhetagen bleibt, heißt Pause, bis er weg ist. Übe am besten mit einer Trainerin oder einem Trainer aus dem Turnen.',
      time: 'Steven Low nennt 9 bis 12 Monate für leichte, gut vorbereitete Leute und brauchte selbst gut anderthalb Jahre. Mit der nötigen Vorarbeit sind es bei den meisten mehrere Jahre.',
      sources: [
        'https://performancemenu.com/article/403/Steven-Low',
        'https://www.gymnasticbodies.com/forum/topic/8084-preparing-the-elbows-and-biceps-for-iron-cross-training',
        'https://calisthenicsworld.org/?p=1154',
        'https://en.wikipedia.org/wiki/Iron_cross_(gymnastics)',
        'https://antranik.org/bodyweight-training/',
        FITLOOP,
      ],
    },
    stages: [
      { exerciseId: 'cali-ring-stuetz', goal: 60, todo: 'Stütz heißt: Die gestreckten Arme tragen dich. Auf die Ringe stützen, Arme durchstrecken, Ringe eng am Körper, Schultern nach unten. 3 Sätze, so lange du ruhig stehst, bis du 60 Sekunden hältst.' },
      { exerciseId: 'cali-ring-stuetz-rto', goal: 60, todo: 'Wie der Stütz, aber die Ringe ausgedreht: Handflächen und Ellenbeugen zeigen nach vorn. Die Arme bleiben durchgestreckt. 3 Sätze, bis du 45 bis 60 Sekunden hältst.' },
      {
        exerciseId: 'cali-cross-pullouts',
        goal: 8,
        todo: 'Im Stütz die Fersen auf eine Kiste vor dir legen. Die gestreckten Arme langsam seitlich senken, so weit du es hältst, und zügig zurück in den Stütz drücken. 3 Sätze mit 5 Wiederholungen, später bis 5 Sätze mit 8.',
      },
      { exerciseId: 'cali-cross-band', goal: 10, todo: 'Ein Band zwischen beide Ringe spannen und die Füße hineinstellen. Aus dem Stütz in das Kreuz senken und halten, das Band trägt einen Teil. 5 bis 6 Sätze mit 5 Sekunden, dann ein dünneres Band.' },
      { exerciseId: 'cali-iron-cross', todo: 'Aus dem Stütz mit gestreckten Armen langsam senken, bis die Arme waagerecht sind, und halten. Wenige frische Versuche mit 2 bis 3 Sekunden und langen Pausen.' },
    ],
  },
]

export const CALISTHENICS: SportModule = {
  id: 'calisthenics',
  name: 'Calisthenics',
  summary: 'Training mit dem eigenen Körpergewicht: Klimmzüge, Dips, Pistol Squats, Halteübungen wie Handstand und Front Lever.',
  detail: `Zählt in dieselben Muskel-Ziele wie Kraftsport. Bringt ${EXERCISES.length} Übungen, 5 Workouts und eine Bibliothek mit ${SKILLS.length} Skills in Stufen mit (vom ersten Klimmzug bis zum Iron Cross), jede mit Anleitung für Einsteiger; du brauchst eine Klimmzugstange, für Dips einen Barren oder zwei stabile Stühle, für Human Flag und Iron Cross eine senkrechte Stange und Turnringe.`,
  exercises: EXERCISES,
  templates: TEMPLATES,
  skills: SKILLS,
}
