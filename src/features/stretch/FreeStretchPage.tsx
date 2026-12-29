import { ArrowLeft, Pause, Play } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { db } from '../../db/schema.ts'
import { logStretch } from '../../db/stretch.ts'
import { REGION_LABEL, STRETCH_REGIONS, freePositionId, type StretchRegion } from '../../engine/stretch.ts'
import Stepper from '../../ui/Stepper.tsx'
import { useWakeLock } from '../../ui/useWakeLock.ts'
import { useSimple } from '../../ui/simple.tsx'

function clock(ms: number): string {
  const total = Math.floor(ms / 1000)
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`
}

/** Freies Dehnen ohne feste Positionen: Stoppuhr oder Minuten nachtragen, wahlweise mit Regionen. */
export default function FreeStretchPage() {
  const simple = useSimple()
  const navigate = useNavigate()
  const [regions, setRegions] = useState<StretchRegion[]>([])
  const [minutes, setMinutes] = useState(10)
  /** gemessene Zeit in Millisekunden; `null`, solange die Stoppuhr nie lief */
  const [elapsed, setElapsed] = useState<number | null>(null)
  const [running, setRunning] = useState(false)
  // Zeit bis zur letzten Pause und Beginn des laufenden Abschnitts: die Anzeige rechnet daraus, nicht aus Ticks
  const base = useRef(0)
  const since = useRef(0)
  const startedAt = useRef<Date | null>(null)
  const saving = useRef(false)
  useWakeLock(running)

  useEffect(() => {
    if (!running) return
    const tick = setInterval(() => setElapsed(base.current + Date.now() - since.current), 250)
    return () => clearInterval(tick)
  }, [running])

  function toggle() {
    if (running) {
      base.current += Date.now() - since.current
      setElapsed(base.current)
      setRunning(false)
    } else {
      startedAt.current ??= new Date()
      since.current = Date.now()
      setElapsed(base.current)
      setRunning(true)
    }
  }

  async function save(seconds: number, start: Date) {
    if (saving.current || seconds <= 0) return
    saving.current = true
    // die Zeit verteilt sich gleichmäßig auf die gewählten Regionen
    const held = regions.length
      ? regions.map((r) => ({ positionId: freePositionId(r), seconds: Math.round(seconds / regions.length) }))
      : [{ positionId: freePositionId(), seconds }]
    const session = await logStretch(db, { name: 'Freies Stretching', start, end: new Date(), held })
    navigate(session ? `/training/${session.id}` : '/dehnen', { replace: true })
  }

  const measured = running ? base.current + Date.now() - since.current : (elapsed ?? 0)
  const started = elapsed !== null

  return (
    <div className="space-y-5">
      <div>
        <Link to="/dehnen" className="-ml-2 inline-flex min-h-11 items-center gap-1 px-2 text-sm text-gedimmt">
          <ArrowLeft size={18} aria-hidden /> Zurück
        </Link>
        <h1 className="text-2xl font-bold">Freies Stretching</h1>
        <p className="mt-1 text-sm text-gedimmt">Dehne, was du möchtest. Gezählt wird die Zeit.</p>
      </div>

      <section className="space-y-2">
        <h2 className="ueberschrift">Was dehnst du? (freiwillig)</h2>
        <div className="flex flex-wrap gap-2">
          {STRETCH_REGIONS.map((r) => {
            const on = regions.includes(r)
            return (
              <button
                key={r}
                type="button"
                aria-pressed={on}
                className={`min-h-11 rounded-full px-4 text-sm ${on ? `bg-akzent font-semibold ${simple ? 'text-grund' : 'text-white'}` : 'bg-hoch'}`}
                onClick={() => setRegions(on ? regions.filter((x) => x !== r) : [...regions, r])}
              >
                {REGION_LABEL[r]}
              </button>
            )
          })}
        </div>
        <p className="text-xs text-gedimmt">Mit Auswahl zählt die Zeit auch für die Region, bei mehreren gleichmäßig verteilt.</p>
      </section>

      <section className="karte space-y-4 p-5 text-center">
        <div className={simple ? 'text-sm font-semibold text-gedimmt' : 'text-xs uppercase tracking-wide text-gedimmt'}>{running ? 'Läuft' : started ? 'Pause' : 'Stoppuhr'}</div>
        <div className="text-7xl font-bold tabular-nums">{clock(measured)}</div>
        <button type="button" className="taste-akzent w-full" onClick={toggle}>
          {running ? <Pause size={18} aria-hidden /> : <Play size={18} aria-hidden />} {running ? 'Pause' : started ? 'Weiter' : 'Start'}
        </button>
        {started && (
          <button type="button" className="taste w-full" onClick={() => void save(Math.round(measured / 1000), startedAt.current ?? new Date())}>
            Beenden und speichern
          </button>
        )}
      </section>

      {!started && (
        <section className="space-y-2">
          <h2 className="ueberschrift">Oder nachtragen</h2>
          <div className="karte space-y-3 p-4">
            <div className="flex items-center justify-between gap-3">
              <span className="font-medium">Minuten</span>
              <div className="flex w-40">
                <Stepper value={minutes} step={5} label="Minuten" onChange={(v) => setMinutes(Math.min(180, Math.max(1, Math.round(v))))} />
              </div>
            </div>
            <button type="button" className="taste w-full" onClick={() => void save(minutes * 60, new Date(Date.now() - minutes * 60_000))}>
              Eintragen
            </button>
          </div>
        </section>
      )}
    </div>
  )
}
