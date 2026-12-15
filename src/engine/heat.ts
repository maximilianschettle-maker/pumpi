import type { MuscleId, VolumeTarget } from '../types.ts'

/** Vergleichswert für Muskeln ohne eigenes Wochenziel (vordere Schulter, Unterarme, Adduktoren, unterer Rücken). */
export const DEFAULT_REFERENCE_SETS = 6

/** Vier klare Stufen in einem Farbton: je heller, desto mehr. Ohne Belastung bleibt der Muskel grau. */
export const HEAT_STEPS: { from: number; color: string; label: string }[] = [
  { from: 0, color: '#7A4A1E', label: 'angefangen' },
  { from: 0.5, color: '#D9822B', label: 'über die Hälfte' },
  { from: 1, color: '#FFE08A', label: 'Ziel erreicht' },
]

/** Wochenziel des Muskels in Sätzen: das Ziel seiner Gruppe, sonst der Standardwert. */
export function referenceSets(muscle: MuscleId, targets: VolumeTarget[]): number {
  const target = targets.find((t) => t.muscles.includes(muscle))
  return target && target.targetMin > 0 ? target.targetMin : DEFAULT_REFERENCE_SETS
}

/** Farbe für den Anteil am Wochenziel (0 = nichts, 1 = Ziel erreicht). Ohne Belastung: keine Farbe. */
export function heatColor(ratio: number): string | undefined {
  if (!(ratio > 0)) return undefined
  let color = HEAT_STEPS[0].color
  for (const step of HEAT_STEPS) if (ratio >= step.from) color = step.color
  return color
}
