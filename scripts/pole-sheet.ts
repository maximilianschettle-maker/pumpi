// Zeichnet Pole-Figuren als Übersichtsbild, zum Prüfen der Skizzen.
// Aufruf: node scripts/pole-sheet.ts <beginner|intermediate|advanced|expert|alle> <ziel.png> [id ...]
import sharp from 'sharp'
import { FLOOR, SIZE, bounds, joints, type Point, type Pose } from '../src/exerciseInfo/figure.ts'
import { POLE_FIGURES } from '../src/sports/pole/figures.ts'

const [level = 'alle', out = 'pole.png', ...ids] = process.argv.slice(2)
const path = (pts: Point[]) => pts.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ')
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;')

function draw(pose: Pose): string {
  const j = joints(pose)
  const far = j.front ? 1 : 0.45
  const props = (pose.props ?? [])
    .map((p) => (p[0] === 'line' ? `<line x1="${p[1]}" y1="${p[2]}" x2="${p[3]}" y2="${p[4]}"/>` : p[0] === 'rect' ? `<rect x="${p[1]}" y="${p[2]}" width="${p[3]}" height="${p[4]}" rx="1"/>` : p[0] === 'circle' ? `<circle cx="${p[1]}" cy="${p[2]}" r="${p[3]}"/>` : ''))
    .join('')
  return `${pose.floor !== false ? `<line x1="2" y1="${FLOOR + 1.5}" x2="98" y2="${FLOOR + 1.5}" stroke="#9FACBD" stroke-width="1" opacity="0.5"/>` : ''}
<g stroke="#9FACBD" stroke-width="1.6">${props}</g>
<g stroke="#E8EDF4" stroke-width="3">
<path d="${path([j.legs[1].hip, j.legs[1].knee, j.legs[1].ankle, j.legs[1].toe])}" opacity="${far}"/>
<path d="${path([j.arms[1].shoulder, j.arms[1].elbow, j.arms[1].hand])}" opacity="${far}"/>
<path d="${path([j.hip, j.neck])}" stroke-width="3.6"/>
${j.front ? `<path d="${path([j.arms[1].shoulder, j.arms[0].shoulder])}"/><path d="${path([j.legs[1].hip, j.legs[0].hip])}"/>` : ''}
<circle cx="${j.head[0]}" cy="${j.head[1]}" r="${SIZE.head}" stroke-width="2.4"/>
<path d="${path([j.legs[0].hip, j.legs[0].knee, j.legs[0].ankle, j.legs[0].toe])}"/>
<path d="${path([j.arms[0].shoulder, j.arms[0].elbow, j.arms[0].hand])}"/>
</g>`
}

const list = POLE_FIGURES.filter((f) => (ids.length ? ids.includes(f.id) : level === 'alle' || f.level === level))
const cells = list.flatMap((f) => f.poses.map((pose, i) => ({ f, pose, i })))
const COLS = 6
const W = 220
const H = 250
const rows = Math.max(1, Math.ceil(cells.length / COLS))
let body = ''
cells.forEach(({ f, pose, i }, n) => {
  const x = (n % COLS) * W
  const y = Math.floor(n / COLS) * H
  const b = bounds(joints(pose))
  const outside = b.minX < 1 || b.minY < 1 || b.maxX > 99 || b.maxY > FLOOR + 1
  body += `<g transform="translate(${x + 10} ${y + 6}) scale(2)" fill="none" stroke-linecap="round" stroke-linejoin="round"><rect x="0" y="0" width="100" height="100" stroke="${outside ? '#FF5C5C' : '#2A3442'}" stroke-width="0.5"/>${draw(pose)}</g>
<text x="${x + 110}" y="${y + 226}" fill="#E8EDF4" font-family="Arial" font-size="15" text-anchor="middle">${esc(f.name)}${f.poses.length > 1 ? ` (${i + 1})` : ''}</text>`
  if (outside) console.log(`ragt aus dem Bild: ${f.id} Bild ${i + 1}`, Object.values(b).map((v) => Math.round(v)).join(' '))
})
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${COLS * W}" height="${rows * H}"><rect width="100%" height="100%" fill="#10151D"/>${body}</svg>`
await sharp(Buffer.from(svg)).png().toFile(out)
console.log(`${cells.length} Bilder aus ${list.length} Figuren → ${out}`)
