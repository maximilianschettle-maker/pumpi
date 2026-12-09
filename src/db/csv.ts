import type { Exercise, Session, SetLog } from '../types.ts'

const HEADER = ['Datum', 'Uhrzeit', 'Workout', 'Ort', 'Übung', 'Satz', 'Gewicht kg', 'Wiederholungen', 'Einheit', 'RIR', 'Deload', 'Nachgetragen']

function cell(value: string | number | undefined): string {
  const s = value === undefined ? '' : String(value)
  return /[;"\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s
}

/**
 * Alle geloggten Sätze als CSV für Excel: Semikolon als Trenner, Komma als Dezimalzeichen,
 * BOM am Anfang, damit Umlaute stimmen. Älteste zuerst.
 */
export function logsToCsv(logs: SetLog[], sessions: Session[], exercises: Map<string, Exercise>): string {
  const sessionById = new Map(sessions.map((s) => [s.id, s]))
  const p = (n: number) => String(n).padStart(2, '0')
  const rows = [...logs]
    .sort((a, b) => (a.loggedAt < b.loggedAt ? -1 : a.loggedAt > b.loggedAt ? 1 : 0))
    .map((l) => {
      const session = sessionById.get(l.sessionId)
      const ex = exercises.get(l.exerciseId)
      const d = new Date(l.loggedAt)
      const planned = session?.plannedExercises.find((x) => x.exerciseId === l.exerciseId)
      return [
        `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`,
        `${p(d.getHours())}:${p(d.getMinutes())}`,
        session ? (session.templateName ?? 'Freies Workout') : '',
        session ? (session.location === 'gym' ? 'Gym' : 'Home') : '',
        ex?.name ?? planned?.name ?? l.exerciseId,
        l.setNumber,
        String(l.weightKg).replace('.', ','),
        l.reps,
        ex?.unit === 'seconds' ? 'Sekunden' : 'Wdh',
        l.rir,
        l.isDeload ? 'ja' : '',
        l.estimated ? 'ja' : '',
      ]
        .map(cell)
        .join(';')
    })
  return `﻿${[HEADER.join(';'), ...rows].join('\r\n')}\r\n`
}
