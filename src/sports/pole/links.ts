import type { PoleWorkoutLinks } from '../../engine/pole.ts'
import type { PoleTheme } from './types.ts'

const C = (id: string) => `flex-pole-cond-${id}`
const S = (id: string) => `flex-pole-skill-${id}`
const F = (id: string) => `flex-polef-${id}`

/**
 * Welche Workouts zu welcher Figur und zu welchem Thema passen: je Figur die auf sie zugeschnittenen (Skill-Specific
 * Conditioning), je Thema das beste zuerst. Auch Workouts anderer Sportarten stehen hier (Längsspagat, Compression, Handstand);
 * sie erscheinen nur, wenn sie in der Datenbank sind.
 */
export const POLE_WORKOUT_LINKS: PoleWorkoutLinks = {
  byFigure: {
    'pole-basic-climb': [S('climb')],
    'pole-side-climb': [S('climb')],
    'pole-upright-crucifix': [S('crucifix')],
    'pole-inverted-crucifix': [S('crucifix'), S('invert-prep')],
    'pole-pole-tuck': [S('invert-prep')],
    'pole-basic-invert': [S('invert-prep')],
    'pole-chopper': [S('chopper'), S('straight-leg-invert')],
    'pole-aerial-invert': [S('aerial-invert')],
    'pole-aerial-chopper': [S('aerial-invert'), S('straight-leg-invert')],
    'pole-gemini': [S('leg-hang')],
    'pole-scorpio': [S('leg-hang')],
    'pole-flatline-scorpio': [S('leg-hang')],
    'pole-butterfly': [S('butterfly')],
    'pole-extended-butterfly': [S('extended-butterfly')],
    'pole-caterpillar': [S('caterpillar')],
    'pole-superman': [S('superman')],
    'pole-side-superman': [S('superman')],
    'pole-brass-monkey': [S('brass-monkey')],
    'pole-brass-monkey-split': [S('brass-monkey'), F('pole-splits')],
    'pole-shoulder-mount': [S('shoulder-mount-prep')],
    'pole-aerial-shoulder-mount': [S('aerial-shoulder-mount')],
    'pole-shoulder-mount-flag': [S('aerial-shoulder-mount')],
    'pole-ayesha': [S('ayesha-prep'), S('split-grip')],
    'pole-one-arm-ayesha': [S('ayesha-prep')],
    'pole-deadlift-to-ayesha': [S('ayesha-prep'), S('straight-leg-invert')],
    'pole-handspring': [S('handspring-prep'), S('split-grip')],
    'pole-aerial-handspring': [S('handspring-prep')],
    'pole-iron-x': [S('iron-x'), S('split-grip')],
    'pole-deadlift-to-iron-x': [S('iron-x')],
    'pole-human-flag': [S('human-flag')],
    'pole-pole-human-flag-press': [S('human-flag')],
    'pole-jade-split': [F('pole-splits'), S('leg-hang')],
    'pole-pole-handstand': ['flex-handstand-kraft-mobilitaet'],
  },
  byTheme: {
    griff: [C('grip-forearm'), S('split-grip')],
    zugkraft: [C('pull'), C('upper-body')],
    druckkraft: [C('push'), C('upper-body')],
    schulterkraft: [C('shoulder'), C('upper-body')],
    schulterbeweglichkeit: [F('shoulders'), 'flex-schultern-intensiv'],
    core: [C('core-compression'), C('full-body')],
    compression: [C('core-compression'), F('pike-pancake'), 'flex-compression-basics'],
    'seitliche-rumpfkraft': [S('human-flag'), C('core-compression')],
    beinklemme: [C('leg-grip'), C('lower-body')],
    laengsspagat: [F('front-split'), F('pole-splits'), 'flex-laengsspagat-intensiv'],
    seitspagat: [F('middle-split'), 'flex-seitspagat-intensiv'],
    rueckbeuge: [F('backbend'), 'flex-bruecke-intensiv'],
    hueftrotation: [F('hip-mobility'), 'flex-hueftoeffnung-intensiv'],
    'aktive-beinbeweglichkeit': [F('active-legs'), F('point-lines')],
    handstand: ['flex-handstand-kraft-mobilitaet', C('push')],
    balance: [F('balance')],
    fusskraft: [F('foot-ankle'), F('point-lines')],
    handgelenke: [C('wrist')],
    ausdauer: [C('endurance'), C('full-body')],
    technik: [F('spin-technique'), F('transitions'), F('flow')],
  },
}

/** Ziele mit Messwerten aus anderen Sportarten (IDs aus `sports/goals.ts`), die zum Thema gehören. */
export const POLE_THEME_GOALS: Partial<Record<PoleTheme, string[]>> = {
  laengsspagat: ['laengsspagat-links', 'laengsspagat-rechts'],
  seitspagat: ['seitspagat', 'pancake'],
  compression: ['pike', 'pancake', 'v-sit'],
  'aktive-beinbeweglichkeit': ['aktive-beinbeweglichkeit', 'developpe'],
  schulterbeweglichkeit: ['schulterbeweglichkeit'],
  rueckbeuge: ['bruecke'],
  hueftrotation: ['ballet-turnout'],
  fusskraft: ['ballet-point', 'releve-balance'],
  handstand: ['press-to-handstand'],
  balance: ['releve-balance'],
}

export const POLE_THEME_LABEL: Record<PoleTheme, string> = {
  griff: 'Griffkraft',
  zugkraft: 'Zugkraft',
  druckkraft: 'Druckkraft',
  schulterkraft: 'Schulterkraft und Stabilität',
  schulterbeweglichkeit: 'Schulterbeweglichkeit',
  core: 'Core',
  compression: 'Compression',
  'seitliche-rumpfkraft': 'Seitliche Rumpfkraft',
  beinklemme: 'Beinklemme und Kontaktpunkte',
  laengsspagat: 'Längsspagat',
  seitspagat: 'Seitspagat',
  rueckbeuge: 'Rückbeuge und Hüftstreckung',
  hueftrotation: 'Hüftrotation',
  'aktive-beinbeweglichkeit': 'Aktive Beinbeweglichkeit',
  handstand: 'Handstand',
  balance: 'Balance',
  fusskraft: 'Fußkraft und Point',
  handgelenke: 'Handgelenke',
  ausdauer: 'Kraftausdauer',
  technik: 'Technik',
}
