// Ton am Ende der Pause. Er wird beim Start der Pause im Audio-Takt vorgeplant und hängt damit
// nicht an JavaScript-Timern, die der Browser im Hintergrund drosselt.
let ctx: AudioContext | undefined

/** Ein vorgeplanter Doppelton */
interface Planned {
  nodes: OscillatorNode[]
  /** Startzeit im Audio-Takt */
  at: number
  /** Startzeit nach der Uhr: der Audio-Takt bleibt stehen, solange der Browser den Ton angehalten hat */
  due: number
}
let planned: Planned[] = []

/** Vom Ende eines Tons bleibt so viel Luft, bis er als erledigt gilt */
const DUE_SLACK_MS = 400

function stop(p: Planned): void {
  for (const o of p.nodes) {
    try {
      o.stop()
      o.disconnect()
    } catch {
      // schon vorbei
    }
  }
}

function tone(audio: AudioContext, at: number): OscillatorNode[] {
  return [0, 0.25].map((offset) => {
    const o = audio.createOscillator()
    const g = audio.createGain()
    o.frequency.value = 880
    g.gain.value = 0.2
    o.connect(g).connect(audio.destination)
    o.start(at + offset)
    o.stop(at + offset + 0.15)
    return o
  })
}

function wake(audio: AudioContext): void {
  // nach einem App-Wechsel oder Anruf steht der Ton still ('suspended', auf dem iPhone 'interrupted')
  if (audio.state !== 'running') void audio.resume().catch(() => undefined)
}

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (ctx && !document.hidden && planned.length > 0) wake(ctx)
  })
}

/**
 * Nimmt geplante Töne zurück. Ein Ton, der gerade klingt, klingt aus: sonst schnitte ihn ab,
 * wer beim Ablauf der Uhr gleich die nächste startet oder die Uhr schließt.
 */
export function cancelBeep(): void {
  const now = ctx?.currentTime ?? 0
  for (const p of planned) if (p.at > now) stop(p)
  planned = []
}

/**
 * Die Uhr ist abgelaufen: der dazu geplante Ton soll jetzt zu hören sein. Hängt der Audio-Takt hinter der Uhr
 * (der Browser hatte den Ton angehalten), käme er zu spät oder gar nicht; dann erklingt er sofort.
 */
export function beepDue(): void {
  if (!ctx) return
  wake(ctx)
  const now = ctx.currentTime
  for (const p of planned) {
    if (p.due > Date.now() + DUE_SLACK_MS || p.at <= now) continue
    stop(p)
    try {
      p.nodes = tone(ctx, now)
      p.at = now
    } catch {
      // kein Audio verfügbar
    }
  }
}

export function scheduleBeep(inSeconds: number): void {
  scheduleBeeps([inSeconds])
}

/** Mehrere Töne auf einmal vorplanen, z. B. Start und Ziel der Stoppuhr. Ersetzt alles bisher Geplante. */
export function scheduleBeeps(times: number[]): void {
  cancelBeep()
  try {
    ctx ??= new AudioContext()
    wake(ctx)
    for (const inSeconds of times) {
      const wait = Math.max(0, inSeconds)
      const at = ctx.currentTime + wait
      planned.push({ nodes: tone(ctx, at), at, due: Date.now() + wait * 1000 })
    }
  } catch {
    // kein Audio verfügbar
  }
}
