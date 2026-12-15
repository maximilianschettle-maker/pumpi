import { describe, expect, it } from 'vitest'
import { SEED_SETTINGS } from '../seed/defaults.ts'
import { EXAMPLE_AVAILABILITY, EXAMPLE_TARGETS } from '../seed/example.ts'
import { SEED_EXERCISE_BY_ID } from '../seed/exercises.ts'
import { STANDARD_TEMPLATES } from '../seed/templates.seed.ts'
import { applyGoal, budget, clampTarget, repMismatches } from './goals.ts'

const target = (id: string) => EXAMPLE_TARGETS.find((t) => t.id === id)!
const available = EXAMPLE_AVAILABILITY.slots.reduce((s, x) => s + x.maxMinutes, 0)

describe('Ziele pro Muskelgruppe', () => {
  it('Aufbau setzt 12–16 Sätze, kleine Gruppen bekommen die Hälfte', () => {
    expect(applyGoal(target('quads'), 'aufbau')).toMatchObject({ goal: 'aufbau', minimum: 8, targetMin: 12, targetMax: 16 })
    expect(applyGoal(target('waden'), 'aufbau')).toMatchObject({ minimum: 4, targetMin: 6, targetMax: 8 })
    expect(applyGoal(target('core'), 'erhalt')).toMatchObject({ minimum: 1, targetMin: 2, targetMax: 3 })
    expect(applyGoal(target('ruecken'), 'ausdauer')).toMatchObject({ minimum: 4, targetMin: 6, targetMax: 10 })
  })

  it('eigene Werte bleiben stehen und werden stimmig gehalten', () => {
    expect(applyGoal(target('brust'), 'eigen')).toMatchObject({ goal: 'eigen', targetMin: 10, targetMax: 12, minimum: 6 })
    expect(clampTarget({ ...target('brust'), targetMin: 9, targetMax: 7, minimum: 11 })).toMatchObject({ targetMin: 9, targetMax: 9, minimum: 9 })
  })

  it('Zeitbudget: Standardziele passen in die Woche, überall Aufbau nicht, Beine Aufbau + Oberkörper Erhalt schon', () => {
    const check = (targets: typeof EXAMPLE_TARGETS) => budget(targets, STANDARD_TEMPLATES, SEED_EXERCISE_BY_ID, SEED_SETTINGS.durationFactor, available)
    expect(check(EXAMPLE_TARGETS).fits).toBe(true)
    expect(check(EXAMPLE_TARGETS.map((t) => applyGoal(t, 'aufbau'))).fits).toBe(false)
    const legs = new Set(['quads', 'hamstrings', 'glutes'])
    expect(check(EXAMPLE_TARGETS.map((t) => applyGoal(t, legs.has(t.id) ? 'aufbau' : 'erhalt'))).fits).toBe(true)
  })

  it('meldet Übungen, deren Wiederholungen nicht zum Ziel passen', () => {
    const targets = EXAMPLE_TARGETS.map((t) => applyGoal(t, t.id === 'quads' ? 'ausdauer' : 'aufbau'))
    const found = repMismatches(STANDARD_TEMPLATES[2].exercises, SEED_EXERCISE_BY_ID, targets)
    expect(found.map((f) => f.exerciseId)).toContain('kniebeuge-langhantel')
    expect(found.every((f) => f.goal === 'ausdauer')).toBe(true)
    expect(repMismatches(STANDARD_TEMPLATES[2].exercises, SEED_EXERCISE_BY_ID, EXAMPLE_TARGETS)).toEqual([])
  })
})
