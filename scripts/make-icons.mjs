// Erzeugt die App-Icons (Hantel auf dunklem Grund) als PNG, ohne Zusatzpakete.
import { deflateSync } from 'node:zlib'
import { writeFileSync } from 'node:fs'

const BG = [16, 21, 29]
const FG = [74, 163, 255]

function crc32(buf) {
  let c = ~0
  for (const b of buf) {
    c ^= b
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1))
  }
  return ~c >>> 0
}

function chunk(type, data) {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length)
  const body = Buffer.concat([Buffer.from(type), data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(body))
  return Buffer.concat([len, body, crc])
}

// Rechtecke der Hantel in Einheiten von -1..1 (x, y, halbe Breite, halbe Höhe)
const SHAPES = [
  [0, 0, 0.42, 0.07], // Stange
  [-0.5, 0, 0.09, 0.42], // Scheibe links innen
  [0.5, 0, 0.09, 0.42], // Scheibe rechts innen
  [-0.7, 0, 0.07, 0.28], // Scheibe links außen
  [0.7, 0, 0.07, 0.28], // Scheibe rechts außen
]

function png(size, scale, round) {
  const raw = Buffer.alloc(size * (size * 4 + 1))
  const r = size * round
  for (let y = 0; y < size; y++) {
    const row = y * (size * 4 + 1)
    raw[row] = 0
    for (let x = 0; x < size; x++) {
      const u = ((x + 0.5) / size) * 2 - 1
      const v = ((y + 0.5) / size) * 2 - 1
      const inShape = SHAPES.some(
        ([cx, cy, hw, hh]) => Math.abs(u - cx * scale) <= hw * scale && Math.abs(v - cy * scale) <= hh * scale,
      )
      // abgerundete Ecken (nur beim nicht-maskierbaren Icon)
      const dx = Math.max(r - x - 0.5, x + 0.5 - (size - r), 0)
      const dy = Math.max(r - y - 0.5, y + 0.5 - (size - r), 0)
      const inside = dx * dx + dy * dy <= r * r
      const [cr, cg, cb] = inShape ? FG : BG
      const i = row + 1 + x * 4
      raw[i] = cr
      raw[i + 1] = cg
      raw[i + 2] = cb
      raw[i + 3] = inside ? 255 : 0
    }
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(size, 0)
  ihdr.writeUInt32BE(size, 4)
  ihdr[8] = 8
  ihdr[9] = 6
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

writeFileSync('public/icons/icon-192.png', png(192, 0.85, 0.2))
writeFileSync('public/icons/icon-512.png', png(512, 0.85, 0.2))
writeFileSync('public/icons/icon-maskable-512.png', png(512, 0.6, 0))
console.log('Icons geschrieben')
