import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { beepDue } from '../../ui/beep.ts'
import { notifyRestOver } from '../../ui/notify.ts'
import { useSimple } from '../../ui/simple.tsx'

interface Props {
  endsAt: number
  onAdd: (seconds: number) => void
  /** Mitteilung schicken, wenn die Pause vorbei ist */
  notify?: boolean
  onClose: () => void
}

/**
 * Pausen-Leiste am unteren Rand. Rechnet mit Zeitstempeln, läuft also auch nach einem App-Wechsel richtig.
 * Sie steht in einem eigenen Platz unter dem scrollenden Inhalt (`#leiste-unten` in App.tsx) und verdeckt so nichts.
 */
export default function RestTimer({ endsAt, onAdd, onClose, notify }: Props) {
  const [now, setNow] = useState(() => Date.now())
  const fired = useRef(false)
  const simple = useSimple()

  useEffect(() => {
    const i = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(i)
  }, [])

  const left = Math.ceil((endsAt - now) / 1000)
  const over = left <= 0

  useEffect(() => {
    if (over && !fired.current) {
      fired.current = true
      beepDue()
      navigator.vibrate?.([200, 100, 200])
      if (notify) void notifyRestOver()
    }
  }, [over, notify])

  const mm = Math.floor(Math.max(0, left) / 60)
  const ss = String(Math.max(0, left) % 60).padStart(2, '0')

  const slot = document.getElementById('leiste-unten')
  if (!slot) return null
  return createPortal(
    <div
      role="timer"
      aria-label="Pause"
      className={`mx-3 mb-[max(0.75rem,env(safe-area-inset-bottom))] mt-2 rounded-3xl ${over ? 'border-2 border-gruen bg-gruen text-grund' : simple ? 'border border-rand bg-flaeche' : 'rahmen'}`}
    >
      <div className="flex items-center gap-3 px-4 py-3">
        <div className="flex-1">
          <div className={`${simple ? 'text-sm' : 'text-xs'} ${over ? 'text-grund/80' : 'text-gedimmt'}`}>{over ? 'Pause vorbei' : 'Pause'}</div>
          <div className={`${simple ? 'text-5xl font-semibold' : 'text-3xl font-bold'} tabular-nums leading-none`}>{over ? 'Weiter' : `${mm}:${ss}`}</div>
        </div>
        {!over && (
          <>
            <button type="button" onClick={() => onAdd(-15)} aria-label="Pause um 15 Sekunden kürzen" className="taste px-3">
              −15
            </button>
            <button type="button" onClick={() => onAdd(30)} aria-label="Pause um 30 Sekunden verlängern" className="taste px-3">
              +30
            </button>
          </>
        )}
        <button type="button" onClick={onClose} className={over ? 'taste bg-grund/20 text-grund' : 'taste'}>
          {over ? 'OK' : 'Weiter'}
        </button>
      </div>
    </div>,
    slot,
  )
}
