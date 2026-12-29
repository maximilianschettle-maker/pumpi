import { describe, expect, it } from 'vitest'
import { SEED_EXERCISES } from '../seed/exercises.ts'
import { MODULES } from '../sports/index.ts'
import type { ProfileEntry, WorkoutTemplate } from '../types.ts'
import { fitTemplates } from './fit.ts'
import { MUTE_ALWAYS, muteState, muteUntil, skillNotReached, suggestable } from './mute.ts'

const all = [...SEED_EXERCISES, ...MODULES.flatMap((m) => m.exercises)]
const byId = new Map(all.map((e) => [e.id, e]))
const ex = (id: string) => byId.get(id)!
const NOW = new Date('2026-12-29T12:00:00Z')
const cali: ProfileEntry[] = [{ sport: 'kraft' }, { sport: 'calisthenics' }]

describe('Übungen abwählen', () => {
  it('„vorerst" läuft nach vier Wochen ab, „nie mehr" bleibt', () => {
    const mutes = { a: MUTE_ALWAYS, b: muteUntil(NOW) }
    expect(muteState('a', mutes, NOW)).toBe('immer')
    expect(muteState('b', mutes, NOW)).toEqual(new Date('2027-01-26T12:00:00Z'))
    expect(muteState('b', mutes, new Date('2027-01-27T12:00:00Z'))).toBeUndefined()
    expect(muteState('a', mutes, new Date('2030-01-01T00:00:00Z'))).toBe('immer')
    expect(muteState('c', mutes, NOW)).toBeUndefined()
    expect(muteState('a', undefined, NOW)).toBeUndefined()
  })

  it('abgewählte Übungen werden nicht vorgeschlagen', () => {
    const bank = ex('bankdruecken-langhantel')
    expect(suggestable(bank, {}, NOW)).toBe(true)
    expect(suggestable(bank, { exerciseMutes: { [bank.id]: MUTE_ALWAYS } }, NOW)).toBe(false)
    expect(suggestable(bank, { exerciseMutes: { [bank.id]: muteUntil(NOW) } }, new Date('2027-02-01T00:00:00Z'))).toBe(true)
  })

  it('tauscht abgewählte Übungen in mitgelieferten Workouts, auch im Gym; eigene Workouts bleiben', () => {
    const seed: WorkoutTemplate = {
      id: 't1', name: 'Push', location: 'gym', isStandard: true, preference: 'neutral', source: 'seed',
      exercises: [
        { exerciseId: 'bankdruecken-langhantel', sets: 3, repMin: 6, repMax: 10 },
        { exerciseId: 'seitheben-kurzhantel', sets: 3, repMin: 10, repMax: 15 },
      ],
    }
    const own: WorkoutTemplate = { ...seed, id: 't2', source: 'user' }
    const settings = { exerciseMutes: { 'bankdruecken-langhantel': MUTE_ALWAYS } }
    const [a, b] = fitTemplates([seed, own], SEED_EXERCISES, settings, NOW)
    expect(a.exercises.map((e) => e.exerciseId)).not.toContain('bankdruecken-langhantel')
    expect(a.exercises).toHaveLength(2)
    expect(a.adapted?.[0].from).toBe('Bankdrücken (Langhantel)')
    expect(a.adapted?.[0].to).toBeTruthy()
    expect(b).toBe(own)
    // ohne Abwahl und ohne Equipment-Angabe bleibt alles, wie es ist
    expect(fitTemplates([seed], SEED_EXERCISES, {}, NOW)[0]).toBe(seed)
    // abgelaufene Pause: das Original ist wieder da
    expect(fitTemplates([seed], SEED_EXERCISES, { exerciseMutes: { 'bankdruecken-langhantel': '2026-12-01T00:00:00Z' } }, NOW)[0]).toBe(seed)
  })
})

describe('Skill-Stufen erst vorschlagen, wenn sie erreicht sind', () => {
  it('sperrt Stufen von Skills, die man nicht übt', () => {
    const s = { profile: cali, mySkills: ['l-sit'] }
    expect(skillNotReached(ex('cali-german-hang'), s)).toBe(true)
    expect(skillNotReached(ex('cali-front-lever-tuck'), s)).toBe(true)
    expect(suggestable(ex('cali-german-hang'), s, NOW)).toBe(false)
  })

  it('gibt beim geübten Skill nur die Stufen bis zur aktuellen frei', () => {
    const s = { profile: cali, mySkills: ['back-lever'], skillStages: { 'back-lever': 1 } }
    expect(skillNotReached(ex('cali-skin-the-cat'), s)).toBe(false)
    expect(skillNotReached(ex('cali-german-hang'), s)).toBe(false)
    expect(skillNotReached(ex('cali-back-lever-tuck'), s)).toBe(true)
    // ohne gespeicherte Stufe gilt die erste
    expect(skillNotReached(ex('cali-german-hang'), { profile: cali, mySkills: ['back-lever'] })).toBe(true)
  })

  it('lässt normale Übungen in Ruhe', () => {
    const s = { profile: cali, mySkills: [] }
    // aus dem Kraft-Bestand, auch wenn sie Stufe einer Leiter sind
    expect(skillNotReached(ex('klimmzuege-obergriff'), s)).toBe(false)
    expect(skillNotReached(ex('pike-push-ups'), s)).toBe(false)
    expect(skillNotReached(ex('bankdruecken-langhantel'), s)).toBe(false)
    // Stammübungen aus Anfänger-Leitern
    expect(skillNotReached(ex('cali-dips-barren'), s)).toBe(false)
    expect(skillNotReached(ex('cali-handstand-wand'), s)).toBe(false)
    // Calisthenics-Übungen, die zu keiner Leiter gehören
    expect(skillNotReached(ex('cali-hollow-hold'), s)).toBe(false)
    // Pistol Squats sind Stammübungen, aber aus einer mittleren Leiter
    expect(skillNotReached(ex('cali-pistol-squats'), s)).toBe(true)
  })
})
