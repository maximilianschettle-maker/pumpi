import type { Pose } from './figure.ts'

/**
 * Skizzen für die Flexibility-/Conditioning-Übungen: wenige Grundhaltungen, die sich viele Übungen teilen.
 * `FLEX_FIGURES` sind die Haltungen (ein bis drei Bilder je Skizze), `FLEX_FIGURE_OF` ordnet jeder Übung eine Skizze zu.
 */
export const FLEX_FIGURES: Record<string, Pose[]> = {}

export const FLEX_FIGURE_OF: Record<string, string> = {}
