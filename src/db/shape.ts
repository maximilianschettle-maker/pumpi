import type { TemplateExercise, VolumeTarget } from '../types.ts'
import type { PumpiDB } from './schema.ts'

/** Der Stand vor einer Änderung über die Regler, zum Zurücknehmen. */
export interface ShapeUndo {
  lists: Map<string, TemplateExercise[]>
  targets: VolumeTarget[]
}

/**
 * Speichert einen Vorschlag der Regler: neue Übungslisten der betroffenen Workouts und die neuen Ziele der bewegten Gruppen.
 * Liefert den Stand davor. Laufende und vergangene Trainings bleiben unberührt (sie tragen ihren eigenen Schnappschuss).
 */
export async function applyShape(db: PumpiDB, lists: Map<string, TemplateExercise[]>, targets: VolumeTarget[]): Promise<ShapeUndo> {
  return db.transaction('rw', db.templates, db.targets, async () => {
    const undo: ShapeUndo = { lists: new Map(), targets: [] }
    for (const [id, exercises] of lists) {
      const template = await db.templates.get(id)
      if (!template) continue
      undo.lists.set(id, template.exercises)
      await db.templates.update(id, { exercises })
    }
    for (const target of targets) {
      const old = await db.targets.get(target.id)
      if (!old) continue
      undo.targets.push(old)
      await db.targets.put(target)
    }
    return undo
  })
}

/** Nimmt eine Änderung über die Regler zurück. */
export async function undoShape(db: PumpiDB, undo: ShapeUndo): Promise<void> {
  await db.transaction('rw', db.templates, db.targets, async () => {
    for (const [id, exercises] of undo.lists) await db.templates.update(id, { exercises })
    for (const target of undo.targets) await db.targets.put(target)
  })
}
