import type { FlexSeed, FlexTemplateSeed } from './flexSeed.ts'

/**
 * Compression & Press (SPEC.md 13b): aktive Hüftbeugung gegen die Dehnung der Rückseite, dazu Stütz- und Handstandkraft.
 * Auswahl, Sätze und Einstufungen sind selbst gewählt und nicht von einer Trainerin oder einem Trainer geprüft.
 */
export const COMPRESSION_SEEDS: FlexSeed[] = [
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

export const COMPRESSION_TEMPLATES: FlexTemplateSeed[] = [
  {
    id: 'flex-compression-basics',
    name: 'Compression Strength Basics',
    minutes: 20,
    flexKind: 'aktiv',
    category: 'Compression & Press',
    sports: ['calisthenics'],
    note: 'Einstieg in die Kompression: die Kraft, die Beine aktiv an den Oberkörper zu ziehen. Sie ist die Grundlage für L-Sit, V-Sit und Press to Handstand. Du brauchst nur eine Matte. Zwei bis drei Einheiten pro Woche reichen.',
    exercises: [
      ['warmup', 'flex-marschieren', 1],
      ['warmup', 'flex-katze-kuh', 1],
      ['aktivierung', 'flex-hollow-hold', 2],
      ['aktiv', 'flex-beinheben-rueckenlage', 2],
      ['kraft', 'flex-pike-beinheben-sitz', 3],
      ['kraft', 'flex-pike-kompression-halten', 3],
      ['kraft', 'flex-straddle-beinheben-sitz', 2],
      ['passiv', 'flex-vorbeuge-sitz', 2],
      ['passiv', 'flex-tiefer-ausfallschritt', 1],
      ['cooldown', 'flex-kindhaltung', 1],
    ],
  },
]
