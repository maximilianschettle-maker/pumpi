import { useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent, type RefObject } from 'react'

const HOLD_MS = 300
const SLOP = 8

interface Drag {
  id: string
  from: number
  startY: number
  dy: number
  /** Abstand von Zeile zu Zeile in Pixeln, beim Greifen gemessen */
  pitch: number
}

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))

function moveItem<T>(list: T[], from: number, to: number): T[] {
  const next = [...list]
  const [item] = next.splice(from, 1)
  next.splice(to, 0, item)
  return next
}

/**
 * Umsortieren durch Gedrückthalten und Ziehen, für eine senkrechte Liste gleich hoher Zeilen.
 * `order` ist die anzuzeigende Reihenfolge, `rowProps` gehört an jede Zeile, `listRef` an die Liste.
 */
export function useHoldReorder(ids: string[], onReorder: (ids: string[]) => void, listRef: RefObject<HTMLElement | null>) {
  const [drag, setDrag] = useState<Drag | null>(null)
  // neue Reihenfolge sofort zeigen, bis die gespeicherte nachkommt
  const [local, setLocal] = useState<{ base: string; ids: string[] } | null>(null)
  const dragRef = useRef<Drag | null>(null)
  const press = useRef<{ timer: number; x: number; y: number } | null>(null)

  // solange gezogen wird, darf die Seite nicht mitscrollen
  useEffect(() => {
    const el = listRef.current
    if (!el) return
    const stop = (e: TouchEvent) => {
      if (dragRef.current) e.preventDefault()
    }
    el.addEventListener('touchmove', stop, { passive: false })
    return () => el.removeEventListener('touchmove', stop)
  }, [listRef])
  useEffect(() => () => window.clearTimeout(press.current?.timer), [])

  const key = ids.join('|')
  const order = local?.base === key ? local.ids : ids
  const update = (next: Drag | null) => {
    dragRef.current = next
    setDrag(next)
  }
  const target = (d: Drag) => clamp(d.from + Math.round(d.dy / d.pitch), 0, order.length - 1)
  const move = (from: number, to: number) => {
    if (from === to || to < 0 || to >= order.length) return
    const next = moveItem(order, from, to)
    setLocal({ base: key, ids: next })
    onReorder(next)
  }
  const cancelPress = () => {
    window.clearTimeout(press.current?.timer)
    press.current = null
  }
  const end = (apply: boolean) => {
    cancelPress()
    const d = dragRef.current
    if (!d) return
    update(null)
    if (apply) move(d.from, target(d))
  }

  const to = drag ? target(drag) : -1
  const rowProps = (id: string, index: number) => {
    const dragging = drag?.id === id
    let shift = 0
    if (drag && !dragging) {
      if (drag.from < to && index > drag.from && index <= to) shift = -drag.pitch
      else if (to < drag.from && index >= to && index < drag.from) shift = drag.pitch
    }
    const y = dragging ? clamp(drag.dy, -drag.from * drag.pitch, (order.length - 1 - drag.from) * drag.pitch) : shift
    const style: CSSProperties = { transform: y ? `translateY(${y}px)` : undefined, transition: drag && !dragging ? 'transform 150ms' : undefined, WebkitTouchCallout: 'none' }
    return {
      dragging,
      style,
      onPointerDown: (e: ReactPointerEvent<HTMLElement>) => {
        if ((e.pointerType === 'mouse' && e.button !== 0) || (e.target as HTMLElement).closest('button, a, select, input')) return
        const el = e.currentTarget
        const pointerId = e.pointerId
        const startY = e.clientY
        cancelPress()
        press.current = {
          x: e.clientX,
          y: startY,
          timer: window.setTimeout(() => {
            press.current = null
            try {
              el.setPointerCapture(pointerId)
            } catch {
              // Zeiger schon weg: dann wird eben nicht gezogen
              return
            }
            const rows = [...(listRef.current?.children ?? [])] as HTMLElement[]
            const other = rows[index + 1] ?? rows[index - 1]
            const pitch = other ? Math.abs(other.getBoundingClientRect().top - el.getBoundingClientRect().top) : el.getBoundingClientRect().height
            navigator.vibrate?.(10)
            update({ id, from: index, startY, dy: 0, pitch: pitch || 1 })
          }, HOLD_MS),
        }
      },
      onPointerMove: (e: ReactPointerEvent<HTMLElement>) => {
        const p = press.current
        if (p && Math.hypot(e.clientX - p.x, e.clientY - p.y) > SLOP) cancelPress()
        const d = dragRef.current
        if (d) update({ ...d, dy: e.clientY - d.startY })
      },
      onPointerUp: () => end(true),
      onPointerCancel: () => end(false),
      onContextMenu: (e: { preventDefault: () => void }) => e.preventDefault(),
    }
  }

  return { order, rowProps, move, active: drag !== null }
}
