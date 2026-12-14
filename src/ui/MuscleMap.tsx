import { useState, type ReactNode } from 'react'
import { heatColor, referenceSets } from '../engine/heat.ts'
import { SPORT_MODEL } from '../engine/sportLoad.ts'
import { MUSCLE_SHORT } from '../seed/exercises.ts'
import type { MuscleId, VolumeTarget } from '../types.ts'
import { formatSets } from './labels.ts'

// Rechte Körperhälfte im Raster 200 × 440, die linke entsteht durch Spiegeln an x = 100.
const OUTLINE =
  'M100,52 L108,52 L109,63 C120,67 135,69 146,76 C156,82 161,94 161,108 C164,125 165,140 167,155 C171,170 175,190 177,208 L179,221 C183,232 181,246 173,244 C169,240 168,228 167,220 C163,200 157,180 153,163 C151,150 149,137 147,124 C146,142 143,160 140,178 C140,190 143,200 146,212 C151,240 149,270 145,298 C143,310 143,318 144,326 C147,345 145,370 139,398 L138,411 C143,420 145,429 137,431 L121,431 C119,425 121,417 122,410 C119,385 116,360 118,335 C117,325 116,318 115,308 C112,280 106,252 102,228 L100,226'

type Shape = { muscle: MuscleId; d: string }

const ellipse = (cx: number, cy: number, rx: number, ry: number) =>
  `M${cx - rx},${cy} a${rx},${ry} 0 1,0 ${rx * 2},0 a${rx},${ry} 0 1,0 ${-rx * 2},0 Z`

const FRONT: Shape[] = [
  { muscle: 'brust', d: 'M102,80 C113,76 130,78 139,86 C142,98 140,110 133,116 C122,121 110,120 102,116 Z' },
  { muscle: 'schulter_vorne', d: 'M136,74 C142,73 147,76 149,82 C150,94 148,104 145,112 C143,100 141,86 136,74 Z' },
  { muscle: 'schulter_seite', d: 'M148,78 C156,84 159,95 158,108 C156,113 151,115 147,113 C150,104 152,92 148,78 Z' },
  { muscle: 'bizeps', d: 'M150,120 C155,117 160,121 162,131 C164,142 163,152 159,159 C155,160 152,155 151,147 C150,138 149,128 150,120 Z' },
  { muscle: 'unterarme', d: 'M155,166 C161,162 167,166 170,176 C173,190 175,202 175,212 C172,216 168,216 166,213 C163,200 158,184 155,166 Z' },
  { muscle: 'core', d: 'M102,122 C108,124 114,124 119,122 C121,150 120,180 115,204 L102,214 Z' },
  { muscle: 'adduktoren', d: 'M103,230 L109,226 C110,250 113,276 116,298 C109,280 105,256 103,230 Z' },
  { muscle: 'quads', d: 'M112,224 C122,214 139,216 144,230 C147,258 144,288 139,304 C132,311 124,310 119,303 C115,280 112,252 112,224 Z' },
  { muscle: 'hueftbeuger', d: 'M121,198 C128,200 136,204 142,212 C135,212 126,214 117,221 C119,213 120,205 121,198 Z' },
  { muscle: 'waden', d: 'M121,332 C128,326 138,328 141,338 C142,358 140,378 136,394 C131,396 127,394 125,390 C122,372 120,352 121,332 Z' },
]

const BACK: Shape[] = [
  { muscle: 'ruecken_oben', d: 'M102,60 L108,64 C120,68 133,70 141,78 C134,88 122,94 113,110 L102,118 Z' },
  { muscle: 'schulter_hinten', d: 'M143,80 C149,80 152,88 151,98 C149,106 145,110 140,110 C138,100 139,88 143,80 Z' },
  { muscle: 'schulter_seite', d: 'M152,82 C158,88 160,98 158,109 C156,113 152,114 149,112 C153,104 154,92 152,82 Z' },
  { muscle: 'ruecken_lat', d: 'M116,112 C123,98 132,92 138,112 C141,126 141,150 132,172 C125,172 118,166 114,158 Z' },
  { muscle: 'unterer_ruecken', d: 'M102,124 L112,118 L111,160 C116,170 122,176 129,176 C126,192 116,202 102,206 Z' },
  { muscle: 'trizeps', d: 'M150,118 C155,115 161,121 162,131 C164,142 163,152 159,159 C155,160 152,155 151,147 C150,137 149,127 150,118 Z' },
  { muscle: 'unterarme', d: 'M155,166 C161,162 167,166 170,176 C173,190 175,202 175,212 C172,216 168,216 166,213 C163,200 158,184 155,166 Z' },
  { muscle: 'glutes', d: 'M102,212 C116,204 137,208 144,224 C146,240 138,252 124,254 C113,254 105,248 102,242 Z' },
  { muscle: 'hamstrings', d: 'M107,258 C118,263 134,260 144,250 C147,272 144,292 139,304 C132,311 124,310 119,303 C114,290 110,274 107,258 Z' },
  { muscle: 'waden', d: 'M120,330 C128,322 139,326 142,338 C143,356 140,374 136,388 C131,392 127,390 125,386 C121,368 119,350 120,330 Z' },
]

const MIRROR = 'translate(200,0) scale(-1,1)'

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

  const figure = (shapes: Shape[], label: string): ReactNode => (
    <svg viewBox="0 0 200 440" className="h-auto w-full" role="group" aria-label={label}>
      {[undefined, MIRROR].map((transform) => (
        <g key={transform ?? 'r'} transform={transform}>
          {shapes.map((s) => {
            const sets = muscles[s.muscle] ?? 0
            const color = heatColor(sets / referenceSets(s.muscle, targets) + sportIndex(s.muscle) / SPORT_MODEL.fullWeek)
            const active = picked === s.muscle
            return (
              <path
                key={s.muscle}
                d={s.d}
                fill={color ?? '#26313F'}
                fillOpacity={color ? 0.9 : 0.45}
                stroke={active ? '#F4E9D8' : '#10151D'}
                strokeWidth={active ? 2 : 1}
                strokeLinejoin="round"
                onClick={() => setPicked(active ? null : s.muscle)}
                className="cursor-pointer"
              >
                <title>{MUSCLE_SHORT[s.muscle]}</title>
              </path>
            )
          })}
          <path d={OUTLINE} fill="none" stroke="#9FACBD" strokeWidth={1.5} strokeLinejoin="round" strokeLinecap="round" pointerEvents="none" />
        </g>
      ))}
      <path d={ellipse(100, 31, 16, 20)} fill="none" stroke="#9FACBD" strokeWidth={1.5} pointerEvents="none" />
    </svg>
  )

  const sets = picked ? (muscles[picked] ?? 0) : 0
  return (
    <div>
      <div className="mx-auto grid max-w-xs grid-cols-2 gap-2">
        <div>
          {figure(FRONT, 'Körper von vorn')}
          <div className="text-center text-[11px] uppercase tracking-wider text-gedimmt">Vorn</div>
        </div>
        <div>
          {figure(BACK, 'Körper von hinten')}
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
      <div className="mt-2 flex items-center gap-2 text-[11px] text-gedimmt">
        <span>wenig</span>
        <span className="h-2 flex-1 rounded-full" style={{ background: 'linear-gradient(90deg, #2F8CF0, #8C6FE0 40%, #F0894E 80%, #F6CB85)' }} />
        <span>Ziel erreicht</span>
      </div>
      {sport && Object.keys(sport).length > 0 && (
        <p className="mt-2 text-[11px] text-gedimmt">Die Farbe zeigt Kraft-Sätze und Sport-Belastung zusammen. Die Sätze-Zahl und die Ziele zählen nur Krafttraining.</p>
      )}
    </div>
  )
}
