import { joints, type Limb, type Pose, type Prop, type Reach } from './figure.ts'

// Skizzen je Bewegung: zwei bis drei Haltungen (Start, Ende, bei Bedarf eine zweite Ansicht).
// Blickrichtung ist rechts. Koordinaten im Bild 100 × 100, der Boden liegt bei 92.

type L = Limb | Reach
type Extra = Partial<Omit<Pose, 'at' | 'torso' | 'arm'>>

/** Haltung mit fester Hüfte */
const P = (x: number, y: number, torso: number, arm: L, leg: L, extra: Extra = {}): Pose => ({ at: ['hip', x, y], torso, arm, leg, ...extra })
/** Haltung, die an der vorderen Hand hängt oder stützt */
const H = (x: number, y: number, torso: number, arm: Limb, leg: L, extra: Extra = {}): Pose => ({ at: ['hand', x, y], torso, arm, leg, ...extra })

const DOWN: Limb = [0, 0]
const STAND: Reach = [46, 91, 1]
const FWD: Limb = [90, 90]

// Geräte
const BENCH: Prop[] = [
  ['rect', 20, 74, 50, 3],
  ['line', 26, 77, 26, 92],
  ['line', 64, 77, 64, 92],
]
const INCLINE: Prop[] = [
  ['line', 58, 78, 30, 45],
  ['line', 50, 78, 64, 78],
  ['line', 56, 78, 56, 92],
]
const SEAT: Prop[] = [
  ['line', 32, 78, 52, 78],
  ['line', 34, 78, 34, 46],
  ['line', 42, 78, 42, 92],
]
const STOOL: Prop[] = [
  ['line', 30, 78, 50, 78],
  ['line', 40, 78, 40, 92],
]
const BAR_FRONT: Prop[] = [['line', 20, 14, 80, 14]]
const BAR_SIDE: Prop[] = [['circle', 50, 12, 1.6]]
const DOOR: Prop[] = [['line', 82, 8, 82, 92]]

// Grundhaltungen
const stand = (arm: L = DOWN, extra: Extra = {}) => P(46, 59, 180, arm, STAND, extra)
const squat = (arm: L, extra: Extra = {}) => P(38, 76, 152, arm, [46, 91, 1], extra)
/** Rückenlage auf der Flachbank, Kopf links */
const lie = (arm: L, extra: Extra = {}) => P(58, 71, -90, arm, [74, 91, 1], { props: BENCH, ...extra })
const incline = (arm: L, extra: Extra = {}) => P(52, 74, -140, arm, [70, 91, 1], { props: INCLINE, ...extra })
const seated = (torso: number, arm: L, leg: L = [85, 0], extra: Extra = {}) => P(40, 74, torso, arm, leg, { props: SEAT, ...extra })
/** von vorn, stehend oder sitzend */
const front = (arm: L, extra: Extra = {}) => P(50, 60, 180, arm, [4, 0], { sw: 9, hw: 5, ...extra })
/** Bauchlage am Boden, Kopf links */
const prone = (torso: number, arm: L, leg: L, extra: Extra = {}) => P(52, 87, torso, arm, leg, { foot: 0, ...extra })
/** Ansicht von oben auf die Bauchlage */
const above = (arm: Limb, label: string, leg: Limb = [5, 5]) => P(50, 58, 180, arm, leg, { sw: 8, hw: 4, floor: false, label })
/** Liegestütz-Stellung: Hände am Boden, Körper gestreckt */
const plankTop = (extra: Extra = {}) => P(43.4, 76.2, 110, [66, 92, -1], [13.3, 87.1, 1], { foot: 0, head: 100, ...extra })
const plankLow = (extra: Extra = {}) => P(45.4, 83.9, 96, [66, 92, -1], [13.6, 87.2, 1], { foot: 0, head: 95, ...extra })
/** Hang an der Stange von vorn */
const hang = (arm: Limb, extra: Extra = {}) => H(68, 14, 180, arm, [3, 0], { sw: 8, hw: 4, floor: false, props: BAR_FRONT, ...extra })
/** Hang an der Stange von der Seite */
const hangSide = (leg: L, extra: Extra = {}) => H(50, 12, 180, [180, 180], leg, { floor: false, props: BAR_SIDE, ...extra })
/** Stütz auf zwei niedrigen Holmen */
const support = (torso: number, leg: L, extra: Extra = {}) =>
  H(50, 72, torso, DOWN, leg, { props: [['line', 40, 72, 60, 72], ['line', 44, 72, 44, 92], ['line', 56, 72, 56, 92]], foot: 180, ...extra })
/** waagerecht unter der Stange hängen (Front Lever) */
const lever = (leg: L, leg2?: L) => H(34, 14, -90, [180, 180], leg, { leg2, floor: false, head: -110, foot: 180, props: [['circle', 34, 12, 1.6]] })
const kneel = (x: number, y: number, torso: number, arm: L, thigh: number, extra: Extra = {}) => P(x, y, torso, arm, [thigh, -90], { foot: -90, ...extra })
const cable = (x: number, y: number): Prop[] => [['cable', x, y]]
/** Handstand von der Seite: der Körper steht bei x, der Bauch zeigt nach links */
const hs = (x: number, extra: Extra = {}) => P(x, 44, 0, [x, 92, 1], [180, 180], { foot: -90, head: -25, ...extra })
/** Wand im Rücken des Handstands bei x = 58: die Fersen lehnen an */
const WALL_BACK: Prop[] = [['line', 60.5, 4, 60.5, 92]]
/** Gewichtsweste auf dem Rumpf */
const vest = (pose: Pose): Pose => {
  const j = joints(pose)
  return { ...pose, props: [...(pose.props ?? []), ['rect', j.neck[0] - 7, j.neck[1] + 3, 14, 13]] }
}
/** Ringe an Gurten: je Hand ein Ring */
const onRings = (pose: Pose, more: Prop[] = []): Pose => {
  const j = joints(pose)
  return { ...pose, props: [...j.arms.flatMap((a): Prop[] => [['line', a.hand[0], 2, a.hand[0], a.hand[1] - 3], ['circle', a.hand[0], a.hand[1], 3]]), ...more] }
}
/** von vorn an den Ringen, die Füße frei */
const ringFront = (arm: Limb, extra: Extra = {}, more: Prop[] = []) => onRings(P(50, 56, 180, arm, [3, 0], { sw: 9, hw: 5, floor: false, ...extra }), more)
/** waagerecht unter der Stange, Bauch nach unten (Back Lever) */
const backLever = (leg: L, leg2?: L, extra: Extra = {}) => H(64, 14, 90, [-160, -160], leg, { leg2, floor: false, head: 80, foot: -90, props: [['circle', 64, 12, 1.6]], ...extra })
/** an einer senkrechten Stange (Human Flag), von vorn gesehen: der Kopf zeigt zur Stange */
const POLE: Prop[] = [['line', 20, 4, 20, 92]]
const flag = (leg: L, leg2?: L, extra: Extra = {}) => P(60, 42, -90, [21, 24, 1], leg, { arm2: [21, 62, -1], leg2, foot: 90, head: -90, props: POLE, ...extra })
/** Liegestütz von oben gesehen, Kopf links */
const lyingTop = (arm: L, arm2: L, label: string) => P(58, 50, -90, arm, [96, 96], { arm2, leg2: [84, 84], sw: 9, hw: 5, head: -90, floor: false, label })
const DIP_BARS: Prop[] = [['line', 34, 58, 66, 58], ['line', 40, 58, 40, 92], ['line', 60, 58, 60, 92]]
const DF_BENCH: Prop[] = [['rect', 6, 80, 44, 3], ['line', 12, 83, 12, 92], ['line', 44, 83, 44, 92]]
/** Dragon Flag: Schultern auf der Bank, Hände halten hinter dem Kopf */
const df = (x: number, y: number, torso: number, leg: L, extra: Extra = {}) => P(x, y, torso, [-95, -95], leg, { head: -90, foot: 90, props: DF_BENCH, ...extra })
/** einarmig an der Stange von vorn; der freie Arm hängt */
const oneArm = (arm: Limb, extra: Extra = {}) => H(60, 14, 180, arm, [3, 0], { sw: 8, hw: 4, floor: false, props: BAR_FRONT, arm2: [-6, -6], ...extra })
const TOWEL: Prop[] = [...BAR_FRONT, ['line', 38, 14, 38, 42]]
const ONE_ARM_BENCH: Prop[] = [['rect', 56, 78, 32, 4], ['line', 62, 82, 62, 92], ['line', 82, 82, 82, 92]]

/** niedrige Griffe oder Parallettes, die Hand liegt bei x auf Griffhöhe (y = 86) */
const onGrips = (x: number, torso: number, arm: Limb, leg: L, extra: Extra = {}) => H(x, 86, torso, arm, leg, { props: [['rect', x - 4, 86, 8, 6]], ...extra })
const lSitGrips = (label?: string) => onGrips(42, 180, DOWN, FWD, { foot: 180, label })
const hsGrips = (label?: string) => onGrips(50, 0, DOWN, [180, 180], { foot: -90, head: -25, label })
/** gebeugte Hüfte über den Schultern, Beine gestreckt nach unten (Pike) */
const pikeGrips = (label?: string) => onGrips(50, 25, [-10, -10], [-12, -12], { foot: -60, head: 50, label })

/** auf Griffen von vorn: 180 = Rumpf aufrecht (Grätsch-L-Sit), 0 = Hüfte über den Schultern; die Beine sind gespiegelt */
const strLFront = (torso: 0 | 180, leg: Limb, label: string) =>
  P(50, torso === 180 ? 86 : 38, torso, DOWN, leg, { sw: 6, hw: 3, foot: torso === 180 ? 170 : leg[0], label, props: [['rect', 40, 86, 8, 6], ['rect', 52, 86, 8, 6]] })

export const FIGURES = {
  // Drücken
  bankdruecken: [lie([70, 180], { hold: 'plate' }), lie([180, 180], { hold: 'plate' })],
  bankdrueckenKh: [lie([70, 180], { hold: 'db' }), lie([180, 180], { hold: 'db' })],
  schraegbank: [incline([45, 130], { hold: 'plate' }), incline([130, 130], { hold: 'plate' })],
  schraegbankKh: [incline([45, 130], { hold: 'db' }), incline([130, 130], { hold: 'db' })],
  brustpresse: [seated(180, [-55, 90], undefined, { hold: 'db' }), seated(180, FWD, undefined, { hold: 'db' })],
  butterfly: [front([95, 175], { label: 'von vorn' }), front([30, -80])],
  kabelflys: [
    front([105, 105], { props: [['cable', 96, 10], ['cable', 4, 10]], label: 'von vorn' }),
    front([36, -48], { props: [['cable', 96, 10], ['cable', 4, 10]] }),
  ],
  reverseButterfly: [front([30, -80], { label: 'von vorn' }), front([95, 100])],
  dips: [H(50, 58, 176, DOWN, [5, -70], { props: DIP_BARS }), H(50, 58, 160, [-100, 0], [5, -70], { props: DIP_BARS })],
  dipsNegativ: [
    H(50, 58, 176, DOWN, [5, -70], { props: [...DIP_BARS, ['rect', 70, 80, 18, 12]], label: 'oben einsteigen' }),
    H(50, 58, 168, [-55, 0], [5, -70], { props: [...DIP_BARS, ['rect', 70, 80, 18, 12]], label: 'langsam senken' }),
  ],
  liegestuetz: [plankTop(), plankLow()],
  diamond: [
    P(43.4, 76.2, 110, [62, 92, -1], [13.3, 87.1, 1], { foot: 0, head: 100 }),
    P(45.4, 83.9, 96, [62, 92, -1], [13.6, 87.2, 1], { foot: 0, head: 95 }),
    lyingTop([37, 47.5, 1], [37, 52.5, -1], 'von oben: Hände eng unter der Brust'),
  ],
  liegestuetzUneven: [
    P(43.4, 73.5, 113, [66, 85, -1], [13.3, 87.1, 1], { foot: 0, head: 100, arm2: [70, 92, -1], props: [['circle', 66, 88.5, 3.5]], label: 'eine Hand erhöht' }),
    P(45.4, 83, 97, [66, 85, -1], [13.6, 87.2, 1], { foot: 0, head: 95, arm2: [70, 92, -1], props: [['circle', 66, 88.5, 3.5]] }),
  ],
  einarmErhoeht: [
    P(41, 70, 129, [64, 78, -1], [16, 90, 1], { foot: 0, head: 120, arm2: [-51, -75], props: ONE_ARM_BENCH, label: 'eine Hand auf der Bank' }),
    P(42.5, 74, 117, [64, 78, -1], [16, 90, 1], { foot: 0, head: 110, arm2: [-63, -85], props: ONE_ARM_BENCH }),
  ],
  einarm: [plankTop({ arm2: [-70, -95], label: 'freie Hand auf dem Rücken' }), plankLow({ arm2: [-84, -105] })],
  liegestuetzErhoeht: [
    P(42, 68, 90, [66, 92, -1], [10, 69, 1], { foot: 0, props: [['rect', 2, 74, 18, 18]] }),
    P(45, 71, 76, [66, 92, -1], [11, 69, 1], { foot: 0, props: [['rect', 2, 74, 18, 18]] }),
  ],
  archer: [
    plankTop(),
    plankLow(),
    lyingTop([180, 180], [40, -110], 'von oben: ein Arm gestreckt'),
  ],
  pseudoPlanche: [
    P(40.5, 75, 104, [58, 92, -1], [10, 87, 1], { foot: 0, head: 100 }),
    P(42, 84, 96, [58, 92, -1], [10, 88, 1], { foot: 0, head: 95 }),
  ],
  pike: [
    P(35, 55, 45, [66, 92, -1], [29, 88, 1], { head: 40 }),
    P(37, 61, 45, [66, 92, -1], [29, 90, 1], { head: 40 }),
  ],
  pikeGriffe: [
    P(35, 51, 45, [66, 86, -1], [29, 88, 1], { head: 40, props: [['rect', 62, 86, 8, 6]] }),
    P(38, 62, 48, [66, 86, -1], [29, 90, 1], { head: 40, props: [['rect', 62, 86, 8, 6]], label: 'Kopf tiefer als die Hände' }),
  ],
  pikeGriffeErhoeht: [
    P(46, 42.5, 36, [66, 86, -1], [20, 60, 1], { head: 30, foot: 0, props: [['rect', 62, 86, 8, 6], ['rect', 4, 65, 24, 27]], label: 'Füße erhöht, Hüfte hoch' }),
    P(47, 55, 38, [66, 86, -1], [20, 60, 1], { head: 30, foot: 0, props: [['rect', 62, 86, 8, 6], ['rect', 4, 65, 24, 27]], label: 'Kopf zwischen die Griffe' }),
  ],
  liegestuetzGriffe: [
    P(43.4, 72, 112, [66, 86, -1], [13.3, 87.1, 1], { foot: 0, head: 100, props: [['rect', 62, 86, 8, 6]] }),
    P(45.4, 85.5, 93, [66, 86, -1], [13.6, 87.2, 1], { foot: 0, head: 95, props: [['rect', 62, 86, 8, 6]], label: 'Brust unter Griffhöhe' }),
  ],
  bankdips: [
    P(38, 68, 180, [34, 68, -1], [47, 47], { foot: 150, props: [['rect', 12, 68, 24, 4], ['line', 16, 72, 16, 92], ['line', 32, 72, 32, 92]] }),
    P(45, 80, 180, [34, 68, -1], [72, 72], { foot: 150, props: [['rect', 12, 68, 24, 4], ['line', 16, 72, 16, 92], ['line', 32, 72, 32, 92]] }),
  ],
  diveBomber: [
    P(35, 55, 45, [66, 92, -1], [29, 88, 1], { head: 40, label: 'Hüfte hoch' }),
    plankLow({ label: 'tief durchtauchen' }),
    P(46, 84, 128, [66, 92, -1], [14, 88, 1], { foot: 0, head: 150, label: 'Brust nach oben' }),
  ],
  // Schultern
  schulterdruecken: [front([62, 180], { hold: 'db', label: 'von vorn' }), front([172, 176], { hold: 'db' })],
  militaryPress: [front([55, 172], { hold: 'bar', label: 'von vorn' }), front([170, 176], { hold: 'bar' })],
  seitheben: [front([8, 8], { hold: 'db', label: 'von vorn' }), front([86, 88], { hold: 'db' })],
  seithebenBand: [front([8, 8], { props: [['band', 50, 92]], label: 'von vorn, Band unter den Füßen' }), front([86, 88], { props: [['band', 50, 92]] })],
  pullAparts: [front([35, -50], { props: [['band', 50, 46]], label: 'von vorn, Arme gestreckt vor der Brust' }), front([95, 100], { props: [['band', 50, 37]] })],
  seithebenKabel: [front([5, 5], { arm2: [-8, -8], props: cable(86, 90), label: 'von vorn' }), front([5, 5], { arm2: [-86, -88], props: cable(86, 90) })],
  facePulls: [stand([95, 95], { props: cable(96, 30) }), P(44, 59, 186, [-100, 105], STAND, { props: cable(96, 30) })],
  yRaises: [prone(-90, [-90, -90], FWD), prone(-95, [-116, -116], FWD, { head: -110 }), above([150, 150], 'von oben: Arme im Y')],
  tRaises: [prone(-90, [-90, -90], FWD, { label: 'Arme seitlich' }), prone(-95, [-116, -116], FWD, { head: -110 }), above([90, 90], 'von oben: Arme im T')],
  wRaises: [prone(-90, [-90, -90], FWD, { label: 'Ellbogen gebeugt' }), prone(-95, [-116, -116], FWD, { head: -110 }), above([65, 175], 'von oben: Arme im W')],
  snowAngel: [above([165, 165], 'von oben: Start'), above([90, 90], 'Arme im Bogen'), above([18, 18], 'bis zur Hüfte')],
  // Kopfstand auf den Unterarmen, von der Seite: der Bauch zeigt nach links, die Ellbogen liegen vor dem Gesicht
  delfin: [P(46.2, 62.3, 38.7, [78, 91, -1], [33, 91, 1], { head: 60, label: 'Unterarme am Boden, Po nach oben' })],
  kopfstandVor: [P(53, 57.2, -7, [56, 91, -1], [41, 87, 1], { head: 0, foot: 0, label: 'Füße heranlaufen, Hüfte über die Schultern' })],
  kopfstandTuck: [
    P(53, 57.2, -7, [56, 91, -1], [41, 87, 1], { head: 0, foot: 0, label: 'Hüfte über die Schultern' }),
    P(50, 57, 0, [56, 91, -1], [-40, 150], { foot: 180, label: 'Knie zur Brust' }),
  ],
  kopfstand: [
    P(50, 57, 0, [56, 91, -1], [-40, 150], { foot: 180, label: 'aus dem Paket' }),
    P(50, 57, 0, [56, 91, -1], [180, 180], { foot: -90, label: 'Beine strecken und schließen' }),
  ],
  handstand: [
    P(34, 56, 56, [56, 92, -1], [31, 91, 1], { leg2: [-112, -112], head: 35, props: [['line', 68, 4, 68, 92]], label: 'hochschwingen' }),
    hs(58, { props: WALL_BACK, label: 'Fersen an der Wand' }),
  ],
  handstandBrust: [
    P(34, 47, 30, [46, 92, -1], [17, 19, 1], { foot: -90, head: 20, props: [['line', 12, 4, 12, 92]], label: 'an der Wand hochlaufen' }),
    hs(19, { props: [['line', 12, 4, 12, 92]], label: 'Brust zur Wand, Zehen an der Wand' }),
  ],
  handstandFrei: [hs(50)],
  hspuNegativ: [
    hs(58, { props: WALL_BACK, label: 'Handstand an der Wand' }),
    P(58, 50, 0, [58, 92, 1], [180, 180], { foot: -90, head: 0, props: WALL_BACK, label: 'langsam senken' }),
  ],
  hspu: [hs(58, { props: WALL_BACK }), P(58, 56, 0, [58, 92, 1], [180, 180], { foot: -90, head: 0, props: WALL_BACK, label: 'Kopf tippt auf' })],
  wallWalk: [
    plankTop({ props: [['line', 6, 4, 6, 92]] }),
    P(28, 47, 30, [40, 92, -1], [11, 19, 1], { foot: -90, head: 20, props: [['line', 6, 4, 6, 92]] }),
  ],
  plancheLean: [plankTop({ label: 'normaler Stütz' }), P(41, 74, 100, [56, 92, -1], [9, 84, 1], { foot: 0, head: 100, label: 'Schultern vor die Hände' })],
  plancheTuck: [P(42.7, 74.8, 104, [58, 92, 1], [70, -95], { foot: -90, head: 100 })],
  plancheAdvTuck: [P(42, 70, 90, [58, 92, 1], [-20, -90], { foot: -90, head: 100 })],
  plancheStraddle: [P(44, 70, 90, [59, 92, 1], [-76, -76], { leg2: [-104, -104], foot: -90, head: 100, label: 'Beine weit gegrätscht' })],
  planche: [P(44, 70, 90, [59, 92, 1], [-90, -90], { foot: -90, head: 100 })],
  // L-Sit in den Handstand
  lSitHsHueftheben: [lSitGrips('Start im L-Sit'), onGrips(50, 76, [-15, -15], [50, -105], { foot: -90, head: 95, label: 'Knie ran, Hüfte nach hinten oben' })],
  pressNegativStraddle: [
    hs(50, { label: 'freier Handstand' }),
    P(49, 45, 12, [50, 92, 1], [-35, -35], { leg2: [-62, -62], foot: -60, head: 30, label: 'gegrätscht langsam senken' }),
  ],
  lSitHsGebeugt: [lSitGrips('Start im L-Sit'), onGrips(50, 40, [-70, 0], [15, -120], { foot: -90, head: 60, label: 'Arme beugen, Hüfte über die Schultern' })],
  straddlePressStand: [
    P(49.8, 46.1, 20, [52, 92, 1], [-5, -5], { leg2: [-28, -28], foot: -60, head: 45, label: 'Schultern vor, die Füße heben ab' }),
    P(50.5, 44.5, 8, [51, 92, 1], [-78, -78], { leg2: [-102, -102], foot: -90, head: 20, label: 'Beine gegrätscht nach oben führen' }),
  ],
  lSitHsNegativ: [hsGrips('Handstand auf den Griffen'), pikeGrips('Schultern vor, Beine langsam senken')],
  lSitHs: [lSitGrips('Start im L-Sit'), pikeGrips('Hüfte über die Schultern heben'), hsGrips('Beine nach oben strecken')],
  // Grätsch-L-Sit in den Handstand: die Grätsche von vorn gesehen
  strLHalten: [strLFront(180, [98, 98], 'von vorn: Beine weit gegrätscht, Füße über Kniehöhe')],
  strLPressWand: [
    P(51, 45, 8, [52, 92, 1], [-15, -15], { leg2: [-42, -42], foot: -60, head: 30, props: [['line', 61, 4, 61, 92]], label: 'Rücken zur Wand: sie bremst das Vorlehnen' }),
  ],
  strLPressErhoeht: [P(48, 44, 10, [52, 92, 1], [-36, -36], { foot: -90, head: 35, props: [['rect', 12, 70, 24, 22]], label: 'Füße erhöht, die Hüfte steht schon hoch' })],
  strLHalbPress: [strLFront(0, [28, 28], 'von vorn: Hüfte hoch, die Füße heben ab'), strLFront(0, [58, 58], 'Hüfte über den Schultern, dann gegrätscht senken')],
  strLNegativ: [strLFront(0, [140, 140], 'von vorn: Handstand, Beine gegrätscht'), strLFront(0, [88, 88], 'Beine seitlich langsam senken')],
  strLHs: [strLFront(180, [98, 98], 'Start im Grätsch-L-Sit'), strLFront(0, [80, 80], 'Hüfte über die Schultern, Beine seitlich hoch'), strLFront(0, [174, 174], 'im Handstand schließen')],
  // Ringe
  ringStuetz: [ringFront([5, 5], { label: 'von vorn: Arme gestreckt, Ringe am Körper' })],
  ringStuetzRto: [ringFront([5, 5]), ringFront([16, 16], { label: 'Handflächen nach vorn gedreht' })],
  crossPullout: [
    ringFront([8, 8], { label: 'Stütz, Fersen auf der Kiste' }, [['rect', 34, 78, 32, 14]]),
    ringFront([62, 62], { label: 'Arme gestreckt nach außen senken' }, [['rect', 34, 78, 32, 14]]),
  ],
  crossBand: [ringFront([88, 88], { label: 'Band unter den Füßen trägt mit' }, [['band', 50, 90]])],
  ironCross: [ringFront([5, 5], { label: 'Stütz' }), ringFront([90, 90], { label: 'Arme waagerecht' })],
  // Ziehen
  klimmzug: [hang([155, 155], { label: 'von vorn' }), hang([60, 180])],
  klimmzugGewicht: [vest(hang([155, 155], { label: 'von vorn, mit Zusatzgewicht' })), vest(hang([60, 180]))],
  klimmzugHoch: [hang([155, 155], { label: 'von vorn' }), hang([28, 180], { label: 'Brust an die Stange' })],
  chinup: [H(58, 14, 180, [180, 180], [3, 0], { sw: 8, hw: 4, floor: false, props: BAR_FRONT, label: 'von vorn, enger Untergriff' }), H(58, 14, 180, [12, 180], [3, 0], { sw: 8, hw: 4, floor: false, props: BAR_FRONT })],
  muscleUp: [
    hang([155, 155], { label: 'Hang' }),
    hang([60, 180], { label: 'hoch ziehen' }),
    H(58, 44, 180, DOWN, [3, 0], { sw: 8, hw: 4, floor: false, props: [['line', 20, 44, 80, 44]], label: 'Stütz über der Stange' }),
  ],
  muscleUpNegativ: [
    H(58, 44, 180, DOWN, [3, 0], { sw: 8, hw: 4, floor: false, props: [['line', 20, 44, 80, 44]], label: 'Stütz über der Stange' }),
    H(64, 44, 180, [125, 0], [3, 0], { sw: 8, hw: 4, floor: false, props: [['line', 20, 44, 80, 44]], label: 'langsam durch den Übergang' }),
  ],
  archerKlimmzug: [hang([155, 155], { label: 'von vorn' }), hang([60, 180], { arm2: [-106, -106] })],
  klimmzugNegativ: [
    hang([60, 180], { floor: true, props: [...BAR_FRONT, ['rect', 40, 81, 26, 11]], label: 'oben einsteigen' }),
    hang([105, 172], { floor: true, leg: [8, -150], props: [...BAR_FRONT, ['rect', 40, 81, 26, 11]], label: 'langsam ablassen' }),
  ],
  scapula: [hang([166, 166], { label: 'locker hängen' }), hang([146, 146], { head: 180, label: 'Schultern nach unten ziehen' })],
  einarmHandtuch: [
    oneArm([178, 178], { arm2: [38, 38, 1], props: TOWEL, label: 'eine Hand an der Stange, eine am Handtuch' }),
    oneArm([24, 180], { arm2: [38, 34, 1], props: TOWEL }),
  ],
  einarmNegativ: [oneArm([24, 180], { label: 'oben einarmig halten' }), oneArm([100, 172], { label: 'langsam ablassen' })],
  einarmKlimmzug: [oneArm([178, 178], { label: 'von vorn' }), oneArm([24, 180])],
  skinTheCat: [
    hangSide(DOWN, { label: 'Hang' }),
    H(50, 24, -12, [180, 180], [-72, -72], { floor: false, props: [['circle', 50, 22, 1.6]], head: -25, foot: -90, label: 'Füße zwischen den Armen durch' }),
  ],
  germanHang: [H(50, 12, -140, [150, 150], [-8, -8], { floor: false, props: BAR_SIDE, head: -115, foot: -60, label: 'hinter den Armen hängen' })],
  backLeverTuck: [backLever([62, -75])],
  backLeverAdvTuck: [backLever([0, -88])],
  backLeverStraddle: [backLever([-76, -76], [-104, -104])],
  backLever: [backLever([-90, -90])],
  // Human Flag
  flagVertikal: [P(40, 40, 0, [21, 50, 1], [180, 180], { arm2: [21, 84, -1], foot: 180, head: 0, props: POLE })],
  flagTuck: [flag([-50, 95])],
  flagEinBein: [flag([90, 90], [-50, 95])],
  flagStraddle: [flag([62, 62], [118, 118])],
  flag: [flag([90, 90])],
  deadHang: [hang([155, 155], { label: 'von vorn' })],
  latzug: [
    front([155, 155], { hold: 'bar', props: [['line', 50, 0, 50, 18], ['line', 38, 62, 62, 62]], label: 'von vorn' }),
    front([52, 176], { hold: 'bar', props: [['line', 50, 0, 50, 36], ['line', 38, 62, 62, 62]] }),
  ],
  latzugEng: [
    front([176, 178], { hold: 'bar', props: [['line', 50, 0, 50, 14], ['line', 38, 62, 62, 62]], label: 'von vorn' }),
    front([16, 172], { hold: 'bar', props: [['line', 50, 0, 50, 36], ['line', 38, 62, 62, 62]] }),
  ],
  pullover: [P(40, 60, 166, [128, 128], [42, 91, 1], { props: cable(94, 8) }), P(40, 60, 166, [22, 22], [42, 91, 1], { props: cable(94, 8) })],
  kabelrudern: [
    P(36, 76, 172, [82, 82], [80, 68], { foot: 150, props: [...cable(98, 60), ['line', 24, 80, 60, 80], ['line', 72, 70, 72, 92]] }),
    P(36, 76, 186, [-62, 80], [80, 68], { foot: 150, props: [...cable(98, 60), ['line', 24, 80, 60, 80], ['line', 72, 70, 72, 92]] }),
  ],
  rudernVorgebeugt: [P(46, 61, 115, DOWN, [48, 91, 1], { hold: 'plate' }), P(46, 61, 115, [-70, 15], [48, 91, 1], { hold: 'plate' })],
  rudernEinarmig: [
    P(46, 61, 115, DOWN, [48, 91, 1], { hold: 'db', arm2: [80, 73, 1], props: [['rect', 72, 73, 24, 3], ['line', 90, 76, 90, 92]] }),
    P(46, 61, 115, [-70, 15], [48, 91, 1], { hold: 'db', arm2: [80, 73, 1], props: [['rect', 72, 73, 24, 3], ['line', 90, 76, 90, 92]] }),
  ],
  rudernMaschine: [
    P(36, 74, 180, FWD, [85, 0], { hold: 'db', props: [...STOOL, ['line', 45, 46, 45, 72]] }),
    P(36, 74, 180, [-62, 90], [85, 0], { hold: 'db', props: [...STOOL, ['line', 45, 46, 45, 72]] }),
  ],
  rudernTisch: [
    P(59, 81, -107, [36, 50, 1], [90, 90, 1], { foot: 180, props: [['line', 10, 50, 62, 50], ['line', 14, 50, 14, 92]] }),
    P(64.6, 70.6, -127, [40, 50, 1], [90, 90, 1], { foot: 180, props: [['line', 10, 50, 62, 50], ['line', 14, 50, 14, 92]] }),
  ],
  rudernHandtuch: [
    P(54, 64, 211, [66, 46, 1], [70, 91, 1], { props: [...DOOR, ...cable(82, 46)] }),
    P(62, 61, 186, [68, 46, 1], [70, 91, 1], { props: [...DOOR, ...cable(82, 46)] }),
  ],
  facePullHandtuch: [
    P(54, 64, 211, [66, 44, 1], [70, 91, 1], { props: [...DOOR, ...cable(82, 44)] }),
    P(60, 61, 190, [-100, 105], [70, 91, 1], { props: [...DOOR, ...cable(82, 40)] }),
  ],
  // Arme
  curls: [stand(DOWN, { hold: 'db' }), stand([4, 152], { hold: 'db' })],
  curlsLanghantel: [stand(DOWN, { hold: 'plate' }), stand([4, 152], { hold: 'plate' })],
  curlsBand: [stand([5, 15], { props: [['band', 48, 92]] }), stand([4, 152], { props: [['band', 48, 92]] })],
  curlsKabel: [stand([5, 15], { props: cable(78, 91) }), stand([4, 152], { props: cable(78, 91) })],
  scottCurls: [
    P(36, 74, 168, [50, 55], [85, 0], { hold: 'db', props: [...STOOL, ['line', 46, 50, 60, 66]] }),
    P(36, 74, 168, [50, 172], [85, 0], { hold: 'db', props: [...STOOL, ['line', 46, 50, 60, 66]] }),
  ],
  schraegbankCurls: [incline([-8, -8], { hold: 'db' }), incline([-8, 140], { hold: 'db' })],
  handtuchCurls: [
    P(54, 64, 211, [66, 46, 1], [70, 91, 1], { props: [...DOOR, ...cable(82, 46)] }),
    P(60, 62, 195, [64, 34, -1], [70, 91, 1], { props: [...DOOR, ...cable(82, 46)] }),
  ],
  trizepsdruecken: [P(44, 59, 172, [8, 118], STAND, { props: cable(66, 4) }), P(44, 59, 172, [8, 12], STAND, { props: cable(66, 4) })],
  trizepsOverhead: [P(46, 59, 170, [165, -70], STAND, { props: cable(8, 40) }), P(46, 59, 170, [160, 160], STAND, { props: cable(8, 40) })],
  frenchPress: [lie([172, -105], { hold: 'plate' }), lie([176, 180], { hold: 'plate' })],
  trizepsMaschine: [seated(176, [-105, 15], undefined, { hold: 'db' }), seated(176, [-5, 5], undefined, { hold: 'db' })],
  trizepsTisch: [
    P(37, 69, 134, [76, 58, -1], [14, 90, 1], { foot: 0, props: [['line', 74, 59, 98, 59], ['line', 94, 59, 94, 92]] }),
    P(42, 75, 119, [76, 58, 1], [14, 90, 1], { foot: 0, head: 100, props: [['line', 74, 59, 98, 59], ['line', 94, 59, 94, 92]] }),
  ],
  unterarmCurls: [P(36, 74, 158, [35, 92], [85, 0], { hold: 'db', props: STOOL, label: 'nur das Handgelenk bewegt sich' })],
  farmersWalk: [P(46, 59, 180, DOWN, [58, 91, 1], { leg2: [36, 91, 1], hold: 'db' }), P(46, 59, 180, DOWN, [36, 91, 1], { leg2: [58, 91, 1], hold: 'db' })],
  // Beine
  kniebeuge: [stand([-35, 150], { yoke: 'back' }), squat([-35, 150], { yoke: 'back' })],
  frontkniebeuge: [stand([60, 150], { yoke: 'front' }), P(38, 76, 162, [60, 150], [46, 91, 1], { yoke: 'front' })],
  goblet: [stand([15, 158], { hold: 'db' }), P(38, 76, 162, [15, 158], [46, 91, 1], { hold: 'db' })],
  hackenschmidt: [
    P(42, 62, 205, [-20, 160], [54, 90, 1], { props: [['line', 46, 68, 26, 26], ['line', 46, 92, 62, 86]] }),
    P(48, 76, 205, [-20, 160], [54, 90, 1], { props: [['line', 52, 82, 32, 40], ['line', 46, 92, 62, 86]] }),
  ],
  beinpresse: [
    P(40, 80, -155, [10, 60], [56, 62, -1], { foot: 225, props: [['line', 50, 56, 62, 68], ['line', 44, 84, 28, 52], ['line', 36, 84, 50, 84]] }),
    P(40, 80, -155, [10, 60], [62, 56, -1], { foot: 225, props: [['line', 56, 50, 68, 62], ['line', 44, 84, 28, 52], ['line', 36, 84, 50, 84]] }),
  ],
  beinstrecker: [seated(188, [10, 70], [90, -12]), seated(188, [10, 70], [90, 82])],
  beinbeugerSitzend: [seated(188, [10, 70], [90, 84]), seated(188, [10, 70], [90, -30])],
  beinbeugerLiegend: [
    P(54, 67, -90, [-60, -120], [92, 92], { head: -100, foot: 0, props: [['rect', 14, 70, 56, 3], ['line', 22, 73, 22, 92], ['line', 62, 73, 62, 92]] }),
    P(54, 67, -90, [-60, -120], [92, -160], { head: -100, foot: -90, props: [['rect', 14, 70, 56, 3], ['line', 22, 73, 22, 92], ['line', 62, 73, 62, 92]] }),
  ],
  splitSquat: [
    P(46, 59, 180, DOWN, [54, 91, 1], { leg2: [18, 70, 1], foot2: -160, props: [['rect', 6, 72, 20, 4], ['line', 10, 76, 10, 92], ['line', 22, 76, 22, 92]] }),
    P(44, 73, 172, DOWN, [54, 91, 1], { leg2: [18, 70, 1], foot2: -160, props: [['rect', 6, 72, 20, 4], ['line', 10, 76, 10, 92], ['line', 22, 76, 22, 92]] }),
  ],
  ausfallschritt: [stand(DOWN, { hold: 'db' }), P(46, 71, 180, DOWN, [60, 91, 1], { leg2: [26, 88, 1], foot2: 0, hold: 'db' })],
  stepUp: [
    P(44, 60, 176, DOWN, [58, 73, 1], { leg2: [40, 91, 1], props: [['rect', 50, 74, 28, 18]] }),
    P(58, 41, 180, DOWN, [58, 73, 1], { leg2: [8, -25], props: [['rect', 50, 74, 28, 18]] }),
  ],
  sissy: [stand(), P(42, 71, 207, FWD, [50, 89, 1], { foot: 50 })],
  pistol: [stand(DOWN, { leg2: [25, 25] }), P(38, 76, 150, FWD, [46, 91, 1], { leg2: [86, 86], foot2: 150 })],
  pistolGestuetzt: [
    stand([64, 48, -1], { leg2: [25, 25], props: [['line', 66, 16, 66, 92]] }),
    P(38, 76, 162, [66, 52, -1], [46, 91, 1], { leg2: [86, 86], foot2: 150, props: [['line', 66, 16, 66, 92]] }),
  ],
  pistolGewicht: [stand([20, 150], { leg2: [25, 25], hold: 'db' }), P(38, 76, 150, FWD, [46, 91, 1], { leg2: [86, 86], foot2: 150, hold: 'db' })],
  pistolBox: [stand(DOWN, { leg2: [25, 25], props: [['rect', 18, 78, 26, 14]] }), P(34, 74, 160, FWD, [46, 91, 1], { leg2: [84, 84], foot2: 150, props: [['rect', 18, 78, 26, 14]] })],
  shrimp: [stand(DOWN, { leg2: [0, -95] }), P(40, 74, 140, FWD, [48, 91, 1], { leg2: [-20, -95] })],
  cossack: [
    P(50, 62, 180, [25, -95], [22, 22], { sw: 9, hw: 5, label: 'von vorn' }),
    P(60, 77, 180, [25, -95], [70, 91, 1], { leg2: [24, 91, 1], sw: 9, hw: 5, foot2: -150 }),
  ],
  wandsitzen: [P(34, 75, 180, DOWN, [90, 0], { props: [['line', 30, 16, 30, 92]] })],
  reverseNordic: [kneel(40, 74, 180, DOWN, 0), kneel(29.7, 77.7, 220, FWD, 40)],
  // Hüfte, hintere Kette
  kreuzhebenRum: [stand(DOWN, { hold: 'plate' }), P(38, 60, 100, DOWN, [44, 91, 1], { hold: 'plate', head: 120 })],
  kreuzhebenRumKh: [stand(DOWN, { hold: 'db' }), P(38, 60, 100, DOWN, [44, 91, 1], { hold: 'db', head: 120 })],
  kreuzheben: [P(36, 70, 125, DOWN, [46, 91, 1], { hold: 'plate', head: 140 }), stand(DOWN, { hold: 'plate' })],
  kreuzhebenEinbeinig: [stand(), P(42, 60, 96, DOWN, [44, 91, 1], { leg2: [-86, -86], foot2: 0, head: 110 })],
  goodMorning: [stand([-35, 150], { yoke: 'back' }), P(38, 60, 105, [-100, 60], [44, 91, 1], { yoke: 'back', head: 125 })],
  hyperextension: [
    P(46, 65, 50, [140, -60], [22, 86, 1], { foot: -40, head: 60, props: [['line', 28, 80, 52, 58], ['line', 40, 69, 40, 92]] }),
    P(46, 65, 131, [-60, 150], [22, 86, 1], { foot: -40, props: [['line', 28, 80, 52, 58], ['line', 40, 69, 40, 92]] }),
  ],
  reverseHyper: [
    P(52, 57, -90, [-95, -95], [10, 5], { head: -90, props: [['rect', 8, 60, 46, 4], ['line', 14, 64, 14, 92], ['line', 48, 64, 48, 92]] }),
    P(52, 57, -90, [-95, -95], [92, 92], { head: -90, foot: 0, props: [['rect', 8, 60, 46, 4], ['line', 14, 64, 14, 92], ['line', 48, 64, 48, 92]] }),
  ],
  superman: [prone(-90, [-90, -90], FWD), prone(-100, [-112, -112], [102, 102], { head: -120 })],
  hipThrust: [
    P(41, 88, -135, [60, 60], [64, 91, 1], { head: -150, props: [['rect', 4, 72, 20, 20], ['circle', 44, 80, 5]] }),
    P(48, 74, -90, [80, 80], [64, 91, 1], { head: -130, props: [['rect', 4, 72, 20, 20], ['circle', 50, 66, 5]] }),
  ],
  hipThrustEinbeinig: [
    P(41, 88, -135, [60, 60], [64, 91, 1], { leg2: [110, 100], head: -150, props: [['rect', 4, 72, 20, 20]] }),
    P(48, 74, -90, [80, 80], [64, 91, 1], { leg2: [125, 115], head: -130, props: [['rect', 4, 72, 20, 20]] }),
  ],
  hamstringSlides: [P(42, 77, -62, [80, 80], [60, 91, 1], { head: -90 }), P(42, 85, -80, [80, 80], [74, 91, 1], { head: -90, foot: 180 })],
  nordic: [kneel(46, 74, 180, [20, 150], 0, { props: [['rect', 22, 82, 8, 6]] }), kneel(57.3, 78.7, 135, [60, 120], -45, { props: [['rect', 22, 82, 8, 6]] })],
  abduktoren: [front(DOWN, { leg: [5, 0], label: 'von vorn', props: [['line', 38, 62, 62, 62]] }), front(DOWN, { leg: [42, 8], props: [['line', 38, 62, 62, 62]] })],
  adduktoren: [front(DOWN, { leg: [42, 8], label: 'von vorn', props: [['line', 38, 62, 62, 62]] }), front(DOWN, { leg: [5, 0], props: [['line', 38, 62, 62, 62]] })],
  wadenheben: [stand(), P(46, 55, 180, DOWN, [46, 87, 1], { foot: 38, label: 'Fersen hoch' })],
  wadenhebenEinbeinig: [stand([64, 50, -1], { leg2: [0, -85], props: [['line', 66, 16, 66, 92]] }), P(46, 55, 180, [64, 46, -1], [46, 87, 1], { foot: 38, leg2: [0, -85], props: [['line', 66, 16, 66, 92]] })],
  wadenhebenSitzend: [seated(180, [20, 80], [85, 0], { props: [...STOOL, ['rect', 48, 68, 12, 4]] }), seated(180, [20, 80], [98, 0], { foot: 38, props: [...STOOL, ['rect', 48, 64, 12, 4]] })],
  wadenBeinpresse: [
    P(40, 80, -155, [10, 60], [62, 56, -1], { foot: 225, props: [['line', 56, 50, 68, 62], ['line', 44, 84, 28, 52], ['line', 36, 84, 50, 84]], label: 'Fersen tief' }),
    P(40, 80, -155, [10, 60], [62, 56, -1], { foot: 270, props: [['line', 60, 46, 72, 58], ['line', 44, 84, 28, 52], ['line', 36, 84, 50, 84]], label: 'Fußspitzen drücken' }),
  ],
  // Rumpf
  beinhebenHang: [hangSide(DOWN), hangSide([92, 92], { foot: 180 })],
  beinhebenLiegend: [P(50, 88, -90, [86, 86], [96, 96], { foot: 180 }), P(50, 88, -90, [86, 86], [178, 178], { foot: 90 })],
  kabelCrunch: [kneel(40, 74, 172, [150, -150], 0, { props: cable(62, 2) }), kneel(40, 74, 112, [95, 160], 0, { head: 80, props: cable(62, 2) })],
  bauchmaschine: [seated(186, [150, -170]), seated(150, [120, 170], undefined, { head: 120 })],
  abWheel: [kneel(28, 72, 110, [54, 86, -1], 8, { hold: 'plate', head: 125 }), kneel(42.3, 77.7, 100, [60, 60], -50, { hold: 'plate', head: 100 })],
  plank: [P(38.3, 83, 97, [0, 90], [5, 87, 1], { foot: 0, head: 95 })],
  seitstuetz: [P(42, 82, 103, [0, 90], [9, 89, 1], { foot: 0, arm2: [180, 180], label: 'seitlich auf einem Unterarm' })],
  copenhagen: [P(44, 76, 106, [0, 90], [11, 67, 1], { arm2: [180, 180], leg2: [-70, -85], foot: 0, props: [['rect', 2, 68, 22, 4], ['line', 8, 72, 8, 92]], label: 'oberes Bein auf der Bank' })],
  hollow: [P(50, 88, -100, [-104, -104], [100, 100], { head: -110, foot: 90 })],
  pallof: [stand([12, 118], { label: 'Seil zieht von der Seite' }), stand([88, 90])],
  dragonFlagTuck: [
    df(34.2, 54.4, -20, [38, 168], { label: 'Knie an der Brust, auf den Schultern' }),
    df(46.4, 63.6, -55, [-165, 80], { label: 'langsam ablassen, Knie bleiben angezogen' }),
  ],
  dragonFlagNegativ: [df(34.2, 54.4, -20, [160, 160], { label: 'gestreckt oben' }), df(42.8, 59.8, -45, [135, 135], { label: 'als eine Linie ablassen' })],
  dragonFlag: [df(34.2, 54.4, -20, [160, 160]), df(49.2, 70.4, -76, [104, 104], { label: 'gestreckt knapp über der Bank' })],
  lSit: [support(180, FWD)],
  lSitTuck: [support(180, [112, -5], { foot: 90 })],
  lSitEinBein: [support(180, FWD, { leg2: [112, -5], foot2: 90 })],
  vSit: [support(202, [138, 138], { foot: 200 })],
  frontLeverTuck: [lever([-130, 95])],
  frontLeverAdvTuck: [lever([175, 92])],
  frontLeverEinBein: [lever(FWD, [-130, 95])],
  frontLeverStraddle: [lever([80, 80], [100, 100])],
  frontLever: [lever(FWD)],
} satisfies Record<string, Pose[]>

export type FigureId = keyof typeof FIGURES
