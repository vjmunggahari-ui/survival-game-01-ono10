var LT = window.LT || (window.LT = {});

LT.audio = (function () {
  const C = LT.CONFIG.audio;
  let ctx = null;
  let master = null;
  let sfxBus = null;
  let musicBus = null;
  let muted = false;
  let gesture = false;
  let droneNodes = null;
  let musicNext = 0;
  let musicStep = 0;

  function noteGesture() {
    gesture = true;
  }

  function ensure() {
    if (!gesture) return null;
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume().catch(function () {});
      return ctx;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : C.master;
      master.connect(ctx.destination);
      sfxBus = ctx.createGain();
      sfxBus.gain.value = C.sfx;
      sfxBus.connect(master);
      musicBus = ctx.createGain();
      musicBus.gain.value = 0.4;
      musicBus.connect(master);
    } catch (e) {
      ctx = null;
    }
    return ctx;
  }

  function tone(opts) {
    if (!ensure() || muted) return;
    const t0 = ctx.currentTime + (opts.delay || 0);
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = opts.type || 'sine';
    osc.frequency.setValueAtTime(opts.freq, t0);
    if (opts.freqEnd) osc.frequency.exponentialRampToValueAtTime(Math.max(1, opts.freqEnd), t0 + opts.dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(opts.vol || 0.2, t0 + (opts.attack || 0.008));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + opts.dur);
    osc.connect(g);
    g.connect(opts.bus || sfxBus);
    osc.start(t0);
    osc.stop(t0 + opts.dur + 0.05);
  }

  function noise(opts) {
    if (!ensure() || muted) return;
    const t0 = ctx.currentTime + (opts.delay || 0);
    const len = Math.max(1, Math.floor(ctx.sampleRate * opts.dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = opts.filterType || 'lowpass';
    filter.frequency.value = opts.filterFreq || 1200;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(opts.vol || 0.15, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + opts.dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(opts.bus || sfxBus);
    src.start(t0);
    src.stop(t0 + opts.dur + 0.05);
  }

  const sfx = {
    pickup: function () { tone({ freq: 660, freqEnd: 990, dur: 0.12, type: 'sine', vol: 0.18 }); },
    chop: function () { noise({ dur: 0.09, vol: 0.22, filterFreq: 900 }); tone({ freq: 140, freqEnd: 70, dur: 0.1, type: 'triangle', vol: 0.2 }); },
    clink: function () { tone({ freq: 1180, dur: 0.08, type: 'square', vol: 0.08 }); tone({ freq: 1560, dur: 0.1, type: 'square', vol: 0.06, delay: 0.03 }); },
    rustle: function () { noise({ dur: 0.14, vol: 0.12, filterFreq: 2400, filterType: 'highpass' }); },
    build: function () { tone({ freq: 220, freqEnd: 110, dur: 0.16, type: 'triangle', vol: 0.22 }); noise({ dur: 0.1, vol: 0.15, filterFreq: 700 }); },
    eat: function () { noise({ dur: 0.07, vol: 0.18, filterFreq: 800 }); noise({ dur: 0.07, vol: 0.18, filterFreq: 800, delay: 0.1 }); tone({ freq: 520, freqEnd: 780, dur: 0.1, type: 'sine', vol: 0.12, delay: 0.18 }); },
    hurt: function () { tone({ freq: 160, freqEnd: 55, dur: 0.25, type: 'sawtooth', vol: 0.22 }); noise({ dur: 0.15, vol: 0.18, filterFreq: 500 }); },
    swing: function () { noise({ dur: 0.08, vol: 0.08, filterFreq: 1800, filterType: 'bandpass' }); },
    hiss: function () { noise({ dur: 0.35, vol: 0.14, filterFreq: 3200, filterType: 'highpass' }); },
    wispDie: function () { tone({ freq: 880, freqEnd: 220, dur: 0.3, type: 'sine', vol: 0.16 }); noise({ dur: 0.25, vol: 0.1, filterFreq: 2000 }); },
    dawn: function () { tone({ freq: 523, dur: 0.4, type: 'sine', vol: 0.14 }); tone({ freq: 659, dur: 0.4, type: 'sine', vol: 0.14, delay: 0.12 }); tone({ freq: 784, dur: 0.6, type: 'sine', vol: 0.14, delay: 0.24 }); },
    dusk: function () { tone({ freq: 392, dur: 0.4, type: 'sine', vol: 0.12 }); tone({ freq: 311, dur: 0.55, type: 'sine', vol: 0.12, delay: 0.14 }); },
    click: function () { tone({ freq: 880, dur: 0.05, type: 'sine', vol: 0.1 }); },
    error: function () { tone({ freq: 220, dur: 0.12, type: 'square', vol: 0.08 }); },
    win: function () { const notes = [523, 659, 784, 1047]; notes.forEach(function (f, i) { tone({ freq: f, dur: 0.5, type: 'sine', vol: 0.16, delay: i * 0.14 }); }); },
    flare: function () { tone({ freq: 220, freqEnd: 880, dur: 0.35, type: 'sine', vol: 0.18 }); noise({ dur: 0.3, vol: 0.12, filterFreq: 3000, filterType: 'highpass' }); tone({ freq: 1047, dur: 0.3, type: 'sine', vol: 0.1, delay: 0.1 }); },
    lose: function () { const notes = [392, 330, 262, 196]; notes.forEach(function (f, i) { tone({ freq: f, dur: 0.5, type: 'triangle', vol: 0.14, delay: i * 0.16 }); }); },
  };

  function startDrone() {
    if (!ensure() || muted || droneNodes) return;
    const g = ctx.createGain();
    g.gain.value = 0.0001;
    g.gain.exponentialRampToValueAtTime(0.045, ctx.currentTime + 2);
    const o1 = ctx.createOscillator();
    o1.type = 'sine';
    o1.frequency.value = 55;
    const o2 = ctx.createOscillator();
    o2.type = 'sine';
    o2.frequency.value = 55.7;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.07;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.02;
    lfo.connect(lfoGain);
    lfoGain.connect(g.gain);
    o1.connect(g);
    o2.connect(g);
    g.connect(musicBus);
    o1.start();
    o2.start();
    lfo.start();
    droneNodes = { g: g, o1: o1, o2: o2, lfo: lfo };
  }

  function stopDrone() {
    if (!droneNodes || !ctx) return;
    const d = droneNodes;
    droneNodes = null;
    d.g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 1.2);
    const stopAt = ctx.currentTime + 1.4;
    d.o1.stop(stopAt);
    d.o2.stop(stopAt);
    d.lfo.stop(stopAt);
  }

  const SCALE = [262, 294, 330, 392, 440, 523, 587];
  function musicTick(isNight) {
    if (!ensure() || muted) return;
    const now = ctx.currentTime;
    if (musicNext < now) musicNext = now + 0.05;
    while (musicNext < now + 0.35) {
      const step = musicStep % 8;
      musicStep++;
      if (step === 0 || step === 3 || (isNight && step === 5)) {
        const idx = (musicStep * 5 + 2) % SCALE.length;
        const f = SCALE[idx];
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = f * (isNight ? 0.5 : 1);
        const t0 = musicNext;
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(isNight ? 0.05 : 0.035, t0 + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.9);
        osc.connect(g);
        g.connect(musicBus);
        osc.start(t0);
        osc.stop(t0 + 1);
      }
      musicNext += 0.42;
    }
  }

  return {
    ensure: ensure,
    noteGesture: noteGesture,
    sfx: sfx,
    startDrone: startDrone,
    stopDrone: stopDrone,
    musicTick: musicTick,
    setMuted: function (m) {
      muted = m;
      if (master && ctx) master.gain.setValueAtTime(m ? 0 : C.master, ctx.currentTime);
      if (m) stopDrone();
    },
    isMuted: function () { return muted; },
  };
})();
