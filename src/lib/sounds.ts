let ctx: AudioContext | null = null;
let muted = false;
let ambientNode: GainNode | null = null;

function getCtx() {
  if (typeof window === 'undefined') return null;
  if (!ctx) ctx = new AudioContext();
  return ctx;
}

function tone(freq: number, duration = 0.12, type: OscillatorType = 'sine', volume = 0.04) {
  const audio = getCtx();
  if (!audio || muted) return;
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.value = volume;
  gain.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + duration);
  osc.connect(gain);
  gain.connect(audio.destination);
  osc.start();
  osc.stop(audio.currentTime + duration);
}

export function setMuted(next: boolean) {
  muted = next;
  if (ambientNode) {
    ambientNode.gain.value = muted ? 0 : 0.015;
  }
}

export function isMuted() {
  return muted;
}

export function startAmbientDrone() {
  const audio = getCtx();
  if (!audio || ambientNode) return;
  const osc = audio.createOscillator();
  const lfo = audio.createOscillator();
  const lfoGain = audio.createGain();
  const gain = audio.createGain();

  osc.type = 'triangle';
  osc.frequency.value = 64;
  lfo.type = 'sine';
  lfo.frequency.value = 0.08;
  lfoGain.gain.value = 6;
  gain.gain.value = muted ? 0 : 0.015;

  lfo.connect(lfoGain);
  lfoGain.connect(osc.frequency);
  osc.connect(gain);
  gain.connect(audio.destination);

  osc.start();
  lfo.start();
  ambientNode = gain;
}

export function playPingSound() {
  tone(880, 0.08, 'square', 0.05);
  setTimeout(() => tone(1046, 0.12, 'square', 0.05), 70);
}

export function playEvidenceSound() {
  tone(420, 0.06, 'triangle', 0.04);
  setTimeout(() => tone(560, 0.09, 'triangle', 0.04), 50);
}

export function playRevealSound() {
  tone(392, 0.18, 'sine', 0.05);
  setTimeout(() => tone(523, 0.18, 'sine', 0.05), 110);
  setTimeout(() => tone(659, 0.22, 'sine', 0.05), 200);
}

export function playUIClick() {
  tone(620, 0.04, 'sine', 0.03);
}

export function playTimerWarning() {
  tone(220, 0.06, 'square', 0.05);
}

