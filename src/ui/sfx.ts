// Простые звуки без файлов: синтез через Web Audio.
// Браузер разрешает звук только после первого нажатия клавиши — unlock() вызывается из обработчика ввода.

let ctx: AudioContext | null = null;
let muted = false;
let ringing: OscillatorNode | undefined;

function ring() {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  const wave = ctx.createOscillator(), gain = ctx.createGain();
  wave.frequency.setValueAtTime(3050,t);
  wave.frequency.linearRampToValueAtTime(2940,t+5);
  gain.gain.setValueAtTime(0,t);
  gain.gain.linearRampToValueAtTime(.016,t+.12);
  gain.gain.linearRampToValueAtTime(.009,t+4.5);
  gain.gain.linearRampToValueAtTime(0,t+5);
  wave.connect(gain).connect(ctx.destination);
  ringing = wave;
  wave.onended = () => { if (ringing === wave) ringing = undefined; };
  wave.start(t);
  wave.stop(t+5);
}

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
  ring,
  toggleMute: () => { muted = !muted; if (muted) ringing?.stop(); return muted; },
  isMuted: () => muted,

  // --- бой ---
  /** «!» перед боем: резкий двойной сигнал. */
  alert: () => { tone(1320, 0.07, 'square', 0.06); setTimeout(() => tone(1760, 0.16, 'square', 0.06), 70); },
  /** Переход в бой: свист вверх. */
  whoosh: () => { noise(0.35, 0.05, 400, 3200); tone(220, 0.35, 'sawtooth', 0.03, 880); },
  slash: () => { noise(0.12, 0.06, 2500, 600); tone(880, 0.08, 'square', 0.03, 440); },
  peck: () => { tone(1100, 0.04, 'square', 0.05, 700); setTimeout(() => tone(900, 0.04, 'square', 0.05, 500), 50); },
  hit: () => { noise(0.1, 0.08, 900, 200); tone(140, 0.12, 'square', 0.05, 70); },
  hurt: () => { tone(300, 0.15, 'sawtooth', 0.06, 120); noise(0.08, 0.05, 1200, 300); },
  heal: () => { [784, 988, 1175].forEach((f, i) => setTimeout(() => tone(f, 0.12, 'sine', 0.06), i * 70)); },
  defend: () => { tone(440, 0.08, 'triangle', 0.06); setTimeout(() => tone(330, 0.14, 'triangle', 0.06), 60); },
  act: () => { tone(587, 0.07, 'triangle', 0.05); setTimeout(() => tone(740, 0.1, 'triangle', 0.05), 80); },
  mercy: () => { [880, 1108, 1318, 1760].forEach((f, i) => setTimeout(() => tone(f, 0.1, 'square', 0.035), i * 55)); },
  spare: () => { [523, 659, 784, 1047, 1319].forEach((f, i) => setTimeout(() => tone(f, 0.28, 'triangle', 0.05), i * 110)); },
  graze: () => tone(1500, 0.03, 'square', 0.02),
  scatter: () => { noise(0.6, 0.07, 1800, 150); [330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.22, 'triangle', 0.04), i * 140)); },
  creak: () => { tone(90, 0.25, 'sawtooth', 0.04, 140); },
  /** Порыв ветра. */
  wind: () => noise(0.9, 0.03, 300, 900),
  train: () => {
    tone(349,.83,'sine',.044,367);
    tone(522,.94,'sine',.025,537);
    for(let i=0;i<6;i++)for(const offset of [0,92])setTimeout(()=>{
      noise(.07,.05,860,110);
      tone(86,.1,'triangle',.039,51);
    },i*350+offset);
  },
  ambience: (place:string) => {
    if(place==='museum'){
      tone(570,.035,'triangle',.015,230);
      return;
    }
    if(place==='ponds'){
      noise(2.8,.013,3900,2400);
      tone(1570,.07,'sine',.008,1320);
      return;
    }
    if(place==='lake'||place==='bridge') noise(2.3,.028,670,175);
    else noise(3.2,.018,180,490);
    if(place==='woods'&&Math.random()<.65){
      const f=1700+Math.random()*1000;
      tone(f,.14,'sine',.011,f*1.26);
      setTimeout(()=>tone(f*1.2,.24,'sine',.008,f*.94),155);
    }
  },
  /** Карандаш дорисовывает: быстрый шорох и звон. */
  sketch: () => { noise(0.5, 0.04, 3000, 5000); [784, 988, 1319].forEach((f, i) => setTimeout(() => tone(f, 0.12, 'triangle', 0.04), 200 + i * 90)); },
  /** Ржание: вверх и вниз с дрожью. */
  neigh: () => { tone(620, 0.25, 'sawtooth', 0.03, 1050); setTimeout(() => tone(1000, 0.45, 'sawtooth', 0.03, 480), 220); },
  /** Топот копыт. */
  hoof: () => { [0, 110, 260, 370].forEach((d) => setTimeout(() => { noise(0.06, 0.06, 500, 180); tone(95, 0.06, 'triangle', 0.05); }, d)); },
  pickup: () => { tone(988, 0.06, 'square', 0.04); setTimeout(() => tone(1319, 0.1, 'square', 0.04), 70); },
};

/** Шум (солома, удары, ветер): фильтр с плавным сдвигом частоты. */
function noise(dur: number, vol: number, from: number, to: number): void {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const f = ctx.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.setValueAtTime(from, t);
  f.frequency.exponentialRampToValueAtTime(to, t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(ctx.destination);
  src.start(t);
}

/**
 * Простая фоновая музыка: короткий цикл нот. Music.play('battle') / Music.stop().
 * Ноты — частоты, 0 — пауза.
 */
const TRACKS: Record<string, { bpm: number; lead: number[]; bass: number[] }> = {
  mist: {
    bpm: 56,
    lead: [330,0,0,0,0,311,0,0,247,0,0,0,0,0,0,0],
    bass: [82,0,0,0,0,0,98,0,0,0,0,0,82,0,0,0],
  },
  // бодрый тренировочный бой
  battle: {
    bpm: 150,
    lead: [659, 0, 784, 659, 587, 0, 523, 587, 659, 0, 784, 880, 784, 0, 659, 0, 523, 0, 587, 659, 587, 0, 494, 523, 587, 0, 659, 587, 523, 0, 0, 0],
    bass: [131, 131, 196, 131, 147, 147, 220, 147, 165, 165, 247, 165, 196, 196, 147, 196],
  },
  // водонапорная башня: ветрено и немного тревожно
  tower: {
    bpm: 76,
    lead: [440, 0, 523, 0, 659, 0, 587, 0, 523, 0, 494, 0, 440, 0, 0, 0, 392, 0, 440, 0, 523, 0, 494, 0, 440, 0, 392, 0, 330, 0, 0, 0],
    bass: [110, 0, 0, 0, 147, 0, 0, 0, 131, 0, 0, 0, 98, 0, 0, 0],
  },
  // бой с тенью
  boss: {
    bpm: 160,
    lead: [440, 0, 440, 523, 494, 0, 440, 392, 440, 0, 659, 0, 587, 523, 494, 0, 392, 0, 392, 494, 440, 0, 392, 349, 330, 0, 392, 440, 494, 0, 0, 0],
    bass: [110, 110, 165, 110, 98, 98, 147, 98, 87, 87, 131, 87, 82, 82, 123, 82],
  },
  // ясная поляна: широко, просторно, ритм — как шаг коня
  polyana: {
    bpm: 96,
    lead: [392, 0, 0, 494, 0, 587, 0, 0, 523, 0, 494, 0, 440, 0, 0, 0, 392, 0, 0, 440, 0, 494, 0, 0, 587, 0, 523, 0, 494, 0, 0, 0],
    bass: [98, 0, 147, 0, 131, 0, 165, 0, 110, 0, 165, 0, 147, 0, 98, 0],
  },
  // чистые пруды: медленно, задумчиво, как стихи
  ponds: {
    bpm: 70,
    lead: [523, 0, 0, 0, 494, 0, 440, 0, 392, 0, 0, 0, 440, 0, 0, 0, 349, 0, 0, 0, 392, 0, 440, 0, 494, 0, 0, 0, 392, 0, 0, 0],
    bass: [131, 0, 0, 0, 110, 0, 0, 0, 87, 0, 0, 0, 98, 0, 0, 0],
  },
  // опушка: тихо, птички — только мягкий бас
  meadow: {
    bpm: 84,
    lead: [523, 0, 659, 0, 784, 0, 659, 0, 587, 0, 698, 0, 659, 0, 0, 0, 523, 0, 659, 0, 784, 0, 880, 0, 784, 0, 659, 0, 587, 0, 0, 0],
    bass: [131, 0, 0, 0, 175, 0, 0, 0, 131, 0, 0, 0, 196, 0, 0, 0],
  },
};

let musicTimer: ReturnType<typeof setInterval> | null = null;
let musicName = '';

export const Music = {
  play(name: string, volume = 1): void {
    if (musicName === name && musicTimer) return;
    Music.stop();
    const tr = TRACKS[name];
    if (!tr) return;
    musicName = name;
    let step = 0;
    const ms = 60000 / tr.bpm / 2; // восьмые
    musicTimer = setInterval(() => {
      const l = tr.lead[step % tr.lead.length];
      if (l) tone(l, (ms / 1000) * 0.9, 'square', 0.018 * volume);
      if (step % 2 === 0) {
        const b = tr.bass[(step / 2) % tr.bass.length];
        if (b) tone(b, (ms / 1000) * 1.8, 'triangle', 0.05 * volume);
      }
      step++;
    }, ms);
  },
  stop(): void {
    if (musicTimer) clearInterval(musicTimer);
    musicTimer = null;
    musicName = '';
  },
};
