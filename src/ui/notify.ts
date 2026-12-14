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
