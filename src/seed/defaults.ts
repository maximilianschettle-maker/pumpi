import type { AvailabilityTemplate, Settings, VolumeTarget } from '../types.ts'

export const SEED_VERSION = 1

/** Reihenfolge der Anzeige bei neuen Installationen: Oberkörper vor Beinen, große Gruppen zuerst. Unter Ziele frei änderbar. */
const TARGET_ORDER = ['brust', 'ruecken', 'schulter_seite', 'schulter_hinten', 'bizeps', 'trizeps', 'quads', 'hamstrings', 'glutes', 'waden', 'core']

/**
 * Ziel-Volumen pro Woche in harten Sätzen, für alle gleich verteilt: große Gruppen 8–10, mittlere 6–8, kleine 4–6.
 * Wer Schwerpunkte will, setzt sie unter Ziele. In der App editierbar.
 */
export const SEED_TARGETS: VolumeTarget[] = [
  { id: 'ruecken', label: 'Rücken', muscles: ['ruecken_lat', 'ruecken_oben'], targetMin: 8, targetMax: 10, minimum: 6 },
  { id: 'brust', label: 'Brust', muscles: ['brust'], targetMin: 8, targetMax: 10, minimum: 6 },
  { id: 'quads', label: 'Quads', muscles: ['quads'], targetMin: 8, targetMax: 10, minimum: 6 },
  { id: 'hamstrings', label: 'Hamstrings', muscles: ['hamstrings'], targetMin: 8, targetMax: 10, minimum: 6 },
  { id: 'glutes', label: 'Glutes', muscles: ['glutes'], targetMin: 8, targetMax: 10, minimum: 6 },
  { id: 'schulter_seite', label: 'Seitliche Schulter', muscles: ['schulter_seite'], targetMin: 6, targetMax: 8, minimum: 4 },
  { id: 'schulter_hinten', label: 'Hintere Schulter', muscles: ['schulter_hinten'], targetMin: 4, targetMax: 6, minimum: 2 },
  { id: 'bizeps', label: 'Bizeps', muscles: ['bizeps'], targetMin: 6, targetMax: 8, minimum: 4 },
  { id: 'trizeps', label: 'Trizeps', muscles: ['trizeps'], targetMin: 6, targetMax: 8, minimum: 4 },
  { id: 'waden', label: 'Waden', muscles: ['waden'], targetMin: 4, targetMax: 6, minimum: 2 },
  { id: 'core', label: 'Core', muscles: ['core'], targetMin: 4, targetMax: 6, minimum: 2 },
].map((t) => ({ ...t, order: TARGET_ORDER.indexOf(t.id) }) as VolumeTarget)

export const SEED_SETTINGS: Settings = {
  id: 'main',
  seedVersion: SEED_VERSION,
  restSeconds: 75,
  blockLengthSessions: 30,
  legRecoveryHours: 48,
  upperRecoveryHours: 24,
  deloadMode: 'oneSet',
  durationFactor: 1,
  // neue Installationen starten ruhig; wer alle Zahlen sehen will, schaltet im Profil um
  simpleView: true,
}

/** Die Standardwoche fängt leer an: wann jemand was trainiert, fragt die Einrichtung ab. */
export const SEED_AVAILABILITY: AvailabilityTemplate = { id: 'standard', name: 'Standardwoche', isDefault: true, slots: [] }
