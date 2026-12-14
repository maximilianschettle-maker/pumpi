import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { saveBodyWeight } from '../db/bodyWeight.ts'
import { useSettings } from '../db/hooks.ts'
import { db } from '../db/schema.ts'
import { INTENSITY_LABEL, activityLoad, sportProfile } from '../engine/sportLoad.ts'
import { MUSCLE_SHORT } from '../seed/exercises.ts'
import type { SportModule } from '../sports/index.ts'
import { INTENSITIES, MUSCLE_IDS, type Intensity, type MuscleId } from '../types.ts'
import EffortPicker from './EffortPicker.tsx'
import { formatKg } from '../engine/progression.ts'
import Stepper from './Stepper.tsx'

export interface ActivityFormValue {
  minutes: number
  intensity: Intensity
  effort?: number
  strained: MuscleId[]
  /** 'YYYY-MM-DD' */
  day: string
}

interface Props {
  module: SportModule
  minutes: number
  day: string
  /** gesetzt: der Tag ist wählbar, höchstens bis zu diesem */
  maxDay?: string
  submitLabel?: string
  onSubmit: (value: ActivityFormValue) => void | Promise<void>
  onCancel?: () => void
}

const number = (n: number) => n.toString().replace('.', ',')

/** Einheit eintragen: Dauer und Intensität genügen. Anstrengung und besonders beanspruchte Muskeln sind freiwillig. */
export default function ActivityForm({ module, minutes: initialMinutes, day: initialDay, maxDay, submitLabel = 'Eintragen', onSubmit, onCancel }: Props) {
  const settings = useSettings()
  const weight = useLiveQuery(async () => (await db.bodyWeights.orderBy('date').last()) ?? null, [])
  const profile = sportProfile(module.id, settings)
  const [minutes, setMinutes] = useState(initialMinutes)
  const [intensity, setIntensity] = useState<Intensity | undefined>()
  const [effort, setEffort] = useState(0)
  const [strained, setStrained] = useState<MuscleId[]>([])
  const [day, setDay] = useState(initialDay)
  const [more, setMore] = useState(false)
  const [kg, setKg] = useState('')
  if (!profile || weight === undefined) return null

  const chosen = intensity ?? profile.defaultIntensity
  const load = activityLoad({ minutes, intensity: chosen }, profile, weight?.kg)
  const parsedKg = Number.parseFloat(kg.replace(',', '.'))
  // die Muskeln der Sportart zuerst, stärkste vorn
  const muscles = [...MUSCLE_IDS].sort((a, b) => (profile.muscles[b] ?? 0) - (profile.muscles[a] ?? 0))

  return (
    <div className="space-y-3">
      <div>
        <div className="mb-1 text-xs text-gedimmt">Dauer in Minuten</div>
        <div className="flex">
          <Stepper value={minutes} step={15} label="Dauer in Minuten" onChange={(v) => setMinutes(Math.max(5, Math.round(v)))} />
        </div>
      </div>
      <div>
        <div className="mb-1 text-xs text-gedimmt">Intensität</div>
        <div className="flex rounded-xl bg-hoch p-1" role="group" aria-label="Intensität">
          {INTENSITIES.map((i) => (
            <button
              key={i}
              type="button"
              aria-pressed={chosen === i}
              onClick={() => setIntensity(i)}
              className={`min-h-10 flex-1 rounded-lg px-1 text-xs font-semibold ${chosen === i ? 'bg-akzent text-grund' : 'text-gedimmt'}`}
            >
              {INTENSITY_LABEL[i]}
            </button>
          ))}
        </div>
        <div className="mt-1 text-center text-xs text-gedimmt tabular-nums">
          {number(load.met)} MET
          {load.kcal ? ` · ca. ${load.kcal.active} kcal aktiv (${load.kcal.total} gesamt) bei ${formatKg(load.weightKg!)} kg` : ''}
        </div>
      </div>
      {!weight && (
        <form
          className="space-y-1"
          onSubmit={(e) => {
            e.preventDefault()
            void saveBodyWeight(db, parsedKg)
          }}
        >
          <div className="text-xs text-gedimmt">Für die Kalorien fehlt dein Körpergewicht. Du kannst die Einheit auch ohne eintragen.</div>
          <div className="flex gap-2">
            <input className="feld flex-1" inputMode="decimal" aria-label="Körpergewicht in kg" placeholder="Körpergewicht in kg" value={kg} onChange={(e) => setKg(e.target.value)} />
            <button type="submit" className="taste" disabled={!(parsedKg > 0)}>
              Speichern
            </button>
          </div>
        </form>
      )}
      {maxDay && <input type="date" aria-label="Tag der Einheit" className="feld" max={maxDay} value={day} onChange={(e) => setDay(e.target.value || day)} />}
      {more ? (
        <div className="space-y-3 rounded-xl border border-rand p-3">
          <div>
            <div className="mb-1 text-xs text-gedimmt">Wie anstrengend war es für dich? (freiwillig, nochmal tippen zum Entfernen)</div>
            <EffortPicker value={effort} onChange={(v) => setEffort(v === effort ? 0 : v)} />
          </div>
          <div>
            <div className="mb-1 text-xs text-gedimmt">Besonders beansprucht (freiwillig): zählt wie voll belastet</div>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Besonders beanspruchte Muskeln">
              {muscles.map((m) => {
                const on = strained.includes(m)
                return (
                  <button
                    key={m}
                    type="button"
                    aria-pressed={on}
                    onClick={() => setStrained(on ? strained.filter((x) => x !== m) : [...strained, m])}
                    className={`min-h-9 rounded-full border px-3 text-xs ${on ? 'border-akzent bg-akzent/15 text-akzent' : 'border-rand text-gedimmt'}`}
                  >
                    {MUSCLE_SHORT[m]}
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      ) : (
        <button type="button" className="min-h-9 text-xs text-gedimmt underline" onClick={() => setMore(true)}>
          Anstrengung und besonders beanspruchte Muskeln angeben
        </button>
      )}
      <div className={onCancel ? 'grid grid-cols-2 gap-2' : ''}>
        <button
          type="button"
          className="taste-akzent w-full"
          disabled={!!maxDay && day > maxDay}
          onClick={() => void onSubmit({ minutes, intensity: chosen, effort: effort || undefined, strained, day })}
        >
          {submitLabel}
        </button>
        {onCancel && (
          <button type="button" className="taste" onClick={onCancel}>
            Abbrechen
          </button>
        )}
      </div>
    </div>
  )
}
