import type { Limb, Pose, Prop, Reach } from './figure.ts'

/**
 * Skizzen für die Pole-Übungen (Format wie flexFigures.ts: Blickrichtung rechts, Bild 100 × 100, Boden bei 92).
 * `FIGURES` sind die Haltungen (ein bis drei Bilder je Skizze), `FIGURE_OF` ordnet jeder Übung eine Skizze zu;
 * eine Übung darf auch auf eine Skizze aus flexFigures.ts zeigen.
 */
type L = Limb | Reach
type Extra = Partial<Omit<Pose, 'at' | 'torso' | 'arm'>>

/** Haltung mit fester Hüfte */
export const P = (x: number, y: number, torso: number, arm: L, leg: L, extra: Extra = {}): Pose => ({ at: ['hip', x, y], torso, arm, leg, ...extra })
/** Haltung, die an der vorderen Hand hängt oder stützt */
export const H = (x: number, y: number, torso: number, arm: Limb, leg: L, extra: Extra = {}): Pose => ({ at: ['hand', x, y], torso, arm, leg, ...extra })

/** die Pole-Stange als senkrechte Linie bei x */
export const POLE = (x: number): Prop[] => [['line', x, 2, x, 92]]

const STAND: Reach = [46, 91, 1]
/** Klimmzugstange von der Seite: ein Punkt an der Hand */
const BAR = (y: number): Prop[] => [['circle', 50, y, 1.6]]
/** Hängen an der Klimmzugstange, die Beine leicht nach hinten angewinkelt */
const hang = (leg: L, extra: Extra = {}) => H(50, 14, 180, [180, 180], leg, { floor: false, props: BAR(14), ...extra })
const HANG_LEGS: Limb = [15, -45]
/** zurückgelehnt an der Pole, die Füße am Fuß der Pole, die Arme lang */
const leanBack = (label?: string) => P(40, 62, -166, [58, 40, 1], [55, 91, 1], { props: POLE(58), label })
/** Stand seitlich an der Pole im Invert-Griff */
const invertGrip = (label?: string) => P(46, 59, 180, [56, 32, -1], STAND, { arm2: [56, 40, -1], props: POLE(56), label })
/** Tuck an der Pole: gebeugte Arme, Knie an der Brust */
const tuck = (label?: string) => P(48, 54, -160, [56, 30, -1], [115, 5], { arm2: [56, 38, -1], foot: 30, props: POLE(56), label })
/** Rückenlage mit dem Kopf an der Pole, die Hände greifen über dem Kopf */
const floorStart = (label?: string) => P(60, 87, -90, [22, 80, 1], [78, 91, 1], { head: -90, props: POLE(22), label })
const floorTuck = (label?: string) => P(49.8, 67.3, -35, [22, 80, 1], [-75, 170], { head: -90, foot: 170, props: POLE(22), label })
/** Stand im Split Grip: obere Hand zieht, untere drückt */
const splitStand = (label?: string) => P(44, 59, 180, [60, 16, 1], STAND, { arm2: [60, 52, 1], props: POLE(60), label })
/** kopfüber im Butterfly: unterer Arm gestreckt, ein Fuß an der Pole */
const butterfly = (label?: string) => P(46, 40, 20, [58, 84, 1], [58, 12, -1], { arm2: [58, 46, -1], leg2: [-110, -110], foot: 180, foot2: -110, head: 20, props: POLE(58), label })
const standFree = (arm: L, label?: string) => P(46, 59, 180, arm, STAND, { label })

export const FIGURES: Record<string, Pose[]> = {
  // an der Pole: Schultern, Griff und Zug
  pcAktivierung: [
    P(46, 61, 180, [58, 16.5, 1], STAND, { props: POLE(58), label: 'Arme gestreckt, Schultern steigen' }),
    P(46, 58, 180, [58, 16.5, 1], STAND, { props: POLE(58), label: 'Schulterblätter nach unten ziehen' }),
  ],
  pcGriffHalt: [leanBack('zurücklehnen, fest zudrücken')],
  pcRow: [leanBack('Arme lang'), P(50, 61, -175, [58, 40, 1], [55, 91, 1], { props: POLE(58), label: 'Brust zur Pole ziehen' })],
  pcPoleHold: [P(50, 54, 180, [58, 26, -1], [100, 10], { arm2: [58, 32, -1], foot: 30, props: POLE(58), label: 'Arme gebeugt, Füße gelöst' })],
  pcInvertedRow: [
    P(48, 82, -140, [56, 58, 1], [70, 91, 1], { head: -140, props: POLE(56), label: 'Hüfte heben, Arme lang' }),
    P(50, 74, -150, [56, 56, 1], [70, 91, 1], { head: -150, props: POLE(56), label: 'Brust zur Pole ziehen' }),
  ],
  pcPullUp: [
    P(50, 56, 180, [58, 9, 1], [20, -10], { arm2: [58, 14, 1], foot: 40, props: POLE(58), label: 'lang hängen, Schultern aktiv' }),
    P(50, 44, 180, [58, 14, 1], [20, -10], { arm2: [58, 19, 1], foot: 40, props: POLE(58), label: 'Kinn auf Höhe der Hände' }),
  ],
  pcClimb: [P(50, 52, 180, [58, 22, 1], [58, 66, 1], { arm2: [58, 27, 1], leg2: [58, 72, 1], foot: 0, foot2: 0, props: POLE(58), label: 'Knie und Füße klemmen' })],
  pcClimbPull: [
    P(50, 60, 180, [58, 13.5, 1], [58, 76, 1], { arm2: [58, 18, 1], leg2: [58, 82, 1], foot: 0, foot2: 0, props: POLE(58), label: 'Arme strecken, Beine führen' }),
    P(50, 50, 180, [58, 20, 1], [58, 66, 1], { arm2: [58, 25, 1], leg2: [58, 72, 1], foot: 0, foot2: 0, props: POLE(58), label: 'mit den Armen hochziehen' }),
  ],
  pcPikeClimb: [
    P(42, 88, 180, [54, 56, -1], [90, 90], { arm2: [54, 62, -1], foot: 180, props: POLE(54), label: 'Pole zwischen den Beinen' }),
    P(44, 72, 175, [54, 36, -1], [92, 92], { arm2: [54, 42, -1], foot: 180, props: POLE(54), label: 'Hand über Hand, Beine gestreckt' }),
  ],
  pcPantera: [P(46, 56, 180, [56, 12, 1], [78, 78], { arm2: [56, 22, 1], foot: 170, props: POLE(56), label: 'nur die Arme klettern' })],
  // an der Pole: Tucks und Invert-Vorstufen
  pcKneeTuck: [invertGrip('Pole an der Hüfte'), tuck('Knie zur Brust, Arme gebeugt')],
  pcStraddleLift: [
    invertGrip('Pole an der Hüfte'),
    P(48, 54, -160, [56, 30, -1], [105, 105], { arm2: [56, 38, -1], foot: 105, props: POLE(56), label: 'Beine gestreckt in die Grätsche' }),
  ],
  pcPoleSit: [P(52, 52, 180, [120, 120], [70, 40], { arm2: [54, 34, -1], leg2: [80, 50], foot: 60, foot2: 60, props: POLE(54), label: 'Oberschenkel klemmen' })],
  pcPoleCrunch: [
    P(52, 52, 180, [54, 32, -1], [70, 40], { leg2: [80, 50], foot: 60, foot2: 60, props: POLE(54), label: 'Pole Sit' }),
    P(52, 52, -125, [54, 40, 1], [70, 40], { leg2: [80, 50], foot: 60, foot2: 60, head: -125, props: POLE(54), label: 'zurücklehnen und aufrichten' }),
  ],
  pcFloorTuck: [floorStart('Hände greifen über dem Kopf'), floorTuck('Becken einrollen, Hüfte heben')],
  pcFloorV: [
    floorTuck('über den Tuck nach oben'),
    P(42.2, 63.8, -15, [22, 80, 1], [-108, -108], { leg2: [-135, -135], head: -90, foot: -108, foot2: -135, props: POLE(22), label: 'Beine gestreckt ins V' }),
  ],
  pcInvertNeg: [
    P(54, 36, 15, [58, 46, 1], [100, 100], { leg2: [-100, -100], foot: 100, foot2: -100, head: 15, props: POLE(58), label: 'Hüfte hoch, Beine gegrätscht' }),
    P(48, 56, -160, [58, 34, -1], [110, 10], { arm2: [58, 42, -1], foot: 30, props: POLE(58), label: 'langsam senken' }),
  ],
  // an der Pole: Split Grip, Flag, Shoulder Mount
  pcSplitKnee: [P(44, 75, 180, [58, 34, 1], [0, -90], { arm2: [58, 66, 1], foot: -90, props: POLE(58), label: 'oben ziehen, unten drücken' })],
  pcSplitGrip: [
    splitStand('oben ziehen, unten drücken'),
    P(44, 56, 180, [60, 14, 1], [100, 10], { arm2: [60, 50, 1], foot: 30, props: POLE(60), label: 'Füße lösen' }),
  ],
  pcFlag: [
    P(44, 42, 90, [78, 22, -1], [60, -100], { arm2: [78, 62, 1], foot: -100, head: 90, props: POLE(78), label: 'Tuck: Rumpf waagerecht' }),
    P(44, 42, 90, [78, 22, -1], [-80, -80], { arm2: [78, 62, 1], leg2: [-105, -105], foot: -80, foot2: -105, head: 90, props: POLE(78), label: 'gestreckt und gegrätscht' }),
  ],
  pcHandspringKick: [
    P(52, 59, 180, [68, 17, 1], [52, 91, 1], { arm2: [68, 54, 1], props: POLE(68), label: 'Arme fest im Griff' }),
    P(50, 54, 140, [68, 22, 1], [53, 89, 1], { arm2: [68, 56, 1], leg2: [-130, -130], foot2: -130, head: 140, props: POLE(68), label: 'Schwungbein gestreckt nach oben' }),
  ],
  pcSmTabletop: [
    P(40, 80, 178, [31, 42, 1], [62, 91, 1], { props: POLE(30), label: 'Pole auf der Schulter' }),
    P(56, 66, -90, [30, 50, 1], [60, 0], { head: -120, props: POLE(30), label: 'Hüfte heben, Füße am Boden' }),
  ],
  pcSmFloorTuck: [
    P(40, 86, 178, [31, 48, 1], [62, 91, 1], { props: POLE(30), label: 'im Sitzen, Pole auf der Schulter' }),
    P(42, 76, -172, [31, 40, 1], [110, 10], { foot: 30, props: POLE(30), label: 'erst die Hüfte, dann die Knie' }),
  ],
  pcSmTuck: [
    P(46, 59, 180, [41, 16, -1], STAND, { props: POLE(40), label: 'Rücken zur Pole, Cup Grip' }),
    P(47, 54, -170, [40, 14, -1], [110, 10], { foot: 30, props: POLE(40), label: 'Knie zur Brust' }),
  ],
  // an der Pole: kopfüber
  pcCaterpillar: [P(52, 40, 5, [56, 86, 1], [178, 178], { arm2: [56, 64, -1], foot: 180, head: 5, props: POLE(56), label: 'unterer Arm stützt, Beine klemmen' })],
  pcButterfly: [butterfly('unten drücken, oben ziehen')],
  pcAyesha: [
    P(46, 40, 20, [58, 84, 1], [58, 12, -1], { arm2: [58, 46, -1], leg2: [-110, -110], foot: 180, foot2: -110, head: 20, props: POLE(58), label: 'Extended Butterfly' }),
    P(46, 40, 20, [58, 84, 1], [58, 10, -1], { arm2: [58, 46, -1], leg2: [58, 18, -1], foot: 180, foot2: 180, head: 20, props: POLE(58), label: 'Pike: beide Füße an der Pole' }),
  ],
  pcLegHang: [P(50, 44, 10, [54, 52, 1], [165, -70], { arm2: [54, 60, 1], leg2: [-105, -105], foot: -70, foot2: -105, head: 10, props: POLE(54), label: 'Kniekehle klemmt, Hände sichern' })],
  // an der Pole: Beine und Kontaktpunkte
  pcCrucifix: [
    P(52, 50, 180, [54, 30, -1], [15, -15], { leg2: [25, -22], foot: 0, foot2: 0, props: POLE(54), label: 'Innenseiten der Knie klemmen' }),
    P(40, 60, -170, [54, 34, 1], [54, 74, 1], { leg2: [54, 80, 1], foot: 0, foot2: 0, props: POLE(54), label: 'Hüfte nach hinten unten' }),
  ],
  pcKneeHookFloor: [P(46, 82, -80, [85, 88], [125, -15], { leg2: [70, 91, -1], head: -90, foot: -15, props: POLE(60), label: 'Kniekehle zieht, Hüfte heben' })],
  pcSupermanFloor: [P(52, 87, -100, [-100, -100], [95, 95], { arm2: [82, 82], foot: 95, head: -110, props: POLE(58), label: 'Oberschenkel klemmen, Brust heben' })],
  // Klimmzugstange
  pcBarHang: [hang(HANG_LEGS, { label: 'Arme gestreckt, Schulterblätter nach unten' })],
  pcBarPullUp: [hang(HANG_LEGS), H(50, 14, 180, [20, -175], HANG_LEGS, { floor: false, props: BAR(14), label: 'Kinn über die Stange' })],
  pcBarKnee: [hang(HANG_LEGS), hang([100, 5], { foot: 40, label: 'Knie zur Brust, Becken einrollen' })],
  pcBarLeg: [hang(HANG_LEGS), hang([90, 90], { foot: 180, label: 'Beine gestreckt heben' })],
  // Widerstandsband
  pcBandApart: [P(50, 60, 180, [90, 90], [3, 0], { sw: 9, hw: 4, props: [['line', 17, 36, 83, 36]], label: 'von vorn: Band auseinanderziehen' })],
  pcBandRotation: [
    P(50, 60, 180, [0, -70], [3, 0], { sw: 9, hw: 4, arm2: [-4, 4], props: [['line', 8, 50, 47.7, 52.1], ['line', 8, 44, 8, 56]], label: 'von vorn: Ellbogen am Körper, Handtuch darunter' }),
    P(50, 60, 180, [0, 80], [3, 0], { sw: 9, hw: 4, arm2: [-4, 4], props: [['line', 8, 50, 70.8, 50.1], ['line', 8, 44, 8, 56]], label: 'Unterarm nach außen drehen' }),
  ],
  pcBandLat: [
    P(46, 59, 180, [112, 112], STAND, { props: [['band', 88, 8]], label: 'Arme gestreckt' }),
    P(46, 59, 180, [15, 15], STAND, { props: [['band', 88, 8]], label: 'zu den Oberschenkeln ziehen' }),
  ],
  pcBandRow: [
    P(46, 59, 180, [85, 85], STAND, { props: [['band', 90, 44]], label: 'Arme lang' }),
    P(46, 59, 180, [-40, 90], STAND, { props: [['band', 90, 44]], label: 'Ellbogen eng nach hinten' }),
  ],
  pcBandPulldown: [
    P(50, 59, 180, [53, 27, 1], [50, 91, 1], { props: [['band', 22, 6]], label: 'Hände neben dem Ohr' }),
    P(50, 59, 172, [60, 48, 1], [50, 91, 1], { props: [['band', 22, 6]], label: 'Ellbogen zu den Rippen, Bauch einrollen' }),
  ],
  // am Boden
  pcReverseCrunch: [
    P(50, 87, -90, [85, 88], [180, 90], { head: -90, foot: 180 }),
    P(46, 80, -70, [85, 88], [-150, 100], { head: -90, foot: 180, label: 'Becken einrollen, Hüfte heben' }),
  ],
  pcLiegestuetz: [
    P(43.4, 76.2, 110, [66, 92, -1], [13.3, 87.1, 1], { foot: 0, head: 100 }),
    P(42, 84, 95, [64, 92, 1], [11, 88, 1], { foot: 0, head: 90, label: 'Brust knapp über dem Boden' }),
  ],
  pcPikePushUp: [
    P(42, 64, 56, [81.5, 91.5, -1], [25, 91, 1], { foot: 20, head: 56, label: 'Hüfte hoch' }),
    P(40, 66, 66, [73, 91.5, 1], [23, 91, 1], { foot: 20, head: 66, label: 'Kopf vor den Händen senken' }),
  ],
  pcPlankTap: [P(38.3, 83, 97, [0, 90], [5, 87, 1], { arm2: [57, 78, 1], foot: 0, head: 95, label: 'Unterarmstütz: Hand tippt an die Schulter' })],
  pcSeitstuetzBein: [P(42, 82, 103, [0, 90], [9, 89, 1], { arm2: [180, 180], leg2: [-80, -80], foot: 0, foot2: -80, label: 'oberes Bein heben' })],
  pcSquat: [standFree([85, 85]), P(38, 76, 150, [85, 85], [50, 91, 1], { label: 'Fersen bleiben am Boden' })],
  pcLunge: [standFree([20, -40]), P(46, 74, 180, [20, -40], [62, 91, 1], { leg2: [-20, -95], foot2: 0, label: 'hinteres Knie knapp über dem Boden' })],
  pcBridgeOne: [P(46, 77.5, -64.5, [50, 64, -1], [70, 91, 1], { leg2: [-170, 100], foot2: 150, head: -95, label: 'ein Knie zur Brust, Becken waagerecht' })],
  pcAddSqueeze: [P(48, 87, -90, [85, 88], [68, 91, 1], { head: -90, props: [['circle', 58, 77, 3]], label: 'Kissen zwischen den Knien drücken' })],
  pcUnterarm: [standFree([0, 90], 'Ellbogen am Körper, Unterarm nach vorn')],
}

export const FIGURE_OF: Record<string, string> = {
  'flex-pole-schulter-aktivierung': 'pcAktivierung',
  'flex-pole-griff-halt': 'pcGriffHalt',
  'flex-pole-hold': 'pcPoleHold',
  'flex-pole-standing-rows': 'pcRow',
  'flex-pole-row-einarmig': 'pcRow',
  'flex-pole-inverted-rows': 'pcInvertedRow',
  'flex-pole-pull-up-negativ': 'pcPullUp',
  'flex-pole-pull-ups': 'pcPullUp',
  'flex-pole-climbing-pull-ups': 'pcClimbPull',
  'flex-pole-spinning-pull-ups': 'pcPullUp',
  'flex-pole-pike-climbs': 'pcPikeClimb',
  'flex-pole-pantera-climbs': 'pcPantera',
  'flex-pole-knee-tucks': 'pcKneeTuck',
  'flex-pole-straddle-lift': 'pcStraddleLift',
  'flex-pole-crunches': 'pcPoleCrunch',
  'flex-pole-floor-invert-tucks': 'pcFloorTuck',
  'flex-pole-floor-inverted-v': 'pcFloorV',
  'flex-pole-tuck-negativ': 'pcKneeTuck',
  'flex-pole-invert-negativ': 'pcInvertNeg',
  'flex-pole-aerial-knee-tucks': 'pcKneeTuck',
  'flex-pole-split-grip-assistiert': 'pcSplitKnee',
  'flex-pole-split-grip-hold': 'pcSplitGrip',
  'flex-pole-split-grip-leg-lift': 'pcSplitGrip',
  'flex-pole-tuck-flag': 'pcFlag',
  'flex-pole-iron-x-negativ': 'pcFlag',
  'flex-pole-handspring-kick': 'pcHandspringKick',
  'flex-pole-shoulder-mount-tabletop': 'pcSmTabletop',
  'flex-pole-floor-shoulder-mount-tucks': 'pcSmFloorTuck',
  'flex-pole-shoulder-mount-knee-tucks': 'pcSmTuck',
  'flex-pole-shoulder-mount-negativ': 'pcInvertNeg',
  'flex-pole-caterpillar-stuetz': 'pcCaterpillar',
  'flex-pole-caterpillar-pull-ups': 'pcCaterpillar',
  'flex-pole-butterfly-boden': 'pcButterfly',
  'flex-pole-butterfly-hueftlift': 'pcButterfly',
  'flex-pole-ayesha-vorstufe': 'pcAyesha',
  'flex-pole-climb-hold': 'pcClimb',
  'flex-pole-climbs': 'pcClimb',
  'flex-pole-sit-hold': 'pcPoleSit',
  'flex-pole-crucifix-hold': 'pcCrucifix',
  'flex-pole-crucifix-squats': 'pcCrucifix',
  'flex-pole-kniekehle-boden': 'pcKneeHookFloor',
  'flex-pole-leg-hang-gesichert': 'pcLegHang',
  'flex-pole-superman-boden': 'pcSupermanFloor',
  'flex-pole-dead-hang': 'pcBarHang',
  'flex-pole-scapula-pull-ups': 'pcBarHang',
  'flex-pole-klimmzug-negativ': 'pcBarPullUp',
  'flex-pole-klimmzug': 'pcBarPullUp',
  'flex-pole-hanging-knee-raises': 'pcBarKnee',
  'flex-pole-hanging-leg-raises': 'pcBarLeg',
  'flex-pole-band-pull-apart': 'pcBandApart',
  'flex-pole-band-aussenrotation': 'pcBandRotation',
  'flex-pole-band-lat-zug': 'pcBandLat',
  'flex-pole-band-rows': 'pcBandRow',
  'flex-pole-sm-band-pulldown': 'pcBandPulldown',
  'flex-pole-reverse-crunches': 'pcReverseCrunch',
  'flex-pole-liegestuetz': 'pcLiegestuetz',
  'flex-pole-pike-push-ups': 'pcPikePushUp',
  'flex-pole-plank-taps': 'pcPlankTap',
  'flex-pole-seitstuetz-bein': 'pcSeitstuetzBein',
  'flex-pole-kniebeugen': 'pcSquat',
  'flex-pole-ausfallschritte': 'pcLunge',
  'flex-pole-bruecke-einbeinig': 'pcBridgeOne',
  'flex-pole-adduktoren-squeeze': 'pcAddSqueeze',
  'flex-pole-handgelenk-curls': 'pcUnterarm',
  'flex-pole-unterarm-drehen': 'pcUnterarm',
  'flex-pole-finger-strecker': 'pcUnterarm',
  'flex-pole-handtuch-wringen': 'pcUnterarm',
}
