import { ChevronDown, ChevronUp, GripVertical } from 'lucide-react'
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'

const ROW = 44
const GAP = 6
const PITCH = ROW + GAP
const HOLD_MS = 300
const SLOP = 8

interface Drag {
  id: string
  from: number
  startY: number
  dy: number
}

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))

function moveItem<T>(list: T[], from: number, to: number): T[] {
  const next = [...list]
  const [item] = next.splice(from, 1)
  next.splice(to, 0, item)
  return next
}

/**
 * Liste zum Umsortieren: Zeile gedrückt halten und ziehen. Die Pfeile daneben tun dasselbe in Einzelschritten,
 * für Tastatur und Screenreader.
 */
export default function ReorderList({ items, onReorder }: { items: { id: string; label: string }[]; onReorder: (ids: string[]) => void }) {
  const [drag, setDrag] = useState<Drag | null>(null)
  // neue Reihenfolge sofort zeigen, bis die gespeicherte nachkommt
  const [local, setLocal] = useState<{ base: string; ids: string[] } | null>(null)
  const dragRef = useRef<Drag | null>(null)
  const press = useRef<{ timer: number; x: number; y: number } | null>(null)
  const listRef = useRef<HTMLUListElement>(null)

  const key = items.map((i) => i.id).join('|')

  // solange gezogen wird, darf die Seite nicht mitscrollen
  useEffect(() => {
    const el = listRef.current
    if (!el) return
    const stop = (e: TouchEvent) => {
      if (dragRef.current) e.preventDefault()
    }
    el.addEventListener('touchmove', stop, { passive: false })
    return () => el.removeEventListener('touchmove', stop)
  }, [])
  useEffect(() => () => window.clearTimeout(press.current?.timer), [])

  const byId = new Map(items.map((i) => [i.id, i]))
  const order = local?.base === key ? local.ids : items.map((i) => i.id)
  const update = (next: Drag | null) => {
    dragRef.current = next
    setDrag(next)
  }
  const target = (d: Drag) => clamp(d.from + Math.round(d.dy / PITCH), 0, order.length - 1)
  const commit = (from: number, to: number) => {
    if (from === to) return
    const next = moveItem(order, from, to)
    setLocal({ base: key, ids: next })
    onReorder(next)
  }
  const cancelPress = () => {
    window.clearTimeout(press.current?.timer)
    press.current = null
  }

  const down = (e: ReactPointerEvent<HTMLLIElement>, id: string, index: number) => {
    if ((e.pointerType === 'mouse' && e.button !== 0) || (e.target as HTMLElement).closest('button')) return
    const el = e.currentTarget
    const pointerId = e.pointerId
    const y = e.clientY
    cancelPress()
    press.current = {
      x: e.clientX,
      y,
      timer: window.setTimeout(() => {
        press.current = null
        try {
          el.setPointerCapture(pointerId)
        } catch {
          // Zeiger schon weg: dann wird eben nicht gezogen
          return
        }
        navigator.vibrate?.(10)
        update({ id, from: index, startY: y, dy: 0 })
      }, HOLD_MS),
    }
  }
  const move = (e: ReactPointerEvent<HTMLLIElement>) => {
    const p = press.current
    if (p && Math.hypot(e.clientX - p.x, e.clientY - p.y) > SLOP) cancelPress()
    const d = dragRef.current
    if (d) update({ ...d, dy: e.clientY - d.startY })
  }
  const end = (apply: boolean) => {
    cancelPress()
    const d = dragRef.current
    if (!d) return
    update(null)
    if (apply) commit(d.from, target(d))
  }

  const to = drag ? target(drag) : -1
  return (
    <ul ref={listRef} className="select-none" style={{ display: 'grid', gap: GAP, WebkitTouchCallout: 'none' }}>
      {order.map((id, i) => {
        const dragging = drag?.id === id
        let shift = 0
        if (drag && !dragging) {
          if (drag.from < to && i > drag.from && i <= to) shift = -PITCH
          else if (to < drag.from && i >= to && i < drag.from) shift = PITCH
        }
        return (
          <li
            key={id}
            onPointerDown={(e) => down(e, id, i)}
            onPointerMove={move}
            onPointerUp={() => end(true)}
            onPointerCancel={() => end(false)}
            onContextMenu={(e) => e.preventDefault()}
            className={`karte flex items-center gap-2 pl-2 pr-1 ${dragging ? 'relative z-10 shadow-lg ring-1 ring-akzent' : drag ? 'transition-transform' : ''}`}
            style={{ height: ROW, transform: `translateY(${dragging ? clamp(drag.dy, -drag.from * PITCH, (order.length - 1 - drag.from) * PITCH) : shift}px)` }}
          >
            <GripVertical size={18} className="shrink-0 text-gedimmt" aria-hidden />
            <span className="min-w-0 flex-1 truncate text-sm font-medium">{byId.get(id)!.label}</span>
            <button type="button" className="grid h-11 w-9 place-items-center text-gedimmt disabled:opacity-30" disabled={i === 0} aria-label={`${byId.get(id)!.label} nach oben`} onClick={() => commit(i, i - 1)}>
              <ChevronUp size={18} aria-hidden />
            </button>
            <button type="button" className="grid h-11 w-9 place-items-center text-gedimmt disabled:opacity-30" disabled={i === order.length - 1} aria-label={`${byId.get(id)!.label} nach unten`} onClick={() => commit(i, i + 1)}>
              <ChevronDown size={18} aria-hidden />
            </button>
          </li>
        )
      })}
    </ul>
  )
}
