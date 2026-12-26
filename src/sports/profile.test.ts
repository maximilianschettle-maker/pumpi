import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { setProfile } from '../db/profile.ts'
import { PumpiDB } from '../db/schema.ts'
import { ensureSeeded } from '../db/seed.ts'
import { estimateMinutes } from '../engine/duration.ts'
import { planSlots, type PlanSlot } from '../engine/planner.ts'
import { SEED_SETTINGS } from '../seed/defaults.ts'
import { EXAMPLE_TARGETS } from '../seed/example.ts'
import { SEED_EXERCISES, SEED_EXERCISE_BY_ID } from '../seed/exercises.ts'
import { SEED_TEMPLATES } from '../seed/templates.seed.ts'
import type { Location, ProfileEntry, WorkoutTemplate } from '../types.ts'
import { CALISTHENICS } from './calisthenics.ts'
import { MODULES } from './index.ts'
import { activeTemplates, exerciseActive, profileOf } from './profile.ts'

const ALL_EXERCISES = new Map([...SEED_EXERCISES, ...MODULES.flatMap((m) => m.exercises)].map((e) => [e.id, e]))
const ALL_TEMPLATES = [...SEED_TEMPLATES, ...CALISTHENICS.templates]
const KRAFT: ProfileEntry[] = [{ sport: 'kraft' }]
const BOTH_EXTRA: ProfileEntry[] = [{ sport: 'kraft' }, { sport: 'calisthenics', mode: 'extra' }]
const BOTH_REPLACE: ProfileEntry[] = [{ sport: 'kraft' }, { sport: 'calisthenics', mode: 'replaceHome' }]
const CALI: ProfileEntry[] = [{ sport: 'calisthenics' }]

describe('Module', () => {
  it('jedes Modul ist in sich stimmig: Vorlagen verweisen auf bekannte Übungen und passen in 20 Minuten', () => {
    for (const m of MODULES) {
      for (const t of m.templates) {
        expect(t.sport).toBe(m.id)
        for (const te of t.exercises) expect(ALL_EXERCISES.has(te.exerciseId), `${t.id}: ${te.exerciseId}`).toBe(true)
        // Flexibility-Workouts sind bewusst länger; ihre Dauer prüft flex.test.ts
        if (m.id !== 'stretching') expect(estimateMinutes(t, ALL_EXERCISES), t.id).toBeLessThanOrEqual(20)
      }
      for (const e of m.exercises) expect(e.sports).toEqual([m.id])
    }
  })

  it('ohne Profil gilt nur Kraftsport und nichts ändert sich', () => {
    expect(profileOf(undefined)).toEqual(KRAFT)
    expect(activeTemplates(ALL_TEMPLATES, KRAFT)).toEqual(SEED_TEMPLATES)
    expect(exerciseActive(CALISTHENICS.exercises[0], KRAFT)).toBe(false)
    expect(exerciseActive(SEED_EXERCISE_BY_ID.get('bankdruecken-langhantel')!, KRAFT)).toBe(true)
  })

  it('nur Calisthenics: keine Gym-Geräte, Körpergewichts-Übungen bleiben, eigene Übungen und Vorlagen immer', () => {
    expect(exerciseActive(SEED_EXERCISE_BY_ID.get('bankdruecken-langhantel')!, CALI)).toBe(false)
    expect(exerciseActive(SEED_EXERCISE_BY_ID.get('klimmzuege-obergriff')!, CALI)).toBe(true)
    expect(exerciseActive({ source: 'user', equipment: 'barbell' }, CALI)).toBe(true)
    const own = { ...SEED_TEMPLATES[0], id: 'user-1', source: 'user', isStandard: false } as WorkoutTemplate
    const list = activeTemplates([...ALL_TEMPLATES, own], CALI)
    expect(list.filter((t) => t.id !== 'user-1').every((t) => t.sport === 'calisthenics')).toBe(true)
    expect(list.some((t) => t.id === 'user-1')).toBe(true)
    expect(list.filter((t) => t.isStandard).map((t) => t.id)).toEqual(['cali-pull', 'cali-push'])
  })

  it('zur Auswahl: Standardplan bleibt, Calisthenics hat keinen festen Platz', () => {
    const list = activeTemplates(ALL_TEMPLATES, BOTH_EXTRA)
    expect(list.filter((t) => t.isStandard).map((t) => t.id)).toEqual(['std-1', 'std-2', 'std-3', 'std-4', 'std-5'])
    expect(list.find((t) => t.id === 'cali-pull')).toMatchObject({ isStandard: false, preferredSlot: undefined })
  })

  it('statt der Home-Workouts: die Standardwoche bekommt Calisthenics am Di und Do', () => {
    const templates = activeTemplates(ALL_TEMPLATES, BOTH_REPLACE)
    expect(templates.filter((t) => t.isStandard).map((t) => t.id).sort()).toEqual(['cali-pull', 'cali-push', 'std-1', 'std-3', 'std-5'])
    const at = (day: number, hour: number) => new Date(2026, 11, day, hour)
    const slot = (day: number, hour: number, location: Location, maxMinutes: number): PlanSlot => ({ id: `${day}`, start: at(day, hour), location, maxMinutes, open: true })
    const plan = planSlots({
      now: at(13, 12), // Sonntag davor
      slots: [slot(14, 7, 'gym', 40), slot(15, 19, 'home', 20), slot(16, 7, 'gym', 40), slot(17, 19, 'home', 20), slot(18, 7, 'gym', 40)],
      exercises: ALL_EXERCISES,
      templates,
      targets: EXAMPLE_TARGETS,
      settings: { ...SEED_SETTINGS, profile: BOTH_REPLACE },
      logs: [],
      sessions: [],
    })
    expect(plan.assignments.map((a) => a.option?.template.id)).toEqual(['std-1', 'cali-pull', 'std-3', 'cali-push', 'std-5'])
  })

  it('Aktivieren bringt Übungen und Vorlagen in die Datenbank, ohne Geändertes zu überschreiben', async () => {
    const db = new PumpiDB('profile-1')
    await ensureSeeded(db)
    expect(await db.exercises.get('cali-pistol-squats')).toBeUndefined()
    await setProfile(db, BOTH_EXTRA)
    expect(await db.exercises.get('cali-pistol-squats')).toBeDefined()
    expect(await db.templates.get('cali-skills')).toBeDefined()
    await db.templates.update('cali-skills', { name: 'Meine Skills' })
    await setProfile(db, KRAFT)
    await setProfile(db, BOTH_REPLACE)
    expect((await db.templates.get('cali-skills'))!.name).toBe('Meine Skills')
    expect((await db.settings.get('main'))!.profile).toEqual(BOTH_REPLACE)
  })
})
