import { MODULE_BY_ID } from '../sports/index.ts'
import type { ProfileEntry } from '../types.ts'
import type { PumpiDB } from './schema.ts'

/**
 * Speichert das Profil. Neu gewählte Sportarten bringen ihre Übungen und Vorlagen mit; was es schon gibt
 * (auch von dir geändert), bleibt unangetastet. Abgewählte Sportarten behalten ihre Daten und sind nur ausgeblendet.
 */
export async function setProfile(db: PumpiDB, profile: ProfileEntry[]): Promise<void> {
  if (profile.length === 0) return
  await db.transaction('rw', db.settings, db.exercises, db.templates, async () => {
    await install(db, profile)
    await db.settings.update('main', { profile, profileReviewed: true })
  })
}

async function install(db: PumpiDB, profile: ProfileEntry[]): Promise<void> {
  for (const entry of profile) {
    const module = MODULE_BY_ID.get(entry.sport)
    if (!module) continue
    for (const ex of module.exercises) if (!(await db.exercises.get(ex.id))) await db.exercises.add(ex)
    for (const t of module.templates) if (!(await db.templates.get(t.id))) await db.templates.add(t)
  }
}

/** Beim Start: Inhalte nachziehen, die ein Update zu den gewählten Sportarten hinzugefügt hat. */
export async function syncProfileContent(db: PumpiDB): Promise<void> {
  await db.transaction('rw', db.settings, db.exercises, db.templates, async () => {
    const profile = (await db.settings.get('main'))?.profile
    if (profile?.length) await install(db, profile)
  })
}
