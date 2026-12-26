import { Info, X } from 'lucide-react'
import { useState } from 'react'
import { createPortal } from 'react-dom'

/** Fachbegriffe der App, kurz erklärt. In der einfachen Ansicht stehen sie hinter einem ⓘ neben dem Begriff. */
const TERMS = {
  rir: {
    title: 'RIR (Wiederholungen in Reserve)',
    text: [
      'Wie viele saubere Wiederholungen du nach dem Satz noch geschafft hättest. 0 heißt: keine mehr, 3+ heißt: es war noch viel Luft.',
      'Für Muskelaufbau sind die meisten Sätze mit 1 bis 3 in Reserve richtig. Die Angabe ist freiwillig; die App nutzt sie, um deine Steigerung besser einzuschätzen.',
    ],
  },
  supersatz: {
    title: 'Supersatz',
    text: [
      'Zwei Übungen im Wechsel ohne Pause dazwischen: erst ein Satz der einen, gleich danach ein Satz der anderen, dann Pause.',
      'Das spart Zeit. Die Übungen sind so gepaart, dass sie sich wenig stören.',
    ],
  },
  deload: {
    title: 'Deload-Woche',
    text: [
      'Eine bewusst leichte Woche nach mehreren Wochen Training, damit sich Muskeln, Gelenke und Kopf erholen.',
      'Du trainierst weiter, aber mit weniger Sätzen oder weniger Gewicht. Danach geht es mit dem normalen Plan weiter.',
    ],
  },
  block: {
    title: 'Block',
    text: ['Ein Abschnitt aus mehreren Trainings, den die App mitzählt. Ist ein Block voll, schlägt sie eine Deload-Woche vor.'],
  },
  volumen: {
    title: 'Volumen und Sätze',
    text: [
      'Volumen heißt hier: harte Sätze pro Woche für eine Muskelgruppe. Ein Satz zählt voll für den Hauptmuskel der Übung und halb für Muskeln, die nur mithelfen.',
      'Der dicke Strich im Balken ist dein Ziel, der dünne das Minimum. Grün: Ziel erreicht, gelb: über dem Minimum, rot: darunter.',
    ],
  },
  flexLeicht: {
    title: 'Leichtes Stretching',
    text: [
      'Kurze Dehn-Routinen mit Timer, zum Beispiel nach dem Krafttraining oder zwischendurch. Sanft und entspannt, ohne Kraftanteil.',
      'Zählt in dein Minuten-Ziel. Es zählt weder als Trainingsvolumen noch für die Erholung und blockiert kein Workout.',
    ],
  },
  flexIntensiv: {
    title: 'Intensives Flexibilitätstraining',
    text: [
      'Längere Workouts mit Aufwärmen, aktiver Beweglichkeit, Kraft am Bewegungsende und langen Dehnungen, zum Beispiel für den Spagat.',
      'Nur aufgewärmt und nicht jeden Tag: zwei bis drei Einheiten pro Woche reichen. Übungen, bei denen Muskeln aktiv arbeiten, zählen als Sätze in dein Wochenvolumen; passiv gedehnte Muskeln nicht.',
    ],
  },
  flexAktiv: {
    title: 'Aktive Flexibilität & Compression',
    text: [
      'Hier arbeitest du mit Kraft in die Beweglichkeit hinein, statt dich nur hineinziehen zu lassen. Compression heißt: die Beine aktiv an den Oberkörper ziehen, die Grundlage für L-Sit, V-Sit und Press to Handstand.',
      'Das ist Krafttraining für Hüftbeuger und Rumpf: Die Sätze zählen in dein Wochenvolumen, und die Muskeln brauchen danach Erholung wie nach anderem Krafttraining.',
    ],
  },
  flexIntensitaet: {
    title: 'Dehnung und Anstrengung',
    text: [
      'Statt der Wiederholungen in Reserve fragt die App hier, wie intensiv der Satz war: leicht, mittel oder stark.',
      'Beim Dehnen ist leicht bis mittel richtig: mehr Zug bringt nicht mehr Beweglichkeit. Bei aktiven Übungen heißt stark, dass kaum noch etwas ging. Ein als leicht eingetragener Satz zählt nicht für die Erholung. Die Angabe ist freiwillig.',
    ],
  },
  flexZeiten: {
    title: 'Zeiten und Inhalte',
    text: [
      'Die Zeiten sind aus Sätzen, Haltezeiten, Seitenwechseln und Pausen gerechnet.',
      'Übungen, Reihenfolge und Zeiten sind nicht von einer Trainerin oder einem Trainer geprüft.',
    ],
  },
  flexGezaehlt: {
    title: 'Was gezählt wird',
    text: [
      'Gezählt wird die gehaltene Zeit, bei Übungen nach Wiederholungen eine Schätzung.',
      'Die Ziele (Minuten und, wenn du willst, Einheiten pro Woche) änderst du im Profil unter deinen Sportarten.',
    ],
  },
  flexZiele: {
    title: 'Ziele und Messwerte',
    text: [
      'Such dir aus, woran du arbeitest, und miss ab und zu nach. Die Stufe eines Ziels folgt aus deinem letzten Messwert, nicht aus geübten Minuten.',
      'Deine Ziele sind zugleich deine Trainingsschwerpunkte: Passende Workouts stehen bei Flexibility & Mobility oben. Bei beidseitigen Zielen zählt die schwächere Seite.',
    ],
  },
  flexEinstufung: {
    title: 'Einstufung',
    text: [
      'Erfahrung und aktueller Zustand sind zwei verschiedene Dinge: Wer viel Erfahrung hat, kann nach einer Pause trotzdem kürzer einsteigen.',
      'Mit „Nach einer Pause" starten Workouts in der kurzen Fassung. Die Erfahrung markiert Workouts, deren Technik darüber hinausgeht. Die Intensität der einzelnen Einheit trägst du im Training je Satz ein.',
    ],
  },
} as const

export type TermId = keyof typeof TERMS

/** Kleines ⓘ neben einem Fachbegriff; öffnet die Erklärung. */
export default function TermInfo({ term, className = '' }: { term: TermId; className?: string }) {
  const [open, setOpen] = useState(false)
  const t = TERMS[term]
  return (
    <>
      <button
        type="button"
        aria-label={`Erklärung: ${t.title}`}
        onClick={(e) => {
          e.preventDefault()
          e.stopPropagation()
          setOpen(true)
        }}
        className={`inline-flex h-9 w-9 shrink-0 items-center justify-center align-middle text-gedimmt active:opacity-70 ${className}`}
      >
        <Info size={16} aria-hidden />
      </button>
      {open &&
        createPortal(
          <div className="fixed inset-0 z-50 flex flex-col justify-end bg-black/60" role="dialog" aria-modal="true" aria-label={t.title} onClick={() => setOpen(false)}>
            <div className="mx-auto w-full max-w-xl rounded-t-2xl border-t border-rand bg-grund" onClick={(e) => e.stopPropagation()}>
              <div className="flex items-start justify-between gap-2 px-4 pt-4">
                <div className="font-semibold leading-snug">{t.title}</div>
                <button type="button" onClick={() => setOpen(false)} aria-label="Schließen" className="-mr-2 -mt-2 flex h-11 w-11 shrink-0 items-center justify-center text-gedimmt">
                  <X size={22} aria-hidden />
                </button>
              </div>
              <div className="space-y-3 px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-2 text-sm">
                {t.text.map((p) => (
                  <p key={p}>{p}</p>
                ))}
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  )
}
