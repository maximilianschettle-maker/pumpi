import type { FlexKind, FlexMeta, FlexPhase, MuscleId, SportId } from '../types.ts'

/** Eine mitgelieferte Flexibility-/Conditioning-Übung in Kurzform; `flex.ts` macht daraus einen `Exercise`-Eintrag. */
export type FlexSeed = {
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

/** Ein mitgeliefertes Workout in Kurzform: je Übung Phase, Kennung und Sätze. Die Übungen dürfen aus jeder Inhaltsdatei stammen. */
export type FlexTemplateSeed = {
  id: string
  name: string
  note: string
  /** Zielzeit in Minuten laut Vorgabe; die gerechnete Dauer darf höchstens 3 Minuten abweichen (Test) */
  minutes: number
  flexKind: FlexKind
  /** Überschrift, unter der das Workout steht, z. B. „Compression & Press" */
  category?: string
  /** weitere Sportarten, unter denen es auch steht */
  sports?: SportId[]
  /** nur Pole-Workouts: an der Stange ('on'), ohne Stange ('off') oder beides ('kombi') */
  poleSetting?: 'on' | 'off' | 'kombi'
  exercises: [FlexPhase, string, number][]
}
