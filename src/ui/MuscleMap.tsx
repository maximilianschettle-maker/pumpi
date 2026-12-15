import { useId, useState, type ReactNode } from 'react'
import { useSettings } from '../db/hooks.ts'
import { BODY_FIGURES } from './bodyShapes.ts'
import { HEAT_STEPS, heatColor, referenceSets } from '../engine/heat.ts'
import { SPORT_MODEL } from '../engine/sportLoad.ts'
import { MUSCLE_SHORT } from '../seed/exercises.ts'
import type { MuscleId, VolumeTarget } from '../types.ts'
import { formatSets } from './labels.ts'

const MIRROR = 'translate(200,0) scale(-1,1)'
/** Fuge zwischen den Muskel-Platten und Farbe einer Platte ohne Belastung */
const GAP = '#111215'
const NEUTRAL = '#3B3E46'

interface Props {
  /** Sätze je Muskel im Zeitraum */
  muscles: Partial<Record<MuscleId, number>>
  targets: VolumeTarget[]
  /** Belastungsindex je Muskel aus Sport-Einheiten im selben Zeitraum; färbt mit, wird aber getrennt ausgewiesen */
  sport?: Partial<Record<MuscleId, number>>
}

/** Körper von vorn und hinten als Umriss; jeder Muskel ist nach seinem Anteil am Wochenziel eingefärbt. */
export default function MuscleMap({ muscles, targets, sport }: Props) {
  const sportIndex = (m: MuscleId) => sport?.[m] ?? 0
  const [picked, setPicked] = useState<MuscleId | null>(null)

  const settings = useSettings()
  const uid = useId()
  const body = BODY_FIGURES[settings?.bodyForm ?? 'm']

  // Der Körper besteht aus Muskel-Platten mit schmalen Fugen; den Rand gibt der Umriss als Ausschnitt vor.
  const figure = (side: 'front' | 'back', label: string): ReactNode => {
    const clip = `${uid}${side}`
    const hair = side === 'front' ? body.hairFront : body.hairBack
    return (
      <svg viewBox="0 -6 200 446" className="h-auto w-full" role="group" aria-label={label}>
        <defs>
          <clipPath id={clip}>
            <path d={body.outline} />
            <path d={body.outline} transform={MIRROR} />
            <path d={body.head} />
          </clipPath>
        </defs>
        <g clipPath={`url(#${clip})`}>
          <g fill={NEUTRAL} pointerEvents="none">
            <path d={body.outline} />
            <path d={body.outline} transform={MIRROR} />
            <path d={body.head} />
          </g>
          {[undefined, MIRROR].map((transform) => (
            <g key={transform ?? 'r'} transform={transform}>
              {body[side].map((s, i) => {
                const sets = muscles[s.muscle] ?? 0
                const color = heatColor(sets / referenceSets(s.muscle, targets) + sportIndex(s.muscle) / SPORT_MODEL.fullWeek) ?? NEUTRAL
                const active = picked === s.muscle
                return (
                  <g key={i} onClick={() => setPicked(active ? null : s.muscle)} className="cursor-pointer">
                    <path d={s.d} fill={GAP} stroke={GAP} strokeWidth={9} strokeLinejoin="round" />
                    <path d={s.d} fill={color} stroke={active ? '#FFFFFF' : color} strokeWidth={active ? 3 : 5.6} strokeLinejoin="round">
                      <title>{MUSCLE_SHORT[s.muscle]}</title>
                    </path>
                  </g>
                )
              })}
            </g>
          ))}
        </g>
        {hair && (
          <g fill="#5A5E68" pointerEvents="none">
            {hair.map((d) => (
              <path key={d} d={d} />
            ))}
          </g>
        )}
      </svg>
    )
  }

  const sets = picked ? (muscles[picked] ?? 0) : 0
  return (
    <div>
      <div className="mx-auto grid max-w-xs grid-cols-2 gap-2">
        <div>
          {figure('front', 'Körper von vorn')}
          <div className="text-center text-[11px] uppercase tracking-wider text-gedimmt">Vorn</div>
        </div>
        <div>
          {figure('back', 'Körper von hinten')}
          <div className="text-center text-[11px] uppercase tracking-wider text-gedimmt">Hinten</div>
        </div>
      </div>
      <p className="mt-3 min-h-5 text-center text-sm" aria-live="polite">
        {picked ? (
          <>
            <span className="font-semibold">{MUSCLE_SHORT[picked]}:</span> {formatSets(sets)} {sets === 1 ? 'Satz' : 'Sätze'}, Wochenziel{' '}
            {referenceSets(picked, targets)}
            {sportIndex(picked) > 0 && <span className="text-gedimmt"> · Sport-Belastung {formatSets(sportIndex(picked))}</span>}
          </>
        ) : (
          <span className="text-gedimmt">Muskel antippen für Details</span>
        )}
      </p>
      <div className="mt-2 flex flex-wrap justify-center gap-x-3 gap-y-1 text-[11px] text-gedimmt">
        {[{ color: NEUTRAL, label: 'nichts' }, ...HEAT_STEPS].map((step) => (
          <span key={step.label} className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded" style={{ background: step.color }} />
            {step.label}
          </span>
        ))}
      </div>
      {sport && Object.keys(sport).length > 0 && (
        <p className="mt-2 text-[11px] text-gedimmt">Die Farbe zeigt Kraft-Sätze und Sport-Belastung zusammen. Die Sätze-Zahl und die Ziele zählen nur Krafttraining.</p>
      )}
    </div>
  )
}
