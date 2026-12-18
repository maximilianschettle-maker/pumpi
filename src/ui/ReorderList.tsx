import { ChevronDown, ChevronUp, GripVertical } from 'lucide-react'
import { useRef } from 'react'
import { useHoldReorder } from './useHoldReorder.ts'

/**
 * Liste zum Umsortieren: Zeile gedrückt halten und ziehen. Die Pfeile daneben tun dasselbe in Einzelschritten,
 * für Tastatur und Screenreader.
 */
export default function ReorderList({ items, onReorder }: { items: { id: string; label: string }[]; onReorder: (ids: string[]) => void }) {
  const listRef = useRef<HTMLUListElement>(null)
  const { order, rowProps, move } = useHoldReorder(items.map((i) => i.id), onReorder, listRef)
  const byId = new Map(items.map((i) => [i.id, i]))

  return (
    <ul ref={listRef} className="grid select-none gap-1.5">
      {order.map((id, i) => {
        const { dragging, ...row } = rowProps(id, i)
        const label = byId.get(id)?.label ?? id
        return (
          <li key={id} {...row} className={`karte flex h-11 items-center gap-2 pl-2 pr-1 ${dragging ? 'relative z-10 shadow-lg ring-1 ring-akzent' : ''}`}>
            <GripVertical size={18} className="shrink-0 text-gedimmt" aria-hidden />
            <span className="min-w-0 flex-1 truncate text-sm font-medium">{label}</span>
            <button type="button" className="grid h-11 w-9 place-items-center text-gedimmt disabled:opacity-30" disabled={i === 0} aria-label={`${label} nach oben`} onClick={() => move(i, i - 1)}>
              <ChevronUp size={18} aria-hidden />
            </button>
            <button type="button" className="grid h-11 w-9 place-items-center text-gedimmt disabled:opacity-30" disabled={i === order.length - 1} aria-label={`${label} nach unten`} onClick={() => move(i, i + 1)}>
              <ChevronDown size={18} aria-hidden />
            </button>
          </li>
        )
      })}
    </ul>
  )
}
