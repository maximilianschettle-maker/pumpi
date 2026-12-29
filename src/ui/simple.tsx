// Bausteine der einfachen Ansicht „Warm & Focused" (SPEC 20). Nur dort einsetzen, wo `useSimple()` wahr ist:
// die ausführliche Ansicht bleibt, wie sie ist.
import type { ReactNode } from 'react'
import { useSettings } from '../db/hooks.ts'
import type { SportId } from '../types.ts'

/** Wahr, wenn im Profil die einfache Ansicht gewählt ist. */
export function useSimple(): boolean {
  return useSettings()?.simpleView === true
}

/** Dezente Kennfarbe je Sportart (Streifen, Punkte, kleine Akzente; nie als Vollfläche). */
export const SPORT_COLOR: Record<SportId, string> = {
  kraft: '#F0894E',
  calisthenics: '#4AA3FF',
  stretching: '#F6CB85',
  pole: '#8C6FE0',
  tanzen: '#F0894E',
  akrobatik: '#8C6FE0',
}

export function sportColor(sport: SportId | undefined | null): string {
  return (sport && SPORT_COLOR[sport]) || '#B4B9C1'
}

/** 4 px breiter Farbstreifen links an einer Zeile; die Eltern-Zeile braucht `flex`. */
export function SportStripe({ sport, className = '' }: { sport: SportId | undefined | null; className?: string }) {
  return <span aria-hidden className={`w-1 shrink-0 self-stretch rounded-full ${className}`} style={{ backgroundColor: sportColor(sport) }} />
}

/**
 * Warme Fokuskarte: die eine Sache, um die es auf dem Bildschirm geht. Dunkle Schrift auf warmem Verlauf.
 * Darin Tasten mit `taste-dunkel` (Hauptaktion) oder `taste-fokus-neben` (Nebenaktion) verwenden.
 */
export function FocusCard({ label, title, children, className = '' }: { label?: string; title: ReactNode; children?: ReactNode; className?: string }) {
  return (
    <section className={`fokus ${className}`}>
      {label && <p className="text-sm font-semibold opacity-80">{label}</p>}
      <h2 className="text-2xl font-semibold leading-tight">{title}</h2>
      {children}
    </section>
  )
}

export interface ChoiceOption<T extends string | number> {
  value: T
  /** Bezeichnung oben, z. B. „Kurz" */
  label: string
  /** große Zahl oder kurzes Wort in der Mitte, z. B. „25" */
  big: string
  /** Einheit unten, z. B. „Min." */
  unit?: string
}

/** Auswahl aus gleich großen, ganz antippbaren Karten (Kurz / Normal / Lang, Warm-up-Dauer). */
export function ChoiceCards<T extends string | number>({
  options,
  value,
  onChange,
  label,
}: {
  options: ChoiceOption<T>[]
  value: T | null
  onChange: (value: T) => void
  label: string
}) {
  return (
    <div role="group" aria-label={label} className="grid gap-2" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
      {options.map((o) => {
        const active = o.value === value
        return (
          <button
            key={String(o.value)}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(o.value)}
            className={`flex min-h-[4.5rem] flex-col items-center justify-center rounded-2xl px-1 py-2 active:opacity-70 ${
              active ? 'bg-akzent text-grund' : 'bg-hoch text-schrift'
            }`}
          >
            <span className={`text-xs font-semibold ${active ? '' : 'text-gedimmt'}`}>{o.label}</span>
            <span className="text-2xl font-semibold leading-tight tabular-nums">{o.big}</span>
            {o.unit && <span className={`text-xs ${active ? '' : 'text-gedimmt'}`}>{o.unit}</span>}
          </button>
        )
      })}
    </div>
  )
}
