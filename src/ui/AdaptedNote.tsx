import { Link } from 'react-router-dom'
import { adaptedText } from '../engine/fit.ts'
import type { WorkoutTemplate } from '../types.ts'

/** Hinweis, dass ein mitgeliefertes Workout angepasst wurde: an das Equipment zu Hause oder weil eine Übung abgewählt ist. */
export default function AdaptedNote({ adapted }: { adapted: NonNullable<WorkoutTemplate['adapted']> }) {
  return (
    <p className="mt-2 text-sm text-gedimmt">
      Für dich angepasst (Equipment oder abgewählte Übungen): {adaptedText(adapted)}.{' '}
      <Link to="/profil" className="underline">
        Equipment ändern
      </Link>
      {' · '}
      <Link to="/uebungen" className="underline">
        Abgewählte Übungen
      </Link>
    </p>
  )
}
