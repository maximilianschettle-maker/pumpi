import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { beepDue } from '../../ui/beep.ts'
import { useSimple } from '../../ui/simple.tsx'

interface Props {
  /** was gerade läuft, z. B. der Name der Übung */
  label: string
  /** Zeitpunkt, an dem die Uhr losläuft (nach dem Vorlauf zum Hinstellen) */
  startAt: number
  /** Ziel in Sekunden */
  target: number
  /**
   * 'hold': zählt hoch, bis man stoppt (Halteübungen); die gestoppte Zeit wird eingetragen.
   * 'countdown': läuft von der Vorgabe herunter und ist dann von selbst fertig (Warm-up).
   */
  mode: 'hold' | 'countdown'
  /** Zweizeilig: oben der volle Name (mit Seite), unten Zeit und Tasten. Für lange Namen der Flexibility-Übungen. */
  stacked?: boolean
  onDone: (seconds: number) => void
  onCancel: () => void
}

const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

/**
 * Stoppuhr-Leiste am unteren Rand, am selben Platz wie die Pause. Rechnet mit Zeitstempeln,
 * läuft also auch nach einem App-Wechsel richtig. Die Töne plant, wer die Uhr startet; die Leiste sorgt nur dafür,
 * dass ein fälliger Ton auch wirklich erklingt.
 */
export default function Stopwatch({ label, startAt, target, mode, stacked, onDone, onCancel }: Props) {
  const [now, setNow] = useState(() => Date.now())
  const fired = useRef(false)
  const simple = useSimple()

  useEffect(() => {
    const i = setInterval(() => setNow(Date.now()), 200)
    return () => clearInterval(i)
  }, [])

  const lead = Math.ceil((startAt - now) / 1000)
  const waiting = lead > 0
  const elapsed = Math.max(0, Math.floor((now - startAt) / 1000))
  const reached = !waiting && elapsed >= target

  // der Ton zum Loslaufen: vorgeplant; hängt der Audio-Takt hinterher, erklingt er jetzt
  useEffect(() => {
    if (!waiting) beepDue()
  }, [waiting])

  useEffect(() => {
    if (!reached || fired.current) return
    fired.current = true
    // vor onDone: wer die Uhr danach schließt oder die nächste startet, nimmt den Ton sonst wieder zurück
    beepDue()
    navigator.vibrate?.([200, 100, 200])
    if (mode === 'countdown') onDone(target)
  }, [reached, mode, target, onDone])

  const slot = document.getElementById('leiste-unten')
  if (!slot) return null
  if (stacked) {
    // „Links · Name" bzw. „Rechts · Name": die Seite steht als eigenes Feld vorn, der Name darf zwei Zeilen brauchen
    const [side, ...rest] = /^(Links|Rechts) · /.test(label) ? label.split(' · ') : ['', label]
    const name = rest.join(' · ')
    const dim = reached ? 'text-grund/80' : 'text-gedimmt'
    if (simple) {
      // Einfache Ansicht: großer Countdown in einem ruhigen Ring, der warm abläuft. Nur Anzeige, Ablauf und Töne wie oben.
      const size = 148
      const stroke = 6
      const r = (size - stroke) / 2
      const round = 2 * Math.PI * r
      // genauer als die Sekundenanzeige, damit der Ring gleichmäßig läuft
      const part = waiting || target <= 0 ? 0 : Math.min(1, Math.max(0, (now - startAt) / 1000 / target))
      const shown = mode === 'hold' ? part : 1 - part
      return createPortal(
        <div
          role="timer"
          aria-label={`Stoppuhr ${label}`}
          className={`mx-3 mb-[max(0.75rem,env(safe-area-inset-bottom))] mt-2 rounded-3xl border ${reached ? 'border-gruen bg-gruen text-grund' : 'border-rand bg-flaeche'}`}
        >
          <div className="space-y-3 px-4 py-4">
            <div className="text-center">
              {side && <div className={`text-sm font-semibold ${reached ? '' : 'text-akzent'}`}>{side === 'Links' ? 'Linke Seite' : 'Rechte Seite'}</div>}
              <div className="text-base font-semibold leading-snug">{waiting ? `Mach dich bereit: ${name}` : name}</div>
            </div>
            <div className="relative mx-auto" style={{ width: size, height: size }}>
              <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden>
                <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} stroke={reached ? 'rgba(10,10,11,0.2)' : 'rgba(255,255,255,0.10)'} />
                <circle
                  cx={size / 2}
                  cy={size / 2}
                  r={r}
                  fill="none"
                  strokeWidth={stroke}
                  strokeLinecap="round"
                  stroke={reached ? '#0A0A0B' : '#F0894E'}
                  strokeDasharray={round}
                  strokeDashoffset={round * (1 - (reached ? 1 : shown))}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center leading-none">
                <span className="text-5xl font-semibold tabular-nums">{waiting ? lead : clock(mode === 'hold' ? elapsed : Math.max(0, target - elapsed))}</span>
                <span className={`mt-1.5 whitespace-nowrap text-xs ${dim}`}>
                  {waiting ? 'gleich geht es los' : reached ? 'Ziel erreicht' : `${mode === 'hold' ? 'Ziel' : 'von'} ${target < 60 ? `${target} Sek.` : clock(target)}`}
                </span>
              </div>
            </div>
            <div className={`grid gap-2 ${waiting ? '' : 'grid-cols-2'}`}>
              <button type="button" onClick={onCancel} className={reached ? 'taste bg-grund/20 text-grund' : 'taste'}>
                Abbrechen
              </button>
              {!waiting && (
                <button type="button" onClick={() => onDone(elapsed)} className={reached ? 'taste bg-grund/20 text-grund' : 'taste-akzent'}>
                  {mode === 'hold' ? 'Stopp' : 'Fertig'}
                </button>
              )}
            </div>
          </div>
        </div>,
        slot,
      )
    }
    return createPortal(
      <div role="timer" aria-label={`Stoppuhr ${label}`} className={`mx-3 mb-[max(0.75rem,env(safe-area-inset-bottom))] mt-2 rounded-3xl ${reached ? 'border-2 border-gruen bg-gruen text-grund' : 'rahmen'}`}>
        <div className="space-y-2 px-4 py-3">
          <div className="flex items-start gap-2">
            {side && <span className={`shrink-0 rounded-lg px-2 py-0.5 text-sm font-bold ${reached ? 'bg-grund/20' : 'bg-akzent text-grund'}`}>{side}</span>}
            <span className="line-clamp-2 min-w-0 flex-1 text-sm font-medium leading-snug">{waiting ? `Mach dich bereit: ${name}` : name}</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="min-w-0 flex-1 leading-none">
              <span className="text-4xl font-bold tabular-nums">{waiting ? lead : clock(mode === 'hold' ? elapsed : Math.max(0, target - elapsed))}</span>
              <div className={`mt-1 whitespace-nowrap text-xs ${dim}`}>
                {waiting ? 'gleich geht es los' : reached ? 'Ziel erreicht' : `${mode === 'hold' ? 'Ziel' : 'von'} ${target < 60 ? `${target} Sek.` : clock(target)}`}
              </div>
            </div>
            <button type="button" onClick={onCancel} className={`shrink-0 ${reached ? 'taste bg-grund/20 text-grund' : 'taste'}`}>
              Abbrechen
            </button>
            {!waiting && (
              <button type="button" onClick={() => onDone(elapsed)} className={`shrink-0 ${reached ? 'taste bg-grund/20 text-grund' : 'taste-akzent'}`}>
                {mode === 'hold' ? 'Stopp' : 'Fertig'}
              </button>
            )}
          </div>
        </div>
      </div>,
      slot,
    )
  }
  return createPortal(
    <div role="timer" aria-label={`Stoppuhr ${label}`} className={`mx-3 mb-[max(0.75rem,env(safe-area-inset-bottom))] mt-2 rounded-3xl ${reached ? 'border-2 border-gruen bg-gruen text-grund' : 'rahmen'}`}>
      <div className="flex items-center gap-3 px-4 py-3">
        <div className="min-w-0 flex-1">
          <div className={`truncate text-xs ${reached ? 'text-grund/80' : 'text-gedimmt'}`}>{waiting ? `Mach dich bereit: ${label}` : reached ? 'Ziel erreicht' : label}</div>
          <div className="flex items-baseline gap-2 leading-none">
            <span className="text-3xl font-bold tabular-nums">{waiting ? lead : clock(mode === 'hold' ? elapsed : Math.max(0, target - elapsed))}</span>
            <span className={`whitespace-nowrap text-xs ${reached ? 'text-grund/80' : 'text-gedimmt'}`}>{mode === 'hold' ? 'Ziel' : 'von'} {target < 60 ? `${target} Sek.` : clock(target)}</span>
          </div>
        </div>
        <button type="button" onClick={onCancel} className={reached ? 'taste bg-grund/20 text-grund' : 'taste'}>
          Abbrechen
        </button>
        {!waiting && (
          <button type="button" onClick={() => onDone(elapsed)} className={reached ? 'taste bg-grund/20 text-grund' : 'taste-akzent'}>
            {mode === 'hold' ? 'Stopp' : 'Fertig'}
          </button>
        )}
      </div>
    </div>,
    slot,
  )
}
