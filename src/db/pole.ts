import type { PoleCell, PoleProgress, PoleStage } from '../types.ts'
import type { PumpiDB } from './schema.ts'

/** Nimmt eine Figur in „Meine Figuren" auf oder wieder heraus. Der Stand bleibt gemerkt. */
export async function togglePoleFigure(db: PumpiDB, id: string, on?: boolean): Promise<void> {
  await db.transaction('rw', db.settings, async () => {
    const list = (await db.settings.get('main'))?.poleFigures ?? []
    const want = on ?? !list.includes(id)
    await db.settings.update('main', { poleFigures: want ? [...list.filter((x) => x !== id), id] : list.filter((x) => x !== id) })
  })
}

/** Ändert den Stand einer Figur; `change` bekommt den bisherigen Stand und liefert den neuen. */
export async function updatePoleProgress(db: PumpiDB, id: string, change: (old: PoleProgress) => PoleProgress, now = new Date()): Promise<void> {
  await db.transaction('rw', db.settings, async () => {
    const all = (await db.settings.get('main'))?.poleProgress ?? {}
    await db.settings.update('main', { poleProgress: { ...all, [id]: { ...change(all[id] ?? {}), updatedAt: now.toISOString() } } })
  })
}

/** Setzt den Stand für eine Seite und Stangenart. Wer eine Figur einträgt, arbeitet an ihr: sie kommt zu „Meine Figuren". */
export async function setPoleStage(db: PumpiDB, id: string, cell: PoleCell, stage: PoleStage): Promise<void> {
  await updatePoleProgress(db, id, (old) => ({ ...old, stages: { ...old.stages, [cell]: stage } }))
  if (stage > 0) await togglePoleFigure(db, id, true)
}

export async function setPoleHold(db: PumpiDB, id: string, cell: PoleCell, seconds: number | undefined): Promise<void> {
  await updatePoleProgress(db, id, (old) => {
    const holds = { ...old.holds }
    if (seconds && seconds > 0) holds[cell] = Math.round(seconds)
    else delete holds[cell]
    return { ...old, holds }
  })
}

/** Hakt eine Griffvariante oder einen Ein- bzw. Ausstieg an oder ab. */
export async function togglePoleVariant(db: PumpiDB, id: string, kind: 'grips' | 'entries', value: string): Promise<void> {
  await updatePoleProgress(db, id, (old) => {
    const list = old[kind] ?? []
    return { ...old, [kind]: list.includes(value) ? list.filter((x) => x !== value) : [...list, value] }
  })
}
