import { describe, expect, it } from 'vitest'
import { SEED_EXERCISES } from '../seed/exercises.ts'
import { MODULES } from '../sports/index.ts'
import { GEAR, HOME_NEEDS, HOME_WITH_BARBELL, HOME_WITH_DUMBBELLS, HOME_WITH_EZ_BAR, applyGear, missingHomeGear, withGear, withoutVest } from './gear.ts'
import { flexLocksOf } from './flexPlan.ts'
import { sameMove } from './similar.ts'

const all = [...SEED_EXERCISES, ...MODULES.flatMap((m) => m.exercises)]
const byId = new Map(all.map((e) => [e.id, e]))
const ids = (list: { id: string }[]) => list.map((e) => e.id)

describe('Equipment zu Hause', () => {
  it('kennt nur vorhandene Übungen und Equipment', () => {
    const gear = new Set<string>(GEAR.map((g) => g.id))
    for (const [id, need] of Object.entries(HOME_NEEDS)) {
      expect(byId.has(id), id).toBe(true)
      expect([need].flat().every((g) => gear.has(g)), id).toBe(true)
    }
    for (const id of HOME_WITH_DUMBBELLS) expect(byId.get(id)?.equipment, id).toBe('dumbbell')
  })

  it('ganze Dips gibt es zu Hause nur mit Stützbarren oder Ringen', () => {
    const home = (gear: string[], id: string) => withGear(all, gear).find((e) => e.id === id)?.locations.includes('home') ?? false
    expect(home(['weste', 'kurzhanteln', 'griffe', 'stange'], 'cali-dips-barren')).toBe(false)
    expect(home(['weste'], 'cali-dips-negativ')).toBe(false)
    expect(home(['ringe'], 'cali-dips-barren')).toBe(true)
    expect(home(['parallettes'], 'cali-dips-barren')).toBe(true)
    // die Fassung zwischen zwei Stühlen bleibt
    expect(ids(withGear(all, []))).toContain('dips-zwischen-stuehlen-weste')
  })

  it('erkennt Fassungen derselben Bewegung', () => {
    expect(sameMove(byId.get('cali-dips-barren')!, byId.get('dips-zwischen-stuehlen-weste')!)).toBe(true)
    expect(sameMove(byId.get('klimmzuege-obergriff')!, byId.get('chin-ups-untergriff')!)).toBe(true)
    expect(sameMove(byId.get('cali-dips-barren')!, byId.get('diamond-liegestuetze')!)).toBe(false)
  })

  it('lässt ohne Angabe alles unverändert', () => {
    expect(withGear(all, undefined)).toBe(all)
    expect(applyGear(byId.get('pike-push-ups-griffe')!, undefined)?.locations).toEqual(['home'])
  })

  it('blendet aus, wofür etwas fehlt, und lässt das Gym unberührt', () => {
    const none = withGear(all, [])
    expect(ids(none)).not.toContain('pike-push-ups-griffe-erhoeht')
    expect(ids(none)).not.toContain('seitheben-band')
    expect(none.find((e) => e.id === 'klimmzuege-obergriff')?.locations).toEqual(['gym'])
    // ohne Equipment bleiben reine Körpergewichts-Übungen
    expect(ids(none)).toContain('pike-push-ups')
    expect(ids(none)).toContain('y-raises-baeuchlings-weste')
    expect(none.find((e) => e.id === 'seitheben-kurzhantel')?.locations).toEqual(['gym'])
  })

  it('schaltet mit Griffen, Stange und Kurzhanteln Übungen für zu Hause frei', () => {
    const mine = withGear(all, ['griffe', 'stange', 'kurzhanteln'])
    expect(ids(mine)).toContain('pike-push-ups-griffe-erhoeht')
    expect(mine.find((e) => e.id === 'klimmzuege-obergriff')?.locations).toContain('home')
    expect(mine.find((e) => e.id === 'seitheben-kurzhantel')?.locations).toEqual(['gym', 'home'])
    expect(ids(mine)).not.toContain('seitheben-band')
    // die Vorlage in der Datenbank wird nicht verändert
    expect(byId.get('seitheben-kurzhantel')?.locations).toEqual(['gym'])
  })

  it('Langhantel und SZ-Stange schalten ihre Übungen für zu Hause frei, ohne Ständer und Bank', () => {
    for (const id of [...HOME_WITH_BARBELL, ...HOME_WITH_EZ_BAR]) expect(byId.get(id)?.equipment, id).toBe('barbell')
    const none = withGear(all, ['kurzhanteln'])
    expect(none.find((e) => e.id === 'rumaenisches-kreuzheben-langhantel')?.locations).toEqual(['gym'])
    const bar = withGear(all, ['langhantel'])
    expect(bar.find((e) => e.id === 'rumaenisches-kreuzheben-langhantel')?.locations).toEqual(['gym', 'home'])
    expect(bar.find((e) => e.id === 'langhantel-curls')?.locations).toEqual(['gym', 'home'])
    // Kniebeuge und Bankdrücken brauchen Ständer oder Bank
    expect(bar.find((e) => e.id === 'kniebeuge-langhantel')?.locations).toEqual(['gym'])
    expect(bar.find((e) => e.id === 'bankdruecken-langhantel')?.locations).toEqual(['gym'])
    const ez = withGear(all, ['szstange'])
    expect(ez.find((e) => e.id === 'french-press-sz-stange')?.locations).toEqual(['gym', 'home'])
    expect(ez.find((e) => e.id === 'langhantel-curls')?.locations).toEqual(['gym', 'home'])
    expect(ez.find((e) => e.id === 'rumaenisches-kreuzheben-langhantel')?.locations).toEqual(['gym'])
  })

  it('zeigt Westen-Übungen ohne Weste als Übungen mit Körpergewicht', () => {
    const ex = byId.get('liegestuetze-weste')!
    expect(withoutVest(ex, undefined)).toBe(ex)
    expect(withoutVest(ex, ['weste'])).toBe(ex)
    expect(withoutVest(ex, [])).toMatchObject({ id: 'liegestuetze-weste', name: 'Liegestütze', equipment: 'bodyweight' })
    const other = byId.get('bankdruecken-langhantel')!
    expect(withoutVest(other, [])).toBe(other)
  })

  it('Liegestützgriffe und Parallettes sind getrennt, an Parallettes geht auch alles für Griffe', () => {
    expect(GEAR.map((g) => g.id)).toEqual(expect.arrayContaining(['griffe', 'parallettes']))
    const ex = { id: 'pike-push-ups-griffe', locations: ['home' as const] }
    expect(applyGear(ex, [])).toBeUndefined()
    expect(applyGear(ex, ['griffe'])).toBe(ex)
    expect(applyGear(ex, ['parallettes'])).toBe(ex)
  })

  it('nennt, was einem Skill zu Hause fehlt', () => {
    expect(missingHomeGear(['cali-iron-cross', 'cali-ring-stuetz'], [])).toEqual(['Turnringe'])
    expect(missingHomeGear(['cali-dips-barren', 'klimmzuege-obergriff'], ['stange'])).toEqual(['Parallettes oder Stützbarren oder Turnringe'])
    expect(missingHomeGear(['cali-iron-cross'], ['ringe'])).toEqual([])
    expect(missingHomeGear(['cali-iron-cross'], undefined)).toEqual([])
    expect(missingHomeGear(['pike-push-ups'], [])).toEqual([])
  })

  it('Flexibility übernimmt Klimmzugstange, Bänder und Griffe aus dem Profil', () => {
    const own = { exercises: ['x'], patterns: [], noGear: ['wand', 'band'] }
    // nie gefragt: die eigenen Sperren bleiben
    expect(flexLocksOf({ flexLocks: own })).toBe(own)
    // nichts zu Hause: alle drei fehlen, die eigene Angabe „Wand" bleibt
    expect(flexLocksOf({ flexLocks: own, homeGear: [] }).noGear).toEqual(['wand', 'klimmzug', 'band', 'griffe'])
    // das Profil gilt: Bänder sind da, auch wenn sie früher als fehlend markiert waren; Parallettes zählen als Griffe
    expect(flexLocksOf({ flexLocks: own, homeGear: ['baender', 'parallettes', 'stange'] }).noGear).toEqual(['wand'])
    expect(flexLocksOf({ homeGear: ['stange'] })).toMatchObject({ exercises: [], patterns: [], noGear: ['band', 'griffe'] })
  })
})
