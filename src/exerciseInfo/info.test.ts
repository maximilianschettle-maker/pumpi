import { FLEX_FIGURES, FLEX_FIGURE_OF } from './flexFigures.ts'
import { describe, expect, it } from 'vitest'
import { SEED_EXERCISES, SEED_EXERCISE_BY_ID } from '../seed/exercises.ts'
import { MODULES } from '../sports/index.ts'
import { exercisesForMuscle, similarExercises } from '../engine/similar.ts'
import { bounds, joints } from './figure.ts'
import { EXERCISE_INFO } from './info.ts'
import { FIGURES } from './poses.ts'

const all = [...SEED_EXERCISES, ...MODULES.flatMap((m) => m.exercises)]

describe('Übungs-Anleitungen', () => {
  it('gibt es für jede wählbare Übung aus Startbestand und Sportarten', () => {
    // Flexibility-Übungen bringen Ablauf und Hinweis selbst mit (Exercise.flex), noch ohne Skizze
    const missing = all.filter((e) => !e.hidden && !e.flex && !EXERCISE_INFO[e.id]).map((e) => e.id)
    expect(missing).toEqual([])
  })

  it('verweisen nur auf bekannte Übungen und haben Ablauf und Hinweis', () => {
    const ids = new Set(all.map((e) => e.id))
    for (const [id, info] of Object.entries(EXERCISE_INFO)) {
      expect(ids.has(id), id).toBe(true)
      expect(FIGURES[info.fig].length, id).toBeGreaterThan(0)
      expect(info.how.length, id).toBeGreaterThanOrEqual(2)
      expect(info.how.length, id).toBeLessThanOrEqual(3)
      expect(info.cue.length, id).toBeGreaterThan(10)
    }
  })

  it('zeichnet jede Skizze innerhalb des Bildes', () => {
    for (const [id, frames] of Object.entries(FIGURES)) {
      expect(frames.length, id).toBeLessThanOrEqual(3)
      for (const pose of frames) {
        const b = bounds(joints(pose))
        for (const v of Object.values(b)) expect(Number.isFinite(v), id).toBe(true)
        expect(b.minX, id).toBeGreaterThanOrEqual(0)
        expect(b.maxX, id).toBeLessThanOrEqual(100)
        expect(b.minY, id).toBeGreaterThanOrEqual(0)
        expect(b.maxY, id).toBeLessThanOrEqual(100)
      }
    }
  })

  it('rechnet Gelenke aus Winkeln und aus Zielpunkten', () => {
    const stand = joints({ at: ['hip', 50, 60], torso: 180, arm: [0, 0], leg: [50, 92, 1] })
    expect(stand.neck[1]).toBeCloseTo(36)
    expect(stand.arms[0].hand).toEqual([50, 60])
    expect(stand.legs[0].ankle[1]).toBeCloseTo(92, 0)
    // Hocke: das Knie knickt nach vorn
    const squat = joints({ at: ['hip', 40, 76], torso: 150, arm: [0, 0], leg: [46, 91, 1] })
    expect(squat.legs[0].knee[0]).toBeGreaterThan(46)
    expect(squat.legs[0].ankle[0]).toBeCloseTo(46)
    // von vorn wird die zweite Seite gespiegelt
    const front = joints({ at: ['hip', 50, 60], torso: 180, arm: [90, 90], leg: [0, 0], sw: 9 })
    expect(front.arms[0].hand[0]).toBeCloseTo(83)
    expect(front.arms[1].hand[0]).toBeCloseTo(17)
  })
})

describe('Alternativen finden', () => {
  const yRaises = SEED_EXERCISE_BY_ID.get('y-raises-baeuchlings-weste')!

  it('bietet für Y-Raises zu Hause Ersatz an', () => {
    const list = similarExercises(yRaises, all, 'home', [], true)
    expect(list.length).toBeGreaterThanOrEqual(4)
    expect(list.every((e) => e.locations.includes('home'))).toBe(true)
    // die hintere Schulter als Hauptmuskel steht vorn
    expect(list[0].primaryMuscles).toContain('schulter_hinten')
    expect(list.map((e) => e.id)).toContain('reverse-snow-angels')
  })

  it('bleibt ohne den weiten Modus beim ersten Hauptmuskel', () => {
    const strict = similarExercises(yRaises, all, 'home')
    expect(strict.every((e) => e.primaryMuscles.includes('schulter_hinten'))).toBe(true)
  })

  it('listet Übungen je Muskelgruppe, Hauptmuskel zuerst', () => {
    const list = exercisesForMuscle('schulter_seite', all, 'home', [yRaises.id])
    expect(list.length).toBeGreaterThan(0)
    expect(list.some((r) => r.exercise.id === yRaises.id)).toBe(false)
    const firstMinor = list.findIndex((r) => !r.primary)
    if (firstMinor >= 0) expect(list.slice(firstMinor).every((r) => !r.primary)).toBe(true)
    expect(exercisesForMuscle('bizeps', all, 'home').filter((r) => r.primary).length).toBeGreaterThanOrEqual(2)
  })

  it('jede Flexibility-Übung hat eine Skizze, und jede Skizze wird gebraucht', () => {
    const flex = all.filter((e) => e.flex)
    expect(flex.filter((e) => !FLEX_FIGURES[FLEX_FIGURE_OF[e.id] ?? '']).map((e) => e.id)).toEqual([])
    const ids = new Set(flex.map((e) => e.id))
    expect(Object.keys(FLEX_FIGURE_OF).filter((id) => !ids.has(id))).toEqual([])
    const used = new Set(Object.values(FLEX_FIGURE_OF))
    expect(Object.keys(FLEX_FIGURES).filter((k) => !used.has(k))).toEqual([])
    for (const frames of Object.values(FLEX_FIGURES)) expect(frames.length >= 1 && frames.length <= 3).toBe(true)
  })
})
