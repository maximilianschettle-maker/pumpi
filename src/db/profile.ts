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

/**
 * Einmalig beim Start: Die Gewichtsweste kam erst später in die Equipment-Liste. Wer schon mit Zusatzgewicht
 * an Westen-Übungen trainiert hat, besitzt eine; sie wird dann von selbst angekreuzt.
 */
export async function syncVestGear(db: PumpiDB): Promise<void> {
  await db.transaction('rw', db.settings, db.exercises, db.setLogs, async () => {
    const settings = await db.settings.get('main')
    if (!settings || settings.vestChecked) return
    const patch: { vestChecked: true; homeGear?: string[] } = { vestChecked: true }
    if (settings.homeGear && !settings.homeGear.includes('weste')) {
      const vest = new Set((await db.exercises.toArray()).filter((e) => e.equipment === 'vest').map((e) => e.id))
      const used = await db.setLogs.filter((l) => vest.has(l.exerciseId) && l.weightKg > 0).first()
      if (used) patch.homeGear = [...settings.homeGear, 'weste']
    }
    await db.settings.update('main', patch)
  })
}
