import { POLE_ADVANCED } from './figuresAdvanced.ts'
import { POLE_BEGINNER } from './figuresBeginner.ts'
import { POLE_EXPERT } from './figuresExpert.ts'
import { POLE_INTERMEDIATE } from './figuresIntermediate.ts'
import type { PoleFigure } from './types.ts'

/**
 * Alle Pole-Figuren, leicht nach schwer. Texte, Einstufungen und Zeichnungen sind selbst erarbeitet
 * und nicht von einer Trainerin oder einem Trainer geprüft.
 */
export const POLE_FIGURES: PoleFigure[] = [...POLE_BEGINNER, ...POLE_INTERMEDIATE, ...POLE_ADVANCED, ...POLE_EXPERT]
export const POLE_FIGURE_BY_ID = new Map(POLE_FIGURES.map((f) => [f.id, f]))
