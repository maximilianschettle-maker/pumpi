import type { Exercise, ProfileEntry, Settings, SportId, TrainingKind, WorkoutTemplate } from '../types.ts'

/** Ohne gespeichertes Profil gilt: nur Kraftsport, so wie die App angefangen hat. */
export const DEFAULT_PROFILE: ProfileEntry[] = [{ sport: 'kraft' }]

export function profileOf(settings: Pick<Settings, 'profile'> | undefined): ProfileEntry[] {
  return settings?.profile?.length ? settings.profile : DEFAULT_PROFILE
}

/**
 * Zu welchen Sportarten eine Übung gehört. Übungen aus dem Startbestand ohne Angabe sind Kraftsport;
 * die mit Körpergewicht oder Weste zählen auch als Calisthenics. Eigene Übungen gehören überall hin.
 */
export function exerciseSports(ex: Pick<Exercise, 'sports' | 'source' | 'equipment'>): SportId[] | 'alle' {
  if (ex.sports?.length) return ex.sports
  if (ex.source === 'user') return 'alle'
  return ex.equipment === 'bodyweight' || ex.equipment === 'vest' ? ['kraft', 'calisthenics'] : ['kraft']
}

/** Steht die Übung im aktuellen Profil zur Auswahl? Geloggte Sätze zählen unabhängig davon immer. */
export function exerciseActive(ex: Pick<Exercise, 'sports' | 'source' | 'equipment' | 'hidden' | 'flex'>, profile: ProfileEntry[]): boolean {
  // Flexibility-Übungen gehören nur ins Stretching-Modul, nie in Kraft-Workouts, Empfehlung oder Planer
  if (ex.hidden || ex.flex) return false
  const sports = exerciseSports(ex)
  return sports === 'alle' || profile.some((p) => sports.includes(p.sport))
}

/** Passt das Workout zu einem Termin, der nur Kraft oder nur Calisthenics will? Eigene Workouts ohne Sportart passen immer. */
export function templateOfKind(t: Pick<WorkoutTemplate, 'sport' | 'source'>, kind: TrainingKind | undefined): boolean {
  if (!kind || (t.source !== 'seed' && !t.sport)) return true
  return (t.sport ?? 'kraft') === kind
}

/**
 * Die Vorlagen, mit denen Empfehlung und Wochenplaner arbeiten: nur die der gewählten Sportarten,
 * eigene Vorlagen immer. Calisthenics übernimmt die festen Plätze im Standardplan, wenn es die einzige
 * Kraft-Sportart ist oder die Home-Workouts ersetzen soll; sonst steht es nur zur Auswahl.
 * Mit `custom` (Standardplan selbst zusammengestellt) entfällt dieser Tausch.
 */
export function activeTemplates(templates: WorkoutTemplate[], profile: ProfileEntry[], custom = false): WorkoutTemplate[] {
  const active = new Set(profile.map((p) => p.sport))
  const kraft = active.has('kraft')
  const cali = profile.find((p) => p.sport === 'calisthenics')
  const caliStandard = !!cali && (!kraft || cali.mode === 'replaceHome')
  const out: WorkoutTemplate[] = []
  for (const t of templates) {
    // Flexibility-Workouts laufen über die Stretching-Seite, nicht über Empfehlung und Wochenplaner
    if (t.sport === 'stretching') continue
    if (t.source === 'user' && !t.sport) {
      out.push(t)
      continue
    }
    const sport = t.sport ?? 'kraft'
    if (!active.has(sport)) continue
    // selbst zusammengestellter Standardplan: die Plätze stehen so, wie sie gespeichert sind
    if (custom) {
      out.push(t)
      continue
    }
    if (sport === 'calisthenics') {
      out.push(caliStandard && t.preferredSlot ? { ...t, isStandard: true } : { ...t, isStandard: false, preferredSlot: undefined })
    } else if (sport === 'kraft' && caliStandard && t.isStandard && t.location === 'home') {
      // der Platz im Standardplan geht an Calisthenics, die Vorlage bleibt in der Bibliothek
      out.push({ ...t, isStandard: false, standardPos: undefined, preferredSlot: undefined })
    } else out.push(t)
  }
  return out
}
