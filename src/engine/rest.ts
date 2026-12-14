/**
 * Richtwerte für die Satzpause. Aufbau: Pausen über 60 Sekunden bringen einen kleinen Vorteil, ab
 * etwa 90 Sekunden kaum noch mehr (Singer 2024, Bayes-Metaanalyse über 9 Studien); bei schweren
 * Grundübungen waren 3 Minuten besser als 1 Minute, für Kraft und Muskeldicke (Schoenfeld 2016).
 * Kraft: 3–5 Minuten zwischen schweren Sätzen (de Salles 2009). Für Kraftausdauer sind kurze Pausen
 * üblich (ACSM 2009), eine belastbare Zahl gibt es dafür nicht.
 */
export const REST_GUIDE: { label: string; range: string }[] = [
  { label: 'Muskelaufbau, Isolationsübungen', range: '1–2 Min.' },
  { label: 'Muskelaufbau, schwere Grundübungen', range: '2–3 Min.' },
  { label: 'Kraft', range: '3–5 Min.' },
  { label: 'Kraftausdauer', range: '30–60 Sek.' },
]

export const REST_SOURCE =
  'Richtwerte: Beim Aufbau bringen Pausen über 60 Sek. einen kleinen Vorteil, ab etwa 90 Sek. kaum noch mehr (Singer 2024). Bei schweren Grundübungen waren 3 Min. besser als 1 Min. (Schoenfeld 2016), für Kraft gelten 3–5 Min. (de Salles 2009). Der Wert für Kraftausdauer ist ein üblicher Richtwert ohne feste Studienlage.'

/** 75 → „1:15", 600 → „10:00" */
export function formatRest(seconds: number): string {
  const s = Math.max(0, Math.round(seconds))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

/** Hält die Eingabe ganzzahlig und nicht negativ. Eine Obergrenze gibt es bewusst nicht; 0 schaltet den Timer ab. */
export function clampRest(seconds: number): number {
  return Number.isFinite(seconds) ? Math.max(0, Math.round(seconds)) : 0
}
