// Antworten, CORS, Zugangsschutz und Zeitlimit des Workers.

export interface Env {
  /** Zugangs-Token der App (wrangler secret). Ohne Token beantwortet der Worker nichts. */
  PUMPI_TOKEN?: string
  /** Anthropic-Schlüssel (wrangler secret) */
  ANTHROPIC_API_KEY?: string
}

const ALLOWED_ORIGINS = ['https://maximilianschettle-maker.github.io']

export function corsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get('Origin') ?? ''
  const allowed = ALLOWED_ORIGINS.includes(origin) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)
  return {
    'Access-Control-Allow-Origin': allowed ? origin : ALLOWED_ORIGINS[0],
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Authorization, Content-Type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  }
}

export function json(req: Request, data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...corsHeaders(req) } })
}

export class HttpError extends Error {
  status: number
  constructor(text: string, status: number) {
    super(text)
    this.status = status
  }
}

export function errorResponse(req: Request, e: unknown): Response {
  if (e instanceof HttpError) return json(req, { fehler: e.message }, e.status)
  return json(req, { fehler: `Worker-Fehler: ${e instanceof Error ? e.message : String(e)}` }, 500)
}

async function sha256(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

/** Vergleicht über Hashes, damit die Antwortzeit nichts über das Token verrät. */
export async function requireToken(req: Request, env: Env): Promise<void> {
  if (!env.PUMPI_TOKEN) throw new HttpError('Im Worker ist kein PUMPI_TOKEN gesetzt.', 503)
  const given = /^Bearer (.+)$/.exec(req.headers.get('Authorization') ?? '')?.[1] ?? ''
  if (!given || (await sha256(given)) !== (await sha256(env.PUMPI_TOKEN))) throw new HttpError('Token fehlt oder ist falsch.', 401)
}

/** Antwortet spätestens nach `ms` mit 504, statt mit einer Cloudflare-Fehlerseite ohne CORS-Header abzubrechen. */
export async function withTimeout<T>(work: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | null = null
  const limit = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new HttpError(`Zeitüberschreitung nach ${Math.round(ms / 1000)} Sekunden.`, 504)), ms)
  })
  try {
    return await Promise.race([work, limit])
  } finally {
    if (timer !== null) clearTimeout(timer)
  }
}
