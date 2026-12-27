import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { bestStage, bothSidesStage, figuresInWork, openPrerequisites, poleCells, recommendedWorkouts, weakerSide, workoutsForFigure } from '../../engine/pole.ts'
import { setProfile } from '../../db/profile.ts'
import { PumpiDB } from '../../db/schema.ts'
import { ensureSeeded } from '../../db/seed.ts'
import { FLOOR, bounds, joints } from '../../exerciseInfo/figure.ts'
import { FLEX_TEMPLATES } from '../flex.ts'
import { FLEX_GOAL_BY_ID } from '../goals.ts'
import { POLE_FIGURES, POLE_FIGURE_BY_ID } from './figures.ts'
import { POLE_THEME_GOALS, POLE_THEME_LABEL, POLE_WORKOUT_LINKS } from './links.ts'
import { POLE_CATEGORIES, type PoleFigure, type PoleTheme } from './types.ts'

describe('Pole-Figuren', () => {
  it('die Bibliothek hat 97 Figuren in vier Stufen, leicht nach schwer', () => {
    const count = (level: string) => POLE_FIGURES.filter((f) => f.level === level).length
    expect([count('beginner'), count('intermediate'), count('advanced'), count('expert')]).toEqual([23, 33, 27, 14])
    expect(new Set(POLE_FIGURES.map((f) => f.id)).size).toBe(POLE_FIGURES.length)
    expect(new Set(POLE_FIGURES.map((f) => f.name)).size).toBe(POLE_FIGURES.length)
  })

  it('jede Figur ist vollständig beschrieben', () => {
    const categories = new Set(POLE_CATEGORIES.map((c) => c.id))
    for (const f of POLE_FIGURES) {
      expect(f.id, f.name).toMatch(/^pole-[a-z0-9-]+$/)
      expect(f.categories.length, f.id).toBeGreaterThan(0)
      for (const c of f.categories) expect(categories.has(c), `${f.id}: ${c}`).toBe(true)
      expect(f.about.length, f.id).toBeGreaterThan(20)
      expect(f.how.length >= 2 && f.how.length <= 4, f.id).toBe(true)
      expect(f.cues.length >= 1 && f.cues.length <= 3, f.id).toBe(true)
      expect(f.themes.length, f.id).toBeGreaterThan(0)
      for (const t of f.themes) expect(POLE_THEME_LABEL[t], `${f.id}: ${t}`).toBeTruthy()
      // keine Gedankenstriche in den Texten
      for (const text of [f.about, ...f.how, ...f.cues, f.caution ?? '', f.requires ?? '']) expect(text, f.id).not.toMatch(/[–—]/)
    }
  })

  it('alles ab Advanced und alles über Kopf hat einen Sicherheitshinweis', () => {
    for (const f of POLE_FIGURES) {
      if (f.level === 'advanced' || f.level === 'expert' || f.categories.includes('inverts') || f.categories.includes('leghangs')) expect(f.caution?.length ?? 0, f.id).toBeGreaterThan(20)
    }
  })

  it('Voraussetzungen zeigen auf vorhandene Figuren, nie auf die Figur selbst oder im Kreis', () => {
    for (const f of POLE_FIGURES) {
      for (const p of f.prerequisites ?? []) {
        expect(POLE_FIGURE_BY_ID.has(p), `${f.id} → ${p}`).toBe(true)
        expect(p, f.id).not.toBe(f.id)
        expect(POLE_FIGURE_BY_ID.get(p)?.prerequisites ?? [], `${f.id} ↔ ${p}`).not.toContain(f.id)
      }
    }
  })

  it('jede Figur hat ein bis zwei Zeichnungen, die im Bild bleiben', () => {
    for (const f of POLE_FIGURES) {
      expect(f.poses.length >= 1 && f.poses.length <= 2, f.id).toBe(true)
      for (const pose of f.poses) {
        const b = bounds(joints(pose))
        expect(b.minX >= 1 && b.minY >= 1 && b.maxX <= 99 && b.maxY <= FLOOR + 1, `${f.id}: ${Object.values(b).map(Math.round).join(' ')}`).toBe(true)
      }
    }
  })
})

describe('Pole: Stand und Empfehlung', () => {
  const figure: Pick<PoleFigure, 'id' | 'name' | 'themes'> = { id: 'pole-x', name: 'X', themes: ['zugkraft', 'core'] }

  it('Felder je Seite und Stangenart; ohne Seiten nur die Stangenarten', () => {
    expect(poleCells({}).map((c) => c.id)).toEqual(['links-static', 'links-spinning', 'rechts-static', 'rechts-spinning'])
    expect(poleCells({ sides: false, modes: ['static'] }).map((c) => c.id)).toEqual(['beide-static'])
  })

  it('höchster Stand, Stand beider Seiten und schwächere Seite', () => {
    const progress = { stages: { 'links-static': 3, 'rechts-static': 1 } as const }
    expect(bestStage(progress)).toBe(3)
    expect(bothSidesStage({}, progress)).toBe(1)
    expect(weakerSide({}, progress)).toBe('rechts')
    expect(weakerSide({}, { stages: { 'links-static': 2, 'rechts-static': 2 } })).toBeUndefined()
    expect(bestStage(undefined)).toBe(0)
  })

  it('offene Voraussetzungen und Figuren in Arbeit richten sich nach „sicher"', () => {
    const a = { ...POLE_FIGURES[0], id: 'a', prerequisites: undefined }
    const b = { ...POLE_FIGURES[0], id: 'b', prerequisites: ['a', 'gibt-es-nicht'] }
    const byId = new Map([a, b].map((f) => [f.id, f]))
    expect(openPrerequisites(b, byId, {}).map((f) => f.id)).toEqual(['a'])
    expect(openPrerequisites(b, byId, { a: { stages: { 'links-static': 3 } } })).toEqual([])
    expect(figuresInWork(['a', 'b'], byId, { a: { stages: { 'links-static': 4 } } }).map((f) => f.id)).toEqual(['b'])
  })

  it('Workouts: erst die auf die Figur zugeschnittenen, dann die zum Thema, ohne Doppelte; die Empfehlung zählt zugeschnittene doppelt', () => {
    const links = { byFigure: { 'pole-x': ['w-figur'] }, byTheme: { zugkraft: ['w-zug', 'w-figur'], core: ['w-core'] } }
    const templates = ['w-core', 'w-zug', 'w-figur'].map((id) => ({ id }))
    expect(workoutsForFigure(figure, links, templates).map((t) => t.id)).toEqual(['w-figur', 'w-zug', 'w-core'])
    const rec = recommendedWorkouts([figure, { id: 'pole-y', name: 'Y', themes: ['core'] as PoleTheme[] }], links, templates)
    expect(rec.map((r) => r.template.id)).toEqual(['w-figur', 'w-core', 'w-zug'])
    expect(rec[1].for).toEqual(['X', 'Y'])
  })

  it('die Verknüpfungen zeigen auf vorhandene Workouts, Figuren und Ziele', () => {
    const templates = new Set(FLEX_TEMPLATES.map((t) => t.id))
    for (const [id, list] of Object.entries(POLE_WORKOUT_LINKS.byFigure)) {
      expect(POLE_FIGURE_BY_ID.has(id), id).toBe(true)
      for (const t of list) expect(templates.has(t), `${id} → ${t}`).toBe(true)
    }
    for (const [theme, list] of Object.entries(POLE_WORKOUT_LINKS.byTheme)) for (const t of list ?? []) expect(templates.has(t), `${theme} → ${t}`).toBe(true)
    for (const [theme, list] of Object.entries(POLE_THEME_GOALS)) for (const g of list ?? []) expect(FLEX_GOAL_BY_ID.has(g), `${theme} → ${g}`).toBe(true)
  })
})

describe('Pole-Workouts in der Datenbank', () => {
  it('mit Pole allein im Profil stehen alle 51 Workouts samt Übungen bereit, die übrigen von Flexibility & Mobility nicht', async () => {
    const db = new PumpiDB('pole-test-profil')
    await ensureSeeded(db)
    await setProfile(db, [{ sport: 'kraft' }, { sport: 'pole' }])
    const pole = (await db.templates.toArray()).filter((t) => t.sports?.includes('pole'))
    expect(pole.length).toBe(51)
    expect(pole.every((t) => t.poleSetting && t.category)).toBe(true)
    for (const t of pole) for (const te of t.exercises) expect(await db.exercises.get(te.exerciseId), te.exerciseId).toBeDefined()
    expect(await db.templates.get('flex-laengsspagat-intensiv')).toBeUndefined()
  })
})
