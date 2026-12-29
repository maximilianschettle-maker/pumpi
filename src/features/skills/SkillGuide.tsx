import { Check, ChevronDown, ShieldAlert } from 'lucide-react'
import { useState } from 'react'
import { EXERCISE_INFO } from '../../exerciseInfo/info.ts'
import { FIGURES } from '../../exerciseInfo/poses.ts'
import type { Skill } from '../../sports/skills.ts'
import type { Exercise } from '../../types.ts'
import ExerciseFigure from '../../ui/ExerciseFigure.tsx'
import { ExerciseInfoSheet } from '../../ui/ExerciseInfo.tsx'
import { useSimple } from '../../ui/simple.tsx'

/** Skizze der Stufe: das letzte Bild der Übung zeigt die Haltung, um die es geht. */
export function StageFigure({ exerciseId }: { exerciseId: string }) {
  const frames = FIGURES[EXERCISE_INFO[exerciseId]?.fig ?? ''] ?? []
  const pose = frames[frames.length - 1]
  return pose ? <ExerciseFigure pose={pose} className="h-14 w-14 shrink-0" /> : <span className="h-14 w-14 shrink-0" />
}

/**
 * Die Leiter eines Skills für Einsteiger: je Stufe Skizze, Name, was genau zu tun ist und das Ziel für den Aufstieg.
 * Ein Tipp auf die Stufe zeigt die ganze Anleitung der Übung. `current` hebt die aktuelle Stufe hervor (fehlt in der Bibliothek),
 * `onPick` macht die Stufen wählbar (Einstieg in der Bibliothek).
 */
export function SkillLadder({ skill, exercises, current, picked, onPick }: { skill: Skill; exercises: Map<string, Exercise>; current?: number; picked?: number; onPick?: (index: number) => void }) {
  const [info, setInfo] = useState<Exercise>()
  const simple = useSimple()
  return (
    <>
      <ol className="divide-y divide-rand">
        {skill.stages.map((s, i) => {
          const ex = exercises.get(s.exerciseId)
          const unit = ex?.unit === 'seconds' ? 'Sek.' : 'Wdh'
          const on = picked !== undefined ? i === picked : i === current
          const done = current !== undefined && i < current
          return (
            <li key={s.exerciseId} className={`flex items-stretch ${simple && on ? 'rounded-2xl outline outline-2 -outline-offset-2 outline-akzent' : ''}`}>
              <button
                type="button"
                className={`flex min-w-0 flex-1 items-start gap-3 px-3 py-2.5 text-left active:opacity-70 ${done && !simple ? 'opacity-60' : ''}`}
                aria-label={onPick ? `Mit Stufe ${i + 1} einsteigen: ${ex?.name ?? s.exerciseId}` : `Anleitung: ${ex?.name ?? s.exerciseId}`}
                aria-pressed={onPick ? on : undefined}
                onClick={() => (onPick ? onPick(i) : ex && setInfo(ex))}
              >
                <StageFigure exerciseId={s.exerciseId} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline gap-2">
                    {simple && done ? (
                      <span className="flex h-5 min-w-5 shrink-0 items-center justify-center self-center rounded-full bg-gruen text-grund" aria-label={`Stufe ${i + 1}, geschafft`}>
                        <Check size={13} strokeWidth={3} aria-hidden />
                      </span>
                    ) : (
                    <span className={`flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full border px-1 text-[11px] ${on ? 'border-akzent bg-akzent text-grund' : 'border-rand text-gedimmt'}`}>{i + 1}</span>
                    )}
                    <span className={`min-w-0 text-sm ${on ? 'font-semibold' : 'font-medium'}`}>{ex?.name ?? s.exerciseId}</span>
                  </div>
                  {s.todo && <p className="mt-1 text-xs text-gedimmt">{s.todo}</p>}
                  <p className="mt-1 text-xs tabular-nums text-gedimmt">
                    {s.goal ? `Weiter zur nächsten Stufe: 2 Sätze mit ${s.goal} ${unit}${unit.endsWith('.') ? '' : '.'}` : 'Letzte Stufe: das ist der Skill.'}
                  </p>
                </div>
              </button>
              {onPick && ex && (
                <button type="button" className="shrink-0 border-l border-rand px-3 text-xs text-akzent active:opacity-70" onClick={() => setInfo(ex)}>
                  Anleitung
                </button>
              )}
            </li>
          )
        })}
      </ol>
      {info && <ExerciseInfoSheet exercise={info} onClose={() => setInfo(undefined)} />}
    </>
  )
}

/** Anleitung für Einsteiger: was man braucht, wie man übt, häufige Fehler, Sicherheit. Aufklappbar, damit die Leiter im Blick bleibt. */
export function SkillGuideView({ skill, open }: { skill: Skill; open?: boolean }) {
  const guide = skill.guide
  if (!guide) return null
  const list = (title: string, items: string[]) =>
    items.length > 0 && (
      <div>
        <div className="font-medium">{title}</div>
        <ul className="mt-1 list-disc space-y-1 pl-5 text-gedimmt">
          {items.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
      </div>
    )
  return (
    <details className="border-t border-rand" open={open}>
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 px-4 text-sm font-medium [&::-webkit-details-marker]:hidden">
        So lernst du den Skill
        <ChevronDown size={16} className="shrink-0 text-gedimmt" aria-hidden />
      </summary>
      <div className="space-y-3 px-4 pb-4 text-sm">
        {list('Das brauchst du', guide.needs)}
        {list('So übst du', guide.practice)}
        {guide.time && (
          <div>
            <div className="font-medium">Wie lange es dauert</div>
            <p className="mt-1 text-gedimmt">{guide.time}</p>
          </div>
        )}
        {list('Häufige Fehler', guide.mistakes)}
        {guide.caution && (
          <p className="flex gap-2 rounded-xl border border-gelb/40 bg-gelb/10 p-3">
            <ShieldAlert size={18} className="mt-0.5 shrink-0 text-gelb" aria-hidden />
            <span>{guide.caution}</span>
          </p>
        )}
        {guide.sources && guide.sources.length > 0 && (
          <div>
            <div className="font-medium">Quellen</div>
            <ul className="mt-1 space-y-1">
              {guide.sources.map((url) => (
                <li key={url}>
                  <a href={url} target="_blank" rel="noreferrer" className="break-all text-xs text-akzent underline">
                    {url.replace(/^https?:\/\/(www\.)?/, '')}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </details>
  )
}
