import type { ProfileEntry } from '../types.ts'
import { MODULE_BY_ID, type SportModule } from './index.ts'

/** Sportarten aus dem Profil, die als fester Termin in die Woche können (alles außer den Workout-Sportarten). */
export function fixedSports(profile: ProfileEntry[] | undefined): SportModule[] {
  return (profile ?? []).map((p) => MODULE_BY_ID.get(p.sport)).filter((m): m is SportModule => !!m && (!!m.activity || m.id === 'stretching'))
}
