import { ArrowLeft, Check } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useFlexExercises, useSettings } from '../../db/hooks.ts'
import { toggleFlexLock } from '../../db/flexGoals.ts'
import { db } from '../../db/schema.ts'
import { FLEX_GEAR, usesGear } from '../../engine/flex.ts'
import { FLEX_GEAR_FROM_PROFILE, FLEX_PATTERNS, NO_LOCKS, flexLocksOf } from '../../engine/flexPlan.ts'

/** Übungen und Bewegungsmuster sperren, z. B. wegen Beschwerden. Gesperrtes steht in keinem Workout mehr. */
export default function FlexLocksPage() {
  const settings = useSettings()
  const all = useFlexExercises()
  const [query, setQuery] = useState('')
  if (!settings || !all) return null
  const locks = settings.flexLocks ?? NO_LOCKS
  // Zubehör, das im Profil steht, kommt von dort und lässt sich hier nicht umschalten
  const noGear = flexLocksOf(settings).noGear ?? []
  const fromProfile = (id: string) => !!settings.homeGear && id in FLEX_GEAR_FROM_PROFILE
  const simple = settings.simpleView === true
  const q = query.trim().toLowerCase()
  const sorted = [...all].sort((a, b) => a.name.localeCompare(b.name, 'de'))
  const locked = sorted.filter((e) => locks.exercises.includes(e.id))
  const found = q.length >= 2 ? sorted.filter((e) => !locks.exercises.includes(e.id) && (e.name.toLowerCase().includes(q) || (e.flex?.nameEn ?? '').toLowerCase().includes(q))).slice(0, 12) : []
  // einfache Ansicht: Sperren rot und beschriftet, damit sie nicht mit den Haken beim Zubehör verwechselt werden
  const lockBox = (on: boolean) =>
    simple ? (
      <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border ${on ? 'border-rot bg-rot text-grund' : 'border-rand'}`}>{on && <Check size={16} aria-hidden />}</span>
    ) : (
      box(on)
    )
  const tag = (text: string, tone: string) => (simple ? <span className={`shrink-0 text-xs font-semibold ${tone}`}>{text}</span> : null)
  const box = (on: boolean) => (
    <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border ${on ? 'border-akzent bg-akzent text-grund' : 'border-rand'}`}>{on && <Check size={16} aria-hidden />}</span>
  )

  const patterns = (
      <section className="space-y-2">
        <h2 className="ueberschrift">Bewegungsmuster</h2>
        <ul className="karte divide-y divide-rand">
          {FLEX_PATTERNS.map((p) => {
            const on = locks.patterns.includes(p.id)
            return (
              <li key={p.id}>
                <button type="button" aria-pressed={on} onClick={() => void toggleFlexLock(db, 'patterns', p.id)} className="flex min-h-14 w-full items-center gap-3 px-4 py-2.5 text-left">
                  {lockBox(on)}
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium">{p.label}</span>
                    <span className="block text-xs text-gedimmt">
                      {p.hint} · {all.filter((e) => p.test(e)).length} Übungen
                    </span>
                  </span>
                  {tag(on ? 'Gesperrt' : 'Frei', on ? 'text-rot' : 'text-gedimmt')}
                </button>
              </li>
            )
          })}
        </ul>
      </section>
  )
  const gear = (
      <section className="space-y-2">
        <h2 className="ueberschrift">Zubehör, das du hast</h2>
        <ul className="karte divide-y divide-rand">
          {FLEX_GEAR.map((g) => {
            const have = !noGear.includes(g.id)
            const fixed = fromProfile(g.id)
            return (
              <li key={g.id}>
                <button type="button" aria-pressed={have} disabled={fixed} onClick={() => void toggleFlexLock(db, 'noGear', g.id)} className="flex min-h-12 w-full items-center gap-3 px-4 py-2.5 text-left">
                  <span className={fixed ? 'opacity-60' : ''}>{box(have)}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium">{g.label}</span>
                    <span className="block text-xs text-gedimmt">
                      {all.filter((e) => usesGear(e, g.id)).length} Übungen nutzen das{fixed ? ' · aus dem Profil' : ''}
                    </span>
                  </span>
                  {tag(have ? 'Vorhanden' : 'Fehlt', have ? 'text-gruen' : 'text-gelb')}
                </button>
              </li>
            )
          })}
        </ul>
        <p className="text-xs text-gedimmt">Nimm den Haken weg, wenn dir etwas fehlt: Übungen, die es brauchen, werden ersetzt oder entfallen.</p>
        {settings.homeGear && (
          <p className="text-xs text-gedimmt">
            Klimmzugstange, Bänder und Griffe oder Parallettes kommen aus deinem Profil.{' '}
            <Link to="/profil" className="underline">
              Equipment zu Hause ändern
            </Link>
          </p>
        )}
      </section>
  )
  const single = (
      <section className="space-y-2">
        <h2 className="ueberschrift">Einzelne Übungen</h2>
        {locked.length > 0 && (
          <ul className="karte divide-y divide-rand">
            {locked.map((e) => (
              <li key={e.id}>
                <button type="button" aria-pressed onClick={() => void toggleFlexLock(db, 'exercises', e.id)} className="flex min-h-12 w-full items-center gap-3 px-4 py-2.5 text-left text-sm">
                  {lockBox(true)}
                  <span className="min-w-0 flex-1">{e.name}</span>
                  {tag('Gesperrt', 'text-rot')}
                </button>
              </li>
            ))}
          </ul>
        )}
        <input className="feld" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Übung suchen, um sie zu sperren" aria-label="Übung suchen" />
        {found.length > 0 && (
          <ul className="karte divide-y divide-rand">
            {found.map((e) => (
              <li key={e.id}>
                <button type="button" aria-pressed={false} onClick={() => void toggleFlexLock(db, 'exercises', e.id)} className="flex min-h-12 w-full items-center gap-3 px-4 py-2.5 text-left text-sm">
                  {lockBox(false)}
                  <span className="min-w-0 flex-1">{e.name}</span>
                  {tag('Sperren', 'text-gedimmt')}
                </button>
              </li>
            ))}
          </ul>
        )}
        {q.length >= 2 && found.length === 0 && <p className="text-sm text-gedimmt">Keine Übung gefunden.</p>}
      </section>
  )

  return (
    <div className="space-y-6">
      <div>
        <Link to="/dehnen" className="-ml-2 inline-flex min-h-11 items-center gap-1 px-2 text-sm text-gedimmt">
          <ArrowLeft size={18} aria-hidden /> Flexibility &amp; Mobility
        </Link>
        <h1 className="text-2xl font-bold">Sperren und Zubehör</h1>
        <p className="mt-1 text-sm text-gedimmt">
          Was du hier sperrst, steht in keinem Flexibility-Workout mehr: Die App nimmt einen passenden Ersatz oder lässt die Übung weg. Das ersetzt keine ärztliche Abklärung.
        </p>
      </div>

      {patterns}
      {simple ? single : gear}
      {simple ? gear : single}
    </div>
  )
}
