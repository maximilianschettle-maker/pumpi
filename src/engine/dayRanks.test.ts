import { describe, expect, it } from 'vitest'
import { dayRanks, slotStatus } from './planner.ts'

describe('zwei Trainings an einem Tag', () => {
  const slots = [
    { id: 'abend', start: new Date('2026-12-21T18:00:00') },
    { id: 'frueh', start: new Date('2026-12-21T07:00:00') },
    { id: 'tanz', start: new Date('2026-12-21T20:00:00'), sport: 'tanzen' },
    { id: 'di', start: new Date('2026-12-22T18:00:00') },
  ]
  const ranks = dayRanks(slots)
  const now = new Date('2026-12-21T21:00:00')
  const kraft = (time: string) => ({ startedAt: new Date(`2026-12-21T${time}:00`).toISOString() })
  const status = (id: string, sessions: { startedAt: string; sport?: 'tanzen'; activity?: { minutes: number } }[]) =>
    slotStatus({ ...slots.find((s) => s.id === id)!, rank: ranks.get(id) }, sessions, [], now)

  it('Termine derselben Art am selben Tag bekommen Ränge nach Uhrzeit, andere Arten und Tage zählen getrennt', () => {
    expect(Object.fromEntries(ranks)).toEqual({ frueh: 0, abend: 1, tanz: 0, di: 0 })
  })

  it('ein Training erledigt nur den ersten Termin, das zweite auch den zweiten', () => {
    expect(status('frueh', [kraft('07:10')])).toBe('done')
    expect(status('abend', [kraft('07:10')])).toBe('open')
    expect(status('abend', [kraft('07:10'), kraft('18:05')])).toBe('done')
    // eine Tanz-Einheit erledigt keinen Trainingstermin
    expect(status('abend', [kraft('07:10'), { ...kraft('20:00'), sport: 'tanzen', activity: { minutes: 60 } }])).toBe('open')
    expect(status('tanz', [{ ...kraft('20:00'), sport: 'tanzen', activity: { minutes: 60 } }])).toBe('done')
  })

  it('ohne Rang gilt wie bisher: ein Training am Tag erledigt den Termin', () => {
    expect(slotStatus({ id: 'x', start: slots[0].start }, [kraft('07:10')], [], now)).toBe('done')
  })
})
