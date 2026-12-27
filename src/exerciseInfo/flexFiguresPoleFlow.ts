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

/** lockerer äußerer Arm im Stand */
const LOOSE: Limb = [8, 20]

// Grundhaltungen
/** seitlich neben der Pole (sie läuft hinter der Figur durch), die innere Hand hält; `leg` ist das äußere Bein */
const sidePole = (leg: L, arm: L = LOOSE, extra: Extra = {}) => P(48, 59, 180, arm, leg, { arm2: [40, 42, 1], leg2: [48, 91, 1], foot2: 90, props: POLE(40), ...extra })
/** Pole Walk auf den Ballen, der innere Arm ist lang; `front` ist das vordere Bein */
const walk = (label: string, swap = false) =>
  P(46, 56, 180, LOOSE, swap ? [38, 87, 1] : [56, 87, 1], { arm2: [26, 28, 1], leg2: swap ? [56, 87, 1] : [38, 87, 1], foot: 38, foot2: 38, props: POLE(26), label })
/** Fireman-Haltung: beide Hände an der Pole, Knie gebeugt an der Pole */
const fireman = (label: string, y = 60) => P(44, y, 176, [58, y - 42, 1], [70, -15], { arm2: [58, y - 20, -1], foot: 10, props: POLE(58), label })
/** Chair-Haltung: Oberschenkel waagerecht */
const chair = (label: string) => P(44, 60, 178, [58, 18, 1], [90, 0], { arm2: [58, 46, -1], foot: 60, props: POLE(58), label })
/** Knie angezogen, Füße knapp über dem Boden */
const tuck = (label: string) => P(44, 64, 178, [60, 22, 1], [80, -10], { arm2: [60, 44, -1], foot: 20, props: POLE(60), label })
/** auf einem Knie neben der Pole, eine Hand hält */
const kneel = (label: string, pole = 58) => P(46, 74, 180, [pole, 45, -1], [62, 91, 1], { arm2: [10, 20], leg2: [0, -90], foot2: -90, props: POLE(pole), label })
/** Seitsitz am Boden, die hintere Hand stützt */
const sideSit = (label: string) => P(42, 86, 174, [56, 80, -1], [80, -95], { arm2: [31, 91, -1], foot: -90, label })
/** Passé auf dem Ballen von vorn; `arm` ist der Arm an der Pole */
const passe = (arm: L, pole: number, label: string, extra: Extra = {}) =>
  P(50, 54.5, 180, arm, [51, 69.5, 1], { sw: 9, hw: 3.5, arm2: [-35, 35], leg2: [0, 0], foot: -30, foot2: 0, props: POLE(pole), label, ...extra })

export const FIGURES: Record<string, Pose[]> = {
  // Beweglichkeit an der Pole
  pfBeinschwung: [sidePole([65, 65], LOOSE, { foot: 100 }), sidePole([-38, -38], LOOSE, { foot: 20 })],
  pfHueftkreisenPole: [
    P(44, 60, 170, [74, 36, -1], [56, 91, 1], { sw: 9, hw: 4.7, arm2: [-12, -5], leg2: [44, 91, -1], props: POLE(75), label: 'von vorn: Hüfte groß kreisen' }),
    P(56, 60, -170, [74, 36, -1], [56, 91, 1], { sw: 9, hw: 4.7, arm2: [-12, -5], leg2: [44, 91, -1], props: POLE(75), label: 'Schultern bleiben über den Füßen' }),
  ],
  pfHockePole: [
    P(46, 59, 180, [62, 40, -1], [48, 91, 1], { props: POLE(63) }),
    P(40, 80, 165, [62, 56, -1], [50, 91, 1], { props: POLE(63), label: 'Fersen am Boden, Gewicht von Fuß zu Fuß' }),
  ],
  pfBeinHalten: [
    sidePole([105, 105], [66, 54, -1], { foot: 105, label: 'Hand führt das Bein hoch' }),
    sidePole([98, 98], [120, 150], { foot: 98, label: 'Hand lösen, Bein bleibt oben' }),
  ],
  pfStandspagat: [P(38, 60, 75, [74, 74, 1], [38, 92, 1], { leg2: [-150, -150], foot2: -150, head: 75, props: POLE(75), label: 'hinteres Bein steigt, Hände wandern tiefer' })],
  pfSpagatPole: [
    P(50, 76, 180, [60, 58, -1], [80, 90, 1], { leg2: [20, 90, 1], foot: 150, foot2: -90, props: POLE(60), label: 'Hände an der Pole, langsam gleiten' }),
    P(50, 86, 180, [60, 66, -1], [87, 87], { leg2: [-87, -87], foot: 170, foot2: -90, props: POLE(60) }),
  ],
  pfJadeBoden: [
    P(55, 50, -90, [-90, -90], [55, 55], { arm2: [38, 40, 1], leg2: [-125, -125], head: -90, foot: 55, foot2: -125, floor: false, label: 'von oben: unteres Bein zum Kopf, oberes nach hinten' }),
  ],
  pfSeitspagatPole: [
    P(50, 74, 180, [52, 58, 1], [60, 60], { sw: 9, hw: 4, foot: 120, props: POLE(50), label: 'von vorn: Hände an der Pole' }),
    P(50, 86, 180, [52, 70, 1], [86, 86], { sw: 9, hw: 4, foot: 180, props: POLE(50), label: 'Füße gleiten nach außen' }),
  ],
  pfStraddleRuecken: [
    P(48, 87, -90, [85, 88], [178, 178], { head: -90, foot: 180, label: 'Rückenlage: Beine senkrecht, dann zum V öffnen' }),
    P(50, 40, 0, [49, 47, 1], [-125, -125], { sw: 8, hw: 4, foot: -125, floor: false, props: POLE(50), label: 'dieselbe Linie an der Pole: Inverted V' }),
  ],
  pfRueckbeugePole: [
    P(44, 59, 180, [38, 14, 1], [46, 91, 1], { props: POLE(36), label: 'Rücken zur Pole, Hände über dem Kopf' }),
    P(50, 60, -165, [38, 16, 1], [46, 91, 1], { head: -150, props: POLE(36), label: 'Hüfte vor, Brust nach vorn oben' }),
  ],
  pfKniendeRueckbeuge: [P(52, 74, -150, [34, 36, 1], [0, -90], { foot: -90, head: -130, props: POLE(33), label: 'Hüfte vor, Brust nach oben öffnen' })],
  pfBrustoeffnerPole: [P(30, 59, 92, [92, 92], [30, 91, 1], { head: 55, props: POLE(79), label: 'Brust sinkt zwischen den Armen' })],
  pfLatDehnung: [
    P(54, 60, -162, [31, 25, -1], [-20, -20], { sw: 8, hw: 2, arm2: [31, 50, 1], leg2: [-20, -20], foot: -90, props: POLE(31), label: 'von vorn: Hüfte weg von der Pole schieben' }),
  ],
  pfSchulterstreckung: [P(48, 62, 176, [31, 55, -1], [50, 91, 1], { props: POLE(30), label: 'Arme gestreckt hinter dem Körper, Knie beugen' })],
  pfSchulterAktiv: [
    P(46, 61, 180, [54, 15, 1], [48, 91, 1], { arm2: LOOSE, props: POLE(55), label: 'Schulter steigt zum Ohr' }),
    P(46, 58.5, 180, [54, 15, 1], [48, 91, 1], { arm2: LOOSE, props: POLE(55), label: 'Schulter aktiv nach unten ziehen' }),
  ],
  pfAussenrotation: [
    P(50, 60, 180, [0, 90], [3, 0], { sw: 9, hw: 4, arm2: [-3, -3], props: POLE(72.5), label: 'von vorn: Handrücken drückt gegen die Pole' }),
  ],
  // Point, Beinlinien und Füße
  pfBeineHoch: [
    P(48, 87, -90, [85, 88], [178, 178], { head: -90, foot: -90, label: 'Flex: Zehen zu dir' }),
    P(48, 87, -90, [85, 88], [178, 178], { head: -90, foot: 178, label: 'Point: Zehen lang' }),
  ],
  pfBeinWellen: [P(48, 87, -90, [85, 88], [178, 178], { leg2: [-150, 170], head: -90, foot: 178, foot2: 170, label: 'ein Bein beugt und streckt, das andere bleibt lang' })],
  pfTendu: [
    sidePole([22, 22], LOOSE, { foot: 50, label: 'Zehenspitze schleift nach vorn' }),
    sidePole([45, 45], LOOSE, { foot: 45, label: 'anheben und halten: vor, seit, rück' }),
  ],
  pfFersensitz: [
    P(40, 82, 178, [15, 15], [72, -90], { foot: 0, label: 'Zehen aufgestellt' }),
    P(40, 84.5, 178, [15, 15], [70, -90], { foot: -90, label: 'Fußrücken lang' }),
  ],
  pfFanKick: [
    P(46, 88, -160, [31, 91, -1], [128, 128], { foot: 128, label: 'zurücklehnen, Beine gestreckt' }),
    P(50, 84, 180, [20, 5], [125, 125], { sw: 8, hw: 4, leg2: [-150, -150], foot: 125, foot2: -150, label: 'von vorn: Beine fächern über die Mitte' }),
  ],
  // Technik: Gehen, Drehen, Schwung
  pfPoleWalk: [walk('auf den Ballen, Arm lang'), walk('Zehenspitze schleift nach vorn', true)],
  pfStepAround: [
    P(38, 60, -174, [64, 24, 1], [46, 91, 1], { sw: 9, hw: 4, arm2: [-5, 5], leg2: [40, 91, -1], props: POLE(64), label: 'von vorn: Arm lang, weglehnen' }),
    P(62, 60, 174, [5, -5], [60, 91, 1], { sw: 9, hw: 4, arm2: [36, 24, -1], leg2: [54, 91, -1], props: POLE(36), label: 'um die Pole herum ankommen' }),
  ],
  pfPirouette: [
    P(50, 54.5, 180, [68, 9, 1], [0, 0], { sw: 9, hw: 3.5, arm2: [-35, 35], foot: 0, foot2: 0, props: POLE(69), label: 'von vorn: Hand locker über dem Kopf' }),
    passe([68, 9, 1], 69, 'auf dem Ballen unter dem Arm drehen'),
  ],
  pfPassePole: [passe([72, 32, -1], 72.5, 'von vorn: Hand an der Pole'), passe([35, -35], 72.5, 'Hand lösen und halten')],
  pfBodyWave: [
    P(42, 60, 165, [61, 36, -1], [46, 91, 1], { props: POLE(61), label: 'erst die Brust zur Pole' }),
    P(52, 60, -168, [61, 36, -1], [45, 91, 1], { props: POLE(61), label: 'dann die Hüfte' }),
    P(40, 63, 160, [61, 38, -1], [46, 91, 1], { props: POLE(61), label: 'über den Po nach hinten auslaufen' }),
  ],
  pfSchwung: [
    P(44, 59, 180, [60, 17, 1], [46, 91, 1], { arm2: [60, 42, -1], props: POLE(60), label: 'obere Hand hoch, untere auf Brusthöhe' }),
    P(46, 59, 176, [60, 17, 1], [70, 60], { arm2: [60, 42, -1], leg2: [48, 91, 1], foot: 70, props: POLE(60), label: 'äußeres Bein schwingt weit' }),
  ],
  pfTuckHang: [tuck('Schultern tief, Füße knapp über dem Boden')],
  // Technik: Spins
  pfFireman: [fireman('Pole zwischen Knien und Knöcheln')],
  pfHookSpin: [
    P(44, 58, 172, [58, 16, 1], [85, -20], { arm2: [58, 38, -1], leg2: [-20, -100], foot: 0, foot2: -100, props: POLE(58), label: 'Front Hook: Kniekehle hakt von vorn ein' }),
    P(50, 58, -172, [40, 16, -1], [60, -30], { arm2: [40, 42, 1], leg2: [-70, 10], foot: 0, foot2: 30, props: POLE(40), label: 'Back Hook: rückwärts, Kniekehle hakt von hinten ein' }),
  ],
  pfChair: [chair('Oberschenkel waagerecht, Knie zusammen')],
  pfSpinFolge: [fireman('erster Spin'), walk('leise landen, weitergehen'), chair('zweiter Spin')],
  pfTempo: [
    P(48, 60, 176, [58, 20, 1], [100, -20], { arm2: [58, 40, -1], foot: 0, props: POLE(58), label: 'eng an der Pole: schneller' }),
    P(40, 60, -172, [58, 24, 1], [75, 75], { arm2: [58, 44, -1], leg2: [60, -20], foot: 75, foot2: 10, props: POLE(58), label: 'Bein lang, weglehnen: langsamer' }),
  ],
  // Technik: Balance, Übergänge, Kombinationen
  pfLeanAway: [
    P(56, 59, 180, [64, 40, -1], [60, 91, 1], { arm2: LOOSE, props: POLE(65) }),
    P(50, 61.3, -158, [65, 38, 1], [22, 22], { arm2: [20, 20], props: POLE(65), label: 'gestreckt weglehnen, Schulter bleibt tief' }),
  ],
  pfSpinBoden: [fireman('in der Drehung tiefer sinken', 65), kneel('weich auf ein Knie, eine Hand bleibt an der Pole')],
  pfBodenStand: [
    kneel('neben der Pole knien', 68),
    P(34, 60, 60, [68, 66, -1], [4, 4], { arm2: [20, 30], head: 60, props: POLE(68), label: 'Hüfte nach hinten oben, Beine strecken' }),
    P(46, 59, 180, [68, 34, -1], [48, 91, 1], { arm2: LOOSE, props: POLE(68), label: 'aufrollen bis in den Stand' }),
  ],
  pfKombi: [walk('gehen'), fireman('drehen'), kneel('zum Boden')],
  // Technik: Floorwork und Flow
  pfWelleBoden: [
    P(37, 84.5, 95, [70, 80], [70, -90], { foot: -90, head: 60, label: 'Po zu den Fersen' }),
    P(30, 74, 60, [85, 88], [0, -90], { foot: -90, head: 80, label: 'Brust taucht tief nach vorn' }),
    P(36, 74, 107, [0, 0], [0, -90], { foot: -90, head: 150, label: 'Arme strecken, zurückschieben' }),
  ],
  pfSeitsitz: [sideSit('Seitsitz, eine Hand stützt'), P(46, 74, 180, [20, 40], [0, -90], { foot: -90, label: 'Hüfte im Bogen hoch in den Kniestand' })],
  pfSchulterrolle: [
    P(40, 87, 168, [56, 74, -1], [62, 91, 1], { head: 150, label: 'Ohr zur Schulter neigen' }),
    P(50, 62, -20, [90, 90], [-100, -100], { head: -90, foot: -100, label: 'schräg über eine Schulter, nie über den Nacken' }),
  ],
  pfFlow: [walk('im Stand'), kneel('tief an der Pole'), sideSit('am Boden')],
  // Technik: dynamische Vorbereitung
  pfLandung: [
    P(46, 54, 180, [20, 40], [2, 2], { foot: 25, label: 'kleiner Sprung' }),
    P(40, 70, 150, [60, 80], [46, 91, 1], { label: 'Ballen, Ferse, Knie geben nach' }),
  ],
  pfLandungPole: [
    tuck('Knie anziehen, Füße knapp über dem Boden'),
    P(40, 72, 160, [60, 34, 1], [46, 91, 1], { arm2: [60, 50, -1], props: POLE(60), label: 'leise landen, Knie geben nach' }),
  ],
  pfRegrip: [
    P(43, 60, -172, [60, 30, 1], [54, 91, 1], { arm2: [60, 44, -1], props: POLE(60), label: 'leicht zurücklehnen, Füße am Boden' }),
    P(43, 60, -172, [150, 165], [54, 91, 1], { arm2: [60, 44, -1], props: POLE(60), label: 'obere Hand kurz lösen, neu greifen' }),
  ],
}

const id = (name: string) => `flex-polef-${name}`

export const FIGURE_OF: Record<string, string> = {
  [id('beinschwung')]: 'pfBeinschwung',
  [id('hueftkreisen-pole')]: 'pfHueftkreisenPole',
  [id('tiefe-hocke-pole')]: 'pfHockePole',
  [id('beinheben-halten-pole')]: 'pfBeinHalten',
  [id('standspagat-pole')]: 'pfStandspagat',
  [id('spagat-slide-pole')]: 'pfSpagatPole',
  [id('spagat-pole')]: 'pfSpagatPole',
  [id('jade-boden')]: 'pfJadeBoden',
  [id('seitspagat-pole')]: 'pfSeitspagatPole',
  [id('straddle-aktiv-rueckenlage')]: 'pfStraddleRuecken',
  [id('rueckbeuge-pole')]: 'pfRueckbeugePole',
  [id('kniende-rueckbeuge-pole')]: 'pfKniendeRueckbeuge',
  [id('brustoeffner-pole')]: 'pfBrustoeffnerPole',
  [id('lat-dehnung-pole')]: 'pfLatDehnung',
  [id('schulterstreckung-pole')]: 'pfSchulterstreckung',
  [id('schulter-aktivierung-pole')]: 'pfSchulterAktiv',
  [id('aussenrotation-pole')]: 'pfAussenrotation',
  [id('point-stufen')]: 'pfBeineHoch',
  [id('socke-an-aus')]: 'pfBeinWellen',
  [id('beinlinie-sitz')]: 'fussSitz',
  [id('beinlinien-pole')]: 'pfTendu',
  [id('sprunggelenk-band')]: 'therabandPoint',
  [id('zehendehnung-kniestand')]: 'pfFersensitz',
  [id('fan-kick-boden')]: 'pfFanKick',
  [id('pole-walk')]: 'pfPoleWalk',
  [id('step-around')]: 'pfStepAround',
  [id('richtungswechsel')]: 'pfStepAround',
  [id('pirouette')]: 'pfPirouette',
  [id('body-wave-pole')]: 'pfBodyWave',
  [id('momentum-schwung')]: 'pfSchwung',
  [id('spin-griff-tuck')]: 'pfTuckHang',
  [id('fireman-spin')]: 'pfFireman',
  [id('front-hook-spin')]: 'pfHookSpin',
  [id('back-hook-spin')]: 'pfHookSpin',
  [id('chair-spin')]: 'pfChair',
  [id('spin-folge')]: 'pfSpinFolge',
  [id('spinning-gewoehnung')]: 'pfFireman',
  [id('spinning-tempo')]: 'pfTempo',
  [id('spinning-pose-halten')]: 'pfChair',
  [id('spinning-pose-wechsel')]: 'pfSpinFolge',
  [id('balance-pole-loesen')]: 'pfPassePole',
  [id('lean-away')]: 'pfLeanAway',
  [id('boden-zu-stand')]: 'pfBodenStand',
  [id('spin-zu-boden')]: 'pfSpinBoden',
  [id('kombi-drei')]: 'pfKombi',
  [id('body-wave-boden')]: 'pfWelleBoden',
  [id('leg-waves')]: 'pfBeinWellen',
  [id('seitsitz-kniestand')]: 'pfSeitsitz',
  [id('schulterrolle')]: 'pfSchulterrolle',
  [id('bodenflow')]: 'pfSeitsitz',
  [id('flow-langsam')]: 'pfFlow',
  [id('flow-ebenen')]: 'pfFlow',
  [id('flow-frei')]: 'pfFlow',
  [id('landung-sprung')]: 'pfLandung',
  [id('regrip-stand')]: 'pfRegrip',
  [id('schwung-kontrolle')]: 'pfSchwung',
  [id('landung-pole')]: 'pfLandungPole',
  [id('sprung-tuck')]: 'pfLandungPole',
}
