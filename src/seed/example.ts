import type { AvailabilityTemplate, VolumeTarget } from '../types.ts'

// Beispiel-Daten für Tests: eine konkrete Woche und ungleich verteilte Ziele. Die App selbst startet neutral (defaults.ts).

/** Ziel-Volumen pro Woche in harten Sätzen (SPEC.md Abschnitt 2) */
export const EXAMPLE_TARGETS: VolumeTarget[] = [
  { id: 'ruecken', label: 'Rücken', muscles: ['ruecken_lat', 'ruecken_oben'], targetMin: 12, targetMax: 14, minimum: 8 },
  { id: 'brust', label: 'Brust', muscles: ['brust'], targetMin: 10, targetMax: 12, minimum: 6 },
  { id: 'quads', label: 'Quads', muscles: ['quads'], targetMin: 8, targetMax: 10, minimum: 6 },
  { id: 'hamstrings', label: 'Hamstrings', muscles: ['hamstrings'], targetMin: 6, targetMax: 8, minimum: 4 },
  { id: 'glutes', label: 'Glutes', muscles: ['glutes'], targetMin: 6, targetMax: 8, minimum: 4 },
  { id: 'schulter_seite', label: 'Seitliche Schulter', muscles: ['schulter_seite'], targetMin: 6, targetMax: 8, minimum: 4 },
  { id: 'schulter_hinten', label: 'Hintere Schulter', muscles: ['schulter_hinten'], targetMin: 4, targetMax: 6, minimum: 2 },
  { id: 'bizeps', label: 'Bizeps', muscles: ['bizeps'], targetMin: 6, targetMax: 8, minimum: 4 },
  { id: 'trizeps', label: 'Trizeps', muscles: ['trizeps'], targetMin: 6, targetMax: 8, minimum: 4 },
  { id: 'waden', label: 'Waden', muscles: ['waden'], targetMin: 4, targetMax: 4, minimum: 2 },
  { id: 'core', label: 'Core', muscles: ['core'], targetMin: 2, targetMax: 4, minimum: 0 },
].map((t, order) => ({ ...t, order }) as VolumeTarget)

/** Beispielwoche: Mo/Mi/Fr morgens Gym (40 Min.), Di/Do abends Home (20 Min.) */
export const EXAMPLE_AVAILABILITY: AvailabilityTemplate = {
  id: 'standard',
  name: 'Standardwoche',
  isDefault: true,
  slots: [
    { weekday: 1, time: '07:00', location: 'gym', maxMinutes: 40 },
    { weekday: 2, time: '19:00', location: 'home', maxMinutes: 20 },
    { weekday: 3, time: '07:00', location: 'gym', maxMinutes: 40 },
    { weekday: 4, time: '19:00', location: 'home', maxMinutes: 20 },
    { weekday: 5, time: '07:00', location: 'gym', maxMinutes: 40 },
  ],
}
