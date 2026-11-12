// Простые звуки без файлов: синтез через Web Audio.
// Браузер разрешает звук только после первого нажатия клавиши — unlock() вызывается из обработчика ввода.

let ctx: AudioContext | null = null;
let muted = false;

export function unlockAudio(): void {
  if (ctx) { if (ctx.state === 'suspended') void ctx.resume(); return; }
  try {
    ctx = new AudioContext();
  } catch {
    ctx = null;
  }
}

function tone(freq: number, dur: number, type: OscillatorType, vol: number, slideTo?: number): void {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(ctx.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
}

export const Sfx = {
  blip: (pitch = 1) => tone(520 * pitch + Math.random() * 40, 0.04, 'square', 0.03),
  move: () => tone(660, 0.05, 'square', 0.04),
  confirm: () => { tone(660, 0.06, 'square', 0.05); setTimeout(() => tone(990, 0.08, 'square', 0.05), 60); },
  cancel: () => tone(330, 0.08, 'square', 0.05, 220),
  deny: () => tone(150, 0.15, 'sawtooth', 0.04, 110),
  step: () => tone(120 + Math.random() * 30, 0.03, 'triangle', 0.05),
  magic: () => { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.18, 'triangle', 0.05), i * 90)); },
  sad: () => { [392, 349, 311, 262].forEach((f, i) => setTimeout(() => tone(f, 0.25, 'triangle', 0.05), i * 160)); },
  toggleMute: () => { muted = !muted; return muted; },
};
