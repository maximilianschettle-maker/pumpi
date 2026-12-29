import { useLiveQuery } from 'dexie-react-hooks'
import { CalendarDays, ChartLine, ChevronRight, ClipboardList, Dumbbell, Home, UserRound } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link, NavLink, Navigate, Route, Routes, useLocation, useNavigate, useNavigationType } from 'react-router-dom'
import { clearWorkoutNotification, notifyWorkoutRunning } from './ui/notify.ts'
import { db } from './db/schema.ts'
import { removeLegacyActivityLogs } from './db/activity.ts'
import { syncProfileContent, syncVestGear } from './db/profile.ts'
import SetupPage from './features/profile/SetupPage.tsx'
import SportProfilePage from './features/profile/SportProfilePage.tsx'
import { ensureSeeded, syncSeedExercises, syncTemplateNames, syncUpperBodyTemplate } from './db/seed.ts'
import CalendarPage from './features/calendar/CalendarPage.tsx'
import SkillPage from './features/skills/SkillPage.tsx'
import SkillsPage from './features/skills/SkillsPage.tsx'
import PolePage from './features/pole/PolePage.tsx'
import PoleFigurePage from './features/pole/PoleFigurePage.tsx'
import FiguresPage from './features/exercises/FiguresPage.tsx'
import ExercisesPage from './features/exercises/ExercisesPage.tsx'
import StartPage from './features/home/StartPage.tsx'
import GoalsPage from './features/goals/GoalsPage.tsx'
import NewWorkoutPage from './features/plan/NewWorkoutPage.tsx'
import StandardPlanPage from './features/plan/StandardPlanPage.tsx'
import PlanPage from './features/plan/PlanPage.tsx'
import TemplatePage from './features/plan/TemplatePage.tsx'
import ProfilePage from './features/profile/ProfilePage.tsx'
import PreviewPage from './features/session/PreviewPage.tsx'
import SessionPage from './features/session/SessionPage.tsx'
import DataPage from './features/settings/DataPage.tsx'
import CustomRoutinePage from './features/stretch/CustomRoutinePage.tsx'
import FreeStretchPage from './features/stretch/FreeStretchPage.tsx'
import StretchPage from './features/stretch/StretchPage.tsx'
import FlexWorkoutPage from './features/stretch/FlexWorkoutPage.tsx'
import FlexEditorPage from './features/stretch/FlexEditorPage.tsx'
import FlexGeneratorPage from './features/stretch/FlexGeneratorPage.tsx'
import FlexLocksPage from './features/stretch/FlexLocksPage.tsx'
import FlexGoalPage from './features/stretch/FlexGoalPage.tsx'
import FlexGoalsPage from './features/stretch/FlexGoalsPage.tsx'
import SportWorkoutsPage from './features/stretch/SportWorkoutsPage.tsx'
import StretchPlayerPage from './features/stretch/StretchPlayerPage.tsx'
import StatsPage from './features/stats/StatsPage.tsx'
import WeekPage from './features/week/WeekPage.tsx'

const TABS = [
  { to: '/', label: 'Start', icon: Home },
  { to: '/woche', label: 'Woche', icon: CalendarDays },
  { to: '/plan', label: 'Plan', icon: ClipboardList },
  { to: '/stats', label: 'Stats', icon: ChartLine },
  { to: '/uebungen', label: 'Übungen', icon: Dumbbell },
  { to: '/profil', label: 'Profil', icon: UserRound },
]

/** Zeit seit dem Start, jede Sekunde aufgefrischt. */
function Elapsed({ startedAt }: { startedAt: string }) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const i = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(i)
  }, [])
  const total = Math.max(0, Math.floor((now - new Date(startedAt).getTime()) / 1000))
  return (
    <span className="tabular-nums">
      {Math.floor(total / 60)}:{String(total % 60).padStart(2, '0')}
    </span>
  )
}

/**
 * Der Inhalt scrollt in `<main>`, nicht im Fenster: der Browser setzt die Position beim Seitenwechsel deshalb nicht
 * von selbst. Eine neue Seite beginnt oben; „Zurück" landet wieder dort, wo man war.
 */
function useScrollMemory(ref: React.RefObject<HTMLElement | null>, ready: boolean) {
  const { key } = useLocation()
  const type = useNavigationType()
  const saved = useRef(new Map<string, number>())

  useLayoutEffect(() => {
    const el = ref.current
    if (!el || !ready) return
    const positions = saved.current
    const target = type === 'POP' ? (positions.get(key) ?? 0) : 0
    el.scrollTop = target
    // Die Seite füllt sich erst, wenn die Daten geladen sind: bis dahin reicht die Höhe für die alte Position nicht.
    // Bis sie reicht, wird nachgezogen; scrollt man selbst oder ist eine Sekunde um, ist Schluss.
    let frame = 0
    let pulling = false
    // wann der Finger, das Mausrad oder die Tastatur zuletzt gescrollt hat: dann wird nie nachgezogen
    let userAt = 0
    const bottom = () => Math.max(0, el.scrollHeight - el.clientHeight)
    // Am unteren Rand federt die Seite auf dem Handy über das Ende hinaus: gemerkt wird höchstens das echte Ende.
    const save = () => positions.set(key, Math.min(el.scrollTop, bottom()))
    const stop = () => {
      cancelAnimationFrame(frame)
      pulling = false
      save()
    }
    const pullTo = (goal: number) => {
      cancelAnimationFrame(frame)
      pulling = true
      const until = performance.now() + 1000
      const pull = () => {
        if (el.scrollTop < goal) el.scrollTop = goal
        if (el.scrollTop >= goal || performance.now() > until) stop()
        else frame = requestAnimationFrame(pull)
      }
      frame = requestAnimationFrame(pull)
    }
    if (target > 0) pullTo(target)
    const touched = () => {
      userAt = performance.now()
      if (pulling) stop()
    }
    const remember = () => {
      if (pulling) return
      const last = positions.get(key) ?? 0
      const max = bottom()
      // Der Inhalt ist kurz zusammengefallen (eine Seite lädt nach einem Tipp neu) und hat die Position nach oben
      // gedrückt: nicht merken, sondern zurückholen, sobald der Inhalt wieder da ist. Nur wenn die Seite deutlich
      // kürzer wurde, die Position genau am neuen Ende klebt und gerade niemand selbst scrollt; sonst hält das
      // Zurückholen die Seite unten fest, sobald man vom Ende wieder hochscrollt.
      const collapsed = last - max > 80 && el.scrollTop >= max - 1 && performance.now() - userAt > 3000
      if (collapsed) pullTo(last)
      else save()
    }
    const events = ['pointerdown', 'touchstart', 'touchmove', 'wheel', 'keydown'] as const
    for (const e of events) el.addEventListener(e, touched, { passive: true })
    el.addEventListener('scroll', remember, { passive: true })
    return () => {
      cancelAnimationFrame(frame)
      for (const e of events) el.removeEventListener(e, touched)
      el.removeEventListener('scroll', remember)
    }
  }, [key, type, ref, ready])
}

export default function App() {
  const [state, setState] = useState<'laden' | 'bereit' | 'fehler'>('laden')
  const { pathname } = useLocation()
  const mainRef = useRef<HTMLElement>(null)
  useScrollMemory(mainRef, state === 'bereit')
  // Die Vorlagen-Detailseite gehört zum Tab „Plan".
  const inPlan = pathname.startsWith('/vorlage/') || pathname === '/workout-neu' || pathname === '/ziele'
  // Im Training bleibt die Leiste weg: mehr Platz und keine versehentlichen Tab-Wechsel.
  const inProfile = pathname === '/daten' || pathname.startsWith('/sportprofil/')
  const inSession = pathname.startsWith('/training/') || pathname.startsWith('/dehnen/') || pathname === '/einrichtung'
  const navigate = useNavigate()
  // Läuft ein Training, führt von jeder Seite eine Leiste dorthin zurück (die Startseite hat dafür ihre eigene Karte).
  const running = useLiveQuery(
    async () => (state === 'bereit' ? ((await db.sessions.where('status').equals('running').first()) ?? null) : null),
    [state],
  )
  const notifyOff = useLiveQuery(async () => (state === 'bereit' ? (await db.settings.get('main'))?.workoutNotify === false : false), [state])
  // Einfache Ansicht „Warm & Focused": nur ein anderes Aussehen (index.css), die ausführliche Ansicht bleibt unberührt.
  const simpleView = useLiveQuery(async () => (state === 'bereit' ? (await db.settings.get('main'))?.simpleView === true : false), [state])
  useEffect(() => {
    document.documentElement.classList.toggle('ansicht-einfach', simpleView === true)
  }, [simpleView])
  const showRunning = !!running && !inSession && pathname !== '/'
  const runningId = running?.id
  const runningName = running?.templateName ?? 'Freies Workout'

  // Im Hintergrund steht eine Mitteilung, die zurück ins Training führt; sobald die App wieder vorn ist, verschwindet sie.
  useEffect(() => {
    if (!runningId || notifyOff) {
      void clearWorkoutNotification()
      return
    }
    const sync = () => {
      if (document.visibilityState === 'hidden') void notifyWorkoutRunning(runningName, runningId)
      else void clearWorkoutNotification()
    }
    sync()
    document.addEventListener('visibilitychange', sync)
    return () => document.removeEventListener('visibilitychange', sync)
  }, [runningId, runningName, notifyOff])

  // Tipp auf die Mitteilung: der Service Worker nennt die Seite, die geöffnet werden soll.
  useEffect(() => {
    const sw = navigator.serviceWorker
    if (!sw) return
    const open = (e: MessageEvent) => {
      const hash = (e.data as { type?: string; hash?: string } | null)?.type === 'pumpi-open' ? (e.data as { hash?: string }).hash : undefined
      if (hash?.startsWith('#/')) navigate(hash.slice(1))
    }
    sw.addEventListener('message', open)
    return () => sw.removeEventListener('message', open)
  }, [navigate])

  useEffect(() => {
    ensureSeeded(db)
      .then(() => syncSeedExercises(db))
      .then(() => syncUpperBodyTemplate(db))
      .then(() => syncTemplateNames(db))
      .then(() => syncProfileContent(db))
      .then(() => syncVestGear(db))
      .then(() => removeLegacyActivityLogs(db))
      .then(() => {
        setState('bereit')
        // Bittet den Browser, die Daten nicht von sich aus zu löschen.
        navigator.storage?.persist?.().catch(() => {})
      })
      .catch(() => setState('fehler'))
  }, [])

  if (state === 'laden') return <div className="p-6 text-sm text-gedimmt">Lade …</div>
  if (state === 'fehler') {
    return (
      <div className="p-6 text-sm text-rot">
        Die lokale Datenbank lässt sich nicht öffnen. Im privaten Modus oder bei vollem Speicher kann die App nichts
        speichern.
      </div>
    )
  }

  return (
    <div className="app-grund relative mx-auto flex h-full max-w-xl flex-col">
      <main ref={mainRef} className={`flex-1 overflow-y-auto px-4 pt-[max(1rem,env(safe-area-inset-top))] ${inSession ? 'pb-6' : showRunning ? 'pb-44' : 'pb-28'}`}>
        <Routes>
          <Route path="/" element={<StartPage />} />
          <Route path="/start" element={<PreviewPage />} />
          <Route path="/training/:id" element={<SessionPage />} />
          <Route path="/woche" element={<WeekPage />} />
          <Route path="/kalender" element={<CalendarPage />} />
          <Route path="/sportprofil/:sport" element={<SportProfilePage />} />
          <Route path="/plan" element={<PlanPage />} />
          <Route path="/standardplan" element={<StandardPlanPage />} />
          <Route path="/vorlage/:id" element={<TemplatePage />} />
          <Route path="/workout-neu" element={<NewWorkoutPage />} />
          <Route path="/profil" element={<ProfilePage />} />
          <Route path="/einrichtung" element={<SetupPage />} />
          <Route path="/dehnen" element={<StretchPage />} />
          <Route path="/dehnen/frei" element={<FreeStretchPage />} />
          <Route path="/dehnen/eigene" element={<CustomRoutinePage />} />
          <Route path="/dehnen/eigene/:id" element={<CustomRoutinePage />} />
          <Route path="/dehnen/generator" element={<FlexGeneratorPage />} />
          <Route path="/dehnen/editor/:id" element={<FlexEditorPage />} />
          <Route path="/dehnen/sperren" element={<FlexLocksPage />} />
          <Route path="/dehnen/workout/:id" element={<FlexWorkoutPage />} />
          <Route path="/workouts/:sport" element={<SportWorkoutsPage />} />
          <Route path="/beweglichkeit" element={<FlexGoalsPage />} />
          <Route path="/beweglichkeit/:id" element={<FlexGoalPage />} />
          <Route path="/dehnen/:id" element={<StretchPlayerPage />} />
          <Route path="/skills" element={<SkillsPage />} />
          <Route path="/skills/:id" element={<SkillPage />} />
          <Route path="/pole" element={<PolePage />} />
          <Route path="/pole/:id" element={<PoleFigurePage />} />
          <Route path="/ziele" element={<GoalsPage />} />
          <Route path="/stats" element={<StatsPage />} />
          <Route path="/uebungen" element={<ExercisesPage />} />
          <Route path="/figuren" element={<FiguresPage />} />
          <Route path="/daten" element={<DataPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      {/* Platz für Leisten, die unter dem Inhalt stehen und nichts verdecken sollen (Pausen-Timer) */}
      <div id="leiste-unten" className="shrink-0" />
      {showRunning && running && (
        <Link
          to={`/training/${running.id}`}
          className="rahmen absolute inset-x-3 bottom-[calc(max(0.75rem,env(safe-area-inset-bottom))+4.5rem)] z-10 flex min-h-14 items-center gap-3 rounded-full px-5 py-2 active:opacity-70"
        >
          <div className="min-w-0 flex-1">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-akzent">
              Training läuft · <Elapsed startedAt={running.startedAt} />
            </div>
            <div className="truncate text-sm font-semibold">{runningName}</div>
          </div>
          <span className="flex shrink-0 items-center text-sm font-semibold text-akzent">
            Zurück <ChevronRight size={18} aria-hidden />
          </span>
        </Link>
      )}
      <nav className={`glas absolute inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-10 gap-0.5 rounded-full p-1.5 ${inSession ? 'hidden' : 'flex'}`}>
        {TABS.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={({ isActive }) =>
              `flex min-h-[3.25rem] min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-full text-[11px] ${
                isActive || (to === '/plan' && inPlan) || (to === '/woche' && pathname === '/kalender') || (to === '/profil' && inProfile) ? 'bg-white/15 font-bold text-schrift' : 'text-gedimmt'
              }`
            }
          >
            <Icon size={20} aria-hidden />
            {label}
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
