import type { Limb, Pose, Prop, Reach } from './figure.ts'
import { FIGURES as POLE_COND_FIGURES, FIGURE_OF as POLE_COND_OF } from './flexFiguresPoleCond.ts'
import { FIGURES as POLE_FLOW_FIGURES, FIGURE_OF as POLE_FLOW_OF } from './flexFiguresPoleFlow.ts'

/**
 * Skizzen für die Flexibility-/Conditioning-Übungen: wenige Grundhaltungen, die sich viele Übungen teilen.
 * `FLEX_FIGURES` sind die Haltungen (ein bis drei Bilder je Skizze), `FLEX_FIGURE_OF` ordnet jeder Übung eine Skizze zu.
 * Format wie in poses.ts: Blickrichtung rechts, Bild 100 × 100, Boden bei 92.
 */

type L = Limb | Reach
type Extra = Partial<Omit<Pose, 'at' | 'torso' | 'arm'>>

/** Haltung mit fester Hüfte */
const P = (x: number, y: number, torso: number, arm: L, leg: L, extra: Extra = {}): Pose => ({ at: ['hip', x, y], torso, arm, leg, ...extra })
/** Haltung, die auf der vorderen Hand stützt */
const H = (x: number, y: number, torso: number, arm: Limb, leg: L, extra: Extra = {}): Pose => ({ at: ['hand', x, y], torso, arm, leg, ...extra })

const DOWN: Limb = [0, 0]
const STAND: Reach = [46, 91, 1]
const FLAT: Limb = [90, 90]

// Geräte
/** Stange oder Stuhllehne, neben der man seitlich steht (von der Seite: läuft hinter der Figur durch) */
const BARRE: Prop[] = [
  ['line', 14, 50, 84, 50],
  ['line', 14, 50, 14, 92],
  ['line', 84, 50, 84, 92],
]
/** dieselbe Stange in der Ansicht von vorn */
const BARRE_F: Prop[] = [['line', 8, 52, 92, 52]]
/** Stuhl vor der Figur, Lehne zur Figur */
const CHAIR: Prop[] = [
  ['line', 70, 50, 70, 92],
  ['line', 70, 72, 84, 72],
  ['line', 84, 72, 84, 92],
]
const STOOL: Prop[] = [
  ['line', 30, 78, 50, 78],
  ['line', 40, 78, 40, 92],
]
const PARALLETTES: Prop[] = [
  ['line', 40, 72, 60, 72],
  ['line', 44, 72, 44, 92],
  ['line', 56, 72, 56, 92],
]
const BLOCK: Prop[] = [['rect', 54, 74, 9, 18]]
const WALL_L: Prop[] = [['line', 6, 4, 6, 92]]

// Grundhaltungen
const stand = (arm: L = DOWN, extra: Extra = {}) => P(46, 59, 180, arm, STAND, extra)
/** seitlich an der Stange, eine Hand liegt auf; `leg` ist das Spielbein */
const atBarre = (leg: L = STAND, extra: Extra = {}) => P(46, 59, 180, [53, 50, -1], leg, { arm2: [-6, 6], leg2: STAND, foot2: 90, props: BARRE, ...extra })
/** von vorn an der Stange, eine Hand liegt auf */
const frontBarre = (y: number, leg: L, extra: Extra = {}) => P(50, y, 180, [30, 15], leg, { sw: 9, hw: 4, arm2: [30, 52, -1], props: BARRE_F, ...extra })
/** Rückenlage, Kopf links */
const supine = (arm: L, leg: L, extra: Extra = {}) => P(48, 87, -90, arm, leg, { head: -90, foot: 180, ...extra })
/** Bauchlage, Kopf links */
const prone = (torso: number, arm: L, leg: L, extra: Extra = {}) => P(56, 87, torso, arm, leg, { head: torso, foot: 90, ...extra })
/** Langsitz am Boden */
const sit = (torso: number, arm: L, leg: L = FLAT, extra: Extra = {}) => P(36, 88, torso, arm, leg, { foot: 180, ...extra })
/** Grätschsitz von vorn */
const straddle = (arm: L, leg: L, extra: Extra = {}) => P(50, 84, 180, arm, leg, { sw: 8, hw: 4, foot: 180, ...extra })
/** Ansicht von oben, Kopf oben */
const above = (y: number, arm: L, leg: L, label: string, extra: Extra = {}) => P(50, y, 180, arm, leg, { sw: 8, hw: 4, floor: false, label, ...extra })
/** Vierfüßlerstand, Knie bei (36, 90); `thigh` kippt die Hüfte vor (−) oder zurück (+) */
const quad = (thigh: number, hand: L, extra: Extra = {}) => {
  const r = (thigh * Math.PI) / 180
  return P(36 - Math.sin(r) * 16, 90 - Math.cos(r) * 16, 107, hand, [thigh, -90], { foot: -90, head: 100, ...extra })
}
const plankTop = (extra: Extra = {}) => P(43.4, 76.2, 110, [66, 92, -1], [13.3, 87.1, 1], { foot: 0, head: 100, ...extra })
const plankLow = (extra: Extra = {}) => P(38.3, 83, 97, [0, 90], [5, 87, 1], { foot: 0, head: 95, ...extra })
/** Stütz auf zwei niedrigen Holmen */
const support = (torso: number, leg: L, extra: Extra = {}) => H(50, 72, torso, DOWN, leg, { props: PARALLETTES, foot: 180, ...extra })
/** Handstand, Brust zur Wand (Wand links) */
const handstand = (extra: Extra = {}) => P(58, 44, 0, DOWN, [180, 180], { foot: -90, head: 0, props: [['line', 52, 4, 52, 92]], ...extra })
/** Vorbeuge im Stand, Hände am Boden */
const fold = (x: number, y: number, torso: number, leg: Reach, foot: number, label: string) => P(x, y, torso, [65, 92, -1], leg, { foot, head: 60, label })
/** Seitlage, Kopf links auf dem unteren Arm; `leg` ist das obere Bein */
const sideLying = (leg: L, extra: Extra = {}) => P(50, 86, -90, [-90, -90], leg, { arm2: [65, 100], leg2: [88, 88], head: -90, ...extra })

export const FLEX_FIGURES: Record<string, Pose[]> = {
  // Stand
  marschieren: [
    P(46, 59, 180, [160, 175], STAND, { arm2: [-30, -10], leg2: [95, 5], foot2: 60 }),
    P(46, 59, 180, [-30, -10], STAND, { arm2: [160, 175], leg2: [95, 5], foot2: 60 }),
  ],
  schulterkreisen: [stand(FLAT, { arm2: DOWN }), stand([178, 178], { arm2: DOWN }), stand([-125, -125], { arm2: DOWN })],
  wandengel: [
    P(50, 60, 180, [95, 178], [4, 0], { sw: 9, hw: 5, label: 'von vorn, Rücken an der Wand' }),
    P(50, 60, 180, [150, 178], [4, 0], { sw: 9, hw: 5, label: 'Arme nach oben schieben' }),
  ],
  fussStand: [stand(DOWN, { label: 'barfuß, Füße flach' }), stand(DOWN, { foot: 112, label: 'Zehen heben und spreizen' })],
  kurzerFuss: [stand(DOWN, { label: 'Fußgewölbe anheben, Zehen bleiben lang' })],
  einbeinstand: [P(46, 59, 180, [-5, 5], [40, -15], { leg2: STAND, foot: 60, foot2: 90, props: BARRE, label: 'ruhig stehen, Augen schließen' })],
  wadendehnung: [P(44, 63, 165, [73, 44, -1], [26, 91, 1], { leg2: [58, 91, 1], props: [['line', 74, 4, 74, 92]], label: 'hintere Ferse bleibt am Boden' })],
  schulteroeffnungStuhl: [
    P(30, 59, 92, [92, 92], [30, 91, 1], { head: 55, props: [['line', 79, 58, 79, 92], ['line', 79, 74, 92, 74], ['line', 92, 74, 92, 92]] }),
  ],
  // an der Stange oder Stuhllehne
  beinpendel: [atBarre([65, 65], { foot: 100 }), atBarre([-38, -38], { foot: 20 })],
  kickVor: [atBarre(), atBarre([118, 118], { foot: 118 })],
  kickSeite: [
    frontBarre(60, [2, 0], { label: 'von vorn' }),
    frontBarre(60, [105, 105], { leg2: [-2, 0], foot: 105, foot2: -90 }),
  ],
  hueftkreisen: [
    atBarre([92, 0], { foot: 70, label: 'Knie auf Hüfthöhe' }),
    frontBarre(59.5, [86, 0], { leg2: [0, 0], foot: 60, foot2: -90, label: 'von vorn: Knie nach außen' }),
  ],
  arabesqueStuhl: [
    P(46, 59, 170, [69, 50, -1], STAND, { props: CHAIR }),
    P(46, 59, 155, [69, 50, -1], [-70, -70], { leg2: STAND, foot: -70, foot2: 90, props: CHAIR }),
  ],
  arabesque: [atBarre(), P(46, 59, 170, [100, 95], [-82, -82], { arm2: [56, 50, -1], leg2: STAND, foot: -82, foot2: 90, props: BARRE })],
  penche: [
    P(46, 59, 170, [100, 95], [-82, -82], { arm2: [56, 50, -1], leg2: STAND, foot: -82, foot2: 90, props: BARRE }),
    P(46, 59, 112, [105, 100], [-112, -112], { leg2: STAND, foot: -112, foot2: 90, head: 100, props: BARRE, label: 'Rücken und Bein eine Linie' }),
  ],
  developpeVor: [atBarre([105, -15], { foot: 10, label: 'Passé' }), atBarre([105, 105], { foot: 105, label: 'langsam entfalten' })],
  developpeSeite: [
    frontBarre(59, [51, 74, 1], { hw: 3.5, leg2: [0, 0], foot: -30, foot2: -90, label: 'von vorn: Passé' }),
    P(50, 59, 180, [80, 85], [100, 100], { sw: 9, hw: 3.5, arm2: [30, 52, -1], leg2: [0, 0], foot: 100, foot2: -90, props: BARRE_F, label: 'zur Seite entfalten' }),
  ],
  passe: [
    frontBarre(59, [51, 74, 1], { hw: 3.5, leg2: [0, 0], foot: -30, foot2: -90, label: 'von vorn' }),
    P(50, 54.5, 180, [35, -35], [51, 69.5, 1], { sw: 9, hw: 3.5, leg2: [0, 0], foot: -30, foot2: 0, props: BARRE_F, label: 'halbe Spitze, Hand gelöst' }),
  ],
  plieErste: [
    frontBarre(59, [0, 0], { hw: 2.5, label: 'von vorn' }),
    frontBarre(66, [52.5, 91, 1], { hw: 2.5, label: 'Knie über die Zehen' }),
  ],
  plieZweite: [frontBarre(61, [66, 91, 1], { label: 'von vorn' }), frontBarre(76, [66, 91, 1], { arm2: [30, 52, 1], label: 'Fersen bleiben am Boden' })],
  turnoutDrehen: [
    P(50, 54.5, 180, [62, 52, 1], [0, 0], { sw: 9, hw: 2.5, foot: 0, props: BARRE_F, label: 'von vorn: Füße parallel' }),
    P(50, 59, 180, [62, 52, 1], [0, 0], { sw: 9, hw: 2.5, props: BARRE_F, label: 'aus der Hüfte auswärts drehen' }),
  ],
  releve: [atBarre(), P(46, 55, 180, [53, 50, -1], [46, 87, 1], { arm2: [-6, 6], foot: 38, props: BARRE, label: 'hohe halbe Spitze' })],
  releveEinbeinig: [
    atBarre([25, -25], { foot: 20 }),
    P(46, 55, 180, [53, 50, -1], [46, 87, 1], { arm2: [-6, 6], leg2: [25, -25], foot: 38, foot2: 20, props: BARRE, label: 'hohe halbe Spitze' }),
  ],
  releveStufe: [
    P(48, 50, 180, [65, 40, -1], [48, 82, 1], { foot: 38, props: [['rect', 49, 86, 16, 6], ['line', 66, 4, 66, 92]], label: 'beidbeinig hoch' }),
    P(46.4, 55.7, 180, [65, 44, -1], [46.4, 87.7, 1], { leg2: [30, -30], foot: 110, foot2: 20, props: [['rect', 49, 86, 16, 6], ['line', 66, 4, 66, 92]], label: 'einbeinig langsam senken' }),
  ],
  // Ausfallschritt und Spagat
  tieferAusfallschritt: [P(46, 80, 180, [25, 45], [64, 91, 1], { leg2: [-51, -90], foot2: -90 })],
  ausfallschrittAufdrehen: [
    P(44, 74, 110, [66, 91, -1], [62, 91, 1], { leg2: [14, 88, 1], foot2: 0, head: 95 }),
    P(44, 74, 110, [66, 91, -1], [62, 91, 1], { arm2: [180, 180], leg2: [14, 88, 1], foot2: 0, head: 150, label: 'Arm zur Decke aufdrehen' }),
  ],
  halberSpagat: [P(40, 74, 125, [15, 15], [63.4, 63.4], { leg2: [0, -90], foot: 150, foot2: -90, head: 115 })],
  laengsspagat: [
    P(50, 76, 180, [58, 74, -1], [80, 90, 1], { leg2: [20, 90, 1], foot: 150, foot2: -90, props: BLOCK }),
    P(50, 86, 180, [58, 74, -1], [87, 87], { leg2: [-87, -87], foot: 170, foot2: -90, props: BLOCK }),
  ],
  couchStretch: [
    P(31.9, 82, 135, [10, 10], [52, 91, 1], { leg2: [-60, -173], foot2: 180, props: [['line', 14, 4, 14, 92]] }),
    P(31.9, 82, 178, [30, 50], [52, 91, 1], { leg2: [-60, -173], foot2: 180, props: [['line', 14, 4, 14, 92]], label: 'Oberkörper aufrichten' }),
  ],
  // Rückenlage
  gluteBridge: [supine([85, 88], [72, 91, 1], { foot: 90 }), P(46, 77.5, -64.5, [80, 85], [70, 91, 1], { head: -95 })],
  beinhebenRueckenlage: [supine([85, 88], FLAT), supine([85, 88], [165, 165], { leg2: FLAT, foot: -100, foot2: 180 })],
  pnfBand: [supine([150, 150], [176, 176], { leg2: FLAT, foot: -90, foot2: 180, props: [['line', 34, 66.2, 50.2, 55]], label: 'Band oder Hände ziehen das Bein heran' })],
  beinstreckenRueckenlage: [
    supine([46, 77, 1], [180, 90], { leg2: FLAT, foot2: 180 }),
    supine([46, 77, 1], [178, 172], { leg2: FLAT, foot: -90, foot2: 180, label: 'Knie aktiv strecken' }),
  ],
  battementRueckenlage: [
    supine([85, 88], [92, 92], { leg2: [68, 91, 1], foot2: 90 }),
    supine([85, 88], [160, 160], { leg2: [68, 91, 1], foot: -110, foot2: 90 }),
  ],
  liegendeVier: [supine([54, 73, 1], [170, 80], { leg2: [51, 70, -1], foot: 150, foot2: 180 })],
  deadBug: [
    P(54, 87, -90, [180, 180], [180, 90], { foot: 180, head: -90 }),
    P(54, 87, -90, [180, 180], [180, 90], { arm2: [-96, -96], leg2: [97, 97], foot: 180, foot2: 150, head: -90 }),
  ],
  hollow: [P(50, 88, -100, [-104, -104], [100, 100], { head: -110, foot: 100 })],
  klappmesser: [
    P(56, 87, -90, [-90, -90], FLAT, { foot: 180, head: -90 }),
    P(48, 88, -135, [80, 80], [135, 135], { foot: 135, head: -135 }),
  ],
  // Sitz am Boden
  vSitBoden: [
    P(48, 88, -160, [33, 91, -1], [128, 128], { foot: 128, label: 'Hände hinter der Hüfte' }),
    P(48, 88, -150, [105, 105], [128, 128], { foot: 128, label: 'Hände gelöst' }),
  ],
  pikeBeinheben: [sit(160, [48, 91, -1]), sit(160, [48, 91, -1], [110, 110], { foot: 200 })],
  pikeBeinhebenEinzeln: [sit(160, [48, 91, -1]), sit(160, [48, 91, -1], [110, 110], { leg2: FLAT, foot: 200, foot2: 180 })],
  pikeBeinhebenVorn: [sit(132, [62, 91, -1], FLAT, { label: 'Hände weit vorn' }), sit(132, [62, 91, -1], [98, 98], { foot: 188, label: 'Fersen heben' })],
  vorbeugeSitz: [sit(176, [40, 55]), sit(115, [68, 85, 1], FLAT, { head: 105 })],
  fussSitz: [
    P(34, 88, -170, [24, 91, -1], FLAT, { foot: 90, label: 'Point: Fuß strecken' }),
    P(34, 88, -170, [24, 91, -1], FLAT, { foot: 180, label: 'Flex: Fuß anziehen' }),
  ],
  therabandPoint: [
    P(34, 88, 180, [30, 80], FLAT, { foot: 90, props: [['line', 51.8, 76.5, 70, 87]], label: 'Point gegen das Band' }),
    P(34, 88, 180, [30, 80], FLAT, { foot: 170, props: [['line', 51.8, 76.5, 66.5, 83.5]], label: 'Flex' }),
  ],
  fussrueckenDehnung: [P(38, 74, 160, [60, 75, -1], [130, 38], { leg2: [85, 0], foot: 20, foot2: 90, props: STOOL, label: 'Fuß in die Streckung führen' })],
  graetschsitz: [
    straddle([8, -8], [78, 78], { label: 'von vorn' }),
    above(74, [176, 176], [112, 112], 'von oben: Brust zum Boden', { foot: 112 }),
  ],
  straddleBeinheben: [straddle([-12, -4], [78, 78], { label: 'von vorn' }), straddle([-12, -4], [98, 98], { foot: 150, label: 'beide Beine heben' })],
  straddleBeinhebenEinzeln: [
    straddle([-12, -4], [78, 78], { label: 'von vorn' }),
    straddle([-12, -4], [98, 98], { leg2: [-78, -78], foot: 150, foot2: 180, label: 'ein Bein heben' }),
  ],
  schmetterling: [P(50, 84, 180, [-8, -8], [78, -82], { sw: 8, hw: 4, foot: -90, label: 'von vorn' })],
  // Stütz
  lSit: [support(180, FLAT)],
  lSitTuck: [support(180, [112, -5], { foot: 90 })],
  lSitEinBein: [support(180, FLAT, { leg2: [112, -5], foot2: 90 })],
  lSitZuVSit: [support(180, FLAT), support(202, [138, 138], { foot: 200 })],
  stuetzShrug: [
    P(42, 88, 180, [44, 84, -1], FLAT, { foot: 180, props: [['rect', 40, 84, 9, 8]], label: 'Schultern hoch' }),
    P(42, 83, 180, [44, 84, -1], [74, 91, 1], { foot: 150, props: [['rect', 40, 84, 9, 8]], label: 'Schultern tief, Po hebt ab' }),
  ],
  plank: [plankLow()],
  plankBeinheben: [plankLow(), P(38.3, 83, 97, [0, 90], [-104, -104], { leg2: [5, 87, 1], foot: -20, foot2: 0, head: 95 })],
  seitstuetz: [P(42, 82, 103, [0, 90], [9, 89, 1], { foot: 0, arm2: [180, 180], label: 'seitlich auf einem Unterarm' })],
  scapulaLiegestuetz: [plankTop({ label: 'Arme gestreckt, nur die Schulterblätter arbeiten' })],
  // Vierfüßler und Kniestand
  katzeKuh: [
    quad(0, DOWN, { head: 40, label: 'Rücken rund, Kinn zur Brust' }),
    quad(0, DOWN, { head: 150, label: 'Brust vor, leichtes Hohlkreuz' }),
  ],
  vierfuessler: [quad(0, DOWN), quad(-14, [59, 91, 1], { label: 'Schultern vor die Hände' })],
  handgelenkDehnung: [quad(0, DOWN, { label: 'Finger zeigen zu den Knien' }), quad(25, [57, 91, -1], { label: 'Po Richtung Fersen' })],
  kindhaltung: [P(37, 84.5, 95, [70, 80], [70, -90], { foot: -90, head: 60 })],
  schulteroeffnungErhoeht: [P(30, 74, 82, [100, 105], [0, -90], { foot: -90, head: 60, props: [['rect', 60, 74, 26, 18]] })],
  frosch: [above(56, [150, 180], [85, 0], 'von oben: Knie weit, Hüfte nach hinten', { foot: 90 })],
  froschBauchlage: [above(52, [52, 21, -1], [60, -60], 'von oben: Fersen zusammen, Knie heben', { hw: 2, foot: 0 })],
  // Bauchlage und Seitlage
  kobra: [prone(-92, [110, -55], FLAT), prone(-130, [36, 91, 1], FLAT, { head: -150 })],
  rueckenstrecker: [prone(-92, [27, 82, -1], FLAT), prone(-108, [25, 73, -1], FLAT, { head: -115 })],
  ueberkopfHeben: [P(58, 87, -90, [-90, -90], FLAT, { head: -90 }), P(58, 87, -90, [-108, -108], FLAT, { head: -90 })],
  portDeBras: [
    prone(-102, [-90, -90], FLAT, { head: -110, label: 'Brust leicht gehoben' }),
    above(58, FLAT, [5, 5], 'von oben: Arme zur Seite'),
    above(58, [170, 170], [5, 5], 'Arme über den Kopf'),
  ],
  beinhebenBauchlage: [prone(-90, [24, 83, -1], FLAT), prone(-90, [24, 83, -1], [103, 103], { leg2: FLAT, foot: 103, foot2: 90 })],
  aussenrotationBauchlage: [
    prone(-90, [24, 83, -1], FLAT, { leg2: [90, 180], foot2: 90, label: 'ein Knie rechtwinklig' }),
    above(48, [52, 17, -1], [4, -80], 'von oben: Unterschenkel sinkt nach innen', { leg2: [-4, -4], foot: -80, foot2: -90 }),
  ],
  clamshell: [
    sideLying([92, 92], { label: 'Seitlage, Knie angewinkelt' }),
    sideLying([112, 70], { label: 'oberes Knie öffnen' }),
  ],
  aussenrotationSeitlage: [
    sideLying([100, 100], { foot: 90, label: 'oberes Bein auf Hüfthöhe' }),
    sideLying([100, 100], { foot: 180, label: 'ganzes Bein auswärts drehen' }),
  ],
  // Handstand und Press
  pikeStandErhoeht: [P(62, 44, 0, DOWN, [-90, -90], { foot: 0, head: 0, props: [['rect', 6, 49, 30, 43]] })],
  handstandWand: [handstand()],
  handstandShrugs: [handstand({ label: 'Schultern senken, dann hochdrücken' })],
  wallWalk: [plankTop({ props: WALL_L }), P(28, 47, 30, [40, 92, -1], [11, 19, 1], { foot: -90, head: 20, props: WALL_L })],
  pikeLean: [
    fold(42, 60.3, 71, [30, 90, 1], 60, 'Vorbeuge, Hände am Boden'),
    fold(48, 59, 68, [31, 87, 1], 20, 'Schultern über die Hände'),
  ],
  straddleLean: [
    fold(42, 60.3, 71, [30, 90, 1], 60, 'Beine weit gegrätscht'),
    fold(48, 59, 68, [31, 87, 1], 20, 'Schultern über die Hände'),
  ],
  pressFusshebenWand: [
    P(50, 45, -8, [50, 92, 1], [75, 75], { foot: 75, head: 0, props: [['line', 40, 4, 40, 92]], label: 'Rücken an der Wand, Füße heben' }),
  ],
  pressNegativ: [
    P(50, 44, 0, DOWN, [180, 180], { sw: 7, hw: 3, head: 0, foot: 180, label: 'von vorn: Handstand' }),
    P(50, 44, 0, DOWN, [-105, -105], { sw: 7, hw: 3, head: 0, foot: -105, label: 'gegrätscht langsam senken' }),
  ],
  boxPress: [
    P(54, 43.5, 10, [60, 91, -1], [34, 67, 1], { head: 0, props: [['rect', 18, 68, 26, 24]], label: 'Hüfte über die Schultern' }),
    P(56, 43, 5, [60, 91, -1], [-80, -80], { foot: -80, head: 0, props: [['rect', 18, 68, 26, 24]], label: 'Füße ohne Sprung abheben' }),
  ],
  // Intensives Flexibilitätstraining: Seitspagat und Grätsche
  cossack: [
    P(50, 64, 180, [40, -60], [70, 91, 1], { sw: 9, hw: 4, label: 'von vorn: sehr breiter Stand' }),
    P(60, 80, 180, [40, -60], [68, 91, 1], { sw: 9, hw: 4, leg2: [24, 90, -1], foot2: 180, label: 'ein Bein tief beugen, das andere bleibt gestreckt' }),
  ],
  horseStance: [P(50, 76, 180, [40, -60], [70, 91, 1], { sw: 9, hw: 4, label: 'von vorn: Knie nach außen drücken' })],
  seitspagat: [
    P(50, 74, 180, [5, -5], [60, 60], { sw: 9, hw: 4, foot: 120, props: [['rect', 37, 75, 8, 17], ['rect', 55, 75, 8, 17]], label: 'von vorn: Hände stützen' }),
    P(50, 86, 180, [5, -5], [86, 86], { sw: 9, hw: 4, foot: 180, label: 'Zehen zeigen zur Decke' }),
  ],
  halberSeitspagat: [P(50, 74, 180, [5, -5], [4, -90], { sw: 9, hw: 4, leg2: [15, 90, -1], foot: -90, foot2: -90, label: 'von vorn: ein Knie am Boden, ein Bein gestreckt zur Seite' })],
  // Vorbeuge im Stand
  vorbeugeStand: [stand(), P(44, 60, 30, [54, 91, 1], [44, 91, 1], { head: 40, label: 'aus der Hüfte nach unten hängen' })],
  goodMorning: [
    stand([120, -100]),
    P(40, 60, 100, [40, 180], [46, 91, 1], { head: 95, label: 'Hüfte nach hinten, Rücken gerade' }),
  ],
  standwaage: [stand(), P(46, 59, 95, [10, 10], STAND, { leg2: [-88, -88], foot2: -20, head: 95, label: 'Rücken und Bein eine Linie' })],
  // Rückbeuge und Brücke
  fadenNadel: [
    quad(0, DOWN, { arm2: [-40, -70], head: 60, label: 'Arm unter dem Körper durchschieben' }),
    quad(0, DOWN, { arm2: [180, 180], head: 150, label: 'zur Decke aufdrehen' }),
  ],
  bwsRolle: [P(58, 88, -100, [-100, -100], [78, 91, 1], { head: -85, props: [['circle', 41, 88, 3.5]], label: 'oberer Rücken sinkt über die Rolle' })],
  kamel: [
    P(50, 74, -165, [46, 72, -1], [0, -90], { foot: -90, head: -160, label: 'Hände am unteren Rücken' }),
    P(52, 74, -132, [36, 85, -1], [-7, -90], { foot: -90, head: -105, label: 'Hüfte vor, Hände zu den Fersen' }),
  ],
  wandBruecke: [
    P(48, 60, -150, [14, 28, -1], [44, 91, 1], { head: -140, props: [['line', 12, 4, 12, 92]], label: 'Hände an die Wand' }),
    P(50, 62, -120, [14, 64, 1], [44, 91, 1], { head: -100, props: [['line', 12, 4, 12, 92]], label: 'Schritt für Schritt nach unten laufen' }),
  ],
  brueckeErhoeht: [P(54, 60, -108, [28, 91, 1], [70, 75, 1], { head: 20, props: [['rect', 64, 76, 24, 16]], label: 'Füße erhöht, Arme gestreckt' })],
  bruecke: [
    P(58, 62, -105, [30, 91, 1], [68, 91, 1], { head: 20, label: 'Arme gestreckt' }),
    P(48, 66, -93, [30, 91, 1], [68, 91, 1], { head: 20, label: 'Beine strecken, Brust über die Hände' }),
  ],
  // Schultern
  dislocates: [
    P(50, 60, 180, [30, 30], [3, 0], { sw: 9, hw: 4, hold: 'bar', label: 'von vorn: sehr breit greifen' }),
    P(50, 60, 180, [150, 150], [3, 0], { sw: 9, hw: 4, hold: 'bar', label: 'gestreckt über den Kopf und hinter den Rücken' }),
  ],
  wandSlides: [
    P(50, 59, 180, [80, 180], [50, 91, 1], { props: [['line', 64, 4, 64, 92]], label: 'Unterarme an der Wand' }),
    P(50, 59, 180, [62, 13, -1], [50, 91, 1], { props: [['line', 64, 4, 64, 92]], label: 'nach oben schieben, Hände abheben' }),
  ],
  armeHinten: [stand([-15, -15]), stand([-65, -65], { label: 'gestreckte Arme nach hinten oben heben' })],
  puppyLiftoff: [
    P(30, 74, 60, [85, 88], [0, -90], { foot: -90, head: 80 }),
    P(30, 74, 60, [102, 102], [0, -90], { foot: -90, head: 80, label: 'Hände abheben' }),
  ],
  puppy: [P(30, 74, 60, [85, 88], [0, -90], { foot: -90, head: 80, label: 'Hüfte über den Knien, Brust zum Boden' })],
  brustdehnungWand: [P(50, 60, 180, [90, 180], [3, 0], { sw: 9, hw: 4, arm2: [-5, 5], props: [['line', 73, 4, 73, 92]], label: 'von vorn: Unterarm an der Wand, Oberkörper wegdrehen' })],
  schulterstreckungSitz: [P(44, 88, -155, [24, 89, -1], [64, 91, 1], { head: -170, label: 'Hände hinter dem Po, Po nach vorn rutschen' })],
  // Hüfte
  neunzigNeunzig: [
    P(50, 58, 180, [110, 150], [150, -90], { sw: 8, hw: 4, floor: false, leg2: [-90, 0], foot: -90, foot2: 0, label: 'von oben: beide Knie rechtwinklig' }),
    P(50, 58, 180, [110, 150], [90, 0], { sw: 8, hw: 4, floor: false, leg2: [-150, 90], foot: 0, foot2: 90, label: 'Seite wechseln' }),
  ],
  tiefeHocke: [P(40, 80, 165, [56, 70, -1], [50, 91, 1], { label: 'Fersen am Boden, Ellbogen innen an den Knien' })],
  fireHydrant: [quad(0, DOWN), quad(0, DOWN, { leg2: [80, -80], foot2: -90, label: 'Knie anheben und groß kreisen' })],
  ausfallschrittKnieHeben: [
    P(46, 80, 180, [25, 45], [64, 91, 1], { leg2: [-51, -90], foot2: -90 }),
    P(46, 78, 180, [25, 45], [64, 91, 1], { leg2: [17, 86, 1], foot2: 0, label: 'hinteres Knie abheben' }),
  ],
  taube: [
    P(46, 83, 175, [10, 10], [78, -76], { leg2: [-80, -80], foot: -90, foot2: -90 }),
    P(46, 83, 95, [92, 92], [78, -76], { leg2: [-80, -80], foot: -90, foot2: -90, head: 95, label: 'Oberkörper ablegen' }),
  ],
  // Needle und Scorpion
  bogen: [P(50, 89, -135, [57.5, 71, 1], [105, -150], { head: -150, foot: -150, label: 'Füße in die Hände drücken' })],
  taenzer: [P(46, 59, 150, [130, 130], STAND, { leg2: [-100, 160], arm2: [35.7, 41.2, 1], foot2: 180, head: 160, label: 'Fuß in die Hand drücken' })],
  mermaid: [P(46, 83, 180, [20, 60], [78, -76], { leg2: [-80, 175], arm2: [32, 70, 1], foot: -90, foot2: 180, label: 'hinteren Fuß greifen' })],
  needleWand: [P(30, 59, 35, [46, 91, 1], [30, 91, 1], { leg2: [-170, -170], foot2: 180, head: 35, props: [['line', 22, 4, 22, 92]], label: 'Fuß wandert an der Wand nach oben' })],
  scorpionGurt: [P(46, 59, 170, [-170, -110], STAND, { leg2: [-105, 170], foot2: 180, head: 170, props: [['line', 36.8, 19.5, 33.3, 36]], label: 'Gurt über den Kopf, Fuß drückt nach hinten oben' })],
  ...POLE_COND_FIGURES,
  ...POLE_FLOW_FIGURES,
}

export const FLEX_FIGURE_OF: Record<string, string> = {
  // Grundübungen
  'flex-marschieren': 'marschieren',
  'flex-beinpendel': 'beinpendel',
  'flex-ausfallschritt-aufdrehen': 'ausfallschrittAufdrehen',
  'flex-glute-bridge': 'gluteBridge',
  'flex-beinheben-rueckenlage': 'beinhebenRueckenlage',
  'flex-beinheben-stand-halten': 'kickVor',
  'flex-arabesque-heben': 'arabesqueStuhl',
  'flex-spagat-slides': 'laengsspagat',
  'flex-spagat-isometrisch': 'laengsspagat',
  'flex-tiefer-ausfallschritt': 'tieferAusfallschritt',
  'flex-couch-stretch': 'couchStretch',
  'flex-halber-spagat': 'halberSpagat',
  'flex-pnf-hamstrings': 'pnfBand',
  'flex-laengsspagat-gestuetzt': 'laengsspagat',
  'flex-kindhaltung': 'kindhaltung',
  'flex-liegende-vier': 'liegendeVier',
  // Compression und Press
  'flex-katze-kuh': 'katzeKuh',
  'flex-handgelenke-aufwaermen': 'vierfuessler',
  'flex-schulterkreisen': 'schulterkreisen',
  'flex-handgelenk-heber': 'vierfuessler',
  'flex-scapula-liegestuetz': 'scapulaLiegestuetz',
  'flex-hollow-hold': 'hollow',
  'flex-stuetz-schulterdepression': 'stuetzShrug',
  'flex-ueberkopf-heben-bauchlage': 'ueberkopfHeben',
  'flex-pike-beinheben-einzeln': 'pikeBeinhebenEinzeln',
  'flex-pike-beinheben-sitz': 'pikeBeinheben',
  'flex-pike-beinheben-haende-vorn': 'pikeBeinhebenVorn',
  'flex-pike-kompression-halten': 'pikeBeinheben',
  'flex-pike-pulses': 'pikeBeinheben',
  'flex-straddle-beinheben-einzeln': 'straddleBeinhebenEinzeln',
  'flex-straddle-beinheben-sitz': 'straddleBeinheben',
  'flex-straddle-beinheben-haende-vorn': 'straddleBeinheben',
  'flex-straddle-kompression-halten': 'straddleBeinheben',
  'flex-straddle-pulses': 'straddleBeinheben',
  'flex-tuck-l-sit': 'lSitTuck',
  'flex-l-sit-ein-bein': 'lSitEinBein',
  'flex-l-sit': 'lSit',
  'flex-klappmesser': 'klappmesser',
  'flex-v-sit-boden': 'vSitBoden',
  'flex-l-sit-zu-v-sit': 'lSitZuVSit',
  'flex-pike-stand-erhoeht': 'pikeStandErhoeht',
  'flex-wall-walk': 'wallWalk',
  'flex-handstand-wand': 'handstandWand',
  'flex-handstand-shrugs': 'handstandShrugs',
  'flex-pike-lean': 'pikeLean',
  'flex-straddle-lean': 'straddleLean',
  'flex-press-fussheben-wand': 'pressFusshebenWand',
  'flex-press-negativ': 'pressNegativ',
  'flex-box-press': 'boxPress',
  'flex-pancake-good-morning': 'graetschsitz',
  'flex-pancake-aktiv': 'graetschsitz',
  'flex-pancake-passiv': 'graetschsitz',
  'flex-vorbeuge-sitz': 'vorbeugeSitz',
  'flex-schmetterling': 'schmetterling',
  'flex-frosch': 'frosch',
  'flex-schulteroeffnung-erhoeht': 'schulteroeffnungErhoeht',
  'flex-handgelenk-dehnung': 'handgelenkDehnung',
  // Ballett
  'flex-ballet-fusskreisen': 'fussSitz',
  'flex-ballet-hueftkreisen': 'hueftkreisen',
  'flex-ballet-beinpendel-seit': 'kickSeite',
  'flex-ballet-kobra': 'kobra',
  'flex-ballet-wandengel': 'wandengel',
  'flex-ballet-clamshell': 'clamshell',
  'flex-ballet-aussenrotation-seitlage': 'aussenrotationSeitlage',
  'flex-ballet-aussenrotation-bauchlage': 'aussenrotationBauchlage',
  'flex-ballet-frosch-aktiv': 'froschBauchlage',
  'flex-ballet-turnout-drehen': 'turnoutDrehen',
  'flex-ballet-plie-erste': 'plieErste',
  'flex-ballet-grand-plie-zweite': 'plieZweite',
  'flex-ballet-zehenspreizen': 'fussStand',
  'flex-ballet-kurzer-fuss': 'kurzerFuss',
  'flex-ballet-theraband-point': 'therabandPoint',
  'flex-ballet-releve-heben': 'releve',
  'flex-ballet-releve-einbeinig': 'releveEinbeinig',
  'flex-ballet-releve-exzentrisch': 'releveStufe',
  'flex-ballet-fussruecken-dehnung': 'fussrueckenDehnung',
  'flex-ballet-releve-halten': 'releve',
  'flex-ballet-passe-balance': 'passe',
  'flex-ballet-einbeinstand-augen-zu': 'einbeinstand',
  'flex-ballet-rueckenstrecker-heben': 'rueckenstrecker',
  'flex-ballet-beinheben-bauchlage': 'beinhebenBauchlage',
  'flex-ballet-arabesque-halten': 'arabesque',
  'flex-ballet-penche-vorstufe': 'penche',
  'flex-ballet-schulteroeffnung': 'schulteroeffnungStuhl',
  'flex-ballet-beinstrecken-rueckenlage': 'beinstreckenRueckenlage',
  'flex-ballet-beinheben-sitz': 'pikeBeinhebenEinzeln',
  'flex-ballet-developpe-vor': 'developpeVor',
  'flex-ballet-developpe-seite': 'developpeSeite',
  'flex-ballet-developpe-halten': 'kickVor',
  'flex-ballet-battement-rueckenlage': 'battementRueckenlage',
  'flex-ballet-battement-vor': 'kickVor',
  'flex-ballet-battement-seite': 'kickSeite',
  'flex-ballet-battement-rueck': 'arabesqueStuhl',
  'flex-ballet-battement-exzentrisch': 'kickVor',
  'flex-ballet-dead-bug': 'deadBug',
  'flex-ballet-plank': 'plank',
  'flex-ballet-plank-beinheben': 'plankBeinheben',
  'flex-ballet-seitstuetz': 'seitstuetz',
  'flex-ballet-port-de-bras-bauchlage': 'portDeBras',
  'flex-ballet-wadendehnung': 'wadendehnung',
  'flex-ballet-frosch-passiv': 'frosch',
  'flex-ballet-graetsche-vorbeuge': 'graetschsitz',
  // Intensives Flexibilitätstraining
  'flex-adduktoren-wippen': 'halberSeitspagat',
  'flex-cossack-squat': 'cossack',
  'flex-horse-stance': 'horseStance',
  'flex-seitspagat-slides': 'seitspagat',
  'flex-seitspagat-isometrisch': 'seitspagat',
  'flex-halber-seitspagat': 'halberSeitspagat',
  'flex-seitspagat-gestuetzt': 'seitspagat',
  'flex-schmetterling-aktiv': 'schmetterling',
  'flex-pancake-gewicht': 'graetschsitz',
  'flex-pnf-adduktoren': 'graetschsitz',
  'flex-graetsche-seitneigung': 'graetschsitz',
  'flex-elephant-walk': 'vorbeugeStand',
  'flex-roll-down': 'vorbeugeStand',
  'flex-good-morning-stand': 'goodMorning',
  'flex-standwaage-kreuzheben': 'standwaage',
  'flex-vorbeuge-stand': 'vorbeugeStand',
  'flex-pnf-langsitz': 'vorbeugeSitz',
  'flex-faden-nadel': 'fadenNadel',
  'flex-bws-streckung-rolle': 'bwsRolle',
  'flex-schulterbruecke': 'gluteBridge',
  'flex-kamel': 'kamel',
  'flex-wand-bruecke': 'wandBruecke',
  'flex-bruecke-fuesse-erhoeht': 'brueckeErhoeht',
  'flex-sphinx': 'kobra',
  'flex-bruecke-halten': 'bruecke',
  'flex-bruecke-rocks': 'bruecke',
  'flex-schulter-dislocates': 'dislocates',
  'flex-wand-slides-abheben': 'wandSlides',
  'flex-schulterstreckung-aktiv': 'armeHinten',
  'flex-puppy-lift-offs': 'puppyLiftoff',
  'flex-puppy-pose': 'puppy',
  'flex-brustdehnung-wand': 'brustdehnungWand',
  'flex-schulterstreckung-sitz': 'schulterstreckungSitz',
  'flex-90-90-wechsel': 'neunzigNeunzig',
  'flex-froschwippen': 'frosch',
  'flex-tiefe-hocke': 'tiefeHocke',
  'flex-hueftkreisen-vierfuessler': 'fireHydrant',
  'flex-90-90-lift-offs': 'neunzigNeunzig',
  'flex-ausfallschritt-knie-heben': 'ausfallschrittKnieHeben',
  'flex-taube': 'taube',
  'flex-90-90-innenrotation': 'neunzigNeunzig',
  'flex-bogen': 'bogen',
  'flex-taenzer-pose': 'taenzer',
  'flex-mermaid': 'mermaid',
  'flex-needle-wand': 'needleWand',
  'flex-scorpion-gurt': 'scorpionGurt',
  ...POLE_COND_OF,
  ...POLE_FLOW_OF,
}
