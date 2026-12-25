import { z } from 'zod'
import { LATER_TABLES, TABLE_NAMES, type PumpiDB, type TableName } from './schema.ts'

export const BACKUP_FORMAT = 1

const row = z.looseObject({ id: z.string().min(1) })

const backupSchema = z.object({
  app: z.literal('pumpi'),
  format: z.literal(BACKUP_FORMAT),
  exportedAt: z.string(),
  tables: z.object(Object.fromEntries(TABLE_NAMES.map((n) => [n, LATER_TABLES.includes(n) ? z.array(row).default([]) : z.array(row)])) as Record<TableName, z.ZodArray<typeof row>>),
})

export type Backup = z.infer<typeof backupSchema>

export async function exportBackup(db: PumpiDB, now = new Date()): Promise<Backup> {
  const tables = {} as Backup['tables']
  await db.transaction('r', db.tables, async () => {
    for (const name of TABLE_NAMES) {
      tables[name] = (await db.table(name).toArray()) as Backup['tables'][TableName]
    }
  })
  return { app: 'pumpi', format: BACKUP_FORMAT, exportedAt: now.toISOString(), tables }
}

export type ParseResult = { ok: true; backup: Backup; counts: Record<TableName, number> } | { ok: false; error: string }

/** Prüft den Inhalt einer Backup-Datei, ohne etwas zu verändern. */
export function parseBackup(text: string): ParseResult {
  let json: unknown
  try {
    json = JSON.parse(text)
  } catch {
    return { ok: false, error: 'Die Datei ist kein gültiges JSON.' }
  }
  const result = backupSchema.safeParse(json)
  if (!result.success) {
    return { ok: false, error: 'Die Datei ist kein Pumpi-Backup oder hat ein unbekanntes Format.' }
  }
  const backup = result.data
  if (!backup.tables.settings.some((s) => s.id === 'main')) {
    return { ok: false, error: 'Im Backup fehlen die Einstellungen.' }
  }
  const counts = Object.fromEntries(TABLE_NAMES.map((n) => [n, backup.tables[n].length])) as Record<TableName, number>
  return { ok: true, backup, counts }
}

/** Ersetzt den gesamten Datenbestand durch das Backup. Alles oder nichts. */
export async function importBackup(db: PumpiDB, backup: Backup): Promise<void> {
  await db.transaction('rw', db.tables, async () => {
    for (const name of TABLE_NAMES) {
      const table = db.table(name)
      await table.clear()
      await table.bulkPut(backup.tables[name])
    }
  })
}

export function backupFileName(now = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `pumpi-backup-${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}.json`
}
