import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { PumpiDB } from '../db/schema.ts'
import { ensureSeeded } from '../db/seed.ts'
import { logStretch } from '../db/stretch.ts'
import { countsForBlock } from '../engine/block.ts'
import { slotStatus } from '../engine/planner.ts'
import { SWITCH_SECONDS, expandRoutine, matchingRoutine, minutesText, routineSeconds, scaleSteps, stretchSummary } from '../engine/stretch.ts'
import { MUSCLE_IDS } from '../types.ts'
import { AFTER_WORKOUT_SECONDS, STRETCH_POSITIONS, STRETCH_POSITION_BY_ID, STRETCH_ROUTINES } from './stretching.ts'

describe('Stretching', () => {
  it('jede Routine verweist nur auf bekannte Positionen, IDs sind eindeutig', () => {
    expect(new Set(STRETCH_POSITIONS.map((p) => p.id)).size).toBe(STRETCH_POSITIONS.length)
    for (const r of STRETCH_ROUTINES) for (const id of r.positions) expect(STRETCH_POSITION_BY_ID.has(id), `${r.id}: ${id}`).toBe(true)
  })

  it('für jeden Muskel gibt es mindestens eine Position', () => {
    for (const m of MUSCLE_IDS) expect(STRETCH_POSITIONS.some((p) => p.muscles.includes(m)), m).toBe(true)
  })

  it('beidseitige Positionen werden zu zwei Schritten, die Dauer zählt das Umsetzen mit', () => {
    const steps = expandRoutine(['hueftbeuger', 'schmetterling', 'gibt-es-nicht'], STRETCH_POSITION_BY_ID)
    expect(steps.map((s) => [s.positionId, s.side, s.seconds])).toEqual([
      ['hueftbeuger', 'links', 45],
      ['hueftbeuger', 'rechts', 45],
      ['schmetterling', undefined, 60],
    ])
    expect(routineSeconds(steps)).toBe(45 + 45 + 60 + 3 * SWITCH_SECONDS)
  })

  it('die Routinen dauern zwischen 4 und 12 Minuten', () => {
    for (const r of STRETCH_ROUTINES) {
      const minutes = routineSeconds(expandRoutine(r.positions, STRETCH_POSITION_BY_ID)) / 60
      expect(minutes, r.id).toBeGreaterThanOrEqual(4)
      expect(minutes, r.id).toBeLessThanOrEqual(12)
    }
  })

  it('passend zum Workout: die wichtigsten Muskeln zuerst, innerhalb der Zeit, nichts doppelt', () => {
    const ids = matchingRoutine(['brust', 'ruecken_lat', 'schulter_vorne', 'trizeps', 'bizeps'], STRETCH_POSITIONS, AFTER_WORKOUT_SECONDS)
    expect(ids[0]).toBe('brust-tuerrahmen') // dehnt Brust und vordere Schulter zugleich
    expect(new Set(ids).size).toBe(ids.length)
    expect(ids).toContain('trizeps-ueberkopf')
    expect(routineSeconds(expandRoutine(ids, STRETCH_POSITION_BY_ID))).toBeLessThanOrEqual(AFTER_WORKOUT_SECONDS)
    // Beintag: andere Positionen
    const legs = matchingRoutine(['quads', 'hamstrings', 'glutes', 'waden'], STRETCH_POSITIONS, AFTER_WORKOUT_SECONDS)
    expect(legs.every((id) => ['huefte', 'beine', 'ruecken'].includes(STRETCH_POSITION_BY_ID.get(id)!.region))).toBe(true)
    expect(legs.length).toBeGreaterThanOrEqual(2)
    expect(matchingRoutine([], STRETCH_POSITIONS, AFTER_WORKOUT_SECONDS)).toEqual([])
    // zu wenig Zeit: lieber nichts als halb
    expect(matchingRoutine(['brust'], STRETCH_POSITIONS, 30)).toEqual([])
  })

  it('gehaltene Zeit je Region im Zeitraum', () => {
    const s = (startedAt: string, stretch: { positionId: string; seconds: number }[]) => ({ startedAt, stretch, status: 'completed' as const })
    const sessions = [
      s('2026-12-08T18:00:00.000Z', [
        { positionId: 'hueftbeuger', seconds: 90 },
        { positionId: 'kindhaltung', seconds: 60 },
      ]),
      s('2026-12-09T18:00:00.000Z', [{ positionId: 'taube', seconds: 80 }]),
      s('2026-11-20T18:00:00.000Z', [{ positionId: 'taube', seconds: 600 }]), // außerhalb
      { startedAt: '2026-12-09T07:00:00.000Z', status: 'completed' as const }, // Krafttraining
    ]
    const sum = stretchSummary(sessions, STRETCH_POSITION_BY_ID, new Date('2026-12-03T20:00:00Z'), new Date('2026-12-10T20:00:00Z'))
    expect(sum.seconds).toBe(230)
    expect(sum.sessions).toBe(2)
    expect(sum.byRegion).toMatchObject({ huefte: 170, ruecken: 60, beine: 0 })
    expect(minutesText(0)).toBe('0')
    expect(minutesText(40)).toBe('unter 1')
    expect(minutesText(170)).toBe('3')
  })

  it('eine Dehn-Runde zählt weder für den Block noch als Training am Termin, und legt keine Sätze an', async () => {
    const db = new PumpiDB('stretch-1')
    await ensureSeeded(db)
    const start = new Date(2026, 11, 16, 7, 45)
    const session = (await logStretch(db, {
      name: 'Stretching: Ganzkörper kurz',
      start,
      end: new Date(2026, 11, 16, 7, 53),
      held: [
        { positionId: 'hueftbeuger', seconds: 90 },
        { positionId: 'schmetterling', seconds: 60 },
        { positionId: 'kindhaltung', seconds: 0 },
      ],
    }))!
    expect(session).toMatchObject({ sport: 'stretching', status: 'completed', activity: { minutes: 3 } })
    expect(session.stretch).toHaveLength(2) // die übersprungene Position fällt weg
    expect(await db.setLogs.count()).toBe(0)
    expect(countsForBlock(session)).toBe(false)
    expect(slotStatus({ id: 'a', start: new Date(2026, 11, 16, 7) }, [session], [], new Date(2026, 11, 16, 21))).toBe('open')
    // nichts gehalten: nichts gespeichert
    expect(await logStretch(db, { name: 'x', start, end: start, held: [{ positionId: 'taube', seconds: 0 }] })).toBeUndefined()
    expect(await db.sessions.count()).toBe(1)
  })
})

describe('scaleSteps', () => {
  const steps = expandRoutine(['hueftbeuger', 'schmetterling'], STRETCH_POSITION_BY_ID)
  it('trifft die gewünschte Dauer und hält beide Seiten gleich lang', () => {
    const scaled = scaleSteps(steps, 10 * 60)
    expect(Math.abs(routineSeconds(scaled) - 600)).toBeLessThanOrEqual(15)
    expect(scaled[0].seconds).toBe(scaled[1].seconds)
    expect(scaled.every((s) => s.seconds % 5 === 0)).toBe(true)
  })
  it('geht nicht unter 10 Sekunden je Position', () => {
    expect(scaleSteps(steps, 20).every((s) => s.seconds === 10)).toBe(true)
  })
})
