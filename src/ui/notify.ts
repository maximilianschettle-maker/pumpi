// Mitteilung am Ende der Pause. Das Handy reicht Mitteilungen an eine verbundene Uhr weiter
// (z. B. Garmin über Garmin Connect), so vibriert die Uhr am Handgelenk, ohne dass Pumpi mit ihr spricht.
const TAG = 'pumpi-pause'

export function notifySupported(): boolean {
  return typeof Notification !== 'undefined'
}

/** Fragt die Erlaubnis an. true, wenn Mitteilungen erlaubt sind. */
export async function askNotifyPermission(): Promise<boolean> {
  if (!notifySupported()) return false
  if (Notification.permission === 'granted') return true
  try {
    return (await Notification.requestPermission()) === 'granted'
  } catch {
    return false
  }
}

async function registration(): Promise<ServiceWorkerRegistration | undefined> {
  try {
    return await navigator.serviceWorker?.getRegistration()
  } catch {
    return undefined
  }
}

export async function notifyRestOver(): Promise<void> {
  if (!notifySupported() || Notification.permission !== 'granted') return
  const options = { body: 'Weiter mit dem nächsten Satz.', tag: TAG, renotify: true, icon: './icons/icon-192.png' } as NotificationOptions
  try {
    const reg = await registration()
    // Android lässt Mitteilungen nur über den Service Worker zu
    if (reg) await reg.showNotification('Pause vorbei', options)
    else new Notification('Pause vorbei', options)
  } catch {
    // keine Mitteilung möglich
  }
}

export async function clearRestNotification(): Promise<void> {
  try {
    const reg = await registration()
    for (const n of (await reg?.getNotifications({ tag: TAG })) ?? []) n.close()
  } catch {
    // nichts zu schließen
  }
}

const WORKOUT_TAG = 'pumpi-training'

/** Stehende Mitteilung, solange ein Training läuft und die App im Hintergrund ist. Ein Tipp darauf führt zurück ins Training. */
export async function notifyWorkoutRunning(name: string, sessionId: string): Promise<void> {
  if (!notifySupported() || Notification.permission !== 'granted') return
  try {
    const reg = await registration()
    // ohne Service Worker (Dev-Server) gibt es keinen Rückweg per Tipp, also auch keine Mitteilung
    await reg?.showNotification(`Training läuft: ${name}`, {
      body: 'Tippen, um zum Training zurückzukehren.',
      tag: WORKOUT_TAG,
      silent: true,
      icon: './icons/icon-192.png',
      data: { hash: `#/training/${sessionId}` },
    })
  } catch {
    // keine Mitteilung möglich
  }
}

export async function clearWorkoutNotification(): Promise<void> {
  try {
    const reg = await registration()
    for (const n of (await reg?.getNotifications({ tag: WORKOUT_TAG })) ?? []) n.close()
  } catch {
    // nichts zu schließen
  }
}
