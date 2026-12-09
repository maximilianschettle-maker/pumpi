import { Minus, Plus } from 'lucide-react'
import { useState } from 'react'

function format(n: number): string {
  return (Math.round(n * 100) / 100).toString().replace('.', ',')
}

interface Props {
  value: number
  step: number
  label: string
  onChange: (value: number) => void
  /** Anteil an der Zeilenbreite, z. B. 'flex-[1.4]' für das Gewicht */
  grow?: string
}

/** Zahl mit großen +/- Tasten. Tippen auf die Zahl öffnet die Zifferntastatur. */
export default function Stepper({ value, step, label, onChange, grow = 'flex-1' }: Props) {
  const [text, setText] = useState<string | null>(null)

  function commit() {
    if (text === null) return
    const v = Number.parseFloat(text.replace(',', '.'))
    if (Number.isFinite(v) && v >= 0) onChange(v)
    setText(null)
  }
  const bump = (dir: 1 | -1) => onChange(Math.max(0, Math.round((value + dir * step) * 100) / 100))

  return (
    <div className={`flex h-12 min-w-0 ${grow} items-stretch overflow-hidden rounded-xl bg-hoch`}>
      <button type="button" aria-label={`${label} verringern`} onClick={() => bump(-1)} className="flex w-8 shrink-0 items-center justify-center text-gedimmt active:bg-rand min-[400px]:w-10">
        <Minus size={18} aria-hidden />
      </button>
      <input
        inputMode="decimal"
        aria-label={label}
        value={text ?? format(value)}
        onFocus={(e) => {
          setText(format(value))
          e.target.select()
        }}
        onChange={(e) => setText(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
        className="w-full min-w-0 bg-transparent text-center text-base font-semibold min-[400px]:text-lg tabular-nums focus:outline-none"
      />
      <button type="button" aria-label={`${label} erhöhen`} onClick={() => bump(1)} className="flex w-8 shrink-0 items-center justify-center text-gedimmt active:bg-rand min-[400px]:w-10">
        <Plus size={18} aria-hidden />
      </button>
    </div>
  )
}
