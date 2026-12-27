import type { Limb, Pose, Prop, Reach } from './figure.ts'

/**
 * Skizzen für die Pole-Übungen (Format wie flexFigures.ts: Blickrichtung rechts, Bild 100 × 100, Boden bei 92).
 * `FIGURES` sind die Haltungen (ein bis drei Bilder je Skizze), `FIGURE_OF` ordnet jeder Übung eine Skizze zu;
 * eine Übung darf auch auf eine Skizze aus flexFigures.ts zeigen.
 */
type L = Limb | Reach
type Extra = Partial<Omit<Pose, 'at' | 'torso' | 'arm'>>

/** Haltung mit fester Hüfte */
export const P = (x: number, y: number, torso: number, arm: L, leg: L, extra: Extra = {}): Pose => ({ at: ['hip', x, y], torso, arm, leg, ...extra })
/** Haltung, die an der vorderen Hand hängt oder stützt */
export const H = (x: number, y: number, torso: number, arm: Limb, leg: L, extra: Extra = {}): Pose => ({ at: ['hand', x, y], torso, arm, leg, ...extra })

/** die Pole-Stange als senkrechte Linie bei x */
export const POLE = (x: number): Prop[] => [['line', x, 2, x, 92]]

export const FIGURES: Record<string, Pose[]> = {}

export const FIGURE_OF: Record<string, string> = {}
