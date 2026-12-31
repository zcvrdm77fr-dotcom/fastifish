// If you add recordings, use the matching local file name instead of null.
// Optional lines are loaded only when configured.
export const voices = {
  savo: null,
  pohjanmaa: null,
  turku: null,
  stadi: null,
  jari: null,
  koukku: null
};
export const sayings = {
  savo: 'Voe tokkiinsa, nyt nyk!',
  pohjanmaa: 'Nyt on komia vonkale!',
  turku: 'Kui iso kala tää o!',
  stadi: 'Hei, toihan on jäätävä mötikkä!',
  jari: 'Jari, sinut pittää ny tappaa!'
};
// Laiturihumppa, 4 bars of 4/4 in eighth notes. The reeds answer the sung line.
// Onset, MIDI pitch, duration. Every bar starts with a new bass / offbeat pair.
const melody = [
  [0, 74, 1.3],
  [2, 69, 0.7],
  [3, 72, 1.4],
  [5, 67, 1.7],
  [8, 70, 0.85],
  [9, 72, 0.72],
  [10, 76, 1.55],
  [12, 73, 1.75],
  [14, 74, 2.4],
  [17, 65, 0.8],
  [18, 69, 1.4],
  [20, 74, 0.66],
  [21, 77, 0.8],
  [22, 76, 1.5],
  [24, 70, 1.25],
  [26, 67, 0.65],
  [27, 73, 1.4],
  [29, 69, 0.65],
  [30, 64, 0.65],
  [31, 67, 0.7]
];
const chords = [
  [38, 45, 57, 62, 65],
  [45, 40, 55, 61, 64],
  [41, 45, 57, 62, 65],
  [43, 45, 55, 58, 62]
];
const hz = (n) => 440 * 2 ** ((n - 69) / 12);
// Label, offset in seconds, length and relative level in the local mono sprite.
export const effects = {
  duck: ['Kvaak kvaak', 0, 0.8, 0.83],
  boom: ['Jytky', 0.9, 1.46, 1.02],
  boing: ['Bojoing', 2.46, 1.35, 1.12],
  horn: ['Torille!', 3.91, 1.33, 0.54],
  cash: ['Massia', 5.34, 0.77, 1.25],
  scratch: ['Seis!', 6.21, 0.44, 0.76]
};
const key = 'ff-jarijahti-vol1';
export const tempo = (state, tension) =>
  state === 'fight' ? 130 + Math.min(1, Math.max(0, tension / 100)) * 47 : 124;
export function soundtrack() {
  const prefs = { music: 38, fx: 65, musicOff: false, fxOff: false, mute: false, memes: true };
  try {
    const old = JSON.parse(localStorage.getItem(key));
    for (const k in prefs)
      if (typeof old?.[k] === typeof prefs[k])
        prefs[k] = typeof prefs[k] === 'boolean' ? old[k] : Math.max(0, Math.min(100, old[k]));
  } catch {}
  let ac,
    fx,
    music,
    reed,
    brass,
    noisy,
    step = 0,
    next = 0,
    reelAt = 0,
    mode = 'idle';
  const samples = {};
  let memeSource, bank;
  function volume() {
    try {
      localStorage.setItem(key, JSON.stringify(prefs));
    } catch {}
    if (!ac) return;
    if (!prefs.memes || prefs.mute || prefs.fxOff || !prefs.fx) memeSource?.stop();
    music.gain.setTargetAtTime(
      prefs.mute || prefs.musicOff ? 0 : prefs.music * 0.008,
      ac.currentTime,
      0.015
    );
    fx.gain.setTargetAtTime(prefs.mute || prefs.fxOff ? 0 : prefs.fx * 0.009, ac.currentTime, 0.015);
  }
  function load(name, file) {
    return fetch(new URL('./aanet/' + file, import.meta.url))
      .then((r) => {
        if (!r.ok) throw Error();
        return r.arrayBuffer();
      })
      .then((data) => ac.decodeAudioData(data))
      .then((a) => {
        samples[name] = a;
      })
      .catch(() => {});
  }
  function unlock() {
    try {
      if (!ac) {
        const Context = window.AudioContext || window.webkitAudioContext;
        if (!Context) return;
        ac = new Context();
        const limiter = ac.createDynamicsCompressor();
        limiter.connect(ac.destination);
        music = ac.createGain();
        music.connect(limiter);
        fx = ac.createGain();
        fx.connect(limiter);
        const wave = (a) => ac.createPeriodicWave(new Float32Array(a.length), Float32Array.from(a));
        reed = wave([0, 1, 0.46, 0.31, 0.16, 0.19, 0.09, 0.08, 0.04, 0.06]);
        brass = wave([0, 0.6, 0.92, 0.6, 0.52, 0.34, 0.3, 0.2, 0.11]);
        noisy = ac.createBuffer(1, ac.sampleRate * 0.5, ac.sampleRate);
        const data = noisy.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
        volume();
        load('sprite', 'tehosteet.mp3');
        load('crowd', 'hurraus.mp3');
        bank = load('memes', 'meemit.mp3');
        for (const [name, file] of Object.entries(voices)) if (file) load(name, file);
      }
      if (ac.state !== 'running') ac.resume().catch(() => {});
    } catch {
      ac = null;
    }
  }
  function envelope(node, bus, time, duration, gain, attack = 0.012) {
    const g = ac.createGain(),
      p = g.gain;
    p.setValueAtTime(0.0001, time);
    p.linearRampToValueAtTime(gain, time + attack);
    p.setValueAtTime(gain * 0.8, time + duration * 0.52);
    p.exponentialRampToValueAtTime(0.0001, time + duration + 0.016);
    node.connect(g);
    g.connect(bus);
  }
  function tone(bus, time, n, dur, gain, type = 'sine', end = n) {
    const osc = ac.createOscillator();
    if (typeof type === 'string') osc.type = type;
    else osc.setPeriodicWave(type);
    osc.frequency.setValueAtTime(hz(n), time);
    osc.frequency.exponentialRampToValueAtTime(hz(end), time + dur);
    envelope(osc, bus, time, dur, gain);
    osc.start(time);
    osc.stop(time + dur + 0.05);
  }
  function sample(
    name,
    vol,
    offset = 0,
    dur = 0,
    bus = fx,
    time = ac?.currentTime,
    rate = 0.964 + Math.random() * 0.072
  ) {
    if (!ac || !samples[name]) return;
    const src = ac.createBufferSource();
    src.buffer = samples[name];
    src.playbackRate.value = rate;
    const span = dur || src.buffer.duration;
    envelope(src, bus, time, span / rate, vol, 0.006);
    src.start(time, offset, span);
    return src;
  }
  function meme(name) {
    if (!ac || !prefs.memes || prefs.mute || prefs.fxOff || !prefs.fx || !effects[name]) return;
    const [,offset,span,gain] = effects[name];
    memeSource?.stop();
    memeSource = sample('memes', gain, offset, span, fx, ac.currentTime, 1);
    return !!memeSource;
  }
  async function preview(name) {
    unlock();
    await bank;
    return meme(name);
  }
  function hiss(bus, t, dur, gain, frequency) {
    const s = ac.createBufferSource(),
      bp = ac.createBiquadFilter();
    s.buffer = noisy;
    bp.type = 'bandpass';
    bp.frequency.value = frequency;
    s.connect(bp);
    envelope(bp, bus, t, dur, gain);
    s.start(t);
    s.stop(t + dur + 0.03);
  }
  function accordion(t, n, d, gain) {
    tone(music, t, n, d, gain, reed);
    tone(music, t, n + 0.082, d * 0.97, gain * 0.47, reed);
  }
  function pulse(t, k, d, fast) {
    const chord = k >= 28 ? chords[1] : chords[k >> 3];
    if (k % 2 === 0) {
      if (k % 4 === 0) {
        const root = chord[k % 8 ? 1 : 0];
        tone(music, t, root, d * 1.6, 0.27, 'triangle');
        tone(music, t, root + 12, d * 1.1, 0.105, reed);
        tone(music, t, 44, d * 0.67, 0.13, 'sine', 29);
      } else {
        for (const n of chord.slice(2)) tone(music, t, n, d * (fast ? 0.78 : 1.04), 0.064, reed);
        hiss(music, t, 0.075, 0.09, 2200);
      }
    } else if (fast) hiss(music, t, 0.06, 0.045, 4600);
    const event = melody.find((e) => e[0] === k);
    if (event) accordion(t, event[1], d * event[2], 0.18);
    if (k === 0) sample('koukku', 0.7, 0, 0, music, t, 60 / (260 * d));
  }
  let fanfareUntil = 0;
  function tick(state, f) {
    const active = state === 'wait' || state === 'fight' || state === 'ready';
    const sound = ac?.state === 'running';
    const t = sound ? ac.currentTime : performance.now() / 1000;
    if (!active) {
      mode = 'idle';
      return;
    }
    if (mode === 'idle' || Math.abs(next - t) > 0.6) {
      step = 0;
      next = t + 0.015;
    }
    mode = state;

    if (t + 0.085 >= next) {
      const dur = 30 / tempo(mode, f?.tension ?? 0);
      if (next < t - 0.05) next = t;
      if (sound && !prefs.mute && !prefs.musicOff && next >= fanfareUntil) pulse(next, step, dur, !!f);

      step = (step + 1) % 32;
      next += dur;
    }
    if (sound && f && t > reelAt) {
      if (f.held) {
        // Keep the ratchet audible over the reeds, with a different tooth on each pull.
        sample('sprite', 2.45, 1.02 + Math.random() * 0.22, 0.28);
        for (let i = 0; i < 4; i++) hiss(fx, t + i * 0.051, 0.022, 0.16, 2200 + Math.random() * 800);
      }
      if (f.tension > 69) tone(fx, t, 61 + Math.random(), 0.16, 0.058, reed, 65);
      reelAt = t + (f.held ? 0.22 : 0.38);
    }
  }
  function cue(name, combo = 0) {
    if (!ac) return;
    const t = ac.currentTime,
      variation = Math.random() * 0.46 - 0.23;
    switch (name) {
      case 'sale':
        [76, 83, 88, 92].forEach((n, j) => tone(fx, t + j * 0.066, n + variation, 0.24, 0.18));
        break;
      case 'travel':
        hiss(fx, t, 0.32, 0.19, 1800);
        [64, 71, 76].forEach((n, j) => tone(fx, t + j * 0.084, n, 0.38, 0.16, reed));
        break;
      case 'equip':
        tone(fx, t, 70, 0.08, 0.18, 'triangle', 82);
        tone(fx, t + 0.07, 88, 0.13, 0.18);
        break;
      case 'perfect':
        tone(fx, t, 81 + variation, 0.16, 0.12);
        tone(fx, t + 0.065, 88, 0.24, 0.13);
        break;
      case 'cast':
        tone(fx, t, 62 + variation, 0.23, 0.17, 'sine', 89);
        tone(fx, t + 0.19, 89, 0.35, 0.105, 'sine', 52);
        hiss(fx, t, 0.39, 0.2, 2600);
        break;
      case 'drop':
        sample('sprite', 0.62, 5.08, 0.72);
        break;
      case 'plup':
        sample('sprite', 2.7, 1.88, 0.65);
        tone(fx, t, 49 + variation, 0.105, 0.15, 'sine', 66);
        break;
      case 'ding':
        sample('sprite', 4.1, 3.48, 1.38);
        tone(fx, t, 87 + variation, 0.38, 0.17);
        tone(fx, t + 0.054, 99 + variation, 0.51, 0.052);
        break;
      case 'splash':
        sample('sprite', 0.92, 4.92, 2.09);
        break;
      case 'miss':
        tone(fx, t, 61 + variation, 0.32, 0.13, 'triangle', 42);
        break;
      case 'combo':
        tone(fx, t, 64 + Math.min(21, 2 * combo) + variation, 0.29, 0.26);
        break;
      case 'record':
        sample('crowd', 0.76);
        [62, 69, 77].forEach((n, j) => tone(fx, t + j * 0.085, n, 0.72, 0.155, brass));
        break;
      case 'rare':
      case 'win':
        fanfareUntil = t + 1.33;
        [62, 69, 74, 77, 76, 81, 78, 86].forEach((n, j) =>
          accordion(t + j * 0.115, n, j === 7 ? 0.65 : 0.19, 0.19)
        );
        [62, 66, 69].forEach((n) => tone(music, t + 0.79, n, 0.71, 0.085, brass));
        break;
      default:
        sample(name, 0.88, 0, 0, fx, t, 1);
    }
  }
  return { unlock, tick, cue, volume, prefs, meme, preview };
}
