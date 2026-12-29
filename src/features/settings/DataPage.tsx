import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowLeft, Download, RotateCcw, ShieldCheck, Upload } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import { useEffect, useRef, useState } from 'react'
import { backupFileName, exportBackup, importBackup, parseBackup, type ParseResult } from '../../db/backup.ts'
import { logsToCsv } from '../../db/csv.ts'
import { useNow, useSettings } from '../../db/hooks.ts'
import { db } from '../../db/schema.ts'
import { resetToSeed } from '../../db/seed.ts'
import { setDeload } from '../../db/sessions.ts'
import { deloadActive } from '../../engine/block.ts'
import { REST_GUIDE, REST_SOURCE, clampRest } from '../../engine/rest.ts'
import { askNotifyPermission, notifySupported } from '../../ui/notify.ts'
import Stepper from '../../ui/Stepper.tsx'
import AiSection from './AiSection.tsx'
import { AI_ENABLED } from '../../ai/client.ts'

type Parsed = Extract<ParseResult, { ok: true }>

function formatDate(iso: string): string {
  return new Date(iso).toLocaleString('de-DE', { dateStyle: 'medium', timeStyle: 'short' })
}

/**
 * Einstellungen und Daten. Mit `?teil=training` zeigt die Seite nur die Trainingseinstellungen, mit `?teil=daten` nur
 * Backup, Speicher und Zurücksetzen (so verlinkt das Profil in der einfachen Ansicht); ohne Angabe alles zusammen.
 */
export default function DataPage() {
  const settings = useSettings()
  const part = useSearchParams()[0].get('teil')
  const showTraining = part !== 'daten'
  const showData = part !== 'training'
  const now = useNow()
  const counts = useLiveQuery(
    async () => ({
      sessions: await db.sessions.count(),
      setLogs: await db.setLogs.count(),
      exercises: await db.exercises.count(),
      templates: await db.templates.count(),
    }),
    [],
  )
  const fileInput = useRef<HTMLInputElement>(null)
  const [pending, setPending] = useState<Parsed | null>(null)
  const [message, setMessage] = useState<{ kind: 'ok' | 'fehler'; text: string } | null>(null)
  const [confirmReset, setConfirmReset] = useState(false)
  const [persisted, setPersisted] = useState<boolean | null>(null)

  useEffect(() => {
    navigator.storage?.persisted?.().then(setPersisted, () => setPersisted(null))
  }, [])

  async function doExport() {
    const now = new Date()
    const backup = await exportBackup(db, now)
    const url = URL.createObjectURL(new Blob([JSON.stringify(backup)], { type: 'application/json' }))
    const a = document.createElement('a')
    a.href = url
    a.download = backupFileName(now)
    a.click()
    // erst später freigeben, sonst bricht mancher Browser den Download ab
    setTimeout(() => URL.revokeObjectURL(url), 10_000)
    await db.settings.update('main', { lastBackupAt: now.toISOString() })
    setMessage({ kind: 'ok', text: `Backup gespeichert als ${a.download}.` })
  }

  async function doCsv() {
    const csv = logsToCsv(await db.setLogs.toArray(), await db.sessions.toArray(), new Map((await db.exercises.toArray()).map((e) => [e.id, e])))
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    const a = document.createElement('a')
    a.href = url
    a.download = backupFileName(new Date()).replace('backup', 'saetze').replace('.json', '.csv')
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 10_000)
    setMessage({ kind: 'ok', text: `Sätze gespeichert als ${a.download}.` })
  }

  async function onFile(file: File | undefined) {
    if (!file) return
    setMessage(null)
    const result = parseBackup(await file.text())
    if (result.ok) setPending(result)
    else {
      setPending(null)
      setMessage({ kind: 'fehler', text: result.error })
    }
    if (fileInput.current) fileInput.current.value = ''
  }

  async function doImport() {
    if (!pending) return
    try {
      await importBackup(db, pending.backup)
      // Die eingespielte Datei ist selbst das letzte Backup.
      await db.settings.update('main', { lastBackupAt: pending.backup.exportedAt })
      setMessage({ kind: 'ok', text: 'Backup eingespielt.' })
    } catch {
      setMessage({ kind: 'fehler', text: 'Import fehlgeschlagen. Der bisherige Stand ist unverändert.' })
    }
    setPending(null)
  }

  async function doReset() {
    await resetToSeed(db)
    setConfirmReset(false)
    setMessage({ kind: 'ok', text: 'Zurückgesetzt auf den Ausgangszustand.' })
  }

  async function askPersist() {
    const ok = await navigator.storage?.persist?.()
    setPersisted(ok ?? null)
  }

  return (
    <div className="space-y-6">
      <div>
        <Link to="/profil" className="-ml-2 inline-flex min-h-11 items-center gap-1 px-2 text-sm text-gedimmt">
          <ArrowLeft size={18} aria-hidden /> Profil
        </Link>
        <h1 className="text-2xl font-bold">{part === 'training' ? 'Trainingseinstellungen' : part === 'daten' ? 'Daten & Datenschutz' : 'Einstellungen und Daten'}</h1>
      </div>

      {message && (
        <p role="status" className={`karte p-3 text-sm ${message.kind === 'ok' ? 'text-gruen' : 'text-rot'}`}>
          {message.text}
        </p>
      )}

      {settings && showTraining && (
        <section className="space-y-3">
          <h2 className="ueberschrift">Training</h2>
          <div className="karte space-y-4 p-4">
            <div>
              <div className="mb-1.5 text-sm">Pause nach einem Satz bzw. Supersatz (Sekunden)</div>
              <Stepper value={settings.restSeconds} step={15} label="Pause in Sekunden" onChange={(v) => void db.settings.update('main', { restSeconds: clampRest(v) })} />
              <p className="mt-1.5 text-xs text-gedimmt">
                Ohne Obergrenze: Tippe auf die Zahl für einen beliebigen Wert. 0 schaltet den Timer ab. Im Training lässt sich die Pause oben rechts ändern.
              </p>
              <ul className="mt-2 space-y-1 text-sm">
                {REST_GUIDE.map((g) => (
                  <li key={g.label} className="flex justify-between gap-3">
                    <span className="text-gedimmt">{g.label}</span>
                    <span className="shrink-0 font-semibold tabular-nums">{g.range}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-1.5 text-xs text-gedimmt">{REST_SOURCE}</p>
            </div>
            <div>
              <div className="mb-1.5 text-sm">Ruhetag empfehlen nach so vielen Trainingstagen am Stück</div>
              <Stepper
                value={settings.maxConsecutiveDays ?? 5}
                step={1}
                label="Trainingstage am Stück"
                onChange={(v) => void db.settings.update('main', { maxConsecutiveDays: Math.min(7, Math.max(1, Math.round(v))) })}
              />
            </div>
            <div>
              <div className="mb-1.5 text-sm">Länge eines Blocks in Trainings, danach folgt eine Deload-Woche</div>
              <Stepper
                value={settings.blockLengthSessions}
                step={1}
                label="Trainings pro Block"
                onChange={(v) => void db.settings.update('main', { blockLengthSessions: Math.min(100, Math.max(4, Math.round(v))) })}
              />
            </div>
            <label className="flex min-h-11 items-center justify-between gap-3 text-sm">
              Deload-Woche
              <select
                className="feld w-44"
                value={settings.deloadMode}
                onChange={(e) => void db.settings.update('main', { deloadMode: e.target.value as 'oneSet' | 'halfWeight' })}
              >
                <option value="oneSet">1 Satz, Gewicht bleibt</option>
                <option value="halfWeight">Halbes Gewicht</option>
              </select>
            </label>
            <button type="button" className="taste w-full" onClick={() => void setDeload(db, !deloadActive(settings, now))}>
              {deloadActive(settings, now) ? 'Deload-Woche beenden' : 'Deload-Woche jetzt starten'}
            </button>
            <div>
              <label className="flex min-h-11 items-center justify-between gap-3 text-sm">
                Sätze im Wochenplan an die Ziele anpassen
                <input
                  type="checkbox"
                  checked={settings.autoTune !== false}
                  onChange={(e) => void db.settings.update('main', { autoTune: e.target.checked })}
                  className="h-6 w-6 accent-akzent"
                />
              </label>
              <p className="text-xs text-gedimmt">
                Der Wochenplan legt bei geplanten Workouts Sätze nach, bis alle Muskelgruppen ähnlich nah am Ziel sind: höchstens 4 je Übung und
                nie länger als der Termin. Deine Vorlagen bleiben unverändert.
              </p>
            </div>
            <label className="flex min-h-11 items-center justify-between gap-3 text-sm">
              Ton am Ende der Pause
              <input
                type="checkbox"
                checked={settings.restSound !== false}
                onChange={(e) => void db.settings.update('main', { restSound: e.target.checked })}
                className="h-6 w-6 accent-akzent"
              />
            </label>
            {notifySupported() && (
              <label className="flex min-h-11 items-center justify-between gap-3 text-sm">
                Mitteilung, solange ein Training läuft
                <input
                  type="checkbox"
                  checked={settings.workoutNotify !== false && Notification.permission === 'granted'}
                  onChange={async (e) => {
                    if (!e.target.checked) return void db.settings.update('main', { workoutNotify: false })
                    const ok = await askNotifyPermission()
                    await db.settings.update('main', { workoutNotify: true, notifyAsked: true })
                    if (!ok) setMessage({ kind: 'fehler', text: 'Mitteilungen sind für Pumpi im Browser gesperrt. Erlaube sie in den Website-Einstellungen und schalte die Option dann noch einmal ein.' })
                  }}
                  className="h-6 w-6 accent-akzent"
                />
              </label>
            )}
            {notifySupported() && (
              <div>
                <label className="flex min-h-11 items-center justify-between gap-3 text-sm">
                  Mitteilung am Ende der Pause
                  <input
                    type="checkbox"
                    checked={settings.restNotify === true}
                    onChange={async (e) => {
                      if (!e.target.checked) return void db.settings.update('main', { restNotify: false })
                      const ok = await askNotifyPermission()
                      if (ok) await db.settings.update('main', { restNotify: true })
                      else setMessage({ kind: 'fehler', text: 'Mitteilungen sind für Pumpi im Browser gesperrt. Erlaube sie in den Website-Einstellungen und schalte die Option dann noch einmal ein.' })
                    }}
                    className="h-6 w-6 accent-akzent"
                  />
                </label>
                <p className="text-xs text-gedimmt">
                  Für die Uhr: Eine verbundene Uhr (z. B. Garmin über Garmin Connect) zeigt Handy-Mitteilungen an und vibriert dann am Ende der
                  Pause. Voraussetzung: Pumpi ist geöffnet und Mitteilungen von Chrome bzw. Pumpi sind in der Uhren-App zugelassen. Die Pause
                  von der Uhr aus starten oder überspringen geht damit nicht.
                </p>
              </div>
            )}
          </div>
        </section>
      )}

      {showData && (
      <>
      <section className="space-y-3">
        <h2 className="ueberschrift">Backup</h2>
        <div className="karte space-y-3 p-4">
          <p className="text-sm text-gedimmt">
            Alle Daten liegen nur auf diesem Gerät. Ein Backup ist eine JSON-Datei mit allem: Übungen, Vorlagen, Trainings,
            Einstellungen.
          </p>
          <p className="text-sm">
            Letztes Backup: {settings?.lastBackupAt ? formatDate(settings.lastBackupAt) : 'noch keins'}
          </p>
          {counts && (
            <p className="text-xs text-gedimmt">
              {counts.sessions} Trainings · {counts.setLogs} Sätze · {counts.exercises} Übungen · {counts.templates} Vorlagen
            </p>
          )}
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={doExport} className="taste-akzent">
              <Download size={18} aria-hidden /> Exportieren
            </button>
            <button type="button" onClick={() => fileInput.current?.click()} className="taste">
              <Upload size={18} aria-hidden /> Importieren
            </button>
          </div>
          <button type="button" onClick={() => void doCsv()} className="taste w-full">
            <Download size={18} aria-hidden /> Alle Sätze als CSV (für Excel)
          </button>
          <input
            ref={fileInput}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => onFile(e.target.files?.[0])}
          />
          {pending && (
            <div className="space-y-3 rounded-xl border border-gelb/40 bg-gelb/10 p-3">
              <p className="text-sm">
                Backup vom {formatDate(pending.backup.exportedAt)} mit {pending.counts.sessions} Trainings,{' '}
                {pending.counts.setLogs} Sätzen, {pending.counts.exercises} Übungen und {pending.counts.templates} Vorlagen.
                Der Import ersetzt alles, was jetzt auf diesem Gerät gespeichert ist.
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button type="button" onClick={doImport} className="taste-gefahr">
                  Alles ersetzen
                </button>
                <button type="button" onClick={() => setPending(null)} className="taste">
                  Abbrechen
                </button>
              </div>
            </div>
          )}
        </div>
      </section>

      {AI_ENABLED && <AiSection />}

      <section className="space-y-3">
        <h2 className="ueberschrift">Speicher</h2>
        <div className="karte space-y-3 p-4">
          {persisted === true && (
            <p className="flex items-center gap-2 text-sm text-gruen">
              <ShieldCheck size={18} aria-hidden /> Der Browser behält die Daten dauerhaft.
            </p>
          )}
          {persisted === false && (
            <>
              <p className="text-sm text-gedimmt">
                Der Browser darf die Daten bei knappem Speicher löschen. Nach dem Installieren der App auf dem Startbildschirm
                wird der Schutz meist automatisch gewährt.
              </p>
              <button type="button" onClick={askPersist} className="taste w-full">
                Dauerhaften Speicher anfragen
              </button>
            </>
          )}
          {persisted === null && <p className="text-sm text-gedimmt">Dieser Browser gibt keine Auskunft zum Speicherschutz.</p>}
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="ueberschrift">Zurücksetzen</h2>
        <div className="karte space-y-3 p-4">
          <p className="text-sm text-gedimmt">
            Löscht alle Trainings und eigenen Änderungen und stellt Standardplan, Bibliothek und Übungsdatenbank wieder her.
          </p>
          {confirmReset ? (
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={doReset} className="taste-gefahr">
                Wirklich alles löschen
              </button>
              <button type="button" onClick={() => setConfirmReset(false)} className="taste">
                Abbrechen
              </button>
            </div>
          ) : (
            <button type="button" onClick={() => setConfirmReset(true)} className="taste w-full">
              <RotateCcw size={18} aria-hidden /> Auf Ausgangszustand zurücksetzen
            </button>
          )}
        </div>
      </section>
      </>
      )}
    </div>
  )
}
