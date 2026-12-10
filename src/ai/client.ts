import { useEffect, useState } from 'react'
import type { z } from 'zod'

// Zugang zum KI-Worker. URL und Token liegen nur auf diesem Gerät (localStorage), nicht in der
// Datenbank: so landen sie weder im Backup noch im CSV-Export.

/**
 * Hauptschalter für das KI-Modul. Aus heißt: kein Abschnitt unter Daten, keine KI-Knöpfe, kein Aufruf.
 * Der Code und der Worker bleiben liegen, bis das Modul fertig eingerichtet wird (SPEC 10b).
 */
export const AI_ENABLED: boolean = false

const KEY = 'pumpi.ki'

export interface AiConfig {
  url: string
  token: string
}

export function loadAiConfig(): AiConfig | null {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? 'null')
    if (typeof raw?.url === 'string' && typeof raw?.token === 'string' && raw.url && raw.token) return { url: raw.url, token: raw.token }
  } catch {
    // unlesbar: wie nicht eingerichtet
  }
  return null
}

export function saveAiConfig(config: AiConfig | null): void {
  if (config) localStorage.setItem(KEY, JSON.stringify({ url: config.url.trim().replace(/\/+$/, ''), token: config.token.trim() }))
  else localStorage.removeItem(KEY)
}

export class AiError extends Error {}

/** Fragt den Worker. Eine Antwort, die nicht zum Schema passt, gilt als Fehler und wird nicht übernommen. */
export async function aiCall<S extends z.ZodType>(path: string, schema: S, body?: unknown, config = loadAiConfig()): Promise<z.infer<S>> {
  if (!AI_ENABLED) throw new AiError('Die KI ist in dieser Version abgeschaltet.')
  if (!config) throw new AiError('Die KI ist nicht eingerichtet (Daten → KI).')
  if (typeof navigator !== 'undefined' && navigator.onLine === false) throw new AiError('Kein Netz. Die KI braucht eine Verbindung, alles andere läuft weiter.')
  let res: Response
  try {
    res = await fetch(config.url + path, {
      method: body === undefined ? 'GET' : 'POST',
      headers: { Authorization: `Bearer ${config.token}`, ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(60_000),
    })
  } catch {
    throw new AiError('Der KI-Worker ist nicht erreichbar. Prüfe die Adresse und deine Verbindung.')
  }
  const data: unknown = await res.json().catch(() => null)
  if (!res.ok) {
    const text = (data as { fehler?: unknown } | null)?.fehler
    throw new AiError(typeof text === 'string' ? text : `Der KI-Worker antwortet mit Fehler ${res.status}.`)
  }
  const parsed = schema.safeParse(data)
  if (!parsed.success) throw new AiError('Die Antwort der KI war unvollständig und wurde verworfen.')
  return parsed.data
}

/** Ist die KI auf diesem Gerät eingerichtet, und gibt es gerade Netz? */
export function useAiStatus(): { configured: boolean; online: boolean } {
  const [configured] = useState(() => AI_ENABLED && loadAiConfig() !== null)
  const [online, setOnline] = useState(() => navigator.onLine !== false)
  useEffect(() => {
    const update = () => setOnline(navigator.onLine !== false)
    window.addEventListener('online', update)
    window.addEventListener('offline', update)
    return () => {
      window.removeEventListener('online', update)
      window.removeEventListener('offline', update)
    }
  }, [])
  return { configured, online }
}

/** Ein Aufruf mit Lade- und Fehlerzustand. */
export function useAiCall<T>() {
  const [state, setState] = useState<{ busy: boolean; error?: string; data?: T }>({ busy: false })
  async function run(call: () => Promise<T>): Promise<void> {
    setState({ busy: true })
    try {
      setState({ busy: false, data: await call() })
    } catch (e) {
      setState({ busy: false, error: e instanceof AiError ? e.message : 'Das hat nicht geklappt. Versuch es gleich noch einmal.' })
    }
  }
  return { ...state, run, reset: () => setState({ busy: false }) }
}
