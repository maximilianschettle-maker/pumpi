import { CalendarDays, ChartLine, ClipboardList, Dumbbell, Home, UserRound } from 'lucide-react'
import { useEffect, useState } from 'react'
import { NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { db } from './db/schema.ts'
import { removeLegacyActivityLogs } from './db/activity.ts'
import { syncProfileContent, syncVestGear } from './db/profile.ts'
import SetupPage from './features/profile/SetupPage.tsx'
import SportProfilePage from './features/profile/SportProfilePage.tsx'
import { ensureSeeded, syncSeedExercises } from './db/seed.ts'
import CalendarPage from './features/calendar/CalendarPage.tsx'
import SkillsPage from './features/skills/SkillsPage.tsx'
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
import StretchPage from './features/stretch/StretchPage.tsx'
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

export default function App() {
  const [state, setState] = useState<'laden' | 'bereit' | 'fehler'>('laden')
  const { pathname } = useLocation()
  // Die Vorlagen-Detailseite gehört zum Tab „Plan".
  const inPlan = pathname.startsWith('/vorlage/') || pathname === '/workout-neu' || pathname === '/ziele'
  // Im Training bleibt die Leiste weg: mehr Platz und keine versehentlichen Tab-Wechsel.
  const inProfile = pathname === '/daten' || pathname.startsWith('/sportprofil/')
  const inSession = pathname.startsWith('/training/') || pathname.startsWith('/dehnen/') || pathname === '/einrichtung'

  useEffect(() => {
    ensureSeeded(db)
      .then(() => syncSeedExercises(db))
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
      <main className={`flex-1 overflow-y-auto px-4 pt-[max(1rem,env(safe-area-inset-top))] ${inSession ? 'pb-6' : 'pb-28'}`}>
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
          <Route path="/dehnen/:id" element={<StretchPlayerPage />} />
          <Route path="/skills" element={<SkillsPage />} />
          <Route path="/ziele" element={<GoalsPage />} />
          <Route path="/stats" element={<StatsPage />} />
          <Route path="/uebungen" element={<ExercisesPage />} />
          <Route path="/figuren" element={<FiguresPage />} />
          <Route path="/daten" element={<DataPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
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
