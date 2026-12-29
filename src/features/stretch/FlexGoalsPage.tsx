import { ArrowLeft, Check, ChevronRight, Star } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import { useExerciseMap, useHistory, useNow, useProfile, useSettings } from '../../db/hooks.ts'
import { flexInsights } from '../../engine/flexPlan.ts'
import { setFlexLevel } from '../../db/flexGoals.ts'
import { db } from '../../db/schema.ts'
import { CONDITION_LABEL, EXPERIENCE_LABEL, GROUP_LABEL, UNIT_LABEL, goalState, visibleGoals, type FlexGoal, type GoalGroup } from '../../engine/flexGoals.ts'
import { FLEX_GOALS } from '../../sports/goals.ts'
import type { FlexCondition, FlexExperience, FlexMeasure } from '../../types.ts'
import TermInfo from '../../ui/Term.tsx'
import { FocusCard, sportColor } from '../../ui/simple.tsx'

/** Kurzer Stand eines Ziels für die Liste. */
function stateText(goal: FlexGoal, measures: FlexMeasure[]): string {
  const state = goalState(goal, measures)
  if (state.current.length === 0) return 'noch nicht gemessen'
  if (state.missingSide) return `${state.missingSide} fehlt noch`
  const values = state.current.map((m) => `${m.side ? `${m.side} ` : ''}${m.value} ${UNIT_LABEL[goal.measure.unit]}`).join(' · ')
  return `${values} · ${state.level === 0 ? 'vor dem ersten Meilenstein' : goal.steps[state.level - 1].label}`
}

/** Kennfarbe der Gruppe in der einfachen Ansicht. */
const GROUP_COLOR: Record<GoalGroup, string> = {
  calisthenics: sportColor('calisthenics'),
  flexibilitaet: sportColor('stretching'),
  ballett: sportColor('tanzen'),
  akrobatik: sportColor('akrobatik'),
}

/** Ziele, die in die Rückbeuge gehen: Ist das Bewegungsmuster gesperrt, werden sie nie als Fokus vorgeschlagen. */
const BACKBEND_GOALS = new Set(['bruecke', 'needle-scale', 'scorpion', 'bridge-kickover', 'bogengang-vorwaerts', 'bogengang-rueckwaerts', 'arabesque', 'penche'])

/** Ziele und Skills mit Messwerten: die eigenen oben, darunter die Bibliothek nach Gruppen, dazu die Einstufung. */
export default function FlexGoalsPage() {
  const profile = useProfile()
  const settings = useSettings()
  const now = useNow()
  const history = useHistory(now)
  const exercises = useExerciseMap()
  const [params] = useSearchParams()
  if (!profile || !settings) return null
  const simple = settings.simpleView === true
  const goals = visibleGoals(FLEX_GOALS, profile)
  const mine = new Set(settings.flexGoals ?? [])
  const measures = settings.flexMeasures ?? []
  const groups = (Object.keys(GROUP_LABEL) as GoalGroup[]).map((id) => ({ id, goals: goals.filter((g) => g.group === id) })).filter((g) => g.goals.length > 0)
  const level = settings.flexLevel ?? {}
  // Einstieg von einer Sportart aus (?gruppe=akrobatik oder ?sport=tanzen): deren Ziele stehen ganz oben
  const wanted = params.get('gruppe')
  const fromSport = params.get('sport')
  const focus =
    groups.find((g) => g.id === wanted) ??
    (fromSport ? [...groups].sort((a, b) => Number(a.id === 'flexibilitaet') - Number(b.id === 'flexibilitaet')).find((g) => g.goals.some((x) => x.sports.some((s) => s === fromSport))) : undefined)
  const inFocus = (g: FlexGoal) => focus !== undefined && g.group === focus.id
  const insights = history && exercises ? flexInsights(goals.filter((g) => mine.has(g.id)), measures, history.logs, exercises, now) : []

  const row = (g: FlexGoal) => {
    const state = goalState(g, measures)
    return (
      <li key={g.id}>
        <Link to={`/beweglichkeit/${g.id}`} className="karte flex min-h-14 items-center gap-3 px-4 py-3 active:opacity-70">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 font-medium">
              {g.name}
              {mine.has(g.id) && <Star size={13} className="shrink-0 fill-akzent text-akzent" aria-label="Mein Ziel" />}
            </div>
            <div className="mt-0.5 text-xs text-gedimmt">{stateText(g, measures)}</div>
          </div>
          <span className="flex shrink-0 gap-1" aria-label={`${state.level} von ${g.steps.length} Meilensteinen`}>
            {g.steps.map((s, i) => (
              <span key={s.label} className={`h-2 w-2 rounded-full ${i < state.level ? 'bg-akzent' : 'bg-hoch'}`} />
            ))}
          </span>
          <ChevronRight size={18} className="shrink-0 text-gedimmt" aria-hidden />
        </Link>
      </li>
    )
  }

  // Einfache Ansicht „Warm & Focused" (SPEC 20): Fokuskarte aus den vorhandenen Hinweisen, Ziele als ruhige Listen je Gruppe.
  if (simple) {
    const noBackbend = (settings.flexLocks?.patterns ?? []).includes('rueckbeuge')
    const goalById = new Map(goals.map((g) => [g.id, g]))
    // der erste Hinweis zu einem eigenen Ziel; die Reihenfolge kommt aus `flexInsights` (Startwert, Alter, Seite, Stillstand)
    const lead = insights.find((x) => x.goalId && goalById.has(x.goalId) && !(noBackbend && BACKBEND_GOALS.has(x.goalId)))
    const leadGoal = lead?.goalId ? goalById.get(lead.goalId) : undefined
    const leadState = leadGoal ? goalState(leadGoal, measures) : undefined
    const needsMeasure = lead ? /^(start|alt)-/.test(lead.id) : false
    const otherInsights = insights.filter((x) => x !== lead)
    const simpleRow = (g: FlexGoal) => {
      const state = goalState(g, measures)
      const unit = UNIT_LABEL[g.measure.unit]
      return (
        <li key={g.id}>
          <Link to={`/beweglichkeit/${g.id}`} className="flex min-h-14 items-center gap-3 px-4 py-3 active:opacity-70">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 font-medium">
                <span className="min-w-0">{g.name}</span>
                {mine.has(g.id) && <Star size={13} className="shrink-0 fill-akzent text-akzent" aria-label="Mein Ziel" />}
              </div>
              <div className="mt-0.5 text-sm tabular-nums text-gedimmt">
                {state.current.length === 0
                  ? 'Noch nicht gemessen'
                  : state.current.map((m) => `${m.side ? `${m.side === 'links' ? 'Links' : 'Rechts'} ` : ''}${m.value} ${unit}`).join(' · ')}
                {state.current.length > 0 && state.missingSide ? ` · ${state.missingSide} fehlt noch` : ''}
              </div>
              <div className="mt-2 flex gap-1" role="img" aria-label={`${state.level} von ${g.steps.length} Meilensteinen`}>
                {g.steps.map((x, i) => (
                  <span key={x.label} className={`h-1.5 flex-1 rounded-full ${i < state.level ? 'bg-akzent' : 'bg-hoch'}`} />
                ))}
              </div>
              {state.current.length > 0 && !state.missingSide && (
                <div className="mt-1 text-xs text-gedimmt">{state.level === 0 ? 'vor dem ersten Meilenstein' : g.steps[state.level - 1].label}</div>
              )}
            </div>
            <ChevronRight size={18} className="shrink-0 text-gedimmt" aria-hidden />
          </Link>
        </li>
      )
    }
    const groupBlock = (id: GoalGroup, list: FlexGoal[]) => (
      <div key={id} className="space-y-1.5">
        <h3 className="flex items-center gap-2 px-1 text-sm font-semibold" style={{ color: GROUP_COLOR[id] }}>
          <span aria-hidden className="h-2 w-2 rounded-full" style={{ backgroundColor: GROUP_COLOR[id] }} />
          {GROUP_LABEL[id]}
        </h3>
        <ul className="karte divide-y divide-white/10">{list.map(simpleRow)}</ul>
      </div>
    )
    const myRest = goals.filter((g) => mine.has(g.id) && !inFocus(g))
    return (
      <div className="space-y-6">
        <div>
          <Link to="/" className="-ml-2 inline-flex min-h-11 items-center gap-1 px-2 text-sm text-gedimmt">
            <ArrowLeft size={18} aria-hidden /> Start
          </Link>
          <div className="flex items-center justify-between gap-2">
            <h1 className="text-2xl font-bold">Ziele &amp; Messwerte</h1>
            <TermInfo term="flexZiele" className="-mr-2" />
          </div>
        </div>

        {goals.length === 0 && <p className="karte p-4 text-sm text-gedimmt">Keine deiner Sportarten bringt Ziele mit Messwerten mit. Wähle im Profil Flexibility &amp; Mobility, Tanzen oder Calisthenics.</p>}
        {goals.length > 0 && mine.size === 0 && <p className="karte p-4 text-sm text-gedimmt">Noch kein Ziel gewählt. Öffne ein Ziel und nimm es zu deinen Zielen.</p>}

        {lead && leadGoal && leadState && (
          <FocusCard label="Dein Fokus" title={leadGoal.name} className="space-y-3">
            {leadState.current.length > 0 && (
              <p className="text-lg font-semibold tabular-nums">
                {leadState.current.map((m) => `${m.side ? `${m.side === 'links' ? 'Links' : 'Rechts'} ` : ''}${m.value} ${UNIT_LABEL[leadGoal.measure.unit]}`).join(' · ')}
              </p>
            )}
            <p className="text-sm">{lead.text.startsWith(`${leadGoal.name}: `) ? lead.text.slice(leadGoal.name.length + 2) : lead.text}</p>
            <Link to={`/beweglichkeit/${leadGoal.id}`} className="taste-dunkel w-full">
              {needsMeasure ? 'Messwert eintragen' : 'Ziel ansehen'}
            </Link>
          </FocusCard>
        )}

        {otherInsights.length > 0 && (
          <section className="space-y-2">
            <h2 className="ueberschrift">{lead ? 'Weitere Hinweise' : 'Hinweise'}</h2>
            <ul className="karte divide-y divide-white/10">
              {otherInsights.map((x) => (
                <li key={x.id} className="text-sm">
                  {x.goalId ? (
                    <Link to={`/beweglichkeit/${x.goalId}`} className="flex min-h-12 items-center gap-2 px-4 py-3 active:opacity-70">
                      <span className="min-w-0 flex-1">{x.text}</span>
                      <ChevronRight size={18} className="shrink-0 text-gedimmt" aria-hidden />
                    </Link>
                  ) : (
                    <p className="px-4 py-3">{x.text}</p>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}

        {focus && (
          <section className="space-y-2">
            <h2 className="text-lg font-bold">{GROUP_LABEL[focus.id]}</h2>
            {groupBlock(focus.id, focus.goals)}
          </section>
        )}

        {myRest.length > 0 && (
          <section className="space-y-3">
            <h2 className="ueberschrift">{focus ? 'Meine weiteren Ziele' : 'Meine Ziele'}</h2>
            {groups.map((group) => {
              const list = myRest.filter((g) => g.group === group.id)
              return list.length > 0 ? groupBlock(group.id, list) : null
            })}
          </section>
        )}

        {groups.some((group) => group.id !== focus?.id && group.goals.some((g) => !mine.has(g.id))) && (
          <section className="space-y-3">
            <h2 className="ueberschrift">Ziel hinzufügen</h2>
            {groups.map((group) => {
              const rest = group.goals.filter((g) => !mine.has(g.id))
              if (rest.length === 0 || group.id === focus?.id) return null
              return groupBlock(group.id, rest)
            })}
          </section>
        )}

        {goals.length > 0 && (
          <section className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h2 className="ueberschrift">Einstufung</h2>
              <TermInfo term="flexEinstufung" className="-my-2 -mr-2" />
            </div>
            <div className="karte space-y-3 p-4">
              <label className="flex items-center justify-between gap-3 text-sm">
                Erfahrung
                <select className="feld w-44" value={level.experience ?? ''} onChange={(e) => void setFlexLevel(db, { experience: (e.target.value || undefined) as FlexExperience | undefined })}>
                  <option value="">keine Angabe</option>
                  {(Object.keys(EXPERIENCE_LABEL) as FlexExperience[]).map((x) => (
                    <option key={x} value={x}>
                      {EXPERIENCE_LABEL[x]}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex items-center justify-between gap-3 text-sm">
                Aktueller Zustand
                <select className="feld w-44" value={level.condition ?? ''} onChange={(e) => void setFlexLevel(db, { condition: (e.target.value || undefined) as FlexCondition | undefined })}>
                  <option value="">keine Angabe</option>
                  {(Object.keys(CONDITION_LABEL) as FlexCondition[]).map((x) => (
                    <option key={x} value={x}>
                      {CONDITION_LABEL[x]}
                    </option>
                  ))}
                </select>
              </label>
              {level.condition === 'pause' && (
                <p className="flex items-start gap-2 text-xs text-gedimmt">
                  <Check size={14} className="mt-0.5 shrink-0 text-akzent" aria-hidden /> Workouts starten in der Vorschau mit der kurzen Fassung.
                </p>
              )}
            </div>
          </section>
        )}
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <Link to="/" className="-ml-2 inline-flex min-h-11 items-center gap-1 px-2 text-sm text-gedimmt">
          <ArrowLeft size={18} aria-hidden /> Start
        </Link>
        <div className="flex items-center justify-between gap-2">
          <h1 className="text-2xl font-bold">Ziele &amp; Messwerte</h1>
          {simple && <TermInfo term="flexZiele" className="-mr-2" />}
        </div>
        {!simple && (
          <p className="mt-1 text-sm text-gedimmt">
            Such dir aus, woran du arbeitest, und miss ab und zu nach. Die Stufe eines Ziels folgt aus deinem letzten Messwert, nicht aus geübten Minuten. Deine Ziele sind zugleich deine
            Trainingsschwerpunkte: Passende Workouts stehen bei Flexibility &amp; Mobility oben.
          </p>
        )}
      </div>

      {goals.length === 0 && <p className="karte p-4 text-sm text-gedimmt">Keine deiner Sportarten bringt Ziele mit Messwerten mit. Wähle im Profil Flexibility &amp; Mobility, Tanzen oder Calisthenics.</p>}

      {focus && (
        <section className="space-y-2">
          <h2 className="text-lg font-bold">{GROUP_LABEL[focus.id]}</h2>
          <ul className="space-y-2">{focus.goals.map(row)}</ul>
        </section>
      )}

      {insights.length > 0 && (
        <section className="space-y-2">
          <h2 className="ueberschrift">Hinweise</h2>
          <ul className="karte divide-y divide-rand">
            {insights.map((x) => (
              <li key={x.id} className="px-4 py-3 text-sm">
                {x.goalId ? (
                  <Link to={`/beweglichkeit/${x.goalId}`} className="block active:opacity-70">
                    {x.text}
                  </Link>
                ) : (
                  x.text
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {goals.some((g) => mine.has(g.id) && !inFocus(g)) && (
        <section className="space-y-2">
          <h2 className="ueberschrift">{focus ? 'Meine weiteren Ziele' : 'Meine Ziele'}</h2>
          <ul className="space-y-2">{goals.filter((g) => mine.has(g.id) && !inFocus(g)).map(row)}</ul>
        </section>
      )}

      {groups.map((group) => {
        const rest = group.goals.filter((g) => !mine.has(g.id))
        if (rest.length === 0 || group.id === focus?.id) return null
        return (
          <section key={group.id} className="space-y-2">
            <h2 className="ueberschrift">{GROUP_LABEL[group.id]}</h2>
            <ul className="space-y-2">{rest.map(row)}</ul>
          </section>
        )
      })}

      {goals.length > 0 && (
        <section className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <h2 className="ueberschrift">Einstufung</h2>
            {simple && <TermInfo term="flexEinstufung" className="-my-2 -mr-2" />}
          </div>
          <div className="karte space-y-3 p-4">
            {!simple && (
              <p className="text-xs text-gedimmt">
                Erfahrung und aktueller Zustand sind zwei verschiedene Dinge: Wer viel Erfahrung hat, kann nach einer Pause trotzdem kürzer einsteigen. Die Intensität der einzelnen Einheit
                trägst du im Training je Satz ein.
              </p>
            )}
            <label className="flex items-center justify-between gap-3 text-sm">
              Erfahrung
              <select className="feld w-44" value={level.experience ?? ''} onChange={(e) => void setFlexLevel(db, { experience: (e.target.value || undefined) as FlexExperience | undefined })}>
                <option value="">keine Angabe</option>
                {(Object.keys(EXPERIENCE_LABEL) as FlexExperience[]).map((x) => (
                  <option key={x} value={x}>
                    {EXPERIENCE_LABEL[x]}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex items-center justify-between gap-3 text-sm">
              Aktueller Zustand
              <select className="feld w-44" value={level.condition ?? ''} onChange={(e) => void setFlexLevel(db, { condition: (e.target.value || undefined) as FlexCondition | undefined })}>
                <option value="">keine Angabe</option>
                {(Object.keys(CONDITION_LABEL) as FlexCondition[]).map((x) => (
                  <option key={x} value={x}>
                    {CONDITION_LABEL[x]}
                  </option>
                ))}
              </select>
            </label>
            {level.condition === 'pause' && (
              <p className="flex items-start gap-2 text-xs text-gedimmt">
                <Check size={14} className="mt-0.5 shrink-0 text-akzent" aria-hidden /> Workouts starten in der Vorschau mit der kurzen Fassung.
              </p>
            )}
          </div>
        </section>
      )}
    </div>
  )
}
