import { z } from 'zod'

// Vertrag zwischen App und Worker (worker/src). Beide Seiten prüfen damit, was sie bekommen:
// der Worker die Anfrage, die App die Antwort. Eine ungültige Antwort wird nicht übernommen.

export const PoolExercise = z.object({
  id: z.string().max(80),
  name: z.string().max(80),
  primary: z.array(z.string().max(30)).max(8),
  secondary: z.array(z.string().max(30)).max(12),
  locations: z.array(z.enum(['gym', 'home'])).max(2),
  type: z.enum(['compound', 'isolation']),
  staple: z.boolean(),
  repMin: z.number(),
  repMax: z.number(),
  minutesPerSet: z.number(),
})
export type PoolExercise = z.infer<typeof PoolExercise>

export const WorkoutRequest = z.object({
  text: z.string().trim().min(3).max(500),
  pool: z.array(PoolExercise).min(1).max(300),
  /** Sätze der letzten 7 Tage je Zielgruppe und was noch nicht erholt ist */
  status: z.object({
    volume: z.array(z.object({ label: z.string().max(40), sets: z.number(), target: z.number() })).max(30),
    blocked: z.array(z.string().max(30)).max(20),
  }),
})
export type WorkoutRequest = z.infer<typeof WorkoutRequest>

export const WorkoutAnswer = z.object({
  name: z.string(),
  location: z.enum(['gym', 'home']),
  exercises: z.array(z.object({ exerciseId: z.string(), sets: z.number(), repMin: z.number(), repMax: z.number() })),
  /** leer = nichts anzumerken */
  note: z.string(),
})
export type WorkoutAnswer = z.infer<typeof WorkoutAnswer>

/** Fakten sind von der App berechnet; der Worker reicht sie nur durch und begrenzt die Größe. */
export const FactsRequest = z.object({ facts: z.record(z.string(), z.unknown()) })
export type FactsRequest = z.infer<typeof FactsRequest>

export const ReviewAnswer = z.object({ fazit: z.string(), tipp: z.string() })
export type ReviewAnswer = z.infer<typeof ReviewAnswer>

export const ExplainAnswer = z.object({ text: z.string() })
export type ExplainAnswer = z.infer<typeof ExplainAnswer>

export const StatusAnswer = z.object({ ok: z.literal(true), ki: z.boolean() })
export type StatusAnswer = z.infer<typeof StatusAnswer>
