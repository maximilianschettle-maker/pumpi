import { describe, expect, it } from 'vitest'
import { SEED_SETTINGS } from '../seed/defaults.ts'
import { EXAMPLE_TARGETS } from '../seed/example.ts'
import { SEED_EXERCISES } from '../seed/exercises.ts'
import { SEED_TEMPLATES } from '../seed/templates.seed.ts'
import { MODULES } from '../sports/index.ts'
import type { AvailabilitySlot } from '../types.ts'
import { proposeStandardWeek } from './standardPlan.ts'
import { templateVolume } from './volume.ts'

const exercises = new Map([...SEED_EXERCISES, ...MODULES.flatMap((m) => m.exercises)].map((e) => [e.id, e]))
const base = { exercises, templates: SEED_TEMPLATES, targets: EXAMPLE_TARGETS, settings: SEED_SETTINGS }

describe('Vorschlag für den Standardplan', () => {
  it('belegt jeden Trainingstermin mit einem passenden Workout und lässt Sportarten aus', () => {
    const entries: AvailabilitySlot[] = [
      { weekday: 1, time: '07:00', location: 'gym', maxMinutes: 45 },
      { weekday: 2, time: '19:00', location: 'home', maxMinutes: 60, sport: 'pole' },
      { weekday: 3, time: '07:00', location: 'gym', maxMinutes: 45 },
      { weekday: 4, time: '19:00', location: 'home', maxMinutes: 25 },
      { weekday: 6, time: '10:00', location: 'gym', maxMinutes: 45 },
    ]
    const out = proposeStandardWeek({ ...base, entries })
    expect(out[1]).toBeUndefined()
    const chosen = out.flatMap((p, i) => (p?.templateId ? [{ t: SEED_TEMPLATES.find((t) => t.id === p.templateId)!, e: entries[i] }] : []))
    expect(chosen).toHaveLength(4)
    for (const { t, e } of chosen) expect(t.location).toBe(e.location)
    // kein Workout doppelt in der Woche, und die Woche deckt die großen Gruppen mindestens bis zum Minimum
    expect(new Set(chosen.map((c) => c.t.id)).size).toBe(4)
    const volume = templateVolume(chosen.map((c) => c.t), exercises, EXAMPLE_TARGETS)
    for (const target of EXAMPLE_TARGETS.filter((t) => ['Rücken', 'Brust', 'Quads'].includes(t.label))) expect(volume.groups[target.id] ?? 0).toBeGreaterThanOrEqual(target.minimum)
  })

  it('Termine nur für Kraft oder nur für Calisthenics bekommen nur solche Workouts', () => {
    const cali = MODULES.find((m) => m.id === 'calisthenics')!.templates
    const templates = [...SEED_TEMPLATES, ...cali]
    const entries: AvailabilitySlot[] = [
      { weekday: 1, time: '18:00', location: 'home', maxMinutes: 40, kind: 'calisthenics' },
      { weekday: 3, time: '18:00', location: 'home', maxMinutes: 40, kind: 'kraft' },
      { weekday: 5, time: '18:00', location: 'home', maxMinutes: 40, kind: 'calisthenics' },
      { weekday: 6, time: '10:00', location: 'gym', maxMinutes: 45, kind: 'kraft' },
    ]
    const out = proposeStandardWeek({ ...base, templates, entries })
    const sportOf = (i: number) => templates.find((t) => t.id === out[i]?.templateId)?.sport ?? 'kraft'
    expect(out.map((p) => !!p?.templateId)).toEqual([true, true, true, true])
    expect([0, 1, 2, 3].map(sportOf)).toEqual(['calisthenics', 'kraft', 'calisthenics', 'kraft'])
    // Calisthenics im Gym gibt es nicht: die Einschränkung entfällt, der Termin bleibt nicht leer
    const gym = proposeStandardWeek({ ...base, templates, entries: [{ weekday: 1, time: '18:00', location: 'gym', maxMinutes: 45, kind: 'calisthenics' }] })
    expect(gym[0]?.templateId).toBeTruthy()
  })

  it('ohne Trainingstermine gibt es nichts vorzuschlagen', () => {
    expect(proposeStandardWeek({ ...base, entries: [{ weekday: 2, time: '19:00', location: 'home', maxMinutes: 60, sport: 'tanzen' }] })).toEqual([undefined])
  })
})
