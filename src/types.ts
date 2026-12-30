// Datenmodell der App. Angelehnt an SPEC.md Abschnitt 9, mit den im Plan festgehaltenen Ergänzungen.

export const MUSCLE_IDS = [
  'brust',
  'ruecken_lat',
  'ruecken_oben',
  'schulter_vorne',
  'schulter_seite',
  'schulter_hinten',
  'bizeps',
  'trizeps',
  'unterarme',
  'quads',
  'hamstrings',
  'glutes',
  'adduktoren',
  'waden',
  'unterer_ruecken',
  'core',
  'hueftbeuger',
] as const
export type MuscleId = (typeof MUSCLE_IDS)[number]

export type Location = 'gym' | 'home'
export type Equipment = 'barbell' | 'dumbbell' | 'machine' | 'cable' | 'bodyweight' | 'vest' | 'band'
export type ExerciseType = 'compound' | 'isolation'
export type Preference = 'gern' | 'neutral' | 'selten'
export type Daypart = 'morning' | 'evening'

/** Sportarten-Module. Weitere (Stretching, Pole Dance, Tanzen) sind in SPEC.md Abschnitt 12 beschrieben. */
export type SportId = 'kraft' | 'calisthenics' | 'pole' | 'tanzen' | 'stretching' | 'akrobatik'

/** Intensitätsstufen einer Einheit; je Stufe hat die Sportart einen MET-Wert. */
export const INTENSITIES = ['leicht', 'mittel', 'intensiv', 'sehr_intensiv'] as const
export type Intensity = (typeof INTENSITIES)[number]

/** Trainingsaspekte, die eine Sportart neben den Muskeln anspricht. */
export const DIMENSION_IDS = ['kraft', 'kraftausdauer', 'griffkraft', 'koordination', 'beweglichkeit', 'gleichgewicht', 'ausdauer', 'explosivkraft'] as const
export type DimensionId = (typeof DIMENSION_IDS)[number]

/**
 * Sportprofil einer Einheiten-Sportart: alles Schätzwerte, zentral hinterlegt (src/sports/activities.ts)
 * und je Gerät überschreibbar (Settings.sportProfiles).
 */
export interface SportLoadProfile {
  category: string
  /** MET je Intensitätsstufe, für die Kalorien */
  met: Record<Intensity, number>
  defaultIntensity: Intensity
  /** Belastungsfaktor 0–1 je Muskel für eine Stunde bei Standardintensität */
  muscles: Partial<Record<MuscleId, number>>
  /** Gewichtung 0–1 je Trainingsaspekt */
  dimensions: Partial<Record<DimensionId, number>>
  /** geschätzter Regenerationsbedarf in Stunden: von (mäßig beansprucht) bis (voll beansprucht) */
  recoveryHours: [number, number]
}

export type SportProfileOverride = Partial<Omit<SportLoadProfile, 'met'>> & { met?: Partial<Record<Intensity, number>> }

export interface ProfileEntry {
  sport: SportId
  /** Einstellung des Moduls, z. B. Calisthenics 'extra' oder 'replaceHome' */
  mode?: string
  /** Stretching: Ziel in Minuten pro Woche */
  minutesPerWeek?: number
  /** Einheiten (Pole Dance, Tanzen): Ziel in Einheiten pro Woche. Flexibility & Mobility: optional neben den Minuten, 0 oder fehlt = kein Ziel */
  sessionsPerWeek?: number
}

/** Trainingsmethoden für Beweglichkeit und Conditioning; eine Übung kann mehrere haben. */
export const FLEX_METHODS = ['passiv', 'aktiv', 'dynamisch', 'statisch', 'pnf', 'endrange', 'exzentrisch', 'loaded', 'kompression', 'gelenk', 'isometrisch', 'stabilitaet', 'balance'] as const
export type FlexMethod = (typeof FLEX_METHODS)[number]

/** Phasen eines Flexibility-Workouts, in der üblichen Reihenfolge. */
export const FLEX_PHASES = ['warmup', 'mobilisation', 'aktivierung', 'aktiv', 'kraft', 'passiv', 'skill', 'cooldown'] as const
export type FlexPhase = (typeof FLEX_PHASES)[number]

/**
 * Zusatzangaben einer Flexibility-/Conditioning-Übung. Übungen mit diesem Feld gehören zum Stretching-Modul:
 * sie tauchen in Kraft-Workouts, Empfehlung und Wochenplaner nie auf. Aktiv arbeitende Muskeln stehen wie
 * gewohnt in `primaryMuscles`/`secondaryMuscles` (und zählen als Sätze), nur gedehnte in `stretched` (zählen nicht).
 */
/** Ein Messwert zu einem Ziel: Abstand, Winkel, Haltezeit oder Wiederholungen. */
export interface FlexMeasure {
  id: string
  goalId: string
  /** ISO-Zeitpunkt */
  at: string
  value: number
  side?: 'links' | 'rechts'
  /** aktiv (aus eigener Kraft) oder passiv (mit Hilfe von Schwerkraft, Händen oder Boden); fehlt: passiv */
  mode?: 'aktiv' | 'passiv'
  /** Beschwerden oder Bemerkung */
  note?: string
}

/** Foto zu einem Ziel (verkleinert, als Daten-URL); liegt in einer eigenen Tabelle, damit die Einstellungen klein bleiben. */
export interface FlexPhoto {
  id: string
  goalId: string
  /** ISO-Zeitpunkt */
  at: string
  dataUrl: string
}

/** Stand einer Pole-Figur: 0 noch nicht, 1 mit Hilfestellung, 2 selbstständig, 3 sicher, 4 in Kombinationen */
export type PoleStage = 0 | 1 | 2 | 3 | 4

/** Seite und Stangenart, für die ein Stand gilt, z. B. 'links-static'; ohne Seiten 'beide-static' */
export type PoleCell = `${'links' | 'rechts' | 'beide'}-${'static' | 'spinning'}`

export interface PoleProgress {
  /** Stand je Seite und Stangenart */
  stages?: Partial<Record<PoleCell, PoleStage>>
  /** beste Haltedauer in Sekunden je Seite und Stangenart */
  holds?: Partial<Record<PoleCell, number>>
  /** Ausführung: 1 wackelig, 2 ordentlich, 3 sauber */
  quality?: 1 | 2 | 3
  /** Griffvarianten und Ein- und Ausstiege, die schon gehen */
  grips?: string[]
  entries?: string[]
  note?: string
  /** ISO-Zeitpunkt der letzten Änderung */
  updatedAt?: string
}

export interface FlexLocks {
  exercises: string[]
  patterns: string[]
  /** Zubehör, das nicht da ist (IDs aus `FLEX_GEAR`); fehlt: alles ist da */
  noGear?: string[]
  /** gerade abgewählte Übungen („vorerst nicht“ / „nie mehr vorschlagen“). Wird nicht gespeichert: `flexLocksOf` trägt es aus `Settings.exerciseMutes` ein. */
  muted?: string[]
}

export type FlexExperience = 'anfaenger' | 'mittel' | 'fortgeschritten'
/** aktueller Trainingszustand, unabhängig von der Erfahrung */
export type FlexCondition = 'pause' | 'normal' | 'topform'

/** Arten von Flexibility-Workouts; das leichte Stretching sind die Dehn-Routinen mit Timer. */
export type FlexKind = 'intensiv' | 'aktiv'

export interface FlexMeta {
  nameEn?: string
  methods: FlexMethod[]
  /** Muskeln, die gedehnt werden, ohne selbst zu arbeiten */
  stretched: MuscleId[]
  region: 'huefte' | 'beine' | 'ruecken' | 'schultern' | 'arme'
  /** wird links und rechts ausgeführt; ein Satz sind beide Seiten */
  sides?: boolean
  /** technischer Schwierigkeitsgrad 1–5 */
  level: number
  /** körperliche Belastung 1–5, unabhängig von der Technik */
  load: number
  /** Pause nach einem Satz in Sekunden; fehlt: 15 */
  rest?: number
  /** Dauer einer Wiederholung in Sekunden, für die Zeitschätzung; fehlt: 3 */
  repSeconds?: number
  how: string[]
  cue: string
  /** Sicherheitshinweis */
  caution?: string
  /** Zubehör, ohne das die Übung nicht geht (IDs aus `FLEX_GEAR`); wird aus dem Ablauf-Text abgeleitet, wenn es fehlt */
  needs?: string[]
  /** leichtere Variante in einem Satz, z. B. „Mit gebeugten Knien." Im Player wählbar. */
  easier?: string
}

export interface Exercise {
  id: string
  name: string
  primaryMuscles: MuscleId[]
  secondaryMuscles: MuscleId[]
  locations: Location[]
  equipment: Equipment
  type: ExerciseType
  repMin: number
  repMax: number
  /** Minuten pro Satz inklusive Pause */
  minutesPerSet: number
  /** Stammübung: taucht bevorzugt auf, damit Progression messbar bleibt */
  isStaple: boolean
  /** 'seconds' bei Halteübungen (Plank, Farmer's Walk) */
  unit: 'reps' | 'seconds'
  source: 'seed' | 'user'
  /** fehlt bei Kraftsport-Übungen aus dem Startbestand und bei eigenen Übungen */
  sports?: SportId[]
  /** Belastungs-Übung eines Einheiten-Moduls: nie auswählbar */
  hidden?: boolean
  /** nur Flexibility-/Conditioning-Übungen des Stretching-Moduls */
  flex?: FlexMeta
}

export interface TemplateExercise {
  exerciseId: string
  sets: number
  repMin: number
  repMax: number
  /** „max": so viele Wiederholungen wie möglich, kein oberes Ende */
  amrap?: boolean
  /** Übungen mit gleichem Buchstaben laufen als Supersatz */
  supersetGroup?: string
  /** nur Flexibility-Workouts: Phase, zu der die Übung gehört */
  phase?: FlexPhase
}

export interface PreferredSlot {
  /** 1 = Montag … 7 = Sonntag */
  weekday: number
  daypart: Daypart
}

export interface WorkoutTemplate {
  id: string
  name: string
  location: Location
  /** Teil des Standardplans (Position 1–5) */
  isStandard: boolean
  standardPos?: number
  preference: Preference
  source: 'seed' | 'user' | 'generated'
  /** fehlt: Kraftsport (Startbestand) bzw. eigene Vorlage */
  sport?: SportId
  /**
   * Weitere Sportarten, unter denen das Workout auch steht (z. B. Compression unter Calisthenics). Es bleibt ein Workout
   * und eine Einheit: gezählt wird es nur einmal, über `sport`.
   */
  sports?: SportId[]
  /** Flexibility & Mobility: Art des Workouts. Fehlt bei einem Workout mit `sport: 'stretching'`: intensiv. */
  flexKind?: FlexKind
  /** Überschrift, unter der das Workout bei seinen Sportarten steht, z. B. „Compression & Press" */
  category?: string
  /** nur Pole-Workouts: an der Stange, ohne Stange oder beides */
  poleSetting?: 'on' | 'off' | 'kombi'
  preferredSlot?: PreferredSlot
  note?: string
  /** Reihenfolge = Reihenfolge im Workout */
  exercises: TemplateExercise[]
  /** nur zur Laufzeit, nie gespeichert: was wegen fehlendem Equipment zu Hause getauscht wurde oder entfällt */
  adapted?: { from: string; to?: string }[]
  /** nur zur Laufzeit, nie gespeichert: was die Feinabstimmung des Wochenplans an Sätzen und Übungen dazugelegt hat */
  tuned?: string[]
}

/** Volumenziel für eine Zielgruppe. Eine Gruppe kann mehrere Muskeln zusammenfassen (Rücken). */
/** Trainingsziel einer Muskelgruppe; bestimmt ihre Satz-Zahlen. 'eigen' = frei eingestellte Werte. */
export type GoalId = 'aufbau' | 'ausdauer' | 'erhalt' | 'kraft' | 'eigen'

export interface VolumeTarget {
  id: string
  label: string
  /** fehlt bei älteren Daten: wie 'eigen' */
  goal?: GoalId
  muscles: MuscleId[]
  targetMin: number
  targetMax: number
  minimum: number
  order: number
}

/** Ein Schritt im Warm-up vor dem Workout (Vorschlag aus engine/warmup.ts). Zählt nicht als Satz und nicht ins Volumen. */
export interface WarmupItem {
  id: string
  /** Puls hochbringen, Gelenke und Muskeln bewegen, leichte Sätze der ersten Übung */
  kind: 'puls' | 'mobil' | 'ramp'
  name: string
  /** Umfang als Text, z. B. „2 Min." oder „10 je Seite" */
  dose: string
  hint: string
  /** geschätzte Dauer */
  seconds: number
  /** bei leichten Sätzen: die Übung, für die sie gedacht sind */
  exerciseId?: string
  rampSets?: number
}

export interface PlannedExercise extends TemplateExercise {
  name: string
  /** gesetzt, wenn die Übung im Training spontan ersetzt wurde: ID der ursprünglich geplanten Übung */
  substitutedFrom?: string
}

export interface Session {
  id: string
  templateId?: string
  templateName?: string
  isFreeWorkout: boolean
  slotId?: string
  blockNo: number
  isDeload: boolean
  startedAt: string
  endedAt?: string
  location: Location
  notes?: string
  status: 'running' | 'completed' | 'aborted'
  /** Schnappschuss der Vorlage beim Start, damit spätere Änderungen die Historie nicht verändern */
  plannedExercises: PlannedExercise[]
  skippedExerciseIds?: string[]
  /** nachträglich eingetragen: die Sätze sind vom letzten Mal übernommen, nicht gemessen */
  backfilled?: boolean
  /** gesetzt bei Einheiten (Pole Dance, Tanzen); fehlt bei Krafttraining */
  sport?: SportId
  /**
   * Einheit ohne Sätze. `intensity` bestimmt Kalorien und Belastung (fehlt bei alten Einträgen: aus `effort` abgeleitet),
   * `effort` ist die gefühlte Anstrengung 1–5, `strained` die besonders beanspruchten Muskeln,
   * `weightKg` das Körpergewicht beim Eintragen (für die Kalorien).
   */
  activity?: { minutes: number; effort?: number; intensity?: Intensity; strained?: MuscleId[]; weightKg?: number }
  /** Stretching: gehaltene Sekunden je Position */
  stretch?: { positionId: string; seconds: number }[]
  /** Flexibility-Übungen, die in dieser Einheit in der leichteren Variante gemacht werden */
  flexEasier?: string[]
  /** Warm-up vor dem Workout: die Schritte und welche davon abgehakt sind */
  warmup?: { items: WarmupItem[]; done: string[] }
}

export interface SetLog {
  id: string
  sessionId: string
  exerciseId: string
  setNumber: number
  /** Gewicht bzw. Westen-/Zusatzgewicht in kg */
  weightKg: number
  /** Wiederholungen, bei unit 'seconds' die Sekunden */
  reps: number
  rir?: number
  /** Flexibility-Übungen statt RIR: gefühlte Intensität des Satzes, 1 leicht, 2 mittel, 3 stark */
  feel?: 1 | 2 | 3
  substitutedFrom?: string
  loggedAt: string
  isDeload?: boolean
  /** aus einem nachgetragenen Training: zählt für Volumen und Erholung, nicht für die Progression */
  estimated?: boolean
}

export interface AvailabilitySlot {
  /** fester Termin einer Einheiten-Sportart (Kurs); fehlt bei Trainingsterminen */
  sport?: SportId
  weekday: number
  /** 'HH:MM' */
  time: string
  location: Location
  maxMinutes: number
  /** festes Workout an diesem Wochentermin; fehlt: die App wählt */
  templateId?: string
  /** Trainingstermin nur für Kraft- oder nur für Calisthenics-Workouts; fehlt: beides möglich */
  kind?: TrainingKind
}

export type TrainingKind = 'kraft' | 'calisthenics'

export interface AvailabilityTemplate {
  id: string
  name: string
  isDefault: boolean
  slots: AvailabilitySlot[]
}

export interface Slot {
  id: string
  /** Montag der Woche, 'YYYY-MM-DD' */
  weekStart: string
  /** ISO-Zeitpunkt */
  start: string
  location: Location
  maxMinutes: number
  assignedTemplateId?: string
  /** eigener Name für das Workout an diesem Termin; fehlt: Name der Vorlage */
  customName?: string
  /**
   * Das Workout dieses Termins, für diesen einen Termin angepasst: `template` mit den geänderten Übungen,
   * `original` die Übungen davor (zum Zurücksetzen). Die Vorlage selbst bleibt unberührt.
   */
  custom?: { template: WorkoutTemplate; original: TemplateExercise[] }
  /** fester Termin einer Einheiten-Sportart (Kurs); der Planer belegt ihn nicht */
  sport?: SportId
  /** Trainingstermin nur für Kraft- oder nur für Calisthenics-Workouts; fehlt: beides möglich */
  kind?: TrainingKind
  status: 'planned' | 'done' | 'skipped'
}

export type SkipReason = 'zeit' | 'muede' | 'krank' | 'arbeit' | 'unterwegs' | 'keine_lust' | 'sonstiges'

export interface SkipEvent {
  id: string
  date: string
  slotId?: string
  plannedTemplateId?: string
  reason: SkipReason
  note?: string
}

export type TipType = 'swap' | 'weak' | 'direct' | 'skip' | 'variety'

export interface Tip {
  id: string
  date: string
  type: TipType | (string & {})
  /** Art plus Gegenstand, damit derselbe Tipp nicht gleich wiederkommt */
  key?: string
  text: string
  /** was beim Übernehmen passiert, je nach Art */
  data?: Record<string, string>
  status: 'open' | 'accepted' | 'dismissed'
}

export interface BodyWeight {
  id: string
  date: string
  kg: number
}

export const MEASURE_SITES = ['schultern', 'brust', 'taille', 'huefte', 'oberarm', 'unterarm', 'oberschenkel', 'wade'] as const
export type MeasureSite = (typeof MEASURE_SITES)[number]

/** Ein Umfang in cm. Ein Wert je Stelle und Tag. */
export interface BodyMeasure {
  id: string
  date: string
  site: MeasureSite
  cm: number
}

export interface Settings {
  id: 'main'
  seedVersion: number
  restSeconds: number
  /** Ton am Ende der Pause. Fehlt der Wert, ist der Ton an. */
  restSound?: boolean
  /** Mitteilung am Ende der Pause; das Handy reicht sie an eine verbundene Uhr weiter */
  restNotify?: boolean
  blockLengthSessions: number
  legRecoveryHours: number
  upperRecoveryHours: number
  /** Ruhetag empfehlen, wenn so viele Tage am Stück trainiert wurde. Fehlt der Wert: 5. */
  maxConsecutiveDays?: number
  /** Deload: 1 Satz bei gleichem Gewicht oder halbes Gewicht */
  deloadMode: 'oneSet' | 'halfWeight'
  /** Korrekturfaktor für die geschätzte Dauer, wird später aus echten Trainings gelernt */
  durationFactor: number
  lastBackupAt?: string
  /** Ende der laufenden Deload-Woche (ISO). Fehlt oder liegt in der Vergangenheit: kein Deload. */
  deloadUntil?: string
  /** Nummer des letzten Blocks, nach dem schon ein Deload gestartet wurde */
  deloadForBlock?: number
  /** gesetzt, sobald die Ziele je Muskelgruppe gewählt oder bewusst beim Standard belassen wurden */
  goalsReviewed?: boolean
  /** Vorname oder Spitzname, für die Begrüßung */
  name?: string
  /** die Einrichtung beim ersten Start ist durchlaufen oder übersprungen */
  setupDone?: boolean
  /** Körperform der Belastungs-Grafik; ohne Angabe männlich */
  bodyForm?: 'm' | 'w'
  /** der Standardplan wurde selbst zusammengestellt: die Sportarten-Automatik (Calisthenics-Tausch) greift dann nicht mehr */
  standardCustom?: boolean
  /** selbst zusammengestellte Dehn-Routinen (IDs beginnen mit `eigen-`) */
  stretchRoutines?: { id: string; name: string; summary: string; positions: string[] }[]
  /** gewählte Sportarten; fehlt: nur Kraftsport */
  profile?: ProfileEntry[]
  profileReviewed?: boolean
  /** Equipment zu Hause (IDs aus engine/gear.ts); fehlt: noch nicht gefragt, alle Übungen stehen zur Wahl */
  homeGear?: string[]
  /** Supersätze in mitgelieferten Workouts: immer, höchstens einer je Workout, oder nie. Fehlt: 'ja'. */
  supersets?: 'ja' | 'manchmal' | 'nein'
  /** Wochen (Montag, 'YYYY-MM-DD'), die rein auf die Ziele optimiert geplant werden („Workouts neu vorschlagen") */
  goalWeeks?: string[]
  /** Einfache Ansicht: Start, Woche und Plan zeigen nur das Nötige, Zahlen und Begründungen stehen hinter einem Tipp. Fehlt der Wert: ausführlich. */
  simpleView?: boolean
  /** Feinabstimmung des Wochenplans: Sätze nachlegen, bis alle Gruppen ähnlich nah am Ziel sind. Fehlt der Wert: an. */
  autoTune?: boolean
  /** einmalig erledigt: Beinbeuger von „Oberkörper komplett" nach „Beine + Ziehen" verschoben */
  upperBodyFixed?: boolean
  /** einmalig erledigt: mitgelieferte Workouts auf englische Namen umgestellt */
  namesRenamed?: boolean
  /** Mitteilung, solange ein Training läuft und die App im Hintergrund ist. Fehlt der Wert: an, sobald Mitteilungen erlaubt sind. */
  workoutNotify?: boolean
  /** die Frage nach der Mitteilung im Training wurde schon beantwortet */
  notifyAsked?: boolean
  /** einmalig geprüft, ob schon mit Weste trainiert wurde (dann gilt die Weste als vorhanden) */
  vestChecked?: boolean
  /** eigene Werte für Sportprofile (MET, Muskel-Faktoren, Aspekte, Regeneration); fehlt: Standardwerte */
  sportProfiles?: Partial<Record<SportId, SportProfileOverride>>
  /** gemeldeter Muskelkater: diese Muskeln plant die App eine Zeit lang nicht hart ein */
  soreness?: { muscles: MuscleId[]; at: string }
  /** Warm-up: beim letzten Mal dazugenommen (dann steht es in der Vorschau gleich wieder da) und die gewählte Dauer in Minuten */
  warmup?: { on: boolean; minutes: number }
  /** aktuelle Stufe je Skill (Index in der Leiter); fehlt: erste Stufe bzw. die aus den Vorlagen */
  skillStages?: Record<string, number>
  /**
   * Übungen, die die App nicht von sich aus vorschlägt: 'immer' oder das Ende der Pause als ISO-Zeitpunkt
   * (`engine/mute.ts`). Von Hand wählen kann man sie weiter.
   */
  exerciseMutes?: Record<string, string>
  /** Skills, an denen gerade gearbeitet wird (aus der Bibliothek gewählt); fehlt: die Start-Auswahl der Sportart */
  mySkills?: string[]
  /** Ziele für Beweglichkeit und Skills, an denen gerade gearbeitet wird (IDs aus `src/sports/goals.ts`); zugleich die Trainingsschwerpunkte */
  flexGoals?: string[]
  /** Messwerte zu den Zielen, älteste zuerst */
  flexMeasures?: FlexMeasure[]
  /** abgehakte Voraussetzungen je Ziel */
  flexChecks?: Record<string, string[]>
  /** Flexibility & Mobility: gesperrte Übungen und Bewegungsmuster (z. B. wegen Beschwerden); sie stehen in keinem Workout mehr */
  flexLocks?: FlexLocks
  /** Einstufung für Flexibility & Mobility: Erfahrung und aktueller Trainingszustand, getrennt */
  flexLevel?: { experience?: FlexExperience; condition?: FlexCondition }
  /** Pole-Figuren, an denen gerade gearbeitet wird (IDs aus `src/sports/pole/figures.ts`) */
  poleFigures?: string[]
  /** Stand je Pole-Figur */
  poleProgress?: Record<string, PoleProgress>
  /** Wochen (Montag, 'YYYY-MM-DD'), deren Termine schon aus der Standardwoche angelegt wurden */
  initializedWeeks?: string[]
}
