import type { Exercise } from '../types.ts'

/** Equipment für zu Hause, das bestimmte Übungen erst möglich macht. Stuhl, Tisch, Tür und Handtuch setzt die App voraus. */
export const GEAR = [
  { id: 'stange', label: 'Klimmzugstange', hint: 'Klimmzüge, Hängen, Beinheben im Hang' },
  { id: 'griffe', label: 'Liegestützgriffe', hint: 'niedrige Griffe: tiefere Liegestütze, Pike Push-ups, schont die Handgelenke' },
  { id: 'parallettes', label: 'Parallettes oder Stützbarren', hint: 'höhere Holme: L-Sit, Tuck-Sit, Planche-Übungen, je nach Höhe auch Dips' },
  { id: 'ringe', label: 'Turnringe', hint: 'Ring-Stütz, Dips und die Stufen zum Iron Cross' },
  { id: 'sprossenwand', label: 'Sprossenwand oder senkrechte Stange', hint: 'Stufen zur Human Flag' },
  { id: 'baender', label: 'Widerstandsbänder', hint: 'Seitheben, Face Pulls, Curls, Trizeps' },
  { id: 'kurzhanteln', label: 'Kurzhanteln', hint: 'macht viele Gym-Übungen auch zu Hause möglich' },
  { id: 'langhantel', label: 'Langhantel', hint: 'ohne Ständer und Bank: Kreuzheben, rumänisches Kreuzheben, Rudern, Military Press, Curls, Hip Thrust' },
  { id: 'szstange', label: 'SZ-Stange', hint: 'Curls und French Press' },
  { id: 'abwheel', label: 'Ab-Wheel', hint: 'Rollouts' },
  { id: 'weste', label: 'Gewichtsweste', hint: 'macht Liegestütze, Klimmzüge und Beinübungen zu Hause schwerer' },
] as const
export type GearId = (typeof GEAR)[number]['id']

/** Niedrige Griffe oder höhere Holme: was an Liegestützgriffen geht, geht auch an Parallettes. */
const GRIFFE: GearId[] = ['griffe', 'parallettes']

/** Übungen, die zu Hause nur mit diesem Equipment gehen (bei mehreren reicht eines). Im Gym gilt die Einschränkung nicht. */
export const HOME_NEEDS: Record<string, GearId | GearId[]> = {
  'klimmzuege-obergriff': 'stange',
  'klimmzuege-weste': 'stange',
  'chin-ups-untergriff': 'stange',
  'klimmzuege-negativ': 'stange',
  'scapula-klimmzuege': 'stange',
  'dead-hang': 'stange',
  'hanging-leg-raises': 'stange',
  'cali-archer-klimmzuege': 'stange',
  'cali-front-lever-tuck': 'stange',
  'cali-front-lever-adv-tuck': 'stange',
  'cali-front-lever-ein-bein': 'stange',
  'cali-front-lever-straddle': 'stange',
  'cali-front-lever': 'stange',
  'cali-klimmzuege-hoch': 'stange',
  'cali-muscle-up-negativ': 'stange',
  'cali-muscle-up': 'stange',
  'cali-skin-the-cat': 'stange',
  'cali-german-hang': 'stange',
  'cali-back-lever-tuck': 'stange',
  'cali-back-lever-adv-tuck': 'stange',
  'cali-back-lever-straddle': 'stange',
  'cali-back-lever': 'stange',
  'cali-einarm-klimmzug-handtuch': 'stange',
  'cali-einarm-klimmzug-negativ': 'stange',
  'cali-einarm-klimmzug': 'stange',
  // an Ringen hängt man auch: Back Lever und Skin the Cat gehen dort ebenso, die Ring-Übungen aber nur dort
  // ganze Dips brauchen Holme, an denen man frei hängt; zwischen zwei Stühlen gibt es eine eigene Übung
  'cali-dips-barren': ['parallettes', 'ringe'],
  'cali-dips-negativ': ['parallettes', 'ringe'],
  'cali-ring-stuetz': 'ringe',
  'cali-ring-stuetz-rto': 'ringe',
  'cali-cross-pullouts': 'ringe',
  'cali-cross-band': 'ringe',
  'cali-iron-cross': 'ringe',
  'cali-flag-vertikal': 'sprossenwand',
  'cali-flag-tuck': 'sprossenwand',
  'cali-flag-ein-bein': 'sprossenwand',
  'cali-flag-straddle': 'sprossenwand',
  'cali-human-flag': 'sprossenwand',
  'ab-wheel-rollouts': 'abwheel',
  'pike-push-ups-griffe': GRIFFE,
  'pike-push-ups-griffe-erhoeht': GRIFFE,
  'liegestuetze-griffe': GRIFFE,
  'tuck-sit-griffe': GRIFFE,
  // Press in den Handstand: die Stufen auf den Griffen (die beiden Stufen am Boden brauchen nichts)
  'cali-lsit-hs-hueftheben': GRIFFE,
  'cali-lsit-hs-gebeugt': GRIFFE,
  'cali-lsit-hs-negativ': GRIFFE,
  'cali-lsit-hs': GRIFFE,
  'cali-strl-halten': GRIFFE,
  'cali-strl-halb-press': GRIFFE,
  'cali-strl-negativ': GRIFFE,
  'cali-strl-hs': GRIFFE,
  'seitheben-band': 'baender',
  'face-pulls-band': 'baender',
  'pull-aparts-band': 'baender',
  'bizeps-curls-band': 'baender',
  'trizepsdruecken-band': 'baender',
}

/** Gym-Übungen, die mit Kurzhanteln auch zu Hause gehen (ohne Bank). */
export const HOME_WITH_DUMBBELLS = [
  'seitheben-kurzhantel',
  'schulterdruecken-kurzhantel',
  'kurzhantel-curls',
  'hammer-curls',
  'unterarm-curls',
  'goblet-squat',
  'rumaenisches-kreuzheben-kurzhantel',
  'bulgarian-split-squats-kurzhantel',
  'ausfallschritte-gehend',
  'farmer-s-walk',
]

/** Gym-Übungen, die mit einer Langhantel auch zu Hause gehen: ohne Ständer und ohne Bank, die Stange kommt vom Boden. */
export const HOME_WITH_BARBELL = ['rumaenisches-kreuzheben-langhantel', 'kreuzheben-konventionell', 'langhantelrudern-vorgebeugt', 'military-press-langhantel', 'langhantel-curls', 'hip-thrust-langhantel', 'french-press-sz-stange']

/** Gym-Übungen, die mit einer SZ-Stange auch zu Hause gehen (French Press auf dem Boden liegend). */
export const HOME_WITH_EZ_BAR = ['langhantel-curls', 'french-press-sz-stange']

const HOME_WITH: [GearId, string[]][] = [
  ['kurzhanteln', HOME_WITH_DUMBBELLS],
  ['langhantel', HOME_WITH_BARBELL],
  ['szstange', HOME_WITH_EZ_BAR],
]

/**
 * Passt die Orte einer Übung an das Equipment zu Hause an. Ohne Angabe (noch nie gefragt) bleibt alles wie es ist.
 * Fehlt das nötige Equipment, fällt „Home" weg; bleibt kein Ort übrig, gibt es die Übung nicht (`undefined`).
 * Mit Kurzhanteln, Langhantel oder SZ-Stange kommen passende Gym-Übungen für zu Hause dazu.
 */
export function applyGear<T extends Pick<Exercise, 'id' | 'locations'>>(ex: T, gear: readonly string[] | undefined): T | undefined {
  if (!gear) return ex
  const need = HOME_NEEDS[ex.id]
  if (need && ![need].flat().some((g) => gear.includes(g))) {
    const locations = ex.locations.filter((l) => l !== 'home')
    return locations.length === ex.locations.length ? ex : locations.length > 0 ? { ...ex, locations } : undefined
  }
  if (!ex.locations.includes('home') && HOME_WITH.some(([g, ids]) => gear.includes(g) && ids.includes(ex.id))) {
    return { ...ex, locations: [...ex.locations, 'home'] }
  }
  return ex
}

/** Alle Übungen mit angepassten Orten; was zu Hause nicht geht und sonst nirgends, fällt heraus. */
export function withGear<T extends Pick<Exercise, 'id' | 'locations'>>(all: T[], gear: readonly string[] | undefined): T[] {
  return gear ? all.flatMap((e) => applyGear(e, gear) ?? []) : all
}

/**
 * Equipment, das für diese Übungen zu Hause fehlt, als lesbare Liste: „Klimmzugstange", bei mehreren Möglichkeiten
 * „Parallettes oder Stützbarren oder Turnringe". Leer, wenn alles da ist oder das Equipment nie angegeben wurde.
 * Für die Skill-Auswahl: Der Skill bleibt wählbar (im Gym geht er), aber man sieht, was zu Hause fehlt.
 */
export function missingHomeGear(exerciseIds: readonly string[], gear: readonly string[] | undefined): string[] {
  if (!gear) return []
  const out = new Map<string, string>()
  for (const id of exerciseIds) {
    const need = [HOME_NEEDS[id] ?? []].flat()
    if (need.length === 0 || need.some((g) => gear.includes(g))) continue
    out.set(need.join('|'), need.map((g) => GEAR.find((x) => x.id === g)!.label).join(' oder '))
  }
  return [...out.values()]
}

/**
 * Ohne Gewichtsweste sind die Westen-Übungen schlicht Übungen mit dem eigenen Körpergewicht: der Zusatz
 * „(Weste)" fällt weg, das Gewichtsfeld heißt „Zusatz kg". Ohne Angabe (noch nie gefragt) bleibt alles wie es ist.
 */
export function withoutVest<T extends Pick<Exercise, 'name' | 'equipment'>>(ex: T, gear: readonly string[] | undefined): T {
  if (!gear || gear.includes('weste') || ex.equipment !== 'vest') return ex
  return { ...ex, name: ex.name.replace(/ \(Weste\)$/, ''), equipment: 'bodyweight' }
}
