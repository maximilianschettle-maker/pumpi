import type { Exercise, FlexMeta, FlexPhase, MuscleId, SportId, TemplateExercise, WorkoutTemplate } from '../types.ts'

/**
 * Flexibility & Conditioning (SPEC.md Abschnitt 13). Erster Inhalt: der Längsspagat.
 * Auswahl und Einstufungen sind selbst gewählt und nicht von einer Trainerin oder einem Trainer geprüft.
 * Reihenfolge und Zeiten sind am 26.12.2026 gegen veröffentlichte Übersichtsarbeiten geprüft (SPEC.md 13, „Fachliche Prüfung"):
 * dynamisch und aktiv vor Kraft, lange passive Halte danach; passiv 30–60 Sek. je Halt, je Muskel etwa 4 Min. je Einheit;
 * PNF mit 3–6 Sek. Anspannung und 10–30 Sek. Dehnung; Dehnen mit leichtem bis mittlerem Zug statt maximal.
 * Die Werte `level` und `load` sind grobe Einschätzungen, keine Messwerte.
 */
type Seed = {
  id: string
  name: string
  /** aktiv arbeitende Muskeln: zählen als Sätze */
  primary?: MuscleId[]
  secondary?: MuscleId[]
  unit: 'reps' | 'seconds'
  /** Vorgabe von–bis: Sekunden bzw. Wiederholungen, bei beidseitigen Übungen je Seite */
  range: [number, number]
  flex: FlexMeta
}

const SPLIT_CAUTION = 'Nur aufgewärmt. Geh bis zu einem leichten bis mittleren Ziehen, nicht bis an die Schmerzgrenze: mehr Zug bringt nicht mehr Beweglichkeit. Bei stechendem Schmerz sofort heraus.'

const SEEDS: Seed[] = [
  // Warm-up
  {
    id: 'flex-marschieren',
    name: 'Marschieren mit Armkreisen',
    unit: 'seconds',
    range: [120, 180],
    flex: { nameEn: 'March with Arm Circles', methods: ['dynamisch'], stretched: [], region: 'beine', level: 1, load: 1, rest: 0, how: ['Auf der Stelle marschieren, die Knie bis Hüfthöhe heben.', 'Die Arme dabei groß kreisen, nach der Hälfte die Richtung wechseln.'], cue: 'Du sollst spürbar warm werden und etwas schneller atmen, aber dich noch unterhalten können.' },
  },
  {
    id: 'flex-beinpendel',
    name: 'Beinpendel vor und zurück',
    unit: 'reps',
    range: [10, 12],
    flex: { nameEn: 'Leg Swings', methods: ['dynamisch', 'gelenk'], stretched: ['hamstrings', 'hueftbeuger'], region: 'huefte', sides: true, level: 1, load: 1, rest: 0, repSeconds: 2, how: ['Seitlich an einer Wand oder Stuhllehne festhalten.', 'Das äußere Bein locker nach vorn und hinten schwingen, mit jedem Schwung etwas höher.'], cue: 'Der Oberkörper bleibt aufrecht und ruhig, das Bein schwingt und wird nicht hochgerissen.' },
  },
  {
    id: 'flex-ausfallschritt-aufdrehen',
    name: 'Ausfallschritt mit Aufdrehen',
    unit: 'reps',
    range: [4, 6],
    flex: { nameEn: "World's Greatest Stretch", methods: ['dynamisch', 'gelenk'], stretched: ['hueftbeuger', 'adduktoren', 'hamstrings'], region: 'huefte', sides: true, level: 1, load: 2, rest: 0, repSeconds: 6, how: ['Großer Ausfallschritt, beide Hände neben dem vorderen Fuß am Boden.', 'Den Arm auf der Seite des vorderen Beins weit zur Decke aufdrehen und hinterherschauen.', 'Hand zurück, Hüfte kurz nach hinten schieben und das vordere Bein strecken. Dann von vorn.'], cue: 'Das hintere Bein bleibt lang und aktiv.' },
  },
  {
    id: 'flex-glute-bridge',
    name: 'Glute Bridge',
    primary: ['glutes'],
    secondary: ['hamstrings'],
    unit: 'reps',
    range: [12, 15],
    flex: { nameEn: 'Glute Bridge', methods: ['isometrisch', 'stabilitaet'], stretched: ['hueftbeuger'], region: 'huefte', level: 1, load: 2, rest: 15, how: ['Auf den Rücken legen, Füße hüftbreit aufstellen.', 'Die Hüfte heben, bis Knie, Hüfte und Schultern eine Linie bilden, oben kurz halten.', 'Langsam ablegen.'], cue: 'Der Po arbeitet, nicht der untere Rücken: Rippen unten lassen.' },
  },
  // Aktive Beweglichkeit
  {
    id: 'flex-beinheben-rueckenlage',
    name: 'Aktives Beinheben in Rückenlage',
    primary: ['hueftbeuger'],
    secondary: ['quads', 'core'],
    unit: 'reps',
    range: [8, 10],
    flex: { nameEn: 'Active Straight Leg Raise', methods: ['aktiv', 'dynamisch'], stretched: ['hamstrings'], region: 'beine', sides: true, level: 1, load: 2, rest: 15, repSeconds: 4, how: ['Auf dem Rücken liegen, beide Beine gestreckt.', 'Ein Bein gestreckt so hoch heben, wie es ohne Schwung geht, oben einen Moment halten.', 'Langsam senken. Das andere Bein bleibt am Boden.'], cue: 'Der untere Rücken bleibt am Boden, beide Knie bleiben gestreckt.' },
  },
  {
    id: 'flex-beinheben-stand-halten',
    name: 'Beinheben im Stand, oben halten',
    primary: ['hueftbeuger'],
    secondary: ['quads', 'core', 'glutes'],
    unit: 'seconds',
    range: [10, 15],
    flex: { nameEn: 'Standing Leg Lift Hold', methods: ['aktiv', 'endrange', 'isometrisch', 'balance'], stretched: ['hamstrings'], region: 'beine', sides: true, level: 3, load: 3, rest: 15, how: ['Aufrecht stehen, bei Bedarf mit einer Hand festhalten.', 'Ein Bein gestreckt nach vorn so hoch heben wie möglich.', 'Oben halten, ohne mit dem Oberkörper nach hinten auszuweichen.'], cue: 'Lieber etwas tiefer und sauber als hoch und mit rundem Rücken.' },
  },
  {
    id: 'flex-arabesque-heben',
    name: 'Arabesque-Heben',
    primary: ['glutes'],
    secondary: ['hamstrings', 'unterer_ruecken'],
    unit: 'reps',
    range: [8, 10],
    flex: { nameEn: 'Arabesque Lifts', methods: ['aktiv', 'endrange', 'stabilitaet'], stretched: ['hueftbeuger'], region: 'huefte', sides: true, level: 2, load: 3, rest: 15, repSeconds: 4, how: ['Mit den Händen an einer Stuhllehne oder Wand abstützen, Oberkörper leicht vorgeneigt.', 'Ein Bein gestreckt nach hinten heben, so hoch es ohne Ausweichen geht.', 'Oben kurz halten, langsam senken.'], cue: 'Beide Hüftknochen zeigen nach vorn. Die Höhe kommt aus der Hüfte, nicht aus dem Hohlkreuz.' },
  },
  // Kraft im großen Bewegungsradius
  {
    id: 'flex-spagat-slides',
    name: 'Exzentrische Spagat-Slides',
    primary: ['hamstrings', 'hueftbeuger'],
    secondary: ['adduktoren', 'glutes'],
    unit: 'reps',
    range: [4, 6],
    flex: { nameEn: 'Eccentric Split Slides', methods: ['exzentrisch', 'endrange', 'loaded'], stretched: ['hamstrings', 'hueftbeuger'], region: 'beine', sides: true, level: 3, load: 4, rest: 30, repSeconds: 8, how: ['Im Kniestand das vordere Bein strecken, Ferse auf ein Tuch oder eine Socke auf glattem Boden. Hände auf Blöcke oder Stühle.', 'Die Ferse in etwa fünf Sekunden nach vorn gleiten lassen, so tief es kontrolliert geht.', 'Mit Hilfe der Hände wieder hochkommen.'], cue: 'Die Beine bremsen die Bewegung, du fällst nicht in den Spagat.', caution: SPLIT_CAUTION },
  },
  {
    id: 'flex-spagat-isometrisch',
    name: 'Isometrischer Spagat-Halt',
    primary: ['hamstrings', 'hueftbeuger'],
    secondary: ['glutes', 'quads'],
    unit: 'seconds',
    range: [15, 20],
    flex: { nameEn: 'Isometric Split Hold', methods: ['isometrisch', 'endrange'], stretched: ['hamstrings', 'hueftbeuger'], region: 'beine', sides: true, level: 3, load: 4, rest: 20, how: ['In einen Spagat gehen, der noch gut zu halten ist, Hände auf Blöcke oder Stühle.', 'Beide Beine in den Boden drücken, als wolltest du sie zueinander ziehen.', 'Die Spannung halten und ruhig weiteratmen.'], cue: 'Etwa die Hälfte deiner Kraft reicht. Die Hüfte bleibt gerade nach vorn.', caution: SPLIT_CAUTION },
  },
  // Gezielt dehnen
  {
    id: 'flex-tiefer-ausfallschritt',
    name: 'Tiefer Ausfallschritt',
    unit: 'seconds',
    range: [45, 60],
    flex: { nameEn: 'Low Lunge', methods: ['passiv', 'statisch'], stretched: ['hueftbeuger', 'quads'], region: 'huefte', sides: true, level: 1, load: 1, rest: 0, how: ['Hinteres Knie am Boden, vorderer Fuß weit vorn.', 'Das Becken nach vorn und unten sinken lassen, Oberkörper aufrecht.'], cue: 'Den Po des hinteren Beins leicht anspannen, dann kommt die Dehnung vorn in der Hüfte an. Leichter bis mittlerer Zug reicht.' },
  },
  {
    id: 'flex-couch-stretch',
    name: 'Couch Stretch',
    unit: 'seconds',
    range: [45, 60],
    flex: { nameEn: 'Couch Stretch', methods: ['passiv', 'statisch'], stretched: ['quads', 'hueftbeuger'], region: 'beine', sides: true, level: 2, load: 2, rest: 0, how: ['Ein Knie dicht an die Wand, das Schienbein zeigt an der Wand nach oben.', 'Das andere Bein vorn aufstellen und den Oberkörper langsam aufrichten.'], cue: 'Po anspannen und nicht ins Hohlkreuz ausweichen. Ein Kissen unter dem Knie hilft.' },
  },
  {
    id: 'flex-halber-spagat',
    name: 'Halber Spagat',
    unit: 'seconds',
    range: [45, 60],
    flex: { nameEn: 'Half Split', methods: ['passiv', 'statisch'], stretched: ['hamstrings', 'waden'], region: 'beine', sides: true, level: 1, load: 1, rest: 0, how: ['Aus dem Kniestand das vordere Bein strecken, die Zehen anziehen.', 'Die Hüfte nach hinten schieben und mit langem Rücken nach vorn neigen.'], cue: 'Der Rücken bleibt lang: die Brust geht zum Fuß, nicht die Stirn zum Knie.' },
  },
  {
    id: 'flex-pnf-hamstrings',
    name: 'PNF für die hinteren Oberschenkel',
    secondary: ['hamstrings'],
    unit: 'reps',
    range: [3, 3],
    flex: { nameEn: 'PNF Hamstring Stretch', methods: ['pnf', 'isometrisch', 'passiv'], stretched: ['hamstrings'], region: 'beine', sides: true, level: 2, load: 3, rest: 15, repSeconds: 20, how: ['Auf dem Rücken ein gestrecktes Bein mit einem Band oder den Händen zu dir ziehen, bis es deutlich zieht.', 'Das Bein etwa sechs Sekunden gegen den Widerstand nach unten drücken.', 'Loslassen, ausatmen und das Bein etwa zwölf Sekunden etwas weiter heranziehen. Das ist eine Wiederholung.'], cue: 'Mit etwa halber Kraft drücken, nicht mit aller Gewalt: mehr Kraft bringt hier nicht mehr.' },
  },
  // Skill
  {
    id: 'flex-laengsspagat-gestuetzt',
    name: 'Gestützter Längsspagat',
    unit: 'seconds',
    range: [45, 60],
    flex: { nameEn: 'Supported Front Split', methods: ['passiv', 'statisch'], stretched: ['hamstrings', 'hueftbeuger', 'quads'], region: 'beine', sides: true, level: 3, load: 3, rest: 15, how: ['Hände auf Blöcke oder zwei Stühle, das vordere Bein nach vorn und das hintere nach hinten gleiten lassen.', 'So tief gehen, wie du es ruhig atmend halten kannst.', 'Zum Herauskommen das Gewicht auf die Hände nehmen.'], cue: 'Die Hüfte zeigt gerade nach vorn, das hintere Knie zum Boden.', caution: SPLIT_CAUTION },
  },
  // Cooldown
  {
    id: 'flex-kindhaltung',
    name: 'Kindhaltung',
    unit: 'seconds',
    range: [60, 90],
    flex: { nameEn: "Child's Pose", methods: ['passiv', 'statisch'], stretched: ['unterer_ruecken', 'ruecken_lat'], region: 'ruecken', level: 1, load: 1, rest: 0, how: ['Po zu den Fersen, Arme lang nach vorn, Stirn ablegen.', 'Ruhig in den Rücken atmen.'], cue: 'Nichts mehr wollen, nur loslassen.' },
  },
  {
    id: 'flex-liegende-vier',
    name: 'Liegende Vier',
    unit: 'seconds',
    range: [30, 45],
    flex: { nameEn: 'Supine Figure Four', methods: ['passiv', 'statisch'], stretched: ['glutes'], region: 'huefte', sides: true, level: 1, load: 1, rest: 0, how: ['Auf dem Rücken einen Knöchel auf das andere Knie legen.', 'Das untere Bein zu dir ziehen.'], cue: 'Kopf und Schultern bleiben entspannt am Boden.' },
  },
  // Compression (aktive Hüftbeugung gegen die Dehnung der Rückseite)
  {
    id: 'flex-katze-kuh',
    name: 'Katze und Kuh',
    unit: 'reps',
    range: [8, 10],
    flex: { nameEn: 'Cat-Cow', methods: ['dynamisch', 'gelenk'], stretched: ['unterer_ruecken'], region: 'ruecken', level: 1, load: 1, rest: 0, repSeconds: 5, how: ['Im Vierfüßlerstand den Rücken langsam rund machen, das Kinn zur Brust.', 'Dann die Brust nach vorn schieben und ins leichte Hohlkreuz gehen.'], cue: 'Fließend bewegen, nicht halten. Die Bewegung geht durch die ganze Wirbelsäule.' },
  },
  {
    id: 'flex-hollow-hold',
    name: 'Hollow Body Hold',
    primary: ['core'],
    secondary: ['hueftbeuger'],
    unit: 'seconds',
    range: [20, 30],
    flex: { nameEn: 'Hollow Body Hold', methods: ['isometrisch', 'stabilitaet'], stretched: [], region: 'ruecken', level: 2, load: 3, rest: 30, how: ['Auf dem Rücken liegen, den unteren Rücken fest in den Boden drücken.', 'Schultern und gestreckte Beine ein Stück vom Boden heben, die Arme neben den Körper oder über den Kopf.', 'Die Position halten und ruhig weiteratmen.'], cue: 'Löst sich der untere Rücken vom Boden, nimm die Beine höher oder beuge die Knie.' },
  },
  {
    id: 'flex-pike-beinheben-sitz',
    name: 'Pike-Beinheben im Sitzen',
    primary: ['hueftbeuger'],
    secondary: ['quads', 'core'],
    unit: 'reps',
    range: [8, 12],
    flex: { nameEn: 'Seated Pike Leg Lifts', methods: ['kompression', 'aktiv', 'endrange'], stretched: ['hamstrings'], region: 'huefte', level: 2, load: 3, rest: 45, repSeconds: 3, how: ['Aufrecht sitzen, beide Beine gestreckt nach vorn, die Hände neben den Oberschenkeln am Boden.', 'Beide Beine gestreckt vom Boden heben, oben einen Moment halten, kontrolliert absetzen.', 'Je weiter vorn die Hände stehen, desto schwerer wird es.'], cue: 'Die Knie bleiben gestreckt, der Oberkörper lehnt nicht nach hinten. Ein Krampf im Oberschenkel ist am Anfang normal: kurz lockern, weiter.' },
  },
  {
    id: 'flex-pike-kompression-halten',
    name: 'Pike-Kompression halten',
    primary: ['hueftbeuger'],
    secondary: ['quads', 'core'],
    unit: 'seconds',
    range: [10, 15],
    flex: { nameEn: 'Seated Pike Compression Hold', methods: ['kompression', 'isometrisch', 'endrange'], stretched: ['hamstrings'], region: 'huefte', level: 3, load: 4, rest: 45, how: ['Wie beim Pike-Beinheben sitzen, die Hände neben den Knien am Boden.', 'Beide Beine gestreckt heben und oben halten.', 'Die Brust dabei zu den Beinen bringen, nicht die Beine zur Brust fallen lassen.'], cue: 'Lieber kürzer und mit gestreckten Knien als lang und gebeugt.' },
  },
  {
    id: 'flex-straddle-beinheben-sitz',
    name: 'Straddle-Beinheben im Sitzen',
    primary: ['hueftbeuger'],
    secondary: ['quads', 'core'],
    unit: 'reps',
    range: [8, 10],
    flex: { nameEn: 'Seated Straddle Leg Lifts', methods: ['kompression', 'aktiv', 'endrange'], stretched: ['adduktoren', 'hamstrings'], region: 'huefte', level: 2, load: 3, rest: 45, repSeconds: 3, how: ['Im Grätschsitz aufrecht sitzen, beide Hände vor dem Körper am Boden.', 'Beide Beine gestreckt gleichzeitig vom Boden heben, kurz halten, absetzen.', 'Zum Einstieg ein Bein nach dem anderen heben.'], cue: 'Aufrecht bleiben und die Zehen strecken. Die Hände weiter nach vorn zu setzen macht es schwerer.' },
  },
  {
    id: 'flex-vorbeuge-sitz',
    name: 'Vorbeuge im Sitzen',
    unit: 'seconds',
    range: [45, 60],
    flex: { nameEn: 'Seated Pike Fold', methods: ['passiv', 'statisch'], stretched: ['hamstrings', 'waden', 'unterer_ruecken'], region: 'beine', level: 1, load: 1, rest: 0, how: ['Mit gestreckten Beinen sitzen, aus der Hüfte nach vorn kippen.', 'Die Hände wandern an den Beinen entlang nach vorn, der Rücken bleibt lang.'], cue: 'Leichter bis mittlerer Zug reicht. Der Bauch geht zu den Oberschenkeln, nicht die Stirn zu den Knien.' },
  },
]

export const FLEX_EXERCISES: Exercise[] = SEEDS.map((s) => ({
  id: s.id,
  name: s.name,
  primaryMuscles: s.primary ?? [],
  secondaryMuscles: s.secondary ?? [],
  locations: ['home', 'gym'],
  equipment: 'bodyweight',
  type: 'isolation',
  repMin: s.range[0],
  repMax: s.range[1],
  // Sekunden bzw. Wiederholungen samt Umsetzen und Pause, mit der unteren Vorgabe gerechnet
  minutesPerSet:
    Math.round((((s.unit === 'seconds' ? s.range[0] : s.range[0] * (s.flex.repSeconds ?? 3)) + 5) * (s.flex.sides ? 2 : 1) + (s.flex.rest ?? 15)) / 6) / 10,
  isStaple: false,
  unit: s.unit,
  source: 'seed',
  sports: ['stretching'],
  flex: s.flex,
}))

export const FLEX_EXERCISE_BY_ID = new Map(FLEX_EXERCISES.map((e) => [e.id, e]))

function x(phase: FlexPhase, exerciseId: string, sets: number): TemplateExercise {
  const ex = FLEX_EXERCISE_BY_ID.get(exerciseId)
  if (!ex) throw new Error(`Flexibility-Workout verweist auf unbekannte Übung: ${exerciseId}`)
  return { exerciseId, sets, repMin: ex.repMin, repMax: ex.repMax, phase }
}

export const FLEX_TEMPLATES: WorkoutTemplate[] = [
  {
    id: 'flex-laengsspagat-intensiv',
    name: 'Front Split Intensive',
    location: 'home',
    isStandard: false,
    preference: 'neutral',
    source: 'seed',
    sport: 'stretching',
    note: 'Längsspagat mit Aufwärmen, aktiver Beweglichkeit, Kraft am Bewegungsende und gezieltem Dehnen. Zwei bis drei Einheiten pro Woche reichen; mehr Dehnzeit je Einheit bringt kaum mehr. Du brauchst eine glatte Fläche, ein Tuch oder Socken und zwei Blöcke oder Stühle.',
    exercises: [
      x('warmup', 'flex-marschieren', 1),
      x('warmup', 'flex-beinpendel', 1),
      x('warmup', 'flex-ausfallschritt-aufdrehen', 1),
      x('warmup', 'flex-glute-bridge', 2),
      x('aktiv', 'flex-beinheben-rueckenlage', 2),
      x('aktiv', 'flex-beinheben-stand-halten', 2),
      x('aktiv', 'flex-arabesque-heben', 2),
      x('kraft', 'flex-spagat-slides', 3),
      x('kraft', 'flex-spagat-isometrisch', 3),
      x('passiv', 'flex-tiefer-ausfallschritt', 2),
      x('passiv', 'flex-couch-stretch', 1),
      x('passiv', 'flex-halber-spagat', 2),
      x('passiv', 'flex-pnf-hamstrings', 1),
      x('skill', 'flex-laengsspagat-gestuetzt', 3),
      x('cooldown', 'flex-liegende-vier', 1),
      x('cooldown', 'flex-kindhaltung', 1),
    ],
  },
  {
    id: 'flex-compression-basics',
    name: 'Compression Strength Basics',
    location: 'home',
    isStandard: false,
    preference: 'neutral',
    source: 'seed',
    sport: 'stretching',
    sports: ['calisthenics'],
    flexKind: 'aktiv',
    category: 'Compression & Press',
    note: 'Einstieg in die Kompression: die Kraft, die Beine aktiv an den Oberkörper zu ziehen. Sie ist die Grundlage für L-Sit, V-Sit und Press to Handstand. Du brauchst nur eine Matte. Zwei bis drei Einheiten pro Woche reichen.',
    exercises: [
      x('warmup', 'flex-marschieren', 1),
      x('warmup', 'flex-katze-kuh', 1),
      x('aktivierung', 'flex-hollow-hold', 2),
      x('aktiv', 'flex-beinheben-rueckenlage', 2),
      x('kraft', 'flex-pike-beinheben-sitz', 3),
      x('kraft', 'flex-pike-kompression-halten', 3),
      x('kraft', 'flex-straddle-beinheben-sitz', 2),
      x('passiv', 'flex-vorbeuge-sitz', 2),
      x('passiv', 'flex-tiefer-ausfallschritt', 1),
      x('cooldown', 'flex-kindhaltung', 1),
    ],
  },
]

/** Art eines Flexibility-Workouts; ohne Angabe: intensiv. */
export const flexKindOf = (t: Pick<WorkoutTemplate, 'flexKind'>): 'intensiv' | 'aktiv' => t.flexKind ?? 'intensiv'

/** Mitgelieferte Übungen und Workouts, die auch unter dieser Sportart stehen (z. B. Compression unter Calisthenics). */
export function sharedFlexContent(sport: SportId): { exercises: Exercise[]; templates: WorkoutTemplate[] } {
  const templates = FLEX_TEMPLATES.filter((t) => t.sports?.includes(sport))
  const ids = new Set(templates.flatMap((t) => t.exercises.map((te) => te.exerciseId)))
  return { exercises: FLEX_EXERCISES.filter((e) => ids.has(e.id)), templates }
}
