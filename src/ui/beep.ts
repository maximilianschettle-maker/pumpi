// Ton am Ende der Pause. Er wird beim Start der Pause im Audio-Takt vorgeplant und hängt damit
// nicht an JavaScript-Timern, die der Browser im Hintergrund drosselt.
let ctx: AudioContext | undefined
let planned: OscillatorNode[] = []

export function cancelBeep(): void {
  for (const o of planned) {
    try {
      o.stop()
      o.disconnect()
    } catch {
      // schon vorbei
    }
  }
  planned = []
}

export function scheduleBeep(inSeconds: number): void {
  scheduleBeeps([inSeconds])
}

/** Mehrere Töne auf einmal vorplanen, z. B. Start und Ziel der Stoppuhr. Ersetzt alles bisher Geplante. */
export function scheduleBeeps(times: number[]): void {
  cancelBeep()
  try {
    ctx ??= new AudioContext()
    void ctx.resume()
    for (const inSeconds of times)
    for (const offset of [0, 0.25]) {
      const o = ctx.createOscillator()
      const g = ctx.createGain()
      o.frequency.value = 880
      g.gain.value = 0.2
      o.connect(g).connect(ctx.destination)
      const t = ctx.currentTime + Math.max(0, inSeconds) + offset
      o.start(t)
      o.stop(t + 0.15)
      planned.push(o)
    }
  } catch {
    // kein Audio verfügbar
  }
}
