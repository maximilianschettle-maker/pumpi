import { dayKey } from '../engine/time.ts'
import type { BodyMeasure, MeasureSite } from '../types.ts'
import type { PumpiDB } from './schema.ts'

/** Stellen in der Reihenfolge von oben nach unten, mit dem Hinweis, wo das Maßband liegt. */
export const MEASURE_INFO: Record<MeasureSite, { label: string; how: string }> = {
  schultern: { label: 'Schultern', how: 'Rund um beide Schultern an der breitesten Stelle, Arme hängen locker.' },
  brust: { label: 'Brust', how: 'Auf Höhe der Brustwarzen, normal ausgeatmet.' },
  taille: { label: 'Taille', how: 'An der schmalsten Stelle, etwa auf Höhe des Bauchnabels, Bauch locker.' },
  huefte: { label: 'Hüfte', how: 'An der breitesten Stelle über dem Po.' },
  oberarm: { label: 'Oberarm', how: 'An der dicksten Stelle, immer derselbe Arm und immer gleich: angespannt oder locker.' },
  unterarm: { label: 'Unterarm', how: 'An der dicksten Stelle kurz unter dem Ellbogen.' },
  oberschenkel: { label: 'Oberschenkel', how: 'In der Mitte zwischen Hüfte und Knie, im Stehen, immer dasselbe Bein.' },
  wade: { label: 'Wade', how: 'An der dicksten Stelle, im Stehen.' },
}

/** Trägt einen Umfang ein. Ein Wert je Stelle und Tag: ein zweiter Eintrag am selben Tag ersetzt den ersten. */
export async function saveBodyMeasure(db: PumpiDB, site: MeasureSite, cm: number, now = new Date()): Promise<void> {
  if (!(cm > 0) || cm > 300) return
  await db.bodyMeasures.put({ id: `${dayKey(now)}-${site}`, date: now.toISOString(), site, cm: Math.round(cm * 10) / 10 })
}

export async function deleteBodyMeasure(db: PumpiDB, id: string): Promise<void> {
  await db.bodyMeasures.delete(id)
}

/** Je Stelle die Einträge in zeitlicher Reihenfolge. */
export function measuresBySite(all: BodyMeasure[]): Map<MeasureSite, BodyMeasure[]> {
  const map = new Map<MeasureSite, BodyMeasure[]>()
  for (const m of [...all].sort((a, b) => (a.date < b.date ? -1 : 1))) map.set(m.site, [...(map.get(m.site) ?? []), m])
  return map
}
