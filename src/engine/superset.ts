/** Aufeinanderfolgende Einträge mit gleicher Supersatz-Gruppe werden zu einem Block zusammengefasst. */
export function groupBySuperset<T extends { supersetGroup?: string }>(list: T[]): T[][] {
  const blocks: T[][] = []
  for (const item of list) {
    const last = blocks[blocks.length - 1]
    if (item.supersetGroup && last && last[0].supersetGroup === item.supersetGroup) last.push(item)
    else blocks.push([item])
  }
  return blocks
}

/**
 * Pause nach einem Satz? Bei Supersätzen erst, wenn die Runde durch ist: jede Übung des Blocks
 * hat ihren Satz Nummer `setNumber` gemacht (oder hat gar nicht so viele Sätze).
 * `done` = erledigte Sätze je Übung, den gerade geloggten Satz schon mitgezählt.
 */
export function roundComplete(
  block: { exerciseId: string; sets: number }[],
  done: Map<string, number>,
  setNumber: number,
): boolean {
  return block.every((e) => (done.get(e.exerciseId) ?? 0) >= Math.min(setNumber, e.sets))
}
