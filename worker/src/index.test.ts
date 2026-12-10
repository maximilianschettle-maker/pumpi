import { describe, expect, it } from 'vitest'
import worker from './index.ts'

const call = (path: string, init: RequestInit = {}, env = { PUMPI_TOKEN: 'geheim' }) => worker.fetch(new Request(`https://w.example${path}`, init), env)
const auth = { Authorization: 'Bearer geheim' }

describe('Worker', () => {
  it('ohne oder mit falschem Token gibt es nichts', async () => {
    expect((await call('/api/status')).status).toBe(401)
    expect((await call('/api/status', { headers: { Authorization: 'Bearer falsch' } })).status).toBe(401)
    // ohne gesetztes Token bleibt der Worker zu, auch für leere Token
    expect((await call('/api/status', { headers: { Authorization: 'Bearer ' } }, {} as never)).status).toBe(503)
  })

  it('Status meldet, ob der Anthropic-Schlüssel gesetzt ist', async () => {
    const res = await call('/api/status', { headers: auth })
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ ok: true, ki: false })
  })

  it('prüft die Anfrage, bevor Claude gefragt wird', async () => {
    const post = (path: string, data: unknown) => call(path, { method: 'POST', headers: auth, body: typeof data === 'string' ? data : JSON.stringify(data) })
    expect((await post('/api/workout', 'kein json')).status).toBe(400)
    expect((await post('/api/workout', { text: 'Brust', pool: [] })).status).toBe(400)
    expect((await post('/api/rueckblick', { facts: { a: 'x'.repeat(70_000) } })).status).toBe(413)
    // gültige Anfrage, aber kein Schlüssel im Worker
    const res = await post('/api/rueckblick', { facts: { trainings: 3 } })
    expect(res.status).toBe(503)
    expect(((await res.json()) as { fehler: string }).fehler).toContain('ANTHROPIC_API_KEY')
    expect((await post('/api/unbekannt', {})).status).toBe(404)
  })

  it('CORS: Vorabfrage ohne Token, nur bekannte Herkunft', async () => {
    const res = await call('/api/workout', { method: 'OPTIONS', headers: { Origin: 'https://boese.example' } })
    expect(res.status).toBe(204)
    expect(res.headers.get('Access-Control-Allow-Origin')).toBe('https://maximilianschettle-maker.github.io')
    const local = await call('/api/status', { headers: { ...auth, Origin: 'http://localhost:5173' } })
    expect(local.headers.get('Access-Control-Allow-Origin')).toBe('http://localhost:5173')
  })
})
