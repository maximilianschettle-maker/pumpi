import type { AvailabilityTemplate, Exercise, Session, SetLog, Settings, SkipEvent, SkipReason, Slot, Tip, TipType, VolumeTarget, WorkoutTemplate } from '../types.ts'
import { countsForBlock, deloadActive } from './block.ts'
import { estimateMinutes } from './duration.ts'
import { dayRanks, slotStatus } from './planner.ts'
import { exerciseHistory, isPlateau } from './progression.ts'
import { similarExercises } from './similar.ts'
import { LEGS_FALLBACK_TEMPLATE_ID, blockProgress } from './suggest.ts'
import { addDays, daypartOf, isoWeekday, timeOf, weekStartOf } from './time.ts'
import { withGear } from './gear.ts'
import { suggestable } from './mute.ts'
import { DIRECT_GROUPS, DIRECT_MIN, SECONDARY_WEIGHT, ampel, groupWeight, loggedVolume, templateVolume } from './volume.ts'

export interface TipDraft {
  type: TipType
  key: string
  text: string
  data: Record<string, string>
}

export interface TipInput {
  now: Date
  exercises: Map<string, Exercise>
  templates: WorkoutTemplate[]
  targets: VolumeTarget[]
  settings: Settings
  /** alle Logs, mindestens der letzten 10 Wochen */
  logs: SetLog[]
  sessions: Session[]
  slots: Slot[]
  skips: SkipEvent[]
  tips: Tip[]
  availability?: AvailabilityTemplate
}

/** So lange kommt ein angenommener oder abgelehnter Tipp nicht noch einmal. */
export const TIP_REPEAT_DAYS = 56
/** Ein Übungstausch wird nur in den ersten Trainings eines neuen Blocks vorgeschlagen. */
export const SWAP_WINDOW_SESSIONS = 10
export const SHORT_MINUTES = { gym: 25, home: 15 } as const

const WEEKDAY = ['', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So']
const REASON: Record<SkipReason, string> = {
  zeit: 'Zeit',
  muede: 'Müde',
  krank: 'Krank',
  arbeit: 'Arbeit',
  unterwegs: 'Unterwegs',
  keine_lust: 'Keine Lust',
  sonstiges: 'Sonstiges',
}
const fmt = (n: number) => (Math.round(n * 10) / 10).toString().replace('.', ',')
const usable = (t: WorkoutTemplate) => t.source !== 'generated' && t.preference !== 'selten'

/** Übung stagniert und ein neuer Block hat begonnen: gegen eine ähnliche tauschen. */
function swapTip(input: TipInput): TipDraft[] {
  const block = blockProgress(input.sessions.filter(countsForBlock).length, input.settings.blockLengthSessions)
  if (block.blockNo < 2 || block.done >= SWAP_WINDOW_SESSIONS) return []
  const all = [...input.exercises.values()].filter((e) => suggestable(e, input.settings, input.now))
  const seen = new Set<string>()
  const found: { draft: TipDraft; staple: boolean; sessions: number }[] = []
  for (const t of input.templates) {
    if (t.source === 'generated') continue
    for (const te of t.exercises) {
      const ex = input.exercises.get(te.exerciseId)
      if (!ex || seen.has(ex.id)) continue
      seen.add(ex.id)
      const history = exerciseHistory(input.logs, ex.id)
      if (!isPlateau(history)) continue
      const replacement = similarExercises(ex, all, t.location, t.exercises.map((e) => e.exerciseId))[0]
      if (!replacement) continue
      found.push({
        staple: ex.isStaple,
        sessions: history.length,
        draft: {
          type: 'swap',
          key: `swap:${ex.id}`,
          text: `Neuer Block: „${ex.name}" stagniert seit 3 Einheiten. In den Vorlagen gegen „${replacement.name}" tauschen?`,
          data: { exerciseId: ex.id, replacementId: replacement.id },
        },
      })
    }
  }
  // Zusatzübungen zuerst: Stammübungen sollen möglichst bleiben
  return found.sort((a, b) => Number(a.staple) - Number(b.staple) || b.sessions - a.sessions).map((f) => f.draft)
}

/** Muskelgruppe 3 Wochen in Folge rot: Vorlage vorschlagen, die am meisten dafür bringt. */
function weakTip(input: TipInput): TipDraft[] {
  const thisWeek = weekStartOf(input.now)
  const weeks = [1, 2, 3].map((n) => {
    const from = addDays(thisWeek, -7 * n)
    const to = new Date(addDays(from, 7).getTime() - 1)
    const inWeek = input.logs.filter((l) => l.loggedAt >= from.toISOString() && l.loggedAt <= to.toISOString())
    return {
      // nur normale Trainingswochen: mindestens 2 Einheiten, kein Deload
      valid: new Set(inWeek.map((l) => l.sessionId)).size >= 2 && !inWeek.some((l) => l.isDeload),
      volume: loggedVolume(inWeek, input.exercises, input.targets, from, to),
    }
  })
  if (weeks.some((w) => !w.valid)) return []
  const drafts: { draft: TipDraft; gap: number }[] = []
  for (const target of input.targets) {
    if (target.minimum <= 0) continue
    const sets = weeks.map((w) => w.volume.groups[target.id] ?? 0)
    if (!sets.every((s) => ampel(s, target) === 'rot')) continue
    let best: { template: WorkoutTemplate; added: number } | undefined
    for (const t of input.templates) {
      if (!usable(t)) continue
      const added = templateVolume([t], input.exercises, input.targets).groups[target.id] ?? 0
      if (added > 0 && (!best || added > best.added)) best = { template: t, added }
    }
    if (!best) continue
    const avg = sets.reduce((a, b) => a + b, 0) / sets.length
    drafts.push({
      gap: (target.minimum - avg) / target.minimum,
      draft: {
        type: 'weak',
        key: `weak:${target.id}`,
        text: `${target.label} lag 3 Wochen in Folge unter dem Minimum (im Schnitt ${fmt(avg)} von ${target.minimum} Sätzen). „${best.template.name}" bringt ${fmt(best.added)} Sätze dafür.`,
        data: { targetId: target.id, templateId: best.template.id },
      },
    })
  }
  return drafts.sort((a, b) => b.gap - a.gap).map((d) => d.draft)
}

/**
 * Bizeps oder Trizeps kommen fast nur nebenbei auf ihr Ziel: 3 Wochen in Folge über dem Minimum,
 * aber im Schnitt weniger als DIRECT_MIN direkte Sätze. Vorschlag: eine Isolationsübung in das Workout,
 * in dem der Muskel bisher am meisten nur mitarbeitet.
 */
export function directTip(input: TipInput): TipDraft[] {
  const thisWeek = weekStartOf(input.now)
  const weeks = [1, 2, 3].map((n) => {
    const from = addDays(thisWeek, -7 * n)
    const to = new Date(addDays(from, 7).getTime() - 1)
    const inWeek = input.logs.filter((l) => l.loggedAt >= from.toISOString() && l.loggedAt <= to.toISOString())
    return {
      valid: new Set(inWeek.map((l) => l.sessionId)).size >= 2 && !inWeek.some((l) => l.isDeload),
      volume: loggedVolume(inWeek, input.exercises, input.targets, from, to),
    }
  })
  if (weeks.some((w) => !w.valid)) return []
  const pool = withGear([...input.exercises.values()], input.settings.homeGear).filter((e) => suggestable(e, input.settings, input.now))
  const drafts: { draft: TipDraft; direct: number }[] = []
  for (const target of input.targets) {
    if (!DIRECT_GROUPS.includes(target.id) || target.minimum <= 0) continue
    // unter dem Minimum ist es eine Schwachstelle: dafür gibt es den eigenen Tipp
    if (weeks.some((w) => ampel(w.volume.groups[target.id] ?? 0, target) === 'rot')) continue
    const direct = weeks.reduce((sum, w) => sum + (w.volume.direct[target.id] ?? 0), 0) / weeks.length
    if (direct >= DIRECT_MIN) continue
    const total = weeks.reduce((sum, w) => sum + (w.volume.groups[target.id] ?? 0), 0) / weeks.length
    let best: { template: WorkoutTemplate; exercise: Exercise; indirect: number } | undefined
    for (const t of input.templates) {
      if (!usable(t) || t.sport === 'stretching') continue
      let indirect = 0
      let hasIsolation = false
      for (const te of t.exercises) {
        const ex = input.exercises.get(te.exerciseId)
        if (!ex) continue
        const w = groupWeight(ex, target.muscles)
        if (w === SECONDARY_WEIGHT) indirect += te.sets
        if (w === 1 && ex.type === 'isolation') hasIsolation = true
      }
      if (indirect <= 0 || hasIsolation) continue
      const ids = new Set(t.exercises.map((te) => te.exerciseId))
      const exercise = pool
        .filter((e) => e.type === 'isolation' && e.locations.includes(t.location) && !ids.has(e.id) && target.muscles.some((m) => e.primaryMuscles.includes(m)))
        .sort((a, b) => Number(b.isStaple) - Number(a.isStaple))[0]
      if (!exercise) continue
      // Standardplan zuerst, dann das Workout, in dem der Muskel am meisten nur mitarbeitet
      if (!best || Number(t.isStandard) > Number(best.template.isStandard) || (t.isStandard === best.template.isStandard && indirect > best.indirect)) best = { template: t, exercise, indirect }
    }
    if (!best) continue
    drafts.push({
      direct,
      draft: {
        type: 'direct',
        key: `direct:${target.id}`,
        text: `${target.label} kommt bei dir fast nur nebenbei aufs Ziel: im Schnitt ${fmt(total)} Sätze pro Woche, davon nur ${fmt(direct)} direkt. „${best.exercise.name}" mit 2 Sätzen in „${best.template.name}" aufnehmen?`,
        data: { targetId: target.id, templateId: best.template.id, exerciseId: best.exercise.id },
      },
    })
  }
  return drafts.sort((a, b) => a.direct - b.direct).map((d) => d.draft)
}

/** Ein Termin der Standardwoche fällt oft aus: kürzer machen. */
function skipTip(input: TipInput): TipDraft[] {
  const since = addDays(weekStartOf(input.now), -56).toISOString()
  const groups = new Map<string, { weekday: number; time: string; location: Slot['location']; total: number; failed: number; reasons: SkipReason[] }>()
  const ranks = dayRanks(input.slots)
  for (const slot of input.slots) {
    const start = new Date(slot.start)
    // Kurse sind fest: kürzen ergibt dort keinen Sinn
    if (slot.sport) continue
    if (slot.start < since || start >= weekStartOf(input.now)) continue
    const key = `${isoWeekday(start)}:${daypartOf(start)}:${slot.location}`
    const g = groups.get(key) ?? { weekday: isoWeekday(start), time: timeOf(start), location: slot.location, total: 0, failed: 0, reasons: [] }
    groups.set(key, g)
    g.total++
    const status = slotStatus({ id: slot.id, start, rank: ranks.get(slot.id) }, input.sessions, input.skips, input.now)
    if (status === 'skipped' || status === 'missed') {
      g.failed++
      const day = start.toDateString()
      const skip = input.skips.find((s) => s.slotId === slot.id || (!s.slotId && new Date(s.date).toDateString() === day))
      if (skip) g.reasons.push(skip.reason)
    }
  }
  const drafts: { draft: TipDraft; failed: number }[] = []
  for (const g of groups.values()) {
    if (g.failed < 3 || g.failed / g.total < 0.4) continue
    const short = SHORT_MINUTES[g.location]
    const regular = input.availability?.slots.find(
      (s) => s.weekday === g.weekday && s.location === g.location && daypartOf(new Date(`2026-01-05T${s.time}:00`)) === daypartOf(new Date(`2026-01-05T${g.time}:00`)),
    )
    if (!regular || regular.maxMinutes <= short) continue
    const counts = new Map<SkipReason, number>()
    for (const r of g.reasons) counts.set(r, (counts.get(r) ?? 0) + 1)
    const top = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]
    const when = `${WEEKDAY[g.weekday]} ${daypartOf(new Date(`2026-01-05T${g.time}:00`)) === 'morning' ? 'morgens' : 'abends'}`
    drafts.push({
      failed: g.failed,
      draft: {
        type: 'skip',
        key: `skip:${g.weekday}:${regular.time}:${g.location}`,
        text: `${when} ist ${g.failed} von ${g.total} Mal ausgefallen${top ? `, meist „${REASON[top[0]]}"` : ''}. Den Termin von ${regular.maxMinutes} auf ${short} Min. kürzen? Die App plant dort dann ein kürzeres Workout.`,
        data: { weekday: String(g.weekday), time: regular.time, location: g.location, minutes: String(short) },
      },
    })
  }
  return drafts.sort((a, b) => b.failed - a.failed).map((d) => d.draft)
}

/** Seit Wochen dieselben Workouts: eine ähnliche Vorlage zum Ausprobieren. */
function varietyTip(input: TipInput): TipDraft[] {
  const done = input.sessions.filter((s) => s.status === 'completed')
  if (done.length < 8) return []
  const recent = addDays(input.now, -28).toISOString()
  const fresh = addDays(input.now, -42).toISOString()
  const uses = new Map<string, number>()
  for (const s of done) if (s.templateId && s.startedAt >= recent) uses.set(s.templateId, (uses.get(s.templateId) ?? 0) + 1)
  const usedLately = new Set(done.filter((s) => s.startedAt >= fresh).map((s) => s.templateId))
  const regulars = input.templates.filter((t) => (uses.get(t.id) ?? 0) >= 3).sort((a, b) => uses.get(b.id)! - uses.get(a.id)!)
  const drafts: TipDraft[] = []
  for (const regular of regulars) {
    const base = templateVolume([regular], input.exercises, input.targets).groups
    const minutes = estimateMinutes(regular, input.exercises)
    let best: { template: WorkoutTemplate; overlap: number } | undefined
    for (const t of input.templates) {
      if (!usable(t) || t.id === regular.id || t.location !== regular.location || usedLately.has(t.id) || t.id === LEGS_FALLBACK_TEMPLATE_ID) continue
      if (estimateMinutes(t, input.exercises) > minutes + 5) continue
      const vol = templateVolume([t], input.exercises, input.targets).groups
      const overlap = input.targets.reduce((sum, g) => sum + Math.min(vol[g.id] ?? 0, base[g.id] ?? 0), 0)
      if (overlap > 0 && (!best || overlap > best.overlap)) best = { template: t, overlap }
    }
    if (best) {
      drafts.push({
        type: 'variety',
        key: `variety:${best.template.id}`,
        text: `Abwechslung: Probier diese Woche mal „${best.template.name}" statt „${regular.name}".`,
        data: { templateId: best.template.id, insteadOf: regular.id },
      })
    }
  }
  return drafts
}

/**
 * Der nächste Tipp, höchstens einer pro Kalenderwoche (SPEC.md 3.4). Keiner, solange ein Tipp offen ist
 * oder eine Deload-Woche läuft. Reihenfolge: Übungstausch, Schwachstelle, Arme nur nebenbei, Ausfall-Muster, Abwechslung.
 */
export function nextTip(input: TipInput): TipDraft | undefined {
  if (deloadActive(input.settings, input.now)) return undefined
  const weekStart = weekStartOf(input.now).toISOString()
  if (input.tips.some((t) => t.status === 'open' || t.date >= weekStart)) return undefined
  const cutoff = addDays(input.now, -TIP_REPEAT_DAYS).toISOString()
  const recentKeys = new Set(input.tips.filter((t) => t.date >= cutoff).map((t) => t.key))
  for (const rule of [swapTip, weakTip, directTip, skipTip, varietyTip]) {
    const draft = rule(input).find((d) => !recentKeys.has(d.key))
    if (draft) return draft
  }
  return undefined
}
