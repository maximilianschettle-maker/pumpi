// Cloudflare Worker für Pumpi: reicht Anfragen der App an Claude weiter. Die App läuft ohne ihn vollständig.
//
//   GET  /api/status                 Token prüfen, meldet ob der Anthropic-Schlüssel gesetzt ist
//   POST /api/workout {text, pool, status}   Workout aus einem Wunschtext, nur mit Übungen aus dem Pool
//   POST /api/rueckblick {facts}     Wochenrückblick in Klartext
//   POST /api/erklaerung {facts}     „Warum so geplant?" in Klartext
//
// Jede Anfrage braucht `Authorization: Bearer <PUMPI_TOKEN>`.

import type { z } from 'zod'
import { FactsRequest, WorkoutRequest } from '../../src/ai/contract.ts'
import { HttpError, corsHeaders, errorResponse, json, requireToken, withTimeout, type Env } from './http.ts'
import { explainPlan, weekReview, workoutFromText } from './ki.ts'

const MAX_BODY = 60_000
const TIMEOUT_MS = 55_000

async function body<S extends z.ZodType>(req: Request, schema: S): Promise<z.infer<S>> {
  const text = await req.text()
  if (text.length > MAX_BODY) throw new HttpError('Anfrage zu groß.', 413)
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    throw new HttpError('Anfrage ist kein JSON.', 400)
  }
  const parsed = schema.safeParse(data)
  if (!parsed.success) throw new HttpError('Anfrage hat nicht die erwartete Form.', 400)
  return parsed.data
}

async function handle(req: Request, env: Env, path: string): Promise<Response> {
  await requireToken(req, env)
  if (path === '/api/status' && req.method === 'GET') return json(req, { ok: true, ki: !!env.ANTHROPIC_API_KEY })
  if (req.method === 'POST') {
    if (path === '/api/workout') return json(req, await workoutFromText(env, await body(req, WorkoutRequest)))
    if (path === '/api/rueckblick') return json(req, await weekReview(env, (await body(req, FactsRequest)).facts))
    if (path === '/api/erklaerung') return json(req, await explainPlan(env, (await body(req, FactsRequest)).facts))
  }
  throw new HttpError('Nicht gefunden.', 404)
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders(req) })
    try {
      return await withTimeout(handle(req, env, new URL(req.url).pathname), TIMEOUT_MS)
    } catch (e) {
      return errorResponse(req, e)
    }
  },
} satisfies ExportedHandler<Env>
