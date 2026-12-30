import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { setProfile } from '../db/profile.ts'
import { PumpiDB } from '../db/schema.ts'
import { ensureSeeded } from '../db/seed.ts'
import { abortSession, finishSession, logSet, startSession } from '../db/sessions.ts'
import { countsForBlock } from '../engine/block.ts'
import { flexDose, flexHeld, flexMinutes, flexSetSeconds, groupByPhase, isFlexSession } from '../engine/flex.ts'
import { stretchSummary } from '../engine/stretch.ts'
import { loggedVolume } from '../engine/volume.ts'
import { SEED_TARGETS } from '../seed/defaults.ts'
import { FLEX_METHODS, FLEX_PHASES, MUSCLE_IDS, type Exercise } from '../types.ts'
import { FLEX_EXERCISES, FLEX_EXERCISE_BY_ID, FLEX_TEMPLATES, flexKindOf, sharedFlexContent } from './flex.ts'
import { BALLET_SEEDS, BALLET_TEMPLATES } from './flexBallet.ts'
import { COMPRESSION_SEEDS, COMPRESSION_TEMPLATES } from './flexCompression.ts'
import { INTENSIVE_SEEDS, INTENSIVE_TEMPLATES } from './flexIntensive.ts'
import { POLE_COND_SEEDS, POLE_COND_TEMPLATES } from './flexPoleConditioning.ts'
import { POLE_FLOW_SEEDS, POLE_FLOW_TEMPLATES } from './flexPoleFlow.ts'
import { activeTemplates, exerciseActive } from './profile.ts'
import { STRETCH_REGION_BY_ID } from './stretching.ts'

const split = FLEX_TEMPLATES.find((t) => t.id === 'flex-laengsspagat-intensiv')!
let n = 0
async function freshDb() {
  const db = new PumpiDB(`flex-test-${n++}`)
  await ensureSeeded(db)
  return db
}

describe('Flexibility-Inhalte', () => {
  it('Übungen sind vollständig und gültig beschrieben', () => {
    expect(new Set(FLEX_EXERCISES.map((e) => e.id)).size).toBe(FLEX_EXERCISES.length)
    for (const e of FLEX_EXERCISES) {
      const f = e.flex!
      expect(e.id.startsWith('flex-'), e.id).toBe(true)
      expect(e.sports, e.id).toEqual(['stretching'])
      expect(f.methods.length, e.id).toBeGreaterThan(0)
      for (const m of f.methods) expect(FLEX_METHODS, e.id).toContain(m)
      for (const m of [...f.stretched, ...e.primaryMuscles, ...e.secondaryMuscles]) expect(MUSCLE_IDS, e.id).toContain(m)
      for (const v of [f.level, f.load]) expect(v >= 1 && v <= 5, e.id).toBe(true)
      expect(f.how.length, e.id).toBeGreaterThanOrEqual(2)
      expect(f.cue.length, e.id).toBeGreaterThan(10)
      expect(e.repMin <= e.repMax && e.repMin > 0, e.id).toBe(true)
      expect(e.minutesPerSet, e.id).toBeGreaterThan(0)
    }
  })

  it('ein passiv gedehnter Muskel steht nicht zugleich als arbeitender Hauptmuskel einer rein passiven Übung', () => {
    for (const e of FLEX_EXERCISES) {
      const passiveOnly = e.flex!.methods.every((m) => m === 'passiv' || m === 'statisch')
      if (passiveOnly) expect([...e.primaryMuscles, ...e.secondaryMuscles], e.id).toEqual([])
    }
  })

  it('das Längsspagat-Workout kennt alle Übungen, läuft in sinnvoller Reihenfolge und dauert 30–40 Minuten', () => {
    for (const te of split.exercises) expect(FLEX_EXERCISE_BY_ID.has(te.exerciseId), te.exerciseId).toBe(true)
    const order = groupByPhase(split.exercises).map((g) => g.phase)
    expect(order).toEqual(['warmup', 'aktiv', 'kraft', 'passiv', 'skill', 'cooldown'])
    // Phasen stehen in der vorgesehenen Reihenfolge und kommen je einmal vor
    expect(order.map((p) => FLEX_PHASES.indexOf(p!))).toEqual([...order.map((p) => FLEX_PHASES.indexOf(p!))].sort((a, b) => a - b))
    const minutes = flexMinutes(split, FLEX_EXERCISE_BY_ID)
    expect(minutes).toBeGreaterThanOrEqual(30)
    expect(minutes).toBeLessThanOrEqual(40)
  })

  it('die Dauer rechnet Seiten, Umsetzen und Pause mit', () => {
    const half = FLEX_EXERCISE_BY_ID.get('flex-halber-spagat')!
    // 45 Sek. je Seite, zweimal umsetzen, keine Pause
    expect(flexSetSeconds({ repMin: 45 }, half)).toBe(2 * 45 + 2 * 5)
    const bridge = FLEX_EXERCISE_BY_ID.get('flex-glute-bridge')!
    // 12 Wiederholungen zu 3 Sek., einmal hinlegen, 15 Sek. Pause
    expect(flexSetSeconds({ repMin: 12 }, bridge)).toBe(12 * 3 + 5 + 15)
    expect(flexDose({ sets: 2, repMin: 45, repMax: 60 }, half)).toBe('2×45–60 Sek. je Seite')
  })
})

describe('Flexibility bleibt aus dem Krafttraining heraus', () => {
  const profile = [{ sport: 'kraft' as const }, { sport: 'stretching' as const }]

  it('Übungen und Workouts stehen in Kraft-Auswahl, Empfehlung und Planer nicht zur Wahl', () => {
    for (const e of FLEX_EXERCISES) expect(exerciseActive(e, profile), e.id).toBe(false)
    expect(activeTemplates(FLEX_TEMPLATES, profile)).toEqual([])
    expect(activeTemplates(FLEX_TEMPLATES, profile, true)).toEqual([])
  })

  it('ohne Stretching im Profil kommt nichts davon in die Datenbank, mit Stretching alles', async () => {
    const db = await freshDb()
    expect(await db.exercises.filter((e) => !!e.flex).count()).toBe(0)
    expect(await db.templates.get(split.id)).toBeUndefined()
    const before = await db.templates.count()
    await setProfile(db, profile)
    expect(await db.exercises.filter((e) => !!e.flex).count()).toBe(FLEX_EXERCISES.length)
    expect(await db.templates.count()).toBe(before + FLEX_TEMPLATES.length)
  })

  it('ein Update der mitgelieferten Flexibility-Inhalte kommt in vorhandenen Datenbanken an, Kraftübungen bleiben unangetastet', async () => {
    const db = await freshDb()
    await setProfile(db, profile)
    await db.exercises.update('flex-marschieren', { repMin: 1, repMax: 2 })
    await db.templates.update(split.id, { exercises: split.exercises.slice(0, 2) })
    const kraft = (await db.exercises.toArray()).find((e) => !e.flex)!
    await db.exercises.update(kraft.id, { repMin: 99 })
    await setProfile(db, profile)
    expect((await db.exercises.get('flex-marschieren'))?.repMin).toBe(FLEX_EXERCISE_BY_ID.get('flex-marschieren')!.repMin)
    expect((await db.templates.get(split.id))?.exercises).toHaveLength(split.exercises.length)
    expect((await db.exercises.get(kraft.id))?.repMin).toBe(99)
  })

  it('passives Dehnen zählt nicht als Satz, aktive Übungen zählen für ihre Muskeln', () => {
    const at = new Date('2026-12-26T10:00:00Z')
    const log = (exerciseId: string, i: number) => ({ id: `${exerciseId}-${i}`, sessionId: 's', exerciseId, setNumber: i, weightKg: 0, reps: 45, loggedAt: at.toISOString() })
    const from = new Date(at.getTime() - 1000)
    const to = new Date(at.getTime() + 1000)
    const passive = loggedVolume([log('flex-halber-spagat', 1), log('flex-laengsspagat-gestuetzt', 1), log('flex-kindhaltung', 1)], FLEX_EXERCISE_BY_ID, SEED_TARGETS, from, to)
    expect(Object.values(passive.muscles).reduce((a, b) => a + (b ?? 0), 0)).toBe(0)
    expect(Object.values(passive.groups).reduce((a, b) => a + b, 0)).toBe(0)
    const activeVolume = loggedVolume([log('flex-glute-bridge', 1), log('flex-glute-bridge', 2)], FLEX_EXERCISE_BY_ID, SEED_TARGETS, from, to)
    expect(activeVolume.muscles.glutes).toBe(2)
  })
})

describe('Flexibility-Workout als Einheit', () => {
  it('läuft als Stretching-Einheit: kein Block, kein Deload, beim Beenden mit Dauer und geübter Zeit', async () => {
    const db = await freshDb()
    await setProfile(db, [{ sport: 'kraft' }, { sport: 'stretching' }])
    // auch in einer Deload-Woche bleibt das Workout vollständig
    await db.settings.update('main', { deloadUntil: '2099-01-01T00:00:00.000Z' })
    const exercises = new Map<string, Exercise>((await db.exercises.toArray()).map((e) => [e.id, e]))
    const start = new Date('2026-12-26T10:00:00Z')
    const session = await startSession(db, split, exercises, start)
    expect(isFlexSession(session)).toBe(true)
    expect(session.isDeload).toBe(false)
    expect(session.plannedExercises.map((p) => p.sets)).toEqual(split.exercises.map((e) => e.sets))
    expect(session.plannedExercises[0].phase).toBe('warmup')
    expect(countsForBlock({ ...session, status: 'completed' })).toBe(false)

    await logSet(db, session, 'flex-halber-spagat', 1, { weightKg: 0, reps: 45 }, start)
    await logSet(db, session, 'flex-glute-bridge', 1, { weightKg: 0, reps: 12 }, start)
    await finishSession(db, session.id, new Date('2026-12-26T10:38:00Z'))
    const done = (await db.sessions.get(session.id))!
    expect(done.status).toBe('completed')
    expect(done.activity?.minutes).toBe(38)
    // halber Spagat: 45 Sek. je Seite; Glute Bridge: 12 Wiederholungen zu 3 Sek.
    expect([...(done.stretch ?? [])].sort((a, b) => b.seconds - a.seconds)).toEqual([
      { positionId: 'flex-halber-spagat', seconds: 90 },
      { positionId: 'flex-glute-bridge', seconds: 36 },
    ])
    const week = stretchSummary([done], STRETCH_REGION_BY_ID, new Date('2026-12-25T00:00:00Z'), new Date('2026-12-27T00:00:00Z'))
    expect(week.seconds).toBe(126)
    expect(week.byRegion.beine).toBe(90)
    expect(week.byRegion.huefte).toBe(36)
    // die Deload-Woche des Krafttrainings bleibt unberührt
    expect((await db.settings.get('main'))?.deloadUntil).toBe('2099-01-01T00:00:00.000Z')
  })

  it('ein abgebrochenes Flexibility-Workout behält die geübte Zeit', async () => {
    const db = await freshDb()
    await setProfile(db, [{ sport: 'kraft' }, { sport: 'stretching' }])
    const exercises = new Map<string, Exercise>((await db.exercises.toArray()).map((e) => [e.id, e]))
    const start = new Date('2026-12-26T10:00:00Z')
    const session = await startSession(db, split, exercises, start)
    await logSet(db, session, 'flex-kindhaltung', 1, { weightKg: 0, reps: 60 }, start)
    expect(await abortSession(db, session.id, new Date('2026-12-26T10:05:00Z'))).toBe('aborted')
    const aborted = (await db.sessions.get(session.id))!
    expect(aborted.status).toBe('aborted')
    expect(aborted.stretch).toEqual([{ positionId: 'flex-kindhaltung', seconds: 60 }])
    expect(flexHeld([], exercises)).toEqual([])
  })

  it('ein normales Krafttraining startet und endet wie bisher', async () => {
    const db = await freshDb()
    const exercises = new Map<string, Exercise>((await db.exercises.toArray()).map((e) => [e.id, e]))
    const template = (await db.templates.toArray()).find((t) => !t.sport)!
    const session = await startSession(db, template, exercises, new Date('2026-12-26T10:00:00Z'))
    expect(session.sport).toBeUndefined()
    expect(session.activity).toBeUndefined()
    expect(isFlexSession(session)).toBe(false)
    await logSet(db, session, template.exercises[0].exerciseId, 1, { weightKg: 50, reps: 8 })
    await finishSession(db, session.id, new Date('2026-12-26T11:00:00Z'))
    const done = (await db.sessions.get(session.id))!
    expect(done.status).toBe('completed')
    expect(done.activity).toBeUndefined()
    expect(done.stretch).toBeUndefined()
    expect(countsForBlock(done)).toBe(true)
  })

describe('Workouts für mehrere Sportarten', () => {
  const basics = FLEX_TEMPLATES.find((t) => t.id === 'flex-compression-basics')!

  it('Compression Strength Basics dauert etwa 20 Minuten und ist aktives Flexibilitätstraining', () => {
    const minutes = flexMinutes(basics, FLEX_EXERCISE_BY_ID)
    expect(minutes).toBeGreaterThanOrEqual(18)
    expect(minutes).toBeLessThanOrEqual(23)
    expect(flexKindOf(basics)).toBe('aktiv')
    expect(flexKindOf(FLEX_TEMPLATES.find((t) => t.id === 'flex-laengsspagat-intensiv')!)).toBe('intensiv')
  })

  it('steht auch unter Calisthenics, bleibt aber ein Workout von Flexibility & Mobility', () => {
    expect(basics.sport).toBe('stretching')
    const shared = sharedFlexContent('calisthenics')
    expect(shared.templates.map((t) => t.id)).toContain(basics.id)
    expect(new Set(shared.exercises.map((e) => e.id))).toEqual(new Set(shared.templates.flatMap((t) => t.exercises.map((te) => te.exerciseId))))
    for (const t of shared.templates) expect(t.sport, t.id).toBe('stretching')
    expect(sharedFlexContent('tanzen').templates.length).toBe(BALLET_TEMPLATES.length)
    expect(sharedFlexContent('kraft').templates).toEqual([])
    // nie in Empfehlung oder Wochenplaner, auch nicht mit Calisthenics im Profil
    expect(activeTemplates(FLEX_TEMPLATES, [{ sport: 'kraft' }, { sport: 'calisthenics' }])).toEqual([])
  })

  it('kommt mit Calisthenics allein in die Datenbank, genau einmal, auch wenn Flexibility dazukommt', async () => {
    const db = await freshDb()
    await setProfile(db, [{ sport: 'kraft' }, { sport: 'calisthenics' }])
    expect(await db.templates.get(basics.id)).toBeDefined()
    expect(await db.templates.get('flex-laengsspagat-intensiv')).toBeUndefined()
    for (const te of basics.exercises) expect(await db.exercises.get(te.exerciseId), te.exerciseId).toBeDefined()
    await setProfile(db, [{ sport: 'kraft' }, { sport: 'calisthenics' }, { sport: 'stretching' }])
    expect(await db.templates.where('id').equals(basics.id).count()).toBe(1)
    expect(await db.templates.get('flex-laengsspagat-intensiv')).toBeDefined()
  })
})

describe('Inhalte je Thema', () => {
  const seeds = [...INTENSIVE_TEMPLATES, ...COMPRESSION_TEMPLATES, ...BALLET_TEMPLATES, ...POLE_COND_TEMPLATES, ...POLE_FLOW_TEMPLATES]

  it('jedes Workout trifft seine Zielzeit auf 3 Minuten, hat eindeutige Übungen und beginnt mit dem Warm-up', () => {
    expect(new Set(seeds.map((t) => t.id)).size).toBe(seeds.length)
    for (const seed of seeds) {
      const t = FLEX_TEMPLATES.find((x) => x.id === seed.id)!
      expect(Math.abs(flexMinutes(t, FLEX_EXERCISE_BY_ID) - seed.minutes), `${seed.id}: ${flexMinutes(t, FLEX_EXERCISE_BY_ID)} Min.`).toBeLessThanOrEqual(3)
      expect(new Set(t.exercises.map((te) => te.exerciseId)).size, seed.id).toBe(t.exercises.length)
      expect(t.exercises[0].phase, seed.id).toBe('warmup')
      // Phasen stehen in der festen Reihenfolge und kommen nicht zweimal vor
      const order = groupByPhase(t.exercises).map((g) => FLEX_PHASES.indexOf(g.phase!))
      expect(order, seed.id).toEqual([...order].sort((a, b) => a - b))
      expect(new Set(order).size, seed.id).toBe(order.length)
      for (const te of t.exercises) expect(te.sets, `${seed.id}: ${te.exerciseId}`).toBeGreaterThanOrEqual(1)
    }
  })

  it('jede Übung der Themen-Dateien wird in mindestens einem Workout gebraucht', () => {
    const used = new Set(FLEX_TEMPLATES.flatMap((t) => t.exercises.map((te) => te.exerciseId)))
    for (const s of [...INTENSIVE_SEEDS, ...COMPRESSION_SEEDS, ...BALLET_SEEDS, ...POLE_COND_SEEDS, ...POLE_FLOW_SEEDS]) expect(used.has(s.id), s.id).toBe(true)
  })
})
})

describe('Zusatzgewicht', () => {
  it('Beinheben, Good Mornings und Ähnliches bieten Zusatzgewicht an, andere nicht', async () => {
    const { flexTakesWeight } = await import('../engine/flex.ts')
    const named = FLEX_EXERCISES.filter((e) => /beinheben|leg raises|good morning/i.test(e.name))
    expect(named.length).toBeGreaterThanOrEqual(12)
    for (const e of named) expect(flexTakesWeight(e), e.id).toBe(true)
    for (const id of ['flex-pancake-good-morning', 'flex-good-morning-stand', 'flex-pancake-gewicht', 'flex-standwaage-kreuzheben', 'flex-cossack-squat']) expect(flexTakesWeight(FLEX_EXERCISES.find((e) => e.id === id)!), id).toBe(true)
    expect(flexTakesWeight(FLEX_EXERCISES.find((e) => e.id === 'flex-katze-kuh')!)).toBe(false)
  })
})
