import { describe, expect, it } from 'vitest'
import { SEED_EXERCISES, SEED_EXERCISE_BY_ID } from '../seed/exercises.ts'
import type { SetLog } from '../types.ts'
import { ASSISTABLE, assistDefault, bestSet, exerciseHistory, hint, improved, lastPerformance, prefill, weightIncrement, weightStep } from './progression.ts'
import { backupDue, sessionMinutes } from './sessionStats.ts'
import { similarExercises } from './similar.ts'
import { groupBySuperset, roundComplete } from './superset.ts'

const ex = (id: string) => SEED_EXERCISE_BY_ID.get(id)!

let n = 0
function log(sessionId: string, exerciseId: string, setNumber: number, weightKg: number, reps: number, loggedAt: string, extra: Partial<SetLog> = {}): SetLog {
  return { id: `l${n++}`, sessionId, exerciseId, setNumber, weightKg, reps, loggedAt, ...extra }
}

const bank = 'bankdruecken-langhantel'
const te = { sets: 2, repMin: 6, repMax: 10 }

describe('lastPerformance', () => {
  const logs = [
    log('s1', bank, 1, 75, 8, '2026-12-01T07:10:00Z'),
    log('s1', bank, 2, 75, 7, '2026-12-01T07:14:00Z'),
    log('s2', bank, 2, 80, 6, '2026-12-08T07:14:00Z'),
    log('s2', bank, 1, 80, 7, '2026-12-08T07:10:00Z'),
    log('s3', bank, 1, 85, 5, '2026-12-09T07:10:00Z'),
    log('s2', 'beinpresse', 1, 150, 10, '2026-12-08T07:30:00Z'),
  ]

  it('nimmt die jüngste Einheit, sortiert nach Satznummer', () => {
    expect(lastPerformance(logs, bank).map((l) => l.weightKg)).toEqual([85])
  })

  it('lässt die laufende Einheit aus', () => {
    expect(lastPerformance(logs, bank, 's3').map((l) => [l.setNumber, l.weightKg, l.reps])).toEqual([
      [1, 80, 7],
      [2, 80, 6],
    ])
  })

  it('Historie neueste zuerst, Bestleistung nach Gewicht, dann Wiederholungen', () => {
    const h = exerciseHistory(logs, bank)
    expect(h.map((e) => e.sessionId)).toEqual(['s3', 's2', 's1'])
    expect(h[1].sets.map((l) => l.setNumber)).toEqual([1, 2])
    expect(bestSet(logs, bank)).toMatchObject({ weightKg: 85, reps: 5 })
    expect(bestSet(logs.filter((l) => l.sessionId === 's1'), bank)).toMatchObject({ weightKg: 75, reps: 8 })
  })

  it('lässt Deload-Sätze aus und liefert leer ohne Historie', () => {
    const deload = [log('s9', bank, 1, 40, 8, '2026-12-20T07:00:00Z', { isDeload: true }), ...logs]
    expect(lastPerformance(deload, bank)[0].sessionId).toBe('s3')
    expect(lastPerformance(logs, 'kniebeuge-langhantel')).toEqual([])
  })
})

describe('prefill', () => {
  const last = [log('s1', bank, 1, 80, 8, 'a'), log('s1', bank, 2, 80, 7, 'b')]

  it('übernimmt die Werte vom letzten Mal je Satz', () => {
    expect(prefill(te, last, [], 1)).toEqual({ weightKg: 80, reps: 8 })
    expect(prefill(te, last, [], 2)).toEqual({ weightKg: 80, reps: 7 })
  })

  it('übernimmt das heute geänderte Gewicht für den nächsten Satz', () => {
    const today = [log('s2', bank, 1, 82.5, 6, 'c')]
    expect(prefill(te, last, today, 2)).toEqual({ weightKg: 82.5, reps: 7 })
  })

  it('ohne Historie: 0 kg und unteres Ende des Bereichs; Zusatzsatz nimmt den letzten bekannten', () => {
    expect(prefill(te, [], [], 1)).toEqual({ weightKg: 0, reps: 6 })
    expect(prefill(te, last, [], 3)).toEqual({ weightKg: 80, reps: 7 })
  })
})

describe('hint', () => {
  const l = (reps: number[], weight = 80) => reps.map((r, i) => log('s1', bank, i + 1, weight, r, `t${i}`))

  it('hebt den schwächsten Satz um eine Wiederholung an', () => {
    expect(hint(te, ex(bank), l([8, 7])).text).toBe('Letztes Mal 80 kg × 8/7 → heute 8/8 anpeilen')
    expect(hint(te, ex(bank), l([8, 8])).text).toBe('Letztes Mal 80 kg × 8/8 → heute 9/8 anpeilen')
  })

  it('schlägt Steigerung vor, wenn beide Sätze das obere Ende erreichen', () => {
    const h = hint(te, ex(bank), l([10, 10]))
    expect(h.kind).toBe('increase')
    expect(h.text).toBe('Letztes Mal 80 kg × 10/10 → heute steigern auf 82,5 kg, Ziel 6+ Wdh')
  })

  it('steigert nicht, wenn nur ein Satz geloggt wurde', () => {
    expect(hint(te, ex(bank), l([10])).text).toBe('Letztes Mal 80 kg × 10 → heute 10/10 anpeilen')
  })

  it('max-Sätze zielen auf mehr Wiederholungen gesamt, ohne Gewicht im Text', () => {
    const h = hint({ sets: 2, repMin: 5, repMax: 10, amrap: true }, ex('chin-ups-untergriff'), l([9, 6], 0))
    expect(h.text).toBe('Letztes Mal 9/6 → heute mehr als 15 Wdh gesamt')
  })

  it('erstes Mal', () => {
    expect(hint(te, ex(bank), []).kind).toBe('first')
  })

  it('Schrittweiten', () => {
    expect(weightStep(ex(bank))).toBe(2.5)
    expect(weightStep(ex('kurzhantel-curls'))).toBe(1)
    expect(weightIncrement(ex(bank))).toBe(2.5)
    expect(weightIncrement(ex('seitheben-kurzhantel'))).toBe(2)
    expect(weightIncrement(ex('klimmzuege-weste'))).toBe(1)
  })
})

describe('similarExercises', () => {
  it('Ersatz für Bankdrücken im Gym: Brust-Übungen, freie Gewichte zuerst, nichts von zu Hause', () => {
    const list = similarExercises(ex(bank), SEED_EXERCISES, 'gym')
    expect(list[0].id).toBe('schraegbankdruecken-langhantel')
    expect(list.every((e) => e.locations.includes('gym') && e.primaryMuscles.includes('brust'))).toBe(true)
    expect(list.map((e) => e.id)).not.toContain(bank)
    expect(list.map((e) => e.id)).not.toContain('liegestuetze-weste')
  })

  it('lässt Übungen aus, die schon im Workout sind', () => {
    const list = similarExercises(ex(bank), SEED_EXERCISES, 'gym', ['schraegbankdruecken-kurzhantel'])
    expect(list.map((e) => e.id)).not.toContain('schraegbankdruecken-kurzhantel')
  })
})

describe('Supersätze und Pause', () => {
  const plan = [
    { exerciseId: 'a', sets: 2, supersetGroup: 'A' },
    { exerciseId: 'b', sets: 2, supersetGroup: 'A' },
    { exerciseId: 'c', sets: 2 },
    { exerciseId: 'd', sets: 2 },
  ]

  it('gruppiert aufeinanderfolgende gleiche Gruppen', () => {
    expect(groupBySuperset(plan).map((b) => b.map((e) => e.exerciseId))).toEqual([['a', 'b'], ['c'], ['d']])
  })

  it('Pause erst nach der ganzen Supersatz-Runde', () => {
    const [ss, single] = groupBySuperset(plan)
    expect(roundComplete(ss, new Map([['a', 1]]), 1)).toBe(false)
    expect(roundComplete(ss, new Map([['a', 1], ['b', 1]]), 1)).toBe(true)
    expect(roundComplete(ss, new Map([['a', 2], ['b', 1]]), 2)).toBe(false)
    expect(roundComplete(single, new Map([['c', 1]]), 1)).toBe(true)
  })

  it('Zusatzsatz einer Übung wartet nicht auf die Partnerübung', () => {
    const [ss] = groupBySuperset(plan)
    expect(roundComplete(ss, new Map([['a', 3], ['b', 2]]), 3)).toBe(true)
  })
})

describe('Einheiten', () => {
  it('Dauer in Minuten', () => {
    expect(sessionMinutes({ startedAt: '2026-12-09T07:00:00Z', endedAt: '2026-12-09T07:38:20Z' })).toBe(38)
    expect(sessionMinutes({ startedAt: '2026-12-09T07:00:00Z' }, new Date('2026-12-09T07:05:00Z'))).toBe(5)
  })

  it('Backup fällig nach 10 Einheiten seit dem letzten Backup', () => {
    const s = (i: number) => ({ startedAt: `2026-12-${String(i).padStart(2, '0')}T07:00:00Z`, status: 'completed' as const })
    const ten = Array.from({ length: 10 }, (_, i) => s(i + 1))
    expect(backupDue(ten)).toBe(true)
    expect(backupDue(ten.slice(1))).toBe(false)
    expect(backupDue(ten, '2026-12-05T00:00:00Z')).toBe(false)
  })
})

describe('Band-Hilfe bei Klimmzügen', () => {
  const kz = 'klimmzuege-obergriff'
  const day = (d: number) => `2026-12-${d}T18:00:00.000Z`

  it('kennt nur vorhandene Übungen', () => {
    const all = new Set([...SEED_EXERCISES.map((e) => e.id), 'cali-dips-barren', 'cali-archer-klimmzuege', 'cali-klimmzuege-hoch', 'cali-muscle-up'])
    for (const id of ASSISTABLE) expect(all.has(id), id).toBe(true)
  })

  it('weniger Hilfe ist eine Steigerung, auch bei weniger Wiederholungen', () => {
    const strong = [log('a', kz, 1, 0, 8, day(1), { assist: 3 }), log('a', kz, 2, 0, 8, day(1), { assist: 3 })]
    const light = [log('b', kz, 1, 0, 5, day(3), { assist: 1 }), log('b', kz, 2, 0, 4, day(3), { assist: 1 })]
    const none = [log('c', kz, 1, 0, 3, day(5))]
    expect(improved(light, strong)).toBe(true)
    expect(improved(none, light)).toBe(true)
    expect(improved(strong, light)).toBe(false)
    // gleiche Hilfe: mehr Wiederholungen zählen
    expect(improved([log('d', kz, 1, 0, 9, day(7), { assist: 3 }), log('d', kz, 2, 0, 8, day(7), { assist: 3 })], strong)).toBe(true)
    expect(bestSet([...strong, ...light, ...none], kz)?.sessionId).toBe('c')
  })

  it('übernimmt das Band vom letzten Mal und nennt es im Hinweis', () => {
    const strong = [log('a', kz, 1, 0, 10, day(1), { assist: 3 }), log('a', kz, 2, 0, 10, day(1), { assist: 3 })]
    expect(assistDefault(strong, [])).toBe(3)
    expect(assistDefault(strong, [log('b', kz, 1, 0, 6, day(3), { assist: 2 })])).toBe(2)
    expect(assistDefault(strong, [log('b', kz, 1, 0, 6, day(3))])).toBeUndefined()
    const h = hint({ sets: 2, repMin: 5, repMax: 10 }, ex(kz), strong)
    expect(h.kind).toBe('increase')
    expect(h.text).toContain('Starkes Band')
    expect(h.text).toContain('mit mittlerem Band')
  })
})
