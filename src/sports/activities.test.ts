import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { setProfile } from '../db/profile.ts'
import { PumpiDB } from '../db/schema.ts'
import { ensureSeeded } from '../db/seed.ts'
import { finishSession, startSession } from '../db/sessions.ts'
import { addSlot, ensureWeek, saveWeekAsDefault } from '../db/week.ts'
import { logActivity, removeLegacyActivityLogs, saveSportProfile, setSoreness } from '../db/activity.ts'
import { saveBodyWeight } from '../db/bodyWeight.ts'
import { activityCount } from '../engine/activity.ts'
import { countsForBlock } from '../engine/block.ts'
import { planSlots, slotStatus } from '../engine/planner.ts'
import { SEED_TEMPLATES } from '../seed/templates.seed.ts'
import { blockedMuscles } from '../engine/recovery.ts'
import { activeSoreness, activityBlocks, activityLoad, calories, intensityOf, mainMuscles, sportBlocks, sportProfile, sportTotals } from '../engine/sportLoad.ts'
import { suggest } from '../engine/suggest.ts'
import { addDays, weekStartOf } from '../engine/time.ts'
import { loggedVolume } from '../engine/volume.ts'
import { SEED_SETTINGS } from '../seed/defaults.ts'
import { EXAMPLE_TARGETS } from '../seed/example.ts'
import { SEED_EXERCISES, SEED_EXERCISE_BY_ID } from '../seed/exercises.ts'
import { POLE_PROFILE } from './activities.ts'

const NOW = new Date(2026, 11, 16, 21)
const exercises = new Map(SEED_EXERCISES.map((e) => [e.id, e]))
const none = new Map()

describe('Sportprofil: Kalorien und Belastung', () => {
  it('Kalorien nach MET, Körpergewicht und Dauer', () => {
    // 4,6 × 3,5 × 60 ÷ 200 × 60 = 289,8; aktiv mit 3,6 MET = 226,8
    expect(calories(4.6, 60, 60)).toEqual({ total: 290, active: 227 })
    expect(calories(8, 70, 90)).toEqual({ total: 882, active: 772 })
    const load = activityLoad({ minutes: 60, intensity: 'mittel', weightKg: 60 }, POLE_PROFILE)
    expect(load.kcal).toEqual({ total: 290, active: 227 })
    // ohne Gewicht keine Kalorien, mit Ersatzgewicht schon
    expect(activityLoad({ minutes: 60, intensity: 'mittel' }, POLE_PROFILE).kcal).toBeUndefined()
    expect(activityLoad({ minutes: 60, intensity: 'mittel' }, POLE_PROFILE, 60).kcal?.active).toBe(227)
  })

  it('Belastungsindex: Faktor × Dauer × Intensität, besonders beanspruchte Muskeln zählen voll', () => {
    const hour = activityLoad({ minutes: 60, intensity: 'mittel' }, POLE_PROFILE)
    expect(hour.muscles.unterarme).toBeCloseTo(1)
    expect(hour.muscles.ruecken_lat).toBeCloseTo(0.85)
    expect(hour.muscles.hueftbeuger).toBeCloseTo(0.6)
    expect(hour.dimensions.griffkraft).toBeCloseTo(1)
    const long = activityLoad({ minutes: 90, intensity: 'intensiv' }, POLE_PROFILE)
    expect(long.muscles.unterarme).toBeCloseTo(1.5 * (6.5 / 4.6))
    // gefühlte Anstrengung 5 legt 20 % drauf
    expect(activityLoad({ minutes: 60, intensity: 'mittel', effort: 5 }, POLE_PROFILE).muscles.unterarme).toBeCloseTo(1.2)
    expect(activityLoad({ minutes: 60, intensity: 'mittel', strained: ['waden'] }, POLE_PROFILE).muscles.waden).toBeCloseTo(1)
  })

  it('alte Einträge kennen nur die Anstrengung: daraus wird die Intensität', () => {
    expect(intensityOf({ effort: 4 }, POLE_PROFILE)).toBe('intensiv')
    expect(intensityOf({ effort: 3 }, POLE_PROFILE)).toBe('mittel')
    expect(intensityOf({}, POLE_PROFILE)).toBe('mittel')
    // die Anstrengung zählt dann nicht doppelt
    expect(activityLoad({ minutes: 60, effort: 4 }, POLE_PROFILE).muscles.unterarme).toBeCloseTo(6.5 / 4.6)
  })

  it('Erholung 24 bis 48 Stunden, nur für stark beanspruchte Muskeln', () => {
    const start = new Date(2026, 11, 16, 19)
    const blocks = activityBlocks(start, { minutes: 60, intensity: 'mittel' }, POLE_PROFILE, 'Pole Dance')
    const until = (m: string) => blocks.find((b) => b.muscle === m)?.until
    expect(until('unterarme')).toEqual(new Date(2026, 11, 18, 20)) // Ende 20 Uhr + 48 Std.
    expect(until('trizeps')).toEqual(new Date(2026, 11, 17, 20)) // Faktor 0,5: 24 Std.
    expect(until('brust')).toBeUndefined()
    expect(until('quads')).toBeUndefined()

    const morning = new Date(2026, 11, 17, 7)
    const blocked = (id: string, at: Date) => blockedMuscles(exercises.get(id)!, none, SEED_SETTINGS, at, blocks).map((b) => b.muscle)
    expect(blocked('latzug-breit', morning)).toEqual(['ruecken_lat'])
    expect(blocked('bankdruecken-langhantel', morning)).toEqual([])
    // vor dem Kurs sperrt er nichts, zwei Tage später ist alles frei
    expect(blocked('latzug-breit', new Date(2026, 11, 16, 7))).toEqual([])
    expect(blocked('latzug-breit', new Date(2026, 11, 18, 21))).toEqual([])
  })

  it('die Belastung zählt nicht in die Satz-Ziele, aber in die Wochen-Summe', () => {
    const s = { sport: 'pole' as const, status: 'completed' as const, activity: { minutes: 60, intensity: 'mittel' as const, weightKg: 60 }, startedAt: new Date(2026, 11, 15, 19).toISOString() }
    const totals = sportTotals([s, { ...s, startedAt: new Date(2026, 11, 12, 19).toISOString() }, { ...s, startedAt: new Date(2026, 11, 1, 19).toISOString() }], undefined, addDays(NOW, -7), NOW)
    expect(totals).toMatchObject({ count: 2, minutes: 120, kcalActive: 454, withoutWeight: 0 })
    expect(totals.muscles.unterarme).toBeCloseTo(2)
    expect(loggedVolume([], exercises, EXAMPLE_TARGETS, addDays(NOW, -7), NOW).groups.ruecken).toBe(0)
  })

  it('eigene Werte überschreiben den Standard, ohne die Rechnung zu ändern', () => {
    const settings = { sportProfiles: { pole: { met: { mittel: 5 }, muscles: { waden: 0.6 } } } }
    const own = sportProfile('pole', settings)!
    expect(own.met).toMatchObject({ leicht: 3.5, mittel: 5 })
    expect(own.muscles).toMatchObject({ unterarme: 1, waden: 0.6 })
    expect(sportProfile('kraft')).toBeUndefined()
    expect(mainMuscles(POLE_PROFILE)).toEqual(expect.arrayContaining(['unterarme', 'ruecken_lat', 'core', 'bizeps']))
    expect(mainMuscles(POLE_PROFILE)).not.toContain('brust')
  })

  it('Muskelkater sperrt die gemeldeten Muskeln für 24 Stunden', () => {
    const settings = { soreness: { muscles: ['brust' as const], at: new Date(2026, 11, 16, 8).toISOString() } }
    const blocks = sportBlocks([], settings)
    const at = (d: Date) => blockedMuscles(exercises.get('bankdruecken-langhantel')!, none, SEED_SETTINGS, d, blocks).map((b) => b.muscle)
    expect(at(new Date(2026, 11, 16, 18))).toEqual(['brust'])
    expect(at(new Date(2026, 11, 17, 9))).toEqual([])
    expect(activeSoreness(settings, new Date(2026, 11, 16, 18))).toEqual(['brust'])
    expect(activeSoreness(settings, new Date(2026, 11, 17, 9))).toEqual([])
  })

  it('die Empfehlung meidet nach Pole die beanspruchten Muskeln', () => {
    const pole = { sport: 'pole' as const, status: 'completed' as const, activity: { minutes: 60, intensity: 'mittel' as const }, startedAt: new Date(2026, 11, 16, 19).toISOString() }
    const base = { now: new Date(2026, 11, 17, 7), location: 'home' as const, maxMinutes: 30, exercises, templates: SEED_TEMPLATES, targets: EXAMPLE_TARGETS, settings: SEED_SETTINGS, logs: [], sessions: [], skips: [] }
    const pull = (blocks?: ReturnType<typeof sportBlocks>) => suggest({ ...base, blocks }).options.concat().find((o) => o.blocked.length > 0)
    expect(pull()).toBeUndefined()
    const withPole = suggest({ ...base, blocks: sportBlocks([pole], undefined) })
    // die erste Empfehlung belastet keinen noch nicht erholten Muskel, oder sagt es in der Begründung
    const first = withPole.options[0]
    expect(first.blocked.length === 0 || first.reason.includes('erholt')).toBe(true)
    const free = suggest(base).options[0]
    expect(withPole.options.some((o) => o.blocked.length > 0) || first.template.id !== free.template.id || first.blocked.length === 0).toBe(true)
  })
})

describe('Einheiten', () => {
  it('eintragen: zählt nicht für den Block und sperrt keinen Trainingstermin', async () => {
    const db = new PumpiDB('activity-1')
    await ensureSeeded(db)
    await setProfile(db, [{ sport: 'kraft' }, { sport: 'pole' }])
    const start = new Date(2026, 11, 16, 19)
    await saveBodyWeight(db, 61.5, new Date(2026, 11, 14, 8))
    const s = (await logActivity(db, 'pole', { start, minutes: 90, intensity: 'intensiv', effort: 4, strained: ['waden'] }))!
    expect(s).toMatchObject({ sport: 'pole', status: 'completed', activity: { minutes: 90, intensity: 'intensiv', effort: 4, strained: ['waden'], weightKg: 61.5 }, templateName: 'Pole Dance' })
    // ohne Angabe: Standardintensität; es entstehen keine Sätze mehr
    expect((await logActivity(db, 'pole', { start: addDays(start, -3), minutes: 60 }))!.activity).toEqual({ minutes: 60, intensity: 'mittel', weightKg: 61.5 })
    expect(await db.setLogs.count()).toBe(0)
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

  it('alte Satz-Äquivalente werden beim Start entfernt, die Einheit bleibt', async () => {
    const db = new PumpiDB('activity-3')
    await ensureSeeded(db)
    await db.exercises.add({ ...SEED_EXERCISES[0], id: 'aktiv-pole', hidden: true })
    const log = { sessionId: 'alt', setNumber: 1, weightKg: 0, reps: 0, loggedAt: NOW.toISOString(), estimated: true }
    await db.setLogs.bulkAdd([{ ...log, id: 'a', exerciseId: 'aktiv-pole' }, { ...log, id: 'b', exerciseId: 'aktiv-pole' }, { ...log, id: 'c', exerciseId: SEED_EXERCISES[0].id }])
    expect(await removeLegacyActivityLogs(db)).toBe(2)
    expect(await db.setLogs.count()).toBe(1)
    expect(await db.exercises.get('aktiv-pole')).toBeUndefined()
    expect(await removeLegacyActivityLogs(db)).toBe(0)
  })

  it('eigene Sportprofil-Werte und Muskelkater speichern und zurücksetzen', async () => {
    const db = new PumpiDB('activity-4')
    await ensureSeeded(db)
    await saveSportProfile(db, 'pole', { met: { mittel: 5 } })
    expect(sportProfile('pole', await db.settings.get('main'))!.met.mittel).toBe(5)
    await saveSportProfile(db, 'pole', undefined)
    expect(sportProfile('pole', await db.settings.get('main'))!.met.mittel).toBe(4.6)
    await setSoreness(db, ['brust'], NOW)
    expect((await db.settings.get('main'))!.soreness).toEqual({ muscles: ['brust'], at: NOW.toISOString() })
    await setSoreness(db, [])
    expect((await db.settings.get('main'))!.soreness).toBeUndefined()
  })

  it('Einheiten der letzten 7 Tage zählen fürs Wochenziel, je Sportart getrennt', () => {
    const s = (sport: 'pole' | 'tanzen', day: number, status: 'completed' | 'aborted' = 'completed') => ({ sport, status, activity: { minutes: 60, effort: 3 }, startedAt: new Date(2026, 11, day, 19).toISOString() })
    const sessions = [s('pole', 8), s('pole', 10), s('pole', 15), s('tanzen', 12), s('pole', 14, 'aborted'), { status: 'completed' as const, startedAt: new Date(2026, 11, 15, 7).toISOString() }]
    expect(activityCount(sessions, 'pole', addDays(NOW, -7), NOW)).toBe(2)
    expect(activityCount(sessions, 'tanzen', addDays(NOW, -7), NOW)).toBe(1)
  })

  it('Warnung, wenn ein Zieh-Training am selben Tag vor dem Pole-Kurs liegt', () => {
    const base = { now: new Date(2026, 11, 13, 12), exercises, templates: SEED_TEMPLATES, targets: EXAMPLE_TARGETS, settings: SEED_SETTINGS, logs: [], sessions: [] }
    const course = { start: new Date(2026, 11, 15, 19), name: 'Pole Dance', muscles: mainMuscles(POLE_PROFILE) }
    const slot = (hour: number, pinnedTemplateId: string) => ({ id: 'a', start: new Date(2026, 11, 15, hour), location: 'home' as const, maxMinutes: 30, open: true, pinnedTemplateId })
    const warn = (hour: number, id: string, courses = [course]) => planSlots({ ...base, slots: [slot(hour, id)], courses }).weeks[0].warnings.filter((w) => w.includes('Pole Dance'))
    expect(warn(7, 'std-2')).toHaveLength(1)
    expect(warn(7, 'std-2')[0]).toContain('Lat')
    // Drücken stört nicht, ein Training nach dem Kurs meldet die Erholungsprüfung, anderer Tag ist egal
    // Drücken trifft die Schultern, die an der Stange stark arbeiten; Beine stören nicht
    expect(warn(7, 'std-4')[0]).toContain('Schulter')
    expect(warn(7, 'beine-home')).toEqual([])
    expect(warn(21, 'std-2')).toEqual([])
    expect(warn(7, 'std-2', [{ ...course, start: new Date(2026, 11, 16, 19) }])).toEqual([])
    expect(warn(7, 'std-2', [])).toEqual([])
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
