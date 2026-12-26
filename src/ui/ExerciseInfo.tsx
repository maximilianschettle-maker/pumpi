import { Info, X } from 'lucide-react'
import { useState } from 'react'
import { createPortal } from 'react-dom'
import { METHOD_LABEL } from '../engine/flex.ts'
import { EXERCISE_INFO } from '../exerciseInfo/info.ts'
import { FLEX_FIGURES, FLEX_FIGURE_OF } from '../exerciseInfo/flexFigures.ts'
import { FIGURES } from '../exerciseInfo/poses.ts'
import { MUSCLE_SHORT } from '../seed/exercises.ts'
import type { Exercise } from '../types.ts'
import ExerciseFigure from './ExerciseFigure.tsx'
import { EQUIPMENT_LABEL } from './labels.ts'

/** Anleitung zu einer Übung: Skizzen, Ablauf und Hinweis. Für eigene Übungen gibt es nur die Muskeln. */
export function ExerciseInfoSheet({ exercise, onClose }: { exercise: Exercise; onClose: () => void }) {
  // Flexibility-Übungen bringen ihre Anleitung selbst mit; die Skizze kommt aus den gemeinsamen Grundhaltungen
  const flex = exercise.flex
  const drawn = EXERCISE_INFO[exercise.id]
  const info: { how: string[]; cue: string } | undefined = drawn ?? (flex ? { how: flex.how, cue: flex.cue } : undefined)
  const frames = drawn ? FIGURES[drawn.fig] : (FLEX_FIGURES[FLEX_FIGURE_OF[exercise.id] ?? ''] ?? [])
  // Bilder ohne eigene Unterschrift heißen der Reihe nach Start, Mitte, Ende
  const plain = frames.map((f, n) => (f.label ? -1 : n)).filter((n) => n >= 0)
  const caption = (n: number) => (plain.length === 1 ? (frames.length === 1 ? 'Halten' : 'Ablauf') : n === plain[0] ? 'Start' : n === plain[plain.length - 1] ? 'Ende' : 'Mitte')
  return createPortal(
    <div className="fixed inset-0 z-50 flex flex-col justify-end bg-black/60" role="dialog" aria-modal="true" aria-label={`Anleitung: ${exercise.name}`} onClick={onClose}>
      <div className="mx-auto flex max-h-[90%] w-full max-w-xl flex-col rounded-t-2xl border-t border-rand bg-grund" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-2 px-4 pt-4">
          <div className="min-w-0">
            <div className="text-xs text-gedimmt">So geht die Übung</div>
            <div className="font-semibold leading-snug">{exercise.name}</div>
          </div>
          <button type="button" onClick={onClose} aria-label="Schließen" className="-mr-2 -mt-2 flex h-11 w-11 shrink-0 items-center justify-center text-gedimmt">
            <X size={22} aria-hidden />
          </button>
        </div>
        <div className="space-y-4 overflow-y-auto px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-3">
          {frames.length > 0 && (
            <div className="karte flex justify-center gap-1 p-2">
              {frames.map((pose, n) => (
                <figure key={n} className="w-1/3 max-w-[9rem]">
                  <ExerciseFigure pose={pose} className="w-full" />
                  <figcaption className="px-1 pb-1 text-center text-[11px] leading-tight text-gedimmt">{pose.label ?? caption(n)}</figcaption>
                </figure>
              ))}
            </div>
          )}
          {info ? (
            <>
              <ol className="space-y-2 text-sm">
                {info.how.map((step, n) => (
                  <li key={n} className="flex gap-3">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-hoch text-xs font-semibold text-akzent">{n + 1}</span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>
              <p className="karte border-akzent/50 p-3 text-sm">
                <span className="font-semibold text-akzent">Achte auf: </span>
                {info.cue}
              </p>
              {flex?.caution && (
                <p className="karte border-gelb/50 p-3 text-sm">
                  <span className="font-semibold text-gelb">Sicherheit: </span>
                  {flex.caution}
                </p>
              )}
            </>
          ) : (
            <p className="text-sm text-gedimmt">Für diese Übung gibt es noch keine Anleitung.</p>
          )}
          {flex && (
            <div className="space-y-1.5 text-xs text-gedimmt">
              <p>
                {flex.methods.map((m) => METHOD_LABEL[m]).join(' · ')} · Technik {flex.level} von 5 · Belastung {flex.load} von 5
              </p>
              {flex.stretched.length > 0 && <p>Gedehnt: {flex.stretched.map((m) => MUSCLE_SHORT[m]).join(', ')}. {exercise.primaryMuscles.length + exercise.secondaryMuscles.length > 0 ? 'Aktiv arbeiten:' : 'Kein Muskel arbeitet aktiv, die Übung zählt nicht als Satz.'}</p>}
            </div>
          )}
          <div className="flex flex-wrap gap-1.5">
            {exercise.primaryMuscles.map((m) => (
              <span key={m} className="chip text-schrift">
                {MUSCLE_SHORT[m]}
              </span>
            ))}
            {exercise.secondaryMuscles.map((m) => (
              <span key={m} className="chip">
                {MUSCLE_SHORT[m]}
              </span>
            ))}
            <span className="chip">{EQUIPMENT_LABEL[exercise.equipment]}</span>
          </div>
          {drawn && <p className="text-[11px] text-gedimmt">Die Skizzen sind vereinfacht und zeigen nur den groben Ablauf. Hell: Hauptmuskeln, grau: Nebenmuskeln.</p>}
        </div>
      </div>
    </div>,
    document.body,
  )
}

/** Kleiner Info-Knopf neben einer Übung; öffnet die Anleitung. */
export default function InfoButton({ exercise, className = '' }: { exercise: Exercise; className?: string }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button
        type="button"
        aria-label={`Anleitung für ${exercise.name}`}
        onClick={(e) => {
          e.stopPropagation()
          setOpen(true)
        }}
        className={`flex h-10 w-10 shrink-0 items-center justify-center text-gedimmt active:opacity-70 ${className}`}
      >
        <Info size={18} aria-hidden />
      </button>
      {open && <ExerciseInfoSheet exercise={exercise} onClose={() => setOpen(false)} />}
    </>
  )
}
