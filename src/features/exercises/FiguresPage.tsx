import { FLEX_FIGURES } from '../../exerciseInfo/flexFigures.ts'
import { FIGURES } from '../../exerciseInfo/poses.ts'
import ExerciseFigure from '../../ui/ExerciseFigure.tsx'

/** Kontrollblatt aller Skizzen; nicht verlinkt, erreichbar unter /figuren. */
export default function FiguresPage() {
  const params = new URLSearchParams(window.location.hash.split('?')[1] ?? '')
  const from = Number(params.get('ab') ?? 0)
  // ?flex=1 zeigt nur die Skizzen der Flexibility-Übungen
  const entries = Object.entries(params.get('flex') ? FLEX_FIGURES : FIGURES).slice(from, from + Number(params.get('n') ?? 999))
  return (
    <div className="grid grid-cols-2 gap-2">
      {entries.map(([id, frames]) => (
        <div key={id} className="karte p-1">
          <div className="text-[10px] text-gedimmt">{id}</div>
          <div className="flex">
            {frames.map((pose, i) => (
              <ExerciseFigure key={i} pose={pose} className="w-1/3 flex-1" />
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}
