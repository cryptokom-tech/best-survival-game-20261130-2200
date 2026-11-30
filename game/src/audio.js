// Tiny procedural sound: short WebAudio blips for gathering, crafting,
// pinches and dawn. No audio files, so the game stays fully offline.
// Sound starts on the first user gesture, as browsers require.

let audioCtx = null;
let muted = false;

export function ensureAudio() {
  if (audioCtx) return;
  try {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  } catch {
    audioCtx = null;
  }
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

function blip(freqA, freqB, seconds, type = 'triangle', gainPeak = 0.12) {
  if (!audioCtx || muted) return;
  const now = audioCtx.currentTime;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freqA, now);
  osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqB), now + seconds);
  gain.gain.setValueAtTime(gainPeak, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + seconds);
  osc.connect(gain).connect(audioCtx.destination);
  osc.start(now);
  osc.stop(now + seconds + 0.02);
}

export function soundGather() {
  blip(190, 90, 0.09, 'square', 0.07);
}

export function soundPickup() {
  blip(520, 780, 0.1, 'sine', 0.1);
}

export function soundCraft() {
  blip(240, 140, 0.12, 'triangle', 0.12);
  setTimeout(() => blip(330, 210, 0.1, 'triangle', 0.09), 60);
}

export function soundHurt() {
  blip(160, 60, 0.16, 'sawtooth', 0.12);
}

export function soundPinch() {
  blip(900, 300, 0.07, 'square', 0.06);
}

export function soundEat() {
  blip(300, 420, 0.12, 'sine', 0.1);
}

export function soundDawn() {
  blip(392, 392, 0.22, 'sine', 0.09);
  setTimeout(() => blip(523, 523, 0.3, 'sine', 0.09), 160);
}

export function soundNight() {
  blip(220, 110, 0.4, 'sine', 0.08);
}
