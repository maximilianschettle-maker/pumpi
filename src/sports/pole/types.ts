import type { Pose } from '../../exerciseInfo/figure.ts'

/** Schwierigkeit einer Pole-Figur. Die Einstufung ist vorläufig (SPEC.md Abschnitt 16). */
export type PoleLevel = 'beginner' | 'intermediate' | 'advanced' | 'expert'

export const POLE_LEVELS: { id: PoleLevel; label: string; hint: string }[] = [
  { id: 'beginner', label: 'Beginner', hint: 'Geht ohne Vorerfahrung, meist mit den Füßen nah am Boden.' },
  { id: 'intermediate', label: 'Intermediate', hint: 'Über Kopf und in der Luft: braucht sicheres Klettern, Griffkraft und Körperspannung.' },
  { id: 'advanced', label: 'Advanced', hint: 'Viel Kraft oder Beweglichkeit, oft beides. Nur mit sicheren Grundlagen und Matte.' },
  { id: 'expert', label: 'Expert', hint: 'Jahre an Training. Nur mit Trainerin oder Trainer erarbeiten.' },
]

export type PoleCategory = 'spins' | 'holds' | 'climbs' | 'inverts' | 'leghangs' | 'strength' | 'flexibility' | 'balance' | 'dynamic' | 'transitions' | 'floorwork'

export const POLE_CATEGORIES: { id: PoleCategory; label: string }[] = [
  { id: 'spins', label: 'Spins' },
  { id: 'holds', label: 'Holds' },
  { id: 'climbs', label: 'Climbs' },
  { id: 'inverts', label: 'Inverts' },
  { id: 'leghangs', label: 'Leg Hangs' },
  { id: 'strength', label: 'Strength' },
  { id: 'flexibility', label: 'Flexibility' },
  { id: 'balance', label: 'Balance' },
  { id: 'dynamic', label: 'Dynamic Tricks' },
  { id: 'transitions', label: 'Transitions' },
  { id: 'floorwork', label: 'Floorwork & Dance' },
]

/**
 * Was eine Figur körperlich verlangt. Darüber hängen Figuren an Workouts und Zielen, auch denen anderer
 * Sportarten (Jade Split → Längsspagat, Ayesha → Schulterkraft).
 */
export type PoleTheme =
  | 'griff'
  | 'zugkraft'
  | 'druckkraft'
  | 'schulterkraft'
  | 'schulterbeweglichkeit'
  | 'core'
  | 'compression'
  | 'seitliche-rumpfkraft'
  | 'beinklemme'
  | 'laengsspagat'
  | 'seitspagat'
  | 'rueckbeuge'
  | 'hueftrotation'
  | 'aktive-beinbeweglichkeit'
  | 'handstand'
  | 'balance'
  | 'fusskraft'
  | 'handgelenke'
  | 'ausdauer'
  | 'technik'

/** Was eine Figur zur Sicherheit braucht */
export type PoleSafety = 'matte' | 'hilfestellung' | 'betreuung'

export const POLE_SAFETY_LABEL: Record<PoleSafety, string> = {
  matte: 'Matte unterlegen',
  hilfestellung: 'Anfangs mit Hilfestellung',
  betreuung: 'Nur mit Trainerin oder Trainer erarbeiten',
}

export interface PoleFigure {
  /** 'pole-' + Name in Kleinbuchstaben mit Bindestrichen, z. B. 'pole-fireman-spin' */
  id: string
  name: string
  /** andere Namen derselben Figur */
  aliases?: string[]
  level: PoleLevel
  /** mindestens eine, mehrere sind üblich */
  categories: PoleCategory[]
  /** ein Satz: was die Figur ist */
  about: string
  /** Ablauf in zwei bis vier Schritten */
  how: string[]
  /** ein bis drei Hinweise, worauf es ankommt */
  cues: string[]
  /** Sicherheitshinweis in ein bis zwei Sätzen; bei allem über Kopf Pflicht */
  caution?: string
  safety?: PoleSafety[]
  /** IDs von Figuren, die vorher sitzen sollten */
  prerequisites?: string[]
  /** was es an Kraft oder Beweglichkeit braucht, ein Satz */
  requires?: string
  themes: PoleTheme[]
  /** übliche Griffvarianten, z. B. 'Split Grip', 'Twisted Grip', 'Cup Grip' */
  grips?: string[]
  /** Kontaktpunkte am Körper, z. B. 'Kniekehle', 'Achsel', 'Innenseite Oberschenkel' */
  contact?: string[]
  /** übliche Ein- und Ausstiege, je ein kurzer Ausdruck */
  entries?: string[]
  /** falsch: keine Seiten (z. B. Body Wave); fehlt: wird links und rechts geübt */
  sides?: boolean
  /** wahr: eine Halteposition, bei der die Haltedauer zählt */
  holdable?: boolean
  /** fehlt: an Static und Spinning Pole möglich */
  modes?: ('static' | 'spinning')[]
  /** Sammelbegriff, der später in einzelne Figuren geteilt wird (Flips, Drops) */
  collective?: boolean
  /** Quellen, an denen Beschreibung und Form geprüft wurden (URLs); leer oder fehlend: nicht belegt */
  sources?: string[]
  /** was an der Beschreibung unsicher bleibt, ein Satz; steht in der App bei der Figur */
  doubt?: string
  /** Zeichnung: ein Bild, bei Bedarf ein zweites (Einstieg und Endposition) */
  poses: Pose[]
}
