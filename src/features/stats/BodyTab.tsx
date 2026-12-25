import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { MEASURE_INFO, deleteBodyMeasure, measuresBySite, saveBodyMeasure } from '../../db/bodyMeasure.ts'
import { deleteBodyWeight, saveBodyWeight } from '../../db/bodyWeight.ts'
import { db } from '../../db/schema.ts'
import { formatKg } from '../../engine/progression.ts'
import { MEASURE_SITES, type BodyWeight, type MeasureSite } from '../../types.ts'
import LineChart from '../../ui/LineChart.tsx'

const dateShort = (d: Date | string) => new Date(d).toLocaleDateString('de-DE', { day: 'numeric', month: 'numeric' })
const parse = (text: string) => Number.parseFloat(text.replace(',', '.'))
const cmText = (n: number) => (Math.round(n * 10) / 10).toString().replace('.', ',')
const change = (n: number) => `${n > 0 ? '+' : n < 0 ? '−' : '±'}${cmText(Math.abs(n))}`

/** Reiter „Körper" in Stats: Körpergewicht und Umfänge, je mit Eintragen, Verlauf und den letzten Werten. */
export default function BodyTab({ weights }: { weights: BodyWeight[] }) {
  const measures = useLiveQuery(() => db.bodyMeasures.toArray(), [])
  const [kg, setKg] = useState('')
  const [site, setSite] = useState<MeasureSite>('oberarm')
  const [cm, setCm] = useState('')
  if (!measures) return null

  const bySite = measuresBySite(measures)
  const rows = bySite.get(site) ?? []
  const measured = MEASURE_SITES.filter((s) => bySite.has(s))

  return (
    <>
      <section className="space-y-3">
        <h2 className="ueberschrift">Körpergewicht</h2>
        <div className="karte space-y-4 p-4">
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault()
              void saveBodyWeight(db, parse(kg)).then(() => setKg(''))
            }}
          >
            <input className="feld flex-1" inputMode="decimal" aria-label="Körpergewicht in kg" placeholder="Heute, in kg" value={kg} onChange={(e) => setKg(e.target.value)} />
            <button type="submit" className="taste-akzent" disabled={!(parse(kg) > 0)}>
              Eintragen
            </button>
          </form>
          {weights.length === 0 ? (
            <p className="text-sm text-gedimmt">Noch kein Eintrag. Ein Wert pro Tag; am besten immer zur selben Tageszeit wiegen.</p>
          ) : (
            <>
              {weights.length > 1 && (
                <LineChart
                  label="Verlauf Körpergewicht"
                  unit="kg"
                  from={dateShort(weights[0].date)}
                  to={dateShort(weights[weights.length - 1].date)}
                  series={[{ label: 'Körpergewicht', color: '#4AA3FF', values: weights.map((w) => w.kg) }]}
                />
              )}
              <ul className="divide-y divide-rand text-sm">
                {[...weights]
                  .reverse()
                  .slice(0, 5)
                  .map((w) => (
                    <li key={w.id} className="flex items-center justify-between gap-3 py-1">
                      <span className="text-gedimmt">{dateShort(w.date)}</span>
                      <span className="flex items-center gap-2 tabular-nums">
                        {formatKg(w.kg)} kg
                        <button type="button" aria-label={`Eintrag vom ${dateShort(w.date)} löschen`} className="flex h-9 w-9 items-center justify-center text-gedimmt" onClick={() => void deleteBodyWeight(db, w.id)}>
                          ×
                        </button>
                      </span>
                    </li>
                  ))}
              </ul>
            </>
          )}
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="ueberschrift">Körpermaße (Umfang in cm)</h2>
        <div className="karte space-y-4 p-4">
          <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Stelle">
            {MEASURE_SITES.map((s) => (
              <button
                key={s}
                type="button"
                role="radio"
                aria-checked={s === site}
                className={`min-h-9 rounded-full border px-3 text-sm ${s === site ? 'border-akzent font-semibold text-akzent' : 'border-rand text-gedimmt'}`}
                onClick={() => {
                  setSite(s)
                  setCm('')
                }}
              >
                {MEASURE_INFO[s].label}
              </button>
            ))}
          </div>
          <p className="text-xs text-gedimmt">{MEASURE_INFO[site].how}</p>
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault()
              void saveBodyMeasure(db, site, parse(cm)).then(() => setCm(''))
            }}
          >
            <input className="feld flex-1" inputMode="decimal" aria-label={`${MEASURE_INFO[site].label} in cm`} placeholder={`${MEASURE_INFO[site].label} heute, in cm`} value={cm} onChange={(e) => setCm(e.target.value)} />
            <button type="submit" className="taste-akzent" disabled={!(parse(cm) > 0)}>
              Eintragen
            </button>
          </form>
          {rows.length === 0 ? (
            <p className="text-sm text-gedimmt">Noch kein Eintrag für {MEASURE_INFO[site].label}. Alle zwei bis vier Wochen messen reicht, am besten morgens und immer an derselben Stelle.</p>
          ) : (
            <>
              {rows.length > 1 && (
                <LineChart
                  label={`Verlauf ${MEASURE_INFO[site].label}`}
                  unit="cm"
                  from={dateShort(rows[0].date)}
                  to={dateShort(rows[rows.length - 1].date)}
                  series={[{ label: MEASURE_INFO[site].label, color: '#F6CB85', values: rows.map((r) => r.cm) }]}
                />
              )}
              <ul className="divide-y divide-rand text-sm">
                {[...rows]
                  .reverse()
                  .slice(0, 5)
                  .map((r) => (
                    <li key={r.id} className="flex items-center justify-between gap-3 py-1">
                      <span className="text-gedimmt">{dateShort(r.date)}</span>
                      <span className="flex items-center gap-2 tabular-nums">
                        {cmText(r.cm)} cm
                        <button type="button" aria-label={`Eintrag vom ${dateShort(r.date)} löschen`} className="flex h-9 w-9 items-center justify-center text-gedimmt" onClick={() => void deleteBodyMeasure(db, r.id)}>
                          ×
                        </button>
                      </span>
                    </li>
                  ))}
              </ul>
            </>
          )}
        </div>
      </section>

      {measured.length > 0 && (
        <section className="space-y-3">
          <h2 className="ueberschrift">Alle Maße im Überblick</h2>
          <div className="karte divide-y divide-rand">
            {measured.map((s) => {
              const list = bySite.get(s)!
              const last = list[list.length - 1]
              const diff = last.cm - list[0].cm
              return (
                <button key={s} type="button" className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left text-sm active:opacity-70" onClick={() => setSite(s)}>
                  <span className="min-w-0">
                    <span className="font-medium">{MEASURE_INFO[s].label}</span>
                    <span className="block text-xs text-gedimmt">zuletzt am {dateShort(last.date)}</span>
                  </span>
                  <span className="shrink-0 text-right tabular-nums">
                    {cmText(last.cm)} cm
                    {list.length > 1 && <span className="block text-xs text-gedimmt">{change(diff)} cm seit {dateShort(list[0].date)}</span>}
                  </span>
                </button>
              )
            })}
          </div>
        </section>
      )}
    </>
  )
}
