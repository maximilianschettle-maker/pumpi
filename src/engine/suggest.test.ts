import { describe, expect, it } from 'vitest'
import { SEED_SETTINGS } from '../seed/defaults.ts'
import { EXAMPLE_TARGETS } from '../seed/example.ts'
import { SEED_EXERCISE_BY_ID } from '../seed/exercises.ts'
import { SEED_TEMPLATES } from '../seed/templates.seed.ts'
import type { Location, Session, SetLog } from '../types.ts'
import { estimateMinutes, fitToMinutes, learnDurationFactor } from './duration.ts'
import { lastLoads, readyAt } from './recovery.ts'
import { blockProgress, rankCandidates, stateFromHistory, suggest, type SuggestInput } from './suggest.ts'
import { windowStart } from './time.ts'
import { loggedVolume } from './volume.ts'

const tpl = (id: string) => SEED_TEMPLATES.find((t) => t.id === id)!

// Montag, 7. Dezember 2026. Alle Zeiten in Ortszeit, damit die Tests in jeder Zeitzone gleich laufen.
const at = (day: number, hour: number, minute = 0) => new Date(2026, 11, day, hour, minute)

/** Kleine Trainingshistorie zum Zusammenbauen. */
class History {
  logs: SetLog[] = []
  sessions: Pick<Session, 'startedAt' | 'templateId'>[] = []
  private n = 0

  /** Ein komplettes Workout nach Vorlage, alle Sätze innerhalb der ersten halben Stunde. */
  did(templateId: string, start: Date): this {
    const sessionId = `s${this.n++}`
    this.sessions.push({ startedAt: start.toISOString(), templateId })
    let minute = 2
    for (const te of tpl(templateId).exercises) {
      for (let set = 1; set <= te.sets; set++) {
        this.logs.push({
          id: `${sessionId}:${te.exerciseId}:${set}`,
          sessionId,
          exerciseId: te.exerciseId,
          setNumber: set,
          weightKg: 50,
          reps: te.repMin,
          loggedAt: new Date(start.getTime() + minute++ * 60_000).toISOString(),
        })
      }
    }
    return this
  }

  /** Die Standardwoche ab dem Montag `monday` (Tag im Dezember 2026), bis einschließlich `count` Workouts. */
  standardWeek(monday: number, count = 5): this {
    const plan: [string, number, number][] = [
      ['std-1', 0, 7],
      ['std-2', 1, 19],
      ['std-3', 2, 7],
      ['std-4', 3, 19],
      ['std-5', 4, 7],
    ]
    for (const [id, offset, hour] of plan.slice(0, count)) this.did(id, at(monday + offset, hour))
    return this
  }

  ask(now: Date, location: Location, maxMinutes: number, extra: Partial<SuggestInput> = {}) {
    return suggest({
      now,
      location,
      maxMinutes,
      exercises: SEED_EXERCISE_BY_ID,
      templates: SEED_TEMPLATES,
      targets: EXAMPLE_TARGETS,
      settings: SEED_SETTINGS,
      logs: this.logs,
      sessions: this.sessions,
      skips: [],
      ...extra,
    })
  }
}

const covers = (option: { added: Record<string, number> }, group: string) => option.added[group] > 0

describe('Volumen-Fenster und Erholung', () => {
  it('Fenster = heute plus 6 Kalendertage: das Training vom letzten Montag zählt am Montag nicht mehr', () => {
    const h = new History().standardWeek(7)
    const monday = at(14, 7)
    expect(windowStart(monday)).toEqual(at(8, 0))
    const v = loggedVolume(h.logs, SEED_EXERCISE_BY_ID, EXAMPLE_TARGETS, windowStart(monday), monday)
    // ohne Workout 1 fehlt dem Rücken dessen Anteil von 5 Sätzen
    expect(v.groups.ruecken).toBe(10)
  })

  it('Beine 48 Stunden, Oberkörper 24 Stunden, mit 2 Stunden Toleranz; nur Hauptmuskeln blockieren', () => {
    const h = new History().did('std-3', at(9, 7))
    const loads = lastLoads(h.logs, SEED_EXERCISE_BY_ID, at(11, 12))
    const quads = readyAt('quads', loads, SEED_SETTINGS)!
    const brust = readyAt('brust', loads, SEED_SETTINGS)!
    // Mi 07:00 → Fr 06:55 gilt noch als erholt
    expect(quads <= at(11, 6, 55)).toBe(true)
    expect(quads > at(10, 19)).toBe(true)
    expect(brust <= at(10, 7)).toBe(true)
    // Trizeps ist beim Bankdrücken nur Nebenmuskel und blockiert nicht
    expect(loads.has('trizeps')).toBe(false)
  })
})

describe('Vorlagen kürzen', () => {
  it('streicht zuerst Isolationsübungen, Stamm-Grundübungen bleiben', () => {
    const fitted = fitToMinutes(tpl('std-3'), SEED_EXERCISE_BY_ID, 25)!
    expect(fitted.trimmed).toEqual(['Beinstrecker', 'Seitheben (Kurzhantel)', 'Beinbeuger liegend'])
    expect(fitted.template.exercises.map((e) => e.exerciseId)).toContain('kniebeuge-langhantel')
    expect(estimateMinutes(fitted.template, SEED_EXERCISE_BY_ID)).toBeLessThanOrEqual(25)
  })

  it('lässt passende Vorlagen unverändert und gibt auf, wenn weniger als zwei Übungen blieben', () => {
    expect(fitToMinutes(tpl('std-3'), SEED_EXERCISE_BY_ID, 40)!.trimmed).toEqual([])
    expect(fitToMinutes(tpl('std-3'), SEED_EXERCISE_BY_ID, 10)).toBeNull()
  })
})

describe('suggest: eingespielte Standardwoche', () => {
  // Vorwoche komplett, dann Termin für Termin: es muss jeweils das Standard-Workout herauskommen.
  const cases: [string, number, number, Location, number, number][] = [
    ['std-1', 14, 7, 'gym', 40, 0],
    ['std-2', 15, 19, 'home', 20, 1],
    ['std-3', 16, 7, 'gym', 40, 2],
    ['std-4', 17, 19, 'home', 20, 3],
    ['std-5', 18, 7, 'gym', 40, 4],
  ]
  for (const [expected, day, hour, location, minutes, doneThisWeek] of cases) {
    it(`${expected} am passenden Termin`, () => {
      const h = new History().standardWeek(7).standardWeek(14, doneThisWeek)
      const s = h.ask(at(day, hour), location, minutes)
      expect(s.status).toBe('train')
      expect(s.options[0].template.id).toBe(expected)
      expect(s.options[0].blocked).toEqual([])
      expect(s.options.length).toBeGreaterThanOrEqual(2)
    })
  }
})

describe('suggest: Kaltstart', () => {
  it('ohne jede Historie ergibt die Standardwoche Termin für Termin den Standardplan', () => {
    const h = new History()
    const slots: [number, number, Location, number][] = [
      [14, 7, 'gym', 40],
      [15, 19, 'home', 20],
      [16, 7, 'gym', 40],
      [17, 19, 'home', 20],
      [18, 7, 'gym', 40],
    ]
    const picked: string[] = []
    for (const [day, hour, location, minutes] of slots) {
      const best = h.ask(at(day, hour), location, minutes).options[0]
      picked.push(best.template.id)
      h.did(best.template.id, at(day, hour))
    }
    expect(picked).toEqual(['std-1', 'std-2', 'std-3', 'std-4', 'std-5'])
  })
})

describe('suggest: Abweichungen vom Plan', () => {
  it('Mittwoch abends statt morgens im Gym: trotzdem das Mittwochs-Workout', () => {
    const s = new History().ask(at(16, 19), 'gym', 40)
    expect(s.options[0].template.id).toBe('std-3')
  })

  it('Workout ausgefallen (Mi): am Freitag kommen die Beine, ohne die am Vorabend belastete Brust', () => {
    const h = new History().standardWeek(7).did('std-1', at(14, 7)).did('std-2', at(15, 19)).did('std-4', at(17, 19))
    const s = h.ask(at(18, 7), 'gym', 40)
    expect(s.options[0].template.id).toBe('std-5')
    expect(covers(s.options[0], 'quads')).toBe(true)
    expect(s.options[0].blocked).toEqual([])
  })

  it('zwei in Folge ausgefallen (Mi, Do): Freitag im Gym deckt Quads und Hamstrings', () => {
    const h = new History().standardWeek(7).did('std-1', at(14, 7)).did('std-2', at(15, 19))
    const best = h.ask(at(18, 7), 'gym', 40).options[0]
    expect(covers(best, 'quads')).toBe(true)
    expect(covers(best, 'hamstrings')).toBe(true)
  })

  it('Home am Vorabend vor Gym am Morgen: nach Ziehen am Di abends kein Zieh-Workout am Mi morgens', () => {
    const h = new History().standardWeek(7).did('std-1', at(14, 7)).did('std-2', at(15, 19))
    const s = h.ask(at(16, 7), 'gym', 40)
    expect(s.options[0].template.id).toBe('std-3')
    const pull = h.ask(at(16, 7), 'gym', 40).options.find((o) => o.template.id === 'fav-pull')
    expect(pull).toBeUndefined()
  })

  it('Gym-Termin zu Hause verbracht (Mo): Empfehlung für zu Hause, Oberkörper, keine Beine', () => {
    const h = new History().standardWeek(7)
    const s = h.ask(at(14, 7), 'home', 20)
    expect(s.options[0].template.location).toBe('home')
    expect(covers(s.options[0], 'quads')).toBe(false)
    expect(s.options.every((o) => o.minutes <= 20)).toBe(true)
  })

  it('Woche mit nur 2 Terminen: nach Oberkörper am Mo bringt der Freitag im Gym die Beine', () => {
    const h = new History().did('std-1', at(14, 7))
    const best = h.ask(at(18, 7), 'gym', 40).options[0]
    expect(covers(best, 'quads')).toBe(true)
    expect(covers(best, 'hamstrings')).toBe(true)
  })

  it('lange Pause (Urlaub): leere Historie, Montag im Gym startet mit dem Standard-Workout', () => {
    const h = new History().standardWeek(7 - 21)
    const s = h.ask(at(14, 7), 'gym', 40)
    expect(s.status).toBe('train')
    expect(s.options[0].template.id).toBe('std-1')
    expect(s.options[0].reason).toContain('0 von')
  })

  it('nur 15 Minuten Zeit: alle Vorschläge passen hinein', () => {
    const h = new History().standardWeek(7)
    const s = h.ask(at(14, 19), 'home', 15)
    expect(s.options.length).toBeGreaterThan(0)
    expect(s.options.every((o) => o.minutes <= 15)).toBe(true)
  })

  it('Beine zu Hause nur, wenn Quads oder Hamstrings rot sind', () => {
    const fresh = new History().standardWeek(7).did('std-1', at(14, 7))
    const ids = (s: ReturnType<History['ask']>) => s.options.map((o) => o.template.id)
    expect(ids(fresh.ask(at(15, 19), 'home', 30))).not.toContain('beine-home')

    // zehn Tage nur Oberkörper zu Hause: Beine sind rot, „Beine Home" darf mit
    const noLegs = new History().did('std-2', at(8, 19)).did('std-4', at(9, 19)).did('std-2', at(11, 19)).did('std-4', at(12, 19))
    const s = noLegs.ask(at(14, 19), 'home', 30)
    expect(ids(s)).toContain('beine-home')
    expect(s.options.find((o) => o.template.id === 'beine-home')!.reason).toContain('hält die Beine auf Stand')
  })
})

describe('suggest: Regeln', () => {
  it('höchstens ein Workout pro Tag', () => {
    const h = new History().did('std-1', at(14, 7))
    expect(h.ask(at(14, 19), 'home', 20).status).toBe('doneToday')
  })

  it('zweites Workout am selben Tag: kurz belastete Muskeln sind noch frei, voll belastete nicht', () => {
    const ex = SEED_EXERCISE_BY_ID
    const set = (exerciseId: string, n: number, when: Date) => ({ id: `${exerciseId}-${n}-${when.getTime()}`, sessionId: 's', exerciseId, setNumber: n, weightKg: 20, reps: 8, loggedAt: when.toISOString() })
    const morning = at(14, 7)
    const logs = [
      // zwei Sätze Curls: nur kurz
      ...[1, 2].map((n) => set('langhantel-curls', n, morning)),
      // vier Sätze Bankdrücken: volle Belastung
      ...[1, 2, 3, 4].map((n) => set('bankdruecken-langhantel', n, morning)),
    ]
    const evening = at(14, 19)
    const same = lastLoads(logs, ex, evening, { lightSameDay: true })
    expect(same.has('bizeps')).toBe(false)
    expect(same.has('brust')).toBe(true)
    // ohne die Regel und ab dem nächsten Tag zählt jede Belastung wie bisher
    expect(lastLoads(logs, ex, evening).has('bizeps')).toBe(true)
    expect(lastLoads(logs, ex, at(15, 7), { lightSameDay: true }).has('bizeps')).toBe(true)
    // RIR: fünf lockere Sätze (3 in Reserve) zählen wie zweieinhalb, fünf harte wie fünf; ohne Angabe zählt ein Satz ganz
    const five = (rir?: number) => [1, 2, 3, 4, 5].map((n) => ({ ...set('langhantel-curls', n, morning), rir }))
    expect(lastLoads(five(3), ex, evening, { lightSameDay: true }).has('bizeps')).toBe(false)
    expect(lastLoads(five(1), ex, evening, { lightSameDay: true }).has('bizeps')).toBe(true)
    expect(lastLoads(five(), ex, evening, { lightSameDay: true }).has('bizeps')).toBe(true)
    // vier harte Sätze reichen schon, sieben lockere auch
    expect(lastLoads(five(0).slice(0, 4), ex, evening, { lightSameDay: true }).has('bizeps')).toBe(true)
    expect(lastLoads([...five(4), ...five(4).slice(0, 2).map((l) => ({ ...l, id: l.id + 'x' }))], ex, evening, { lightSameDay: true }).has('bizeps')).toBe(true)
  })

  it('heute ausgelassen', () => {
    const h = new History().standardWeek(7)
    expect(h.ask(at(14, 19), 'home', 20, { skips: [{ date: at(14, 8).toISOString() }] }).status).toBe('skippedToday')
  })

  it('Ruhetag nach fünf Trainingstagen am Stück, nicht schon mitten in der Standardwoche', () => {
    const h = new History().standardWeek(7)
    expect(h.ask(at(10, 19), 'home', 20).status).toBe('doneToday')
    expect(new History().standardWeek(7, 3).ask(at(10, 19), 'home', 20).status).toBe('train')
    const saturday = h.ask(at(12, 9), 'gym', 40)
    expect(saturday.status).toBe('rest')
    expect(saturday.note).toContain('5 Tage am Stück')
    expect(saturday.options.length).toBeGreaterThan(0)
  })

  it('Abwechslung: dieselbe Vorlage zweimal hintereinander wird abgewertet', () => {
    const once = new History().did('fav-upper', at(8, 7))
    const twice = new History().did('fav-upper', at(8, 7))
    twice.sessions.push({ startedAt: at(9, 7).toISOString(), templateId: 'fav-push' })
    const score = (h: History) => {
      const now = at(12, 9)
      const state = stateFromHistory({ now, logs: h.logs, exercises: SEED_EXERCISE_BY_ID, targets: EXAMPLE_TARGETS, settings: SEED_SETTINGS })
      const lastTemplateIds = [...h.sessions].reverse().map((s) => s.templateId)
      const ranked = rankCandidates(state, SEED_TEMPLATES, { at: now, location: 'gym', maxMinutes: 40, legsHomeAllowed: false, lastTemplateIds })
      return ranked.find((o) => o.template.id === 'fav-upper')!.score
    }
    // gleiche Sätze im Fenster, nur die Reihenfolge der letzten Vorlagen unterscheidet sich
    expect(score(once)).toBeLessThan(score(twice))
  })

  it('zusammengestelltes Workout ist Ersatz: Empfehlung nur, wenn keine Vorlage etwas Offenes deckt', () => {
    const h = new History().standardWeek(7 - 21)
    const s = h.ask(at(14, 7), 'gym', 40)
    expect(s.options[0].template.source).not.toBe('generated')
    const generated = s.options.find((o) => o.template.source === 'generated')
    if (generated) {
      expect(s.options.indexOf(generated)).toBe(s.options.length - 1)
      expect(generated.minutes).toBeLessThanOrEqual(40)
      expect(generated.template.exercises.every((e) => SEED_EXERCISE_BY_ID.get(e.exerciseId)!.locations.includes('gym'))).toBe(true)
    }
    // ohne Vorlagen bleibt nur das zusammengestellte
    const only = h.ask(at(14, 7), 'gym', 40, { templates: [] })
    expect(only.options).toHaveLength(1)
    expect(only.options[0].template.source).toBe('generated')
    expect(only.options[0].template.exercises.length).toBeGreaterThanOrEqual(4)
  })

  it('begründet in einem Satz mit Ist, Ziel und letzter Belastung', () => {
    const h = new History().standardWeek(7).did('std-1', at(14, 7)).did('std-2', at(15, 19))
    expect(h.ask(at(16, 7), 'gym', 40).options[0].reason).toMatch(/^(Quads|Hamstrings|Glutes) \d+(,\d)? von \d+, .* Sätzen in den letzten 7 Tagen, letzte Belastung vor \d+ Tagen\.$/)
  })
})

describe('Sonstiges', () => {
  it('Block-Fortschritt', () => {
    expect(blockProgress(0, 30)).toEqual({ blockNo: 1, done: 0, length: 30 })
    expect(blockProgress(17, 30)).toEqual({ blockNo: 1, done: 17, length: 30 })
    expect(blockProgress(30, 30)).toEqual({ blockNo: 2, done: 0, length: 30 })
  })

  it('Zeitfaktor: Median aus mindestens drei Einheiten, begrenzt', () => {
    const s = (a: number, e: number) => ({ actualMinutes: a, estimatedMinutes: e })
    expect(learnDurationFactor([s(40, 30), s(36, 30)])).toBe(1)
    expect(learnDurationFactor([s(40, 30), s(36, 30), s(33, 30)])).toBe(1.2)
    expect(learnDurationFactor([s(90, 30), s(90, 30), s(90, 30)])).toBe(1.6)
    expect(learnDurationFactor([s(2, 30), s(1, 30), s(0, 30)], 1.1)).toBe(1.1)
  })
})
