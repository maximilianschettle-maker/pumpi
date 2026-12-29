import { activeSkills, mySkills } from '../sports/skills.ts'
import { profileOf } from '../sports/profile.ts'
import type { Exercise, Settings } from '../types.ts'
import { addDays } from './time.ts'

/** So lange bleibt „vorerst nicht vorschlagen" in Kraft. */
export const MUTE_WEEKS = 4

/** Eintrag in `Settings.exerciseMutes` für „nie mehr vorschlagen"; sonst steht dort das Ende als ISO-Zeitpunkt. */
export const MUTE_ALWAYS = 'immer'

export type SuggestSettings = Pick<Settings, 'profile' | 'mySkills' | 'skillStages' | 'exerciseMutes'>

/** Ende für „vorerst nicht vorschlagen", von jetzt an gerechnet. */
export function muteUntil(now: Date): string {
  return addDays(now, 7 * MUTE_WEEKS).toISOString()
}

/** Ist die Übung gerade abgewählt? `'immer'`, das Ende der Pause oder `undefined` (wird vorgeschlagen; abgelaufene Pausen zählen nicht). */
export function muteState(exerciseId: string, mutes: Settings['exerciseMutes'], now: Date): 'immer' | Date | undefined {
  const value = mutes?.[exerciseId]
  if (!value) return undefined
  if (value === MUTE_ALWAYS) return 'immer'
  const until = new Date(value)
  return until.getTime() > now.getTime() ? until : undefined
}

/**
 * Stufe eines Skills, die noch nicht erreicht ist. Gemeint sind nur Übungen, die ein Sportarten-Modul als Stufe einer
 * Leiter mitbringt (Front Lever Tuck, German Hang …); Übungen aus dem Kraft-Bestand wie Klimmzüge sind nie gesperrt.
 * Erreicht ist eine Stufe, wenn man den Skill übt und sie höchstens die aktuelle ist. Stammübungen aus Anfänger-Leitern
 * (Dips am Barren, Handstand an der Wand) gelten als normale Übungen.
 */
export function skillNotReached(ex: Pick<Exercise, 'id' | 'sports' | 'isStaple'>, settings: SuggestSettings | undefined): boolean {
  if (!ex.sports?.length) return false
  const profile = profileOf(settings)
  const mine = new Set(mySkills(profile, settings?.mySkills).map((s) => s.id))
  let staged = false
  for (const skill of activeSkills(profile)) {
    const index = skill.stages.findIndex((s) => s.exerciseId === ex.id)
    if (index < 0) continue
    staged = true
    if (mine.has(skill.id) && index <= (settings?.skillStages?.[skill.id] ?? 0)) return false
    if (skill.level === 'anfaenger' && ex.isStaple) return false
  }
  return staged
}

/**
 * Darf die App diese Übung von sich aus vorschlagen (zusammengestelltes Workout, Feinabstimmung, Tipps, Ersatz)?
 * Nicht, wenn sie abgewählt ist oder eine Skill-Stufe, die noch nicht erreicht ist. Von Hand wählen kann man sie immer.
 */
export function suggestable(ex: Pick<Exercise, 'id' | 'sports' | 'isStaple'>, settings: SuggestSettings | undefined, now: Date): boolean {
  return !muteState(ex.id, settings?.exerciseMutes, now) && !skillNotReached(ex, settings)
}
