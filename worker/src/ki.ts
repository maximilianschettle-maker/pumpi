import Anthropic from '@anthropic-ai/sdk'
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod'
import type { z } from 'zod'
import { ExplainAnswer, ReviewAnswer, WorkoutAnswer, type WorkoutRequest } from '../../src/ai/contract.ts'
import { HttpError, type Env } from './http.ts'

// Claude im Worker: Der API-Schlüssel bleibt hier (wrangler secret ANTHROPIC_API_KEY). Die App schickt
// nur den Wunschtext, den Übungspool und fertig berechnete Fakten; gerechnet wird weiter in der App.

/** Workout bauen braucht Urteilsvermögen; Rückblick und Erklärung formulieren nur Fakten aus (SPEC 10b: günstiges Modell). */
export const MODEL_WORKOUT = 'claude-opus-5-5'
export const MODEL_TEXT = 'claude-haiku-5-5'

const SYSTEM_WORKOUT = `Du stellst Workouts für eine Krafttrainings-App zusammen. Du bekommst den Wunsch des Nutzers, den Übungspool als JSON und den Stand der letzten 7 Tage.

So trainiert der Nutzer: wenige harte Sätze (0 bis 1 Wiederholung vor dem Versagen), üblich sind 2 Sätze je Übung. Die App steuert über Sätze je Muskelgruppe pro Woche.

Regeln:
- Verwende nur exerciseId aus dem Pool, jede höchstens einmal. Erfinde keine Übungen.
- location: aus dem Wunsch ("zu Hause", "Home", "Gym", "Studio"); ohne Angabe "gym". Nimm nur Übungen, deren locations diesen Ort enthält.
- Dauer: Summe aus sets × minutesPerSet darf die gewünschten Minuten nicht überschreiten. Ohne Zeitangabe etwa 30 Minuten.
- sets: 2, außer der Wunsch sagt etwas anderes (höchstens 4). repMin und repMax aus dem Pool übernehmen, außer der Wunsch nennt einen Bereich.
- Reihenfolge: Grundübungen (compound) vor Isolation, große Muskeln vor kleinen. Stammübungen (staple) bevorzugen.
- status.blocked sind Muskeln, die noch nicht erholt sind: nicht als Hauptmuskel belasten, außer der Wunsch verlangt genau das. Dann in note darauf hinweisen.
- Lässt der Wunsch Freiraum, fülle ihn mit dem, was laut status.volume am weitesten unter dem Ziel liegt.
- name: kurz, höchstens 40 Zeichen, ohne Anführungszeichen.
- note: ein bis zwei Sätze auf Deutsch, per Du: was vom Wunsch nicht ging oder worauf zu achten ist. Sonst leerer String.
- Ist der Wunsch kein Trainingswunsch oder mit dem Pool nicht erfüllbar: exercises leer lassen und in note sagen, warum.`

const SYSTEM_REVIEW = `Du schreibst den Wochenrückblick einer Krafttrainings-App. Du bekommst Fakten als JSON, von der App berechnet: Sätze je Muskelgruppe in den letzten 7 Tagen mit Ziel und Minimum, Trainings, ausgelassene Termine mit Grund, Fortschritt im Block.

Regeln:
- Nur die Fakten verwenden. Erfinde keine Zahlen, Übungen oder Gründe.
- Die Ziele sind eine Ampel, keine Pflicht: Eine Woche mit wenig Zeit ist kein Fehlschlag. Sag nüchtern, was gefehlt hat.
- Empfiehl kein Nachholen: Das Fenster rollt über 7 Tage, altes Defizit verfällt. Höchstens ein Workout pro Tag.
- In einer Deload-Woche (deload: true) sind niedrige Zahlen gewollt.
- fazit: 3 bis 4 Sätze, Deutsch, per Du, ohne Floskeln und ohne Lob zum Einstieg. Nenne die wichtigsten Zahlen.
- tipp: genau ein konkreter Tipp für die nächsten Tage, der aus den Fakten folgt. Ein Satz.`

const SYSTEM_EXPLAIN = `Du erklärst in normalen Worten, warum der Wochenplaner einer Krafttrainings-App die Woche so belegt hat. Du bekommst Fakten als JSON: die Termine mit dem zugeteilten Workout, der Begründung des Planers, den Alternativen und den Warnungen der Woche.

So arbeitet der Planer:
- Er verteilt Workouts so, dass jede Muskelgruppe ihr Wochenziel in Sätzen möglichst erreicht (gezählt über 7 Tage).
- Erholung: Beine mindestens 48 Stunden, Oberkörper-Muskeln mindestens 24 Stunden, mit Uhrzeit gerechnet.
- Beine kommen bevorzugt auf Gym-Termine, weil sie zu Hause kaum ausreichend belastbar sind.
- Höchstens ein Workout pro Tag. Ein Workout muss in die Zeit des Termins passen, sonst fallen Zusatzübungen weg.
- Eine unberührte Standardwoche bekommt den Standardplan. Selbst gewählte Workouts (pinned) lässt der Planer stehen.
- Feste Kurse (Pole Dance, Tanzen) belegt er nicht, rechnet ihre Belastung aber mit.

Regeln:
- Nur die Fakten verwenden, nichts erfinden. Was die Fakten nicht hergeben, lässt du weg.
- Erst ein Satz zur Woche als Ganzes, dann je Termin höchstens ein Satz. Warnungen kurz einordnen.
- Deutsch, per Du, ohne Floskeln. Höchstens 130 Wörter, Fließtext ohne Aufzählungszeichen.`

function client(env: Env): Anthropic {
  if (!env.ANTHROPIC_API_KEY) throw new HttpError('Im Worker ist kein ANTHROPIC_API_KEY gesetzt.', 503)
  return new Anthropic({ apiKey: env.ANTHROPIC_API_KEY, maxRetries: 1, timeout: 50_000 })
}

async function ask<S extends z.ZodType>(env: Env, opts: { model: string; effort: 'low' | 'medium'; maxTokens: number; system: string; user: string; schema: S }): Promise<z.infer<S>> {
  try {
    const answer = await client(env).beta.messages.parse({
      model: opts.model,
      max_tokens: opts.maxTokens,
      system: opts.system,
      // lehnt das Modell ab, versucht es die API mit dem dafür vorgesehenen Ersatzmodell
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort: opts.effort, format: betaZodOutputFormat(opts.schema) },
      messages: [{ role: 'user', content: opts.user }],
    })
    if (answer.stop_reason === 'refusal') throw new HttpError('Das Modell hat die Anfrage abgelehnt.', 422)
    if (answer.stop_reason === 'max_tokens') throw new HttpError('Die Antwort des Modells wurde abgeschnitten.', 502)
    if (!answer.parsed_output) throw new HttpError('Die Antwort des Modells war nicht lesbar.', 502)
    return answer.parsed_output
  } catch (e) {
    if (e instanceof HttpError) throw e
    if (e instanceof Anthropic.AuthenticationError) throw new HttpError('Der ANTHROPIC_API_KEY wird von Anthropic nicht akzeptiert.', 502)
    if (e instanceof Anthropic.RateLimitError) throw new HttpError('Anthropic: Ratenlimit erreicht, gleich noch einmal versuchen.', 429)
    if (e instanceof Anthropic.APIError) throw new HttpError(`Anthropic-Fehler ${e.status ?? ''}: ${e.message}`, 502)
    throw e
  }
}

export function workoutFromText(env: Env, req: WorkoutRequest): Promise<WorkoutAnswer> {
  return ask(env, {
    model: MODEL_WORKOUT,
    effort: 'low',
    maxTokens: 6000,
    system: SYSTEM_WORKOUT,
    user: `Wunsch: ${req.text}\n\nStand der letzten 7 Tage:\n${JSON.stringify(req.status)}\n\nÜbungspool:\n${JSON.stringify(req.pool)}`,
    schema: WorkoutAnswer,
  })
}

export function weekReview(env: Env, facts: unknown): Promise<ReviewAnswer> {
  return ask(env, { model: MODEL_TEXT, effort: 'low', maxTokens: 3000, system: SYSTEM_REVIEW, user: `Fakten:\n${JSON.stringify(facts, null, 1)}`, schema: ReviewAnswer })
}

export function explainPlan(env: Env, facts: unknown): Promise<ExplainAnswer> {
  return ask(env, { model: MODEL_TEXT, effort: 'low', maxTokens: 3000, system: SYSTEM_EXPLAIN, user: `Fakten:\n${JSON.stringify(facts, null, 1)}`, schema: ExplainAnswer })
}
