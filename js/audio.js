// SFX retro sintetizados con WebAudio — sin assets externos

let ctx = null;
function ac() {
  if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function blip({ freq = 440, end = freq, type = 'square', dur = 0.1, vol = 0.18, slideType = 'exponentialRampToValueAtTime' }) {
  const c = ac();
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, c.currentTime);
  o.frequency[slideType](Math.max(end, 1), c.currentTime + dur);
  g.gain.setValueAtTime(vol, c.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur);
  o.connect(g).connect(c.destination);
  o.start();
  o.stop(c.currentTime + dur + 0.02);
}

function noise(dur = 0.2, vol = 0.2, lowpass = 1200) {
  const c = ac();
  const len = Math.floor(c.sampleRate * dur);
  const buf = c.createBuffer(1, len, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = c.createBufferSource();
  src.buffer = buf;
  const f = c.createBiquadFilter();
  f.type = 'lowpass'; f.frequency.value = lowpass;
  const g = c.createGain();
  g.gain.setValueAtTime(vol, c.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur);
  src.connect(f).connect(g).connect(c.destination);
  src.start();
}

export const sfx = {
  unlock: () => ac(),  // llamar en el primer gesto del usuario
  shoot:   () => { blip({ freq: 880, end: 110, dur: 0.09, vol: 0.12 }); },
  smg:     () => { blip({ freq: 1200, end: 300, dur: 0.05, vol: 0.09 }); },
  shotgun: () => { noise(0.25, 0.3, 900); blip({ freq: 220, end: 60, dur: 0.2, vol: 0.2 }); },
  plasma:  () => { blip({ freq: 200, end: 1400, dur: 0.25, vol: 0.16, type: 'sawtooth' }); },
  enemyShoot: () => { blip({ freq: 520, end: 180, dur: 0.12, vol: 0.08, type: 'sawtooth' }); },
  hit:     () => { noise(0.08, 0.15, 2500); },
  hurt:    () => { blip({ freq: 160, end: 50, dur: 0.25, vol: 0.25, type: 'sawtooth' }); },
  explode: () => { noise(0.45, 0.35, 600); blip({ freq: 120, end: 30, dur: 0.4, vol: 0.25, type: 'triangle' }); },
  pickup:  () => { blip({ freq: 660, end: 1320, dur: 0.12, vol: 0.14 }); blip({ freq: 990, end: 1980, dur: 0.12, vol: 0.1 }); },
  cash:    () => { blip({ freq: 1046, end: 1046, dur: 0.06, vol: 0.12 }); setTimeout(() => blip({ freq: 1568, end: 1568, dur: 0.1, vol: 0.12 }), 60); },
  buy:     () => { blip({ freq: 523, end: 523, dur: 0.07, vol: 0.12 }); setTimeout(() => blip({ freq: 784, end: 784, dur: 0.07, vol: 0.12 }), 70); setTimeout(() => blip({ freq: 1046, end: 1046, dur: 0.12, vol: 0.12 }), 140); },
  deny:    () => { blip({ freq: 150, end: 100, dur: 0.18, vol: 0.15, type: 'sawtooth' }); },
  menu:    () => { blip({ freq: 700, end: 700, dur: 0.04, vol: 0.08 }); },
  extract: () => { [440, 554, 659, 880].forEach((f, i) => setTimeout(() => blip({ freq: f, end: f, dur: 0.18, vol: 0.14 }), i * 110)); },
  empty:   () => { blip({ freq: 300, end: 250, dur: 0.05, vol: 0.1 }); },
};
