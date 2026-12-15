import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { syncVestGear } from './profile.ts'
import { PumpiDB } from './schema.ts'
import { ensureSeeded } from './seed.ts'
import type { SetLog } from '../types.ts'

const log = (weightKg: number): SetLog => ({ id: 'l1', sessionId: 's1', exerciseId: 'liegestuetze-weste', setNumber: 1, weightKg, reps: 8, loggedAt: '2026-12-01T07:00:00Z' }) as SetLog

describe('Gewichtsweste nachtragen', () => {
  it('kreuzt die Weste an, wenn schon mit Zusatzgewicht trainiert wurde, und prüft nur einmal', async () => {
    const db = new PumpiDB('vest-1')
    await ensureSeeded(db)
    await db.settings.update('main', { homeGear: ['stange'] })
    await db.setLogs.put(log(10))
    await syncVestGear(db)
    expect((await db.settings.get('main'))?.homeGear).toEqual(['stange', 'weste'])
    await db.settings.update('main', { homeGear: ['stange'] })
    await syncVestGear(db)
    expect((await db.settings.get('main'))?.homeGear).toEqual(['stange'])
  })

  it('lässt alles, wie es ist, ohne Zusatzgewicht oder ohne Equipment-Angabe', async () => {
    const a = new PumpiDB('vest-2')
    await ensureSeeded(a)
    await a.settings.update('main', { homeGear: [] })
    await a.setLogs.put(log(0))
    await syncVestGear(a)
    expect((await a.settings.get('main'))?.homeGear).toEqual([])
    const b = new PumpiDB('vest-3')
    await ensureSeeded(b)
    await b.setLogs.put(log(10))
    await syncVestGear(b)
    expect((await b.settings.get('main'))?.homeGear).toBeUndefined()
  })
})
