import type { Limb, Pose, Prop, Reach } from './figure.ts'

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
const WALL_R: Prop[] = [['line', 72, 4, 72, 92]]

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
const handstand = (extra: Extra = {}) => P(58, 44, 0, [58, 92, 1], [180, 180], { foot: 90, ...extra })
const cable = (x: number, y: number): Prop[] => [['cable', x, y]]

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
  dips: [
    H(50, 58, 176, DOWN, [5, -70], { props: [['line', 34, 58, 66, 58], ['line', 40, 58, 40, 92], ['line', 60, 58, 60, 92]] }),
    H(50, 58, 160, [-100, 0], [5, -70], { props: [['line', 34, 58, 66, 58], ['line', 40, 58, 40, 92], ['line', 60, 58, 60, 92]] }),
  ],
  liegestuetz: [plankTop(), plankLow()],
  liegestuetzErhoeht: [
    P(42, 68, 90, [66, 92, -1], [10, 69, 1], { foot: 0, props: [['rect', 2, 74, 18, 18]] }),
    P(45, 71, 76, [66, 92, -1], [11, 69, 1], { foot: 0, props: [['rect', 2, 74, 18, 18]] }),
  ],
  archer: [
    P(50, 62, 180, [20, -20], [4, 0], { sw: 9, hw: 5, floor: false, arm2: [-95, -95], label: 'von oben: ein Arm gestreckt' }),
    plankTop(),
    plankLow(),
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
  handstand: [handstand({ props: WALL_R, head: 0 })],
  handstandBrust: [handstand({ props: [['line', 46, 4, 46, 92]], foot: -90, head: 0 })],
  handstandFrei: [handstand({ head: 0 })],
  hspu: [handstand({ props: WALL_R, head: 0 }), P(58, 56, 0, [58, 92, 1], [180, 180], { props: WALL_R, head: 0 })],
  wallWalk: [
    plankTop({ props: [['line', 6, 4, 6, 92]] }),
    P(28, 47, 30, [40, 92, -1], [11, 19, 1], { foot: -90, head: 20, props: [['line', 6, 4, 6, 92]] }),
  ],
  plancheLean: [plankTop({ label: 'normaler Stütz' }), P(41, 74, 100, [56, 92, -1], [9, 84, 1], { foot: 0, head: 100, label: 'Schultern vor die Hände' })],
  plancheTuck: [P(46, 70, 100, [58, 92, 1], [30, -80], { foot: -90, head: 100 })],
  plancheAdvTuck: [P(44, 68, 90, [58, 92, 1], [-20, -90], { foot: -90, head: 100 })],
  planche: [P(44, 70, 90, [59, 92, 1], [-90, -90], { foot: -90, head: 100 })],
  // Ziehen
  klimmzug: [hang([155, 155], { label: 'von vorn' }), hang([60, 180])],
  chinup: [H(58, 14, 180, [180, 180], [3, 0], { sw: 8, hw: 4, floor: false, props: BAR_FRONT, label: 'von vorn, enger Untergriff' }), H(58, 14, 180, [12, 180], [3, 0], { sw: 8, hw: 4, floor: false, props: BAR_FRONT })],
  muscleUp: [
    hang([155, 155], { label: 'Hang' }),
    hang([60, 180], { label: 'hoch ziehen' }),
    H(58, 44, 180, DOWN, [3, 0], { sw: 8, hw: 4, floor: false, props: [['line', 20, 44, 80, 44]], label: 'Stütz über der Stange' }),
  ],
  archerKlimmzug: [hang([155, 155], { label: 'von vorn' }), hang([60, 180], { arm2: [-106, -106] })],
  klimmzugNegativ: [hang([60, 180], { label: 'oben einsteigen' }), hang([110, 170], { label: 'langsam ablassen' }), hang([155, 155])],
  scapula: [hang([155, 155], { label: 'locker hängen' }), hang([149, 149], { label: 'Schultern nach unten ziehen' })],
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
  dragonFlag: [
    P(34.2, 54.4, -20, [-95, -95], [160, 160], { head: -90, foot: 90, props: [['rect', 6, 80, 44, 3], ['line', 12, 83, 12, 92], ['line', 44, 83, 44, 92]] }),
    P(48.6, 68.8, -70, [-95, -95], [110, 110], { head: -90, foot: 90, props: [['rect', 6, 80, 44, 3], ['line', 12, 83, 12, 92], ['line', 44, 83, 44, 92]] }),
  ],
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
