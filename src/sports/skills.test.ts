import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { setProfile, syncProfileContent } from '../db/profile.ts'
import { PumpiDB } from '../db/schema.ts'
import { ensureSeeded } from '../db/seed.ts'
import { setSkillStage } from '../db/skills.ts'
import type { SetLog } from '../types.ts'
import { CALISTHENICS } from './calisthenics.ts'
import { activeSkills, currentStage, skillOfExercise, stageReady } from './skills.ts'

const SKILLS = CALISTHENICS.skills!
const FRONT = SKILLS.find((s) => s.id === 'front-lever')!
const LSIT = SKILLS.find((s) => s.id === 'l-sit')!

function log(sessionId: string, exerciseId: string, reps: number, at: string, extra: Partial<SetLog> = {}): SetLog {
  return { id: `${sessionId}-${exerciseId}-${reps}-${at}`, sessionId, exerciseId, setNumber: 1, weightKg: 0, reps, loggedAt: at, ...extra }
}

describe('Skill-Stufen', () => {
  it('jede Stufe ist eine Übung des Moduls, nur die letzte hat kein Ziel', () => {
    const ids = new Set(CALISTHENICS.exercises.map((e) => e.id))
    for (const skill of SKILLS) {
      skill.stages.forEach((s, i) => {
        expect(ids.has(s.exerciseId), s.exerciseId).toBe(true)
        expect(s.goal === undefined, s.exerciseId).toBe(i === skill.stages.length - 1)
      })
    }
    // keine Übung steht in zwei Leitern
    const all = SKILLS.flatMap((s) => s.stages.map((x) => x.exerciseId))
    expect(new Set(all).size).toBe(all.length)
  })

  it('Skills gibt es nur mit der Sportart im Profil', () => {
    expect(activeSkills([{ sport: 'kraft' }])).toEqual([])
    expect(activeSkills([{ sport: 'kraft' }, { sport: 'calisthenics' }])).toHaveLength(4)
    expect(skillOfExercise('cali-front-lever-ein-bein', SKILLS)).toMatchObject({ skill: FRONT, index: 2 })
    expect(skillOfExercise('klimmzuege-obergriff', SKILLS)).toBeUndefined()
  })

  it('aktuelle Stufe: gespeichert, sonst aus den Vorlagen, sonst die erste', () => {
    expect(currentStage(LSIT, undefined, [])).toBe(0)
    expect(currentStage(LSIT, undefined, [{ exercises: [{ exerciseId: 'cali-l-sit', sets: 3, repMin: 10, repMax: 30 }] }])).toBe(2)
    expect(currentStage(LSIT, { 'l-sit': 1 }, [{ exercises: [{ exerciseId: 'cali-l-sit', sets: 3, repMin: 10, repMax: 30 }] }])).toBe(1)
    expect(currentStage(LSIT, { 'l-sit': 99 }, [])).toBe(3)
  })

  it('reif für die nächste Stufe: zwei Sätze der letzten Einheit erreichen das Ziel', () => {
    const tuck = 'cali-front-lever-tuck'
    const old = [log('s1', tuck, 20, '2026-12-01T18:00:00Z'), log('s1', tuck, 21, '2026-12-01T18:02:00Z')]
    expect(stageReady(FRONT, 0, old)).toBe(true)
    // die letzte Einheit zählt, nicht die beste
    const worse = [...old, log('s2', tuck, 20, '2026-12-05T18:00:00Z'), log('s2', tuck, 14, '2026-12-05T18:02:00Z')]
    expect(stageReady(FRONT, 0, worse)).toBe(false)
    // nachgetragene Sätze zählen nicht
    const estimated = [log('s3', tuck, 25, '2026-12-06T18:00:00Z', { estimated: true }), log('s3', tuck, 25, '2026-12-06T18:02:00Z', { estimated: true })]
    expect(stageReady(FRONT, 0, estimated)).toBe(false)
    // letzte Stufe: kein Aufstieg
    expect(stageReady(FRONT, 4, [log('s4', 'cali-front-lever', 30, '2026-12-07T18:00:00Z'), log('s4', 'cali-front-lever', 30, '2026-12-07T18:02:00Z')])).toBe(false)
  })

  it('aufsteigen tauscht die Übung in allen Vorlagen, Sätze bleiben, der Bereich kommt von der neuen Stufe', async () => {
    const db = new PumpiDB('skills-1')
    await ensureSeeded(db)
    await setProfile(db, [{ sport: 'kraft' }, { sport: 'calisthenics' }])
    await setSkillStage(db, FRONT, 1)
    const pull = (await db.templates.get('cali-pull'))!
    const skillsT = (await db.templates.get('cali-skills'))!
    expect(pull.exercises.some((e) => e.exerciseId === 'cali-front-lever-tuck')).toBe(false)
    expect(pull.exercises.find((e) => e.exerciseId === 'cali-front-lever-adv-tuck')).toMatchObject({ sets: 2, repMin: 6, repMax: 15 })
    expect(skillsT.exercises.find((e) => e.exerciseId === 'cali-front-lever-adv-tuck')).toMatchObject({ sets: 3 })
    expect((await db.settings.get('main'))!.skillStages).toEqual({ 'front-lever': 1 })
    // Reihenfolge und Länge bleiben
    expect(pull.exercises).toHaveLength(5)
    expect(pull.exercises[2].exerciseId).toBe('cali-front-lever-adv-tuck')
    // zurück geht auch, andere Skills bleiben unberührt
    await setSkillStage(db, FRONT, 0)
    expect((await db.templates.get('cali-pull'))!.exercises[2].exerciseId).toBe('cali-front-lever-tuck')
    expect((await db.templates.get('cali-skills'))!.exercises.some((e) => e.exerciseId === 'cali-l-sit-tuck')).toBe(true)
  })

  it('ein Update zieht neue Übungen einer gewählten Sportart beim Start nach', async () => {
    const db = new PumpiDB('skills-2')
    await ensureSeeded(db)
    await setProfile(db, [{ sport: 'kraft' }, { sport: 'calisthenics' }])
    await db.exercises.delete('cali-v-sit') // Stand vor dem Update
    await syncProfileContent(db)
    expect(await db.exercises.get('cali-v-sit')).toBeDefined()
    // ohne die Sportart kommt nichts dazu
    const plain = new PumpiDB('skills-3')
    await ensureSeeded(plain)
    await syncProfileContent(plain)
    expect(await plain.exercises.get('cali-v-sit')).toBeUndefined()
  })
})
