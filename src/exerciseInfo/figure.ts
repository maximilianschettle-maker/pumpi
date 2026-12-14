// Strichfigur für die Übungs-Skizzen. Eine Haltung besteht aus Winkeln, die Gelenke werden daraus berechnet.
// Winkel in Grad: 0 = nach unten, 90 = nach rechts (Blickrichtung), 180 = nach oben, −90 = nach links.

/** Oberarm und Unterarm bzw. Oberschenkel und Unterschenkel, jeweils als absolute Richtung */
export type Limb = [number, number]
/**
 * Ziel statt Winkel: Hand bzw. Fuß soll an diesem Punkt landen, das Gelenk dazwischen knickt
 * je nach Vorzeichen zur einen oder anderen Seite. Liegt der Punkt zu weit weg, zeigt das Glied gestreckt dorthin.
 */
export type Reach = [number, number, 1 | -1]

export type Prop =
  | ['line', number, number, number, number]
  | ['rect', number, number, number, number]
  | ['circle', number, number, number]
  /** Seil von einem festen Punkt zur Hand */
  | ['cable', number, number]
  /** Band von einem festen Punkt zu beiden Händen */
  | ['band', number, number]

export interface Pose {
  /** Fixpunkt der Figur: Hüfte, der vordere Fuß oder die vordere Hand */
  at: ['hip' | 'foot' | 'hand', number, number]
  /** Richtung Hüfte → Schultern; 180 = aufrecht */
  torso: number
  /** Richtung Schultern → Kopf; fehlt: wie der Rumpf */
  head?: number
  arm: Limb | Reach
  /** zweiter Arm; fehlt: wie der erste, in der Frontansicht gespiegelt */
  arm2?: Limb | Reach
  leg: Limb | Reach
  leg2?: Limb | Reach
  /** Richtung des Fußes; fehlt: 90 (flach nach vorn) */
  foot?: number
  foot2?: number
  /** halbe Schulter- und Hüftbreite; größer 0 heißt Ansicht von vorn (oder von oben) */
  sw?: number
  hw?: number
  /** was die Hände halten: Kurzhanteln, Hantelscheibe (Langhantel von der Seite), Stange zwischen den Händen */
  hold?: 'db' | 'plate' | 'bar'
  /** Langhantel auf den Schultern: hinten oder vorn */
  yoke?: 'back' | 'front'
  props?: Prop[]
  /** falsch: kein Boden (Hängen, Ansicht von oben) */
  floor?: boolean
  /** Text unter dem Bild */
  label?: string
}

export const SIZE = { torso: 24, upperArm: 12, forearm: 12, thigh: 16, shin: 16, head: 4.5, neck: 2, foot: 5 }
/** Höhe des Bodens im Bild (100 × 100) */
export const FLOOR = 92

export type Point = [number, number]

const rad = (deg: number) => (deg * Math.PI) / 180
const step = ([x, y]: Point, angle: number, length: number): Point => [x + Math.sin(rad(angle)) * length, y + Math.cos(rad(angle)) * length]
const back = (p: Point, angle: number, length: number): Point => step(p, angle, -length)

export interface Joints {
  head: Point
  /** Mitte der Schultern */
  neck: Point
  /** Mitte der Hüfte */
  hip: Point
  arms: { shoulder: Point; elbow: Point; hand: Point }[]
  legs: { hip: Point; knee: Point; ankle: Point; toe: Point }[]
  front: boolean
}

/** Zwei Glieder von `from` aus: per Winkel oder zum Ziel hin geknickt. Liefert Gelenk und Ende. */
function chain(from: Point, limb: Limb | Reach, a: number, b: number): [Point, Point] {
  if (limb.length === 2) {
    const mid = step(from, limb[0], a)
    return [mid, step(mid, limb[1], b)]
  }
  const [tx, ty, bend] = limb
  const dx = tx - from[0]
  const dy = ty - from[1]
  const full = Math.hypot(dx, dy) || 0.001
  const d = Math.min(full, a + b - 0.01)
  const ux = dx / full
  const uy = dy / full
  const along = (a * a - b * b + d * d) / (2 * d)
  const off = Math.sqrt(Math.max(0, a * a - along * along)) * bend
  // zeigt das Glied nach unten, knickt es bei +1 nach rechts
  const mid: Point = [from[0] + ux * along + uy * off, from[1] + uy * along - ux * off]
  return [mid, [from[0] + ux * d, from[1] + uy * d]]
}

const isReach = (l: Limb | Reach): l is Reach => l.length === 3
const mirror = (l: Limb | Reach, axis: number): Limb | Reach => (isReach(l) ? [2 * axis - l[0], l[1], l[2] === 1 ? -1 : 1] : [-l[0], -l[1]])

/** Rechnet die Gelenkpunkte einer Haltung aus. Index 0 ist die vordere (bzw. rechte) Seite. */
export function joints(pose: Pose): Joints {
  const sw = pose.sw ?? 0
  const hw = pose.hw ?? (sw > 0 ? sw * 0.6 : 0)
  const front = sw > 0
  // quer zum Rumpf: bei aufrechtem Rumpf nach rechts
  const side = pose.torso - 90

  const [kind, ax, ay] = pose.at
  let hip: Point
  if (kind === 'hip') hip = [ax, ay]
  else if (kind === 'foot') {
    const leg = pose.leg as Limb
    hip = step(back(back([ax, ay], leg[1], SIZE.shin), leg[0], SIZE.thigh), side, -hw)
  } else {
    const arm = pose.arm as Limb
    hip = back(step(back(back([ax, ay], arm[1], SIZE.forearm), arm[0], SIZE.upperArm), side, -sw), pose.torso, SIZE.torso)
  }
  const neck = step(hip, pose.torso, SIZE.torso)
  const head = step(neck, pose.head ?? pose.torso, SIZE.neck + SIZE.head)
  // gespiegelt wird an der Körpermitte
  const arms = [pose.arm, pose.arm2 ?? (front ? mirror(pose.arm, neck[0]) : pose.arm)]
  const legs = [pose.leg, pose.leg2 ?? (front ? mirror(pose.leg, hip[0]) : pose.leg)]
  const feet = [pose.foot ?? 90, pose.foot2 ?? (front ? -(pose.foot ?? 90) : (pose.foot ?? 90))]

  return {
    head,
    neck,
    hip,
    front,
    arms: arms.map((limb, i) => {
      const shoulder = step(neck, side, i === 0 ? sw : -sw)
      const [elbow, hand] = chain(shoulder, limb, SIZE.upperArm, SIZE.forearm)
      return { shoulder, elbow, hand }
    }),
    legs: legs.map((limb, i) => {
      const start = step(hip, side, i === 0 ? hw : -hw)
      const [knee, ankle] = chain(start, limb, SIZE.thigh, SIZE.shin)
      return { hip: start, knee, ankle, toe: step(ankle, feet[i], SIZE.foot) }
    }),
  }
}

/** Rahmen, in dem alle Gelenke liegen: zum Prüfen, dass nichts aus dem Bild ragt. */
export function bounds(j: Joints): { minX: number; minY: number; maxX: number; maxY: number } {
  const pts: Point[] = [j.head, j.neck, j.hip, ...j.arms.flatMap((a) => [a.elbow, a.hand]), ...j.legs.flatMap((l) => [l.knee, l.ankle, l.toe])]
  return {
    minX: Math.min(...pts.map((p) => p[0])),
    minY: Math.min(...pts.map((p) => p[1]), j.head[1] - SIZE.head),
    maxX: Math.max(...pts.map((p) => p[0])),
    maxY: Math.max(...pts.map((p) => p[1])),
  }
}
