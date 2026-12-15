import { describe, expect, it } from 'vitest'
import { EXAMPLE_TARGETS } from '../seed/example.ts'
import { SEED_EXERCISE_BY_ID } from '../seed/exercises.ts'
import type { Exercise, SetLog } from '../types.ts'
import { addToDraft, patchDraft, removeFromDraft, replaceInDraft } from './draft.ts'
import { targetsByRegion, targetsInSet } from './goals.ts'
import { clampRest, formatRest } from './rest.ts'
import { reviewHeadline, reviewSession, tonnage } from './review.ts'

let n = 0
function log(sessionId: string, exerciseId: string, setNumber: number, weightKg: number, reps: number, loggedAt: string, extra: Partial<SetLog> = {}): SetLog {
  return { id: `r${n++}`, sessionId, exerciseId, setNumber, weightKg, reps, loggedAt, ...extra }
}

const bank = 'bankdruecken-langhantel'
const presse = 'beinpresse'
const plan = (ids: string[]) => ids.map((exerciseId) => ({ exerciseId, name: exerciseId, sets: 2, repMin: 6, repMax: 10 }))
const session = (id: string, startedAt: string, extra = {}) => ({ id, startedAt, isDeload: false, plannedExercises: plan([bank, presse]), ...extra })

describe('Resümee nach dem Training', () => {
  const old = [
    log('s1', bank, 1, 80, 8, '2026-12-01T07:10:00Z'),
    log('s1', bank, 2, 80, 7, '2026-12-01T07:14:00Z'),
    log('s1', presse, 1, 150, 10, '2026-12-01T07:30:00Z'),
    log('s1', presse, 2, 150, 10, '2026-12-01T07:34:00Z'),
  ]

  it('vergleicht je Übung mit dem letzten Mal und erkennt Bestleistungen', () => {
    const today = [
      log('s2', bank, 1, 82.5, 8, '2026-12-08T07:10:00Z'),
      log('s2', bank, 2, 82.5, 6, '2026-12-08T07:14:00Z'),
      log('s2', presse, 1, 150, 10, '2026-12-08T07:30:00Z'),
      log('s2', presse, 2, 150, 9, '2026-12-08T07:34:00Z'),
    ]
    const r = reviewSession(session('s2', '2026-12-08T07:00:00Z'), today, [...old, ...today], SEED_EXERCISE_BY_ID, EXAMPLE_TARGETS)
    expect(r.exercises).toEqual([
      { exerciseId: bank, trend: 'up', text: '+2,5 kg beim schwersten Satz', record: true },
      { exerciseId: presse, trend: 'down', text: '−1 Wdh bei gleichem Gewicht', record: false },
    ])
    expect([r.up, r.same, r.down, r.first, r.records]).toEqual([1, 0, 1, 0, 1])
    expect(r.volumeKg).toBe(tonnage(today))
    expect(r.added.brust).toBe(2)
    expect(r.added.quads).toBe(2)
    expect(reviewHeadline(r)).toBe('Bei 1 von 2 Übungen hast du dich gesteigert. Eine neue Bestleistung.')
  })

  it('gleiche Leistung und erstes Mal', () => {
    const today = [log('s2', bank, 1, 80, 8, '2026-12-08T07:10:00Z'), log('s2', bank, 2, 80, 7, '2026-12-08T07:14:00Z'), log('s2', 'plank', 1, 0, 40, '2026-12-08T07:40:00Z')]
    const r = reviewSession(session('s2', '2026-12-08T07:00:00Z'), today, [...old, ...today], SEED_EXERCISE_BY_ID, EXAMPLE_TARGETS)
    expect(r.exercises.map((e) => [e.trend, e.text])).toEqual([
      ['same', 'wie beim letzten Mal'],
      ['first', 'zum ersten Mal geloggt'],
    ])
    expect(reviewHeadline(r)).toContain('Leistung gehalten')
  })

  it('mehr Wiederholungen bei gleichem Gewicht: Bestleistung über die 1RM-Schätzung', () => {
    const today = [log('s2', bank, 1, 80, 9, '2026-12-08T07:10:00Z'), log('s2', bank, 2, 80, 8, '2026-12-08T07:14:00Z')]
    const r = reviewSession(session('s2', '2026-12-08T07:00:00Z'), today, [...old, ...today], SEED_EXERCISE_BY_ID, EXAMPLE_TARGETS)
    expect(r.exercises[0]).toEqual({ exerciseId: bank, trend: 'up', text: '+2 Wdh bei gleichem Gewicht', record: true })
  })

  it('spätere Trainings, Deload und nachgetragene Sätze zählen nicht als Vergleich', () => {
    const today = [log('s2', bank, 1, 80, 8, '2026-12-08T07:10:00Z')]
    const noise = [log('s3', bank, 1, 100, 5, '2026-12-10T07:10:00Z'), log('s0', bank, 1, 120, 5, '2026-11-20T07:10:00Z', { estimated: true }), log('sd', bank, 1, 110, 5, '2026-11-25T07:10:00Z', { isDeload: true })]
    const r = reviewSession(session('s2', '2026-12-08T07:00:00Z'), today, [...old, ...today, ...noise], SEED_EXERCISE_BY_ID, EXAMPLE_TARGETS)
    // nur der eine Satz gegen zwei vom letzten Mal: weniger Wiederholungen
    expect(r.exercises[0]).toMatchObject({ trend: 'down', record: false })
  })

  it('Deload-Training: kein Vergleich, keine Sätze fürs Volumen', () => {
    const today = [log('s2', bank, 1, 80, 8, '2026-12-08T07:10:00Z', { isDeload: true })]
    const r = reviewSession(session('s2', '2026-12-08T07:00:00Z', { isDeload: true }), today, [...old, ...today], SEED_EXERCISE_BY_ID, EXAMPLE_TARGETS)
    expect(r.comparable).toBe(false)
    expect(r.exercises).toEqual([])
    expect(r.added.brust).toBe(0)
  })
})

describe('Bearbeiten vor dem Start', () => {
  const list = [
    { exerciseId: 'a', sets: 3, repMin: 6, repMax: 10, supersetGroup: 'A' },
    { exerciseId: 'b', sets: 2, repMin: 8, repMax: 12, supersetGroup: 'A' },
    { exerciseId: 'c', sets: 2, repMin: 10, repMax: 15 },
  ]
  const neu = { id: 'd', repMin: 5, repMax: 8 } as Exercise

  it('ändert Sätze in Grenzen und lässt die Vorlage unberührt', () => {
    expect(patchDraft(list, 'a', { sets: 12 })[0].sets).toBe(10)
    expect(patchDraft(list, 'a', { repMin: 12 })[0]).toMatchObject({ repMin: 12, repMax: 12 })
    expect(list[0].sets).toBe(3)
  })

  it('ersetzt, entfernt und ergänzt', () => {
    expect(replaceInDraft(list, 'a', neu)[0]).toMatchObject({ exerciseId: 'd', sets: 3, repMin: 5, repMax: 8, supersetGroup: 'A' })
    expect(replaceInDraft(list, 'a', { ...neu, id: 'b' })).toBe(list)
    const ohne = removeFromDraft(list, 'a')
    expect(ohne.map((te) => te.exerciseId)).toEqual(['b', 'c'])
    expect(ohne[0].supersetGroup).toBeUndefined()
    expect(removeFromDraft([list[2]], 'c')).toHaveLength(1)
    expect(addToDraft(list, neu)[3]).toEqual({ exerciseId: 'd', sets: 2, repMin: 5, repMax: 8 })
    expect(addToDraft(list, { ...neu, id: 'c' })).toBe(list)
  })
})

describe('Bereiche der Ziele', () => {
  it('Push, Pull, Beine, Po, Schultern, Arme und Rumpf treffen die passenden Gruppen', () => {
    expect(targetsInSet(EXAMPLE_TARGETS, 'push')).toEqual(['brust', 'schulter_seite', 'trizeps'])
    expect(targetsInSet(EXAMPLE_TARGETS, 'pull')).toEqual(['ruecken', 'schulter_hinten', 'bizeps'])
    expect(targetsInSet(EXAMPLE_TARGETS, 'beine')).toEqual(['quads', 'hamstrings', 'waden'])
    expect(targetsInSet(EXAMPLE_TARGETS, 'po')).toEqual(['glutes'])
    expect(targetsInSet(EXAMPLE_TARGETS, 'schultern')).toEqual(['schulter_seite', 'schulter_hinten'])
    expect(targetsInSet(EXAMPLE_TARGETS, 'arme')).toEqual(['bizeps', 'trizeps'])
    expect(targetsInSet(EXAMPLE_TARGETS, 'rumpf')).toEqual(['core'])
    expect(targetsInSet(EXAMPLE_TARGETS, 'alle')).toHaveLength(EXAMPLE_TARGETS.length)
  })

  it('jede Zielgruppe steht in genau einem Abschnitt', () => {
    const regions = targetsByRegion(EXAMPLE_TARGETS)
    expect(regions.map((r) => r.id)).toEqual(['druecken', 'ziehen', 'beine', 'rumpf'])
    expect(regions.flatMap((r) => r.targets)).toHaveLength(EXAMPLE_TARGETS.length)
  })
})

describe('Pause', () => {
  it('ohne Obergrenze, nie negativ', () => {
    expect(clampRest(600)).toBe(600)
    expect(clampRest(-5)).toBe(0)
    expect(formatRest(75)).toBe('1:15')
    expect(formatRest(600)).toBe('10:00')
  })
})
