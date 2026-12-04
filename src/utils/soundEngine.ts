let context: AudioContext | undefined
let enabled = false
const pentatonic = [196,220,261.63,293.66,329.63,392]

export async function enableSound(next: boolean) {
  enabled = next
  if (!next) return
  try {
    context ??= new AudioContext()
    await context.resume()
    if (enabled) playSound('page')
  } catch { enabled = false }
}
export function playSound(kind: 'pluck' | 'seal' | 'page') {
  if (!enabled || !context || context.state !== 'running') return
  const audio = context
  const notes = kind === 'seal' ? [3,5] : kind === 'pluck' ? [0,3,4] : [2,1]
  notes.forEach((note,index) => {
    const start = audio.currentTime+index*0.075
    const duration = kind === 'seal' ? 0.56 : kind === 'pluck' ? 0.38 : 0.14
    const oscillator = audio.createOscillator()
    const envelope = audio.createGain()
    oscillator.type = kind === 'pluck' ? 'triangle' : 'sine'
    oscillator.frequency.value = pentatonic[note]*(kind === 'seal' ? 2 : 1)
    envelope.gain.setValueAtTime(0.0001,start)
    envelope.gain.exponentialRampToValueAtTime(kind === 'page' ? 0.012 : 0.027,start+0.012)
    envelope.gain.exponentialRampToValueAtTime(0.0001,start+duration)
    oscillator.connect(envelope).connect(audio.destination)
    oscillator.start(start)
    oscillator.stop(start+duration)
  })
}

