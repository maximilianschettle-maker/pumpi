import { FLOOR, SIZE, joints, type Point, type Pose } from '../exerciseInfo/figure.ts'

const GEAR = '#9FACBD'
const HELD = '#4AA3FF'

const path = (pts: Point[]) => pts.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ')

/** Eine Haltung als Strichfigur. Die hintere Körperseite ist blasser gezeichnet. */
export default function ExerciseFigure({ pose, className }: { pose: Pose; className?: string }) {
  const j = joints(pose)
  const far = j.front ? 1 : 0.45
  const hands = j.arms.map((a) => a.hand)
  return (
    <svg viewBox="0 0 100 100" className={className} role="img" aria-label={pose.label ?? 'Skizze der Übung'} fill="none" strokeLinecap="round" strokeLinejoin="round">
      {pose.floor !== false && <line x1="2" y1={FLOOR + 1.5} x2="98" y2={FLOOR + 1.5} stroke={GEAR} strokeWidth="1" opacity="0.5" />}
      <g stroke={GEAR} strokeWidth="1.6">
        {(pose.props ?? []).map((p, i) => {
          if (p[0] === 'line') return <line key={i} x1={p[1]} y1={p[2]} x2={p[3]} y2={p[4]} />
          if (p[0] === 'rect') return <rect key={i} x={p[1]} y={p[2]} width={p[3]} height={p[4]} rx="1" />
          if (p[0] === 'circle') return <circle key={i} cx={p[1]} cy={p[2]} r={p[3]} />
          if (p[0] === 'band') return hands.map((h, n) => <line key={`${i}-${n}`} x1={p[1]} y1={p[2]} x2={h[0]} y2={h[1]} strokeWidth="1.2" stroke={HELD} />)
          // Seil: zur Hand auf derselben Seite; kommt es von unten, läuft es vor dem Körper zur anderen Hand
          const left = p[2] > 80 ? p[1] > 50 : p[1] < 50
          const hand = j.front && left ? hands[1] : hands[0]
          return <line key={i} x1={p[1]} y1={p[2]} x2={hand[0]} y2={hand[1]} strokeWidth="1" strokeDasharray="2 2" />
        })}
      </g>
      <g stroke="currentColor" strokeWidth="3">
        {/* hintere Seite zuerst */}
        <path d={path([j.legs[1].hip, j.legs[1].knee, j.legs[1].ankle, j.legs[1].toe])} opacity={far} />
        <path d={path([j.arms[1].shoulder, j.arms[1].elbow, j.arms[1].hand])} opacity={far} />
        <path d={path([j.hip, j.neck])} strokeWidth="3.6" />
        {j.front && <path d={path([j.arms[1].shoulder, j.arms[0].shoulder])} />}
        {j.front && <path d={path([j.legs[1].hip, j.legs[0].hip])} />}
        <circle cx={j.head[0]} cy={j.head[1]} r={SIZE.head} strokeWidth="2.4" />
        <path d={path([j.legs[0].hip, j.legs[0].knee, j.legs[0].ankle, j.legs[0].toe])} />
        <path d={path([j.arms[0].shoulder, j.arms[0].elbow, j.arms[0].hand])} />
      </g>
      <g stroke={HELD} strokeWidth="2.4">
        {pose.hold === 'db' && hands.map(([x, y], i) => <line key={i} x1={x - 3.5} y1={y} x2={x + 3.5} y2={y} strokeWidth="3.6" opacity={i === 1 && !j.front ? 0 : 1} />)}
        {pose.hold === 'plate' && <circle cx={hands[0][0]} cy={hands[0][1]} r="5.5" />}
        {pose.hold === 'bar' && <line x1={hands[1][0] - 9} y1={hands[1][1]} x2={hands[0][0] + 9} y2={hands[0][1]} />}
        {pose.yoke && <circle cx={j.neck[0] + (pose.yoke === 'back' ? -3.5 : 4)} cy={j.neck[1] + (pose.yoke === 'back' ? 0 : 2)} r="5.5" />}
      </g>
    </svg>
  )
}
