// All audio is synthesised at runtime with the Web Audio API — no audio files, no network.
export function createAudio() {
  const audio = {
    ctx: null,
    master: null,
    sfxBus: null,
    musicBus: null,
    muted: false,
    musicTimer: null,
    musicStep: 0,
    nightMode: false,
    voices: 0,
  };

  function ensureContext() {
    if (audio.ctx) {
      if (audio.ctx.state === 'suspended') audio.ctx.resume();
      return true;
    }
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return false;
      audio.ctx = new Ctx();
      audio.master = audio.ctx.createGain();
      audio.master.gain.value = 0.5;
      audio.master.connect(audio.ctx.destination);
      audio.sfxBus = audio.ctx.createGain();
      audio.sfxBus.gain.value = 0.9;
      audio.sfxBus.connect(audio.master);
      audio.musicBus = audio.ctx.createGain();
      audio.musicBus.gain.value = 0.22;
      audio.musicBus.connect(audio.master);
      return true;
    } catch {
      return false;
    }
  }

  function tone(freq, duration, type, volume, slideTo) {
    if (!ensureContext() || audio.muted || audio.voices >= 12) return;
    const t0 = audio.ctx.currentTime;
    const osc = audio.ctx.createOscillator();
    const gain = audio.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + duration);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(volume, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(gain);
    gain.connect(audio.sfxBus);
    audio.voices++;
    osc.onended = () => { audio.voices--; };
    osc.start(t0);
    osc.stop(t0 + duration + 0.05);
  }

  function noiseBurst(duration, volume, filterFreq) {
    if (!ensureContext() || audio.muted || audio.voices >= 12) return;
    const t0 = audio.ctx.currentTime;
    const len = Math.max(1, Math.floor(audio.ctx.sampleRate * duration));
    const buffer = audio.ctx.createBuffer(1, len, audio.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const source = audio.ctx.createBufferSource();
    source.buffer = buffer;
    const filter = audio.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const gain = audio.ctx.createGain();
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(audio.sfxBus);
    audio.voices++;
    source.onended = () => { audio.voices--; };
    source.start(t0);
  }

  audio.unlock = function unlock() {
    ensureContext();
  };

  audio.chop = function chop() { tone(180, 0.09, 'square', 0.16, 90); noiseBurst(0.06, 0.1, 900); };
  audio.pickup = function pickup() { tone(620, 0.12, 'sine', 0.18, 940); };
  audio.eat = function eat() { tone(340, 0.1, 'sine', 0.18, 520); tone(520, 0.1, 'sine', 0.12, 700); };
  audio.build = function build() { tone(140, 0.16, 'sawtooth', 0.2, 70); noiseBurst(0.12, 0.16, 500); };
  audio.hurt = function hurt() { tone(220, 0.22, 'sawtooth', 0.24, 60); };
  audio.wispDie = function wispDie() { tone(880, 0.3, 'sine', 0.16, 160); noiseBurst(0.2, 0.08, 2400); };
  audio.flare = function flare() { noiseBurst(0.5, 0.14, 3200); tone(440, 0.4, 'sine', 0.1, 880); };
  audio.dawn = function dawn() { [523, 659, 784].forEach((f, i) => setTimeout(() => tone(f, 0.5, 'sine', 0.14), i * 140)); };
  audio.dusk = function dusk() { tone(196, 0.6, 'sine', 0.14, 130); tone(147, 0.6, 'sine', 0.1, 98); };
  audio.win = function win() { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.55, 'sine', 0.16), i * 160)); };
  audio.lose = function lose() { [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.5, 'sine', 0.14), i * 180)); };
  audio.click = function click() { tone(700, 0.05, 'square', 0.1); };

  // Music: a small scheduled sequencer. A-minor pentatonic arpeggio by day,
  // slower and lower at night, with a soft pad underneath.
  const dayNotes = [220, 261.63, 329.63, 392, 440, 392, 329.63, 261.63];
  const nightNotes = [164.81, 196, 220, 261.63, 220, 196, 164.81, 146.83];

  audio.startMusic = function startMusic() {
    if (!ensureContext() || audio.musicTimer) return;
    audio.musicTimer = setInterval(() => {
      if (audio.muted || !audio.ctx) return;
      const notes = audio.nightMode ? nightNotes : dayNotes;
      const freq = notes[audio.musicStep % notes.length];
      const t0 = audio.ctx.currentTime;
      const osc = audio.ctx.createOscillator();
      const gain = audio.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(0.16, t0 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.9);
      osc.connect(gain);
      gain.connect(audio.musicBus);
      osc.start(t0);
      osc.stop(t0 + 1);
      audio.musicStep++;
    }, 340);
  };

  audio.setNight = function setNight(isNight) {
    audio.nightMode = isNight;
  };

  audio.setMuted = function setMuted(muted) {
    audio.muted = muted;
    if (audio.master) audio.master.gain.value = muted ? 0 : 0.5;
  };

  return audio;
}
