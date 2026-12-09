import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { logActivity } from '../db/activity.ts'
import { setProfile } from '../db/profile.ts'
import { PumpiDB } from '../db/schema.ts'
import { ensureSeeded } from '../db/seed.ts'
import { finishSession, startSession } from '../db/sessions.ts'
import { addSlot, ensureWeek, saveWeekAsDefault } from '../db/week.ts'
import { activityLogs, activitySets } from '../engine/activity.ts'
import { countsForBlock } from '../engine/block.ts'
import { slotStatus } from '../engine/planner.ts'
import { blockedMuscles, lastLoads } from '../engine/recovery.ts'
import { addDays, weekStartOf } from '../engine/time.ts'
import { loggedVolume } from '../engine/volume.ts'
import { SEED_SETTINGS, SEED_TARGETS } from '../seed/defaults.ts'
import { SEED_EXERCISES, SEED_EXERCISE_BY_ID } from '../seed/exercises.ts'
import { POLE, TANZEN } from './activities.ts'
import { exerciseActive } from './profile.ts'

const NOW = new Date(2026, 11, 16, 21)
const exercises = new Map([...SEED_EXERCISES, ...POLE.exercises, ...TANZEN.exercises].map((e) => [e.id, e]))

describe('Einheiten', () => {
  it('Satz-Äquivalente aus Dauer und Anstrengung', () => {
    expect(activitySets(4, 60, 3)).toBe(4)
    expect(activitySets(4, 90, 5)).toBe(10)
    expect(activitySets(4, 30, 1)).toBe(1)
    expect(activitySets(2, 15, 1)).toBe(1) // nie null
  })

  it('Pole belastet Lat, Griff und Core: zählt als Volumen und blockiert schweres Ziehen am nächsten Morgen', () => {
    const start = new Date(2026, 11, 16, 19)
    const logs = activityLogs('s', POLE.activity!.exerciseId, start, 60, 3, POLE.activity!.setsPerHour)
    expect(logs).toHaveLength(4)
    expect(logs.every((l) => l.estimated)).toBe(true)
    const volume = loggedVolume(logs, exercises, SEED_TARGETS, addDays(NOW, -6), NOW)
    expect(volume.groups.ruecken).toBe(4)
    expect(volume.groups.core).toBe(4)
    expect(volume.groups.bizeps).toBe(2)
    expect(volume.groups.brust).toBe(0)

    const morning = new Date(2026, 11, 17, 7)
    const loads = lastLoads(logs, exercises, morning)
    const blocked = (id: string) => blockedMuscles(exercises.get(id)!, loads, SEED_SETTINGS, morning).map((b) => b.muscle)
    expect(blocked('latzug-breit')).toEqual(['ruecken_lat'])
    expect(blocked('bankdruecken-langhantel')).toEqual([])
    // am Abend darauf ist der Lat wieder frei
    const evening = new Date(2026, 11, 17, 19)
    expect(blockedMuscles(exercises.get('latzug-breit')!, lastLoads(logs, exercises, evening), SEED_SETTINGS, evening)).toEqual([])
  })

  it('die Belastungs-Übung ist nie auswählbar', () => {
    expect(exerciseActive(POLE.exercises[0], [{ sport: 'pole' }])).toBe(false)
  })

  it('eintragen: zählt nicht für den Block und sperrt keinen Trainingstermin', async () => {
    const db = new PumpiDB('activity-1')
    await ensureSeeded(db)
    await setProfile(db, [{ sport: 'kraft' }, { sport: 'pole' }])
    const start = new Date(2026, 11, 16, 19)
    const s = (await logActivity(db, 'pole', { start, minutes: 90, effort: 4 }))!
    expect(s).toMatchObject({ sport: 'pole', status: 'completed', activity: { minutes: 90, effort: 4 }, templateName: 'Pole Dance' })
    expect(await db.setLogs.where('sessionId').equals(s.id).count()).toBe(8)
    expect(countsForBlock(s)).toBe(false)

    const training = { id: 'a', start: new Date(2026, 11, 16, 7) }
    const course = { id: 'b', start, sport: 'pole' }
    expect(slotStatus(training, [s], [], NOW)).toBe('open')
    expect(slotStatus(course, [s], [], NOW)).toBe('done')
    // und umgekehrt: ein Krafttraining erledigt keinen Kurs
    const strength = await startSession(db, (await db.templates.get('std-1'))!, SEED_EXERCISE_BY_ID, new Date(2026, 11, 15, 7))
    await finishSession(db, strength.id, new Date(2026, 11, 15, 7, 40))
    expect(slotStatus({ id: 'c', start: new Date(2026, 11, 15, 19), sport: 'pole' }, [(await db.sessions.get(strength.id))!], [], NOW)).toBe('missed')
    // die gelernte Trainingsdauer bleibt unberührt
    expect((await db.settings.get('main'))!.durationFactor).toBe(1)
  })

  it('ein fester Kurs wandert in die Standardwoche und in jede neue Woche', async () => {
    const db = new PumpiDB('activity-2')
    await ensureSeeded(db)
    const week = weekStartOf(NOW)
    await ensureWeek(db, week)
    await addSlot(db, week, { start: new Date(2026, 11, 15, 19, 30), location: 'home', maxMinutes: 60, sport: 'pole' })
    await saveWeekAsDefault(db, week)
    await ensureWeek(db, addDays(week, 7))
    const next = (await db.slots.toArray()).filter((x) => x.sport === 'pole' && new Date(x.start) > addDays(week, 7))
    expect(next).toHaveLength(1)
    expect(next[0]).toMatchObject({ maxMinutes: 60 })
    expect(new Date(next[0].start).getDay()).toBe(2)
  })
})
