import { useState } from 'react'
import { AiError, aiCall, loadAiConfig, saveAiConfig } from '../../ai/client.ts'
import { StatusAnswer } from '../../ai/contract.ts'

/** Zugang zum optionalen KI-Worker. Ohne ihn fehlt nur die KI, alles andere läuft. */
export default function AiSection() {
  const [saved, setSaved] = useState(() => loadAiConfig())
  const [url, setUrl] = useState(saved?.url ?? '')
  const [token, setToken] = useState(saved?.token ?? '')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)

  const valid = /^https?:\/\/\S+$/.test(url.trim()) && token.trim().length >= 8

  async function connect() {
    const config = { url: url.trim().replace(/\/+$/, ''), token: token.trim() }
    setBusy(true)
    setMessage(null)
    try {
      const status = await aiCall('/api/status', StatusAnswer, undefined, config)
      saveAiConfig(config)
      setSaved(config)
      setMessage(
        status.ki
          ? { ok: true, text: 'Verbunden. Die KI-Knöpfe findest du unter „Neues Workout", in den Stats und in der Woche.' }
          : { ok: false, text: 'Der Worker antwortet, aber dort fehlt der ANTHROPIC_API_KEY. Gespeichert ist der Zugang trotzdem.' },
      )
    } catch (e) {
      setMessage({ ok: false, text: e instanceof AiError ? e.message : 'Verbindung fehlgeschlagen.' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="space-y-3">
      <h2 className="ueberschrift">KI (optional)</h2>
      <div className="karte space-y-3 p-4">
        <p className="text-sm text-gedimmt">
          Mit einem eigenen kleinen Server (Cloudflare Worker) kann Claude Workouts aus einem Satz bauen, die Woche zusammenfassen und den
          Plan erklären. Gerechnet wird weiter in der App. Adresse und Token bleiben auf diesem Gerät und stehen in keinem Backup.
        </p>
        <label className="block">
          <span className="mb-1 block text-xs text-gedimmt">Adresse des Workers</span>
          <input className="feld" type="url" inputMode="url" autoComplete="off" placeholder="https://pumpi-ki.….workers.dev" value={url} onChange={(e) => setUrl(e.target.value)} />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs text-gedimmt">Token</span>
          <input className="feld" type="password" autoComplete="off" value={token} onChange={(e) => setToken(e.target.value)} />
        </label>
        <button type="button" className="taste-akzent w-full" disabled={!valid || busy} onClick={() => void connect()}>
          {busy ? 'Prüfe …' : saved ? 'Speichern und erneut prüfen' : 'Verbinden'}
        </button>
        {saved && (
          <button
            type="button"
            className="taste w-full text-gedimmt"
            onClick={() => {
              saveAiConfig(null)
              setSaved(null)
              setUrl('')
              setToken('')
              setMessage({ ok: true, text: 'Zugang entfernt. Die KI-Knöpfe sind wieder ausgeblendet.' })
            }}
          >
            Zugang entfernen
          </button>
        )}
        {message && <p className={`text-sm ${message.ok ? 'text-gruen' : 'text-rot'}`}>{message.text}</p>}
      </div>
    </section>
  )
}
