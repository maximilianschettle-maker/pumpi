import { Link } from 'react-router-dom'
import { adaptedText } from '../engine/fit.ts'
import type { WorkoutTemplate } from '../types.ts'

/** Hinweis, dass ein mitgeliefertes Workout an das Equipment zu Hause angepasst wurde. */
export default function AdaptedNote({ adapted }: { adapted: NonNullable<WorkoutTemplate['adapted']> }) {
  return (
    <p className="mt-2 text-sm text-gedimmt">
      An dein Equipment angepasst: {adaptedText(adapted)}.{' '}
      <Link to="/profil" className="underline">
        Equipment ändern
      </Link>
    </p>
  )
}
