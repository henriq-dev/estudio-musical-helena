/* Motor de som (Web Audio API). Todos os sons são criados pelo navegador. */
(function (root) {
  "use strict";

  const MAX_VOICES = 24;
  let ctx = null;
  let master = null;
  let reverbIn = null;
  let noise = null;
  let volume = 0.8;
  let classic = false;
  let voices = [];
  const cache = new Map(); // cordas e ondas já calculadas

  const freq = (midi) => 440 * Math.pow(2, (midi - 69) / 12);

  /* Monta a "mesa de som". Aceita um OfflineAudioContext nos testes. */
  function init(context) {
    ctx = context;
    cache.clear();
    voices = [];
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -12;
    comp.ratio.value = 4;
    comp.connect(ctx.destination);
    master = gain(volume, comp);

    // eco de sala bem discreto
    const len = Math.floor(ctx.sampleRate * 1.2);
    const impulse = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = impulse.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
    }
    const conv = ctx.createConvolver();
    conv.buffer = impulse;
    conv.connect(gain(0.16, master));
    reverbIn = conv;

    noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }

  function context() {
    if (!ctx) {
      const AC = root.AudioContext || root.webkitAudioContext;
      if (!AC) return null;
      try {
        if (root.navigator.audioSession) root.navigator.audioSession.type = "playback"; // iPhone no silencioso
      } catch (e) { /* sem suporte */ }
      init(new AC({ latencyHint: "interactive" }));
    }
    resume();
    return ctx;
  }

  // âncora: cobre "suspended" e também o "interrupted" do iPhone (ligação, Siri)
  function resume() {
    if (ctx && ctx.resume && ctx.state !== "running" && ctx.state !== "closed") {
      const p = ctx.resume();
      if (p) p.catch(() => {});
    }
  }

  function gain(value, to) {
    const g = ctx.createGain();
    g.gain.value = value;
    if (to) g.connect(to);
    return g;
  }

  function filter(type, frequency, to, q = 0.7, db = 0) {
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = frequency;
    f.Q.value = q;
    f.gain.value = db;
    f.connect(to);
    return f;
  }

  /* Canal separado: permite parar de uma vez tudo o que foi agendado nele */
  function createBus(level = 1) {
    const node = gain(level, master);
    const own = new Set();
    return {
      node,
      voices: own,
      stop() {
        const t = ctx.currentTime;
        node.gain.cancelScheduledValues(t);
        node.gain.setValueAtTime(node.gain.value, t);
        node.gain.linearRampToValueAtTime(0, t + 0.04);
        own.forEach((v) => v.stop(t + 0.05));
        setTimeout(() => node.disconnect(), 600);
      },
    };
  }

  /* Uma voz: envelope -> soltura (release) -> corte -> saída */
  function createVoice(t, bus, wet, level = 1) {
    const kill = gain(1, bus ? bus.node : master);
    if (wet) kill.connect(reverbIn);
    const rel = gain(1, kill);
    const amp = gain(1, gain(level, rel)); // intensidade separada do envelope
    const sources = [];
    let released = false;

    const voice = {
      amp,
      start: t,
      minHold: 0,
      releaseTime: 0.15,
      add(node, offset = 0, at = t) {
        node.start(at, offset);
        sources.push(node);
        return node;
      },
      /* Solta a nota: o volume cai suavemente a partir do instante "at" */
      release(at) {
        if (released) return;
        released = true;
        const when = Math.max(at === undefined ? ctx.currentTime : at, t + voice.minHold);
        rel.gain.setValueAtTime(1, when);
        rel.gain.exponentialRampToValueAtTime(0.001, when + voice.releaseTime);
        sources.forEach((s) => s.stop(when + voice.releaseTime + 0.02));
      },
      stop(at) {
        released = true;
        const now = ctx.currentTime;
        kill.gain.setValueAtTime(1, now);
        kill.gain.linearRampToValueAtTime(0, at || now + 0.03);
        sources.forEach((s) => s.stop((at || now + 0.03) + 0.01));
      },
      finish(end) {
        sources.forEach((s) => s.stop(end));
        sources[0].onended = () => {
          kill.disconnect();
          voices = voices.filter((v) => v !== voice);
          if (bus) bus.voices.delete(voice);
        };
      },
    };
    if (voices.length >= MAX_VOICES) voices.shift().stop(); // a mais antiga sai
    voices.push(voice);
    if (bus) bus.voices.add(voice);
    return voice;
  }

  function osc(voice, frequency, to, type = "sine") {
    const o = ctx.createOscillator();
    if (typeof type === "string") o.type = type;
    else o.setPeriodicWave(type);
    o.frequency.value = frequency;
    o.connect(to);
    return voice.add(o);
  }

  function noiseSource(voice, to, at) {
    const n = ctx.createBufferSource();
    n.buffer = noise;
    n.loop = true;
    n.connect(to);
    return voice.add(n, Math.random(), at); // começa num ponto diferente a cada toque
  }

  /* Ataque e queda: sobe até o pico e desce até o nível de sustentação */
  function adsr(param, t, peak, attack, decay, sustain) {
    param.setValueAtTime(0.0001, t);
    param.exponentialRampToValueAtTime(peak, t + attack);
    param.exponentialRampToValueAtTime(Math.max(peak * sustain, 0.0001), t + attack + decay);
  }

  /* Corda dedilhada (algoritmo Karplus-Strong), calculada uma vez por nota */
  function stringBuffer(midi, bright) {
    const key = "s" + midi + bright;
    if (cache.has(key)) return cache.get(key);
    const sr = ctx.sampleRate;
    const f = freq(midi);
    const size = Math.max(2, Math.round(sr / f + 0.5));
    const buffer = ctx.createBuffer(1, Math.floor(sr * 2), sr);
    const data = buffer.getChannelData(0);
    const ring = new Float32Array(size);
    let prev = 0;
    for (let i = 0; i < size; i++) {
      prev += bright * (Math.random() * 2 - 1 - prev);
      ring[i] = prev;
    }
    // âncora: tira o "degrau" do ruído inicial, que virava um baque grave e abafado
    const mean = ring.reduce((sum, v) => sum + v, 0) / size;
    for (let i = 0; i < size; i++) ring[i] -= mean;
    const loss = Math.pow(0.02, 1 / (f * 1.8));
    for (let i = 0, p = 0; i < data.length; i++, p = (p + 1) % size) {
      data[i] = ring[p];
      ring[p] = loss * 0.5 * (ring[p] + ring[(p + 1) % size]);
    }
    let max = 0;
    for (let i = 0; i < data.length; i++) max = Math.max(max, Math.abs(data[i]));
    for (let i = 0; i < data.length; i++) data[i] /= max || 1;
    const result = { buffer, rate: f / (sr / (size - 0.5)) }; // corrige a afinação
    cache.set(key, result);
    return result;
  }

  function wave(name, partials) {
    if (!cache.has(name)) {
      const imag = new Float32Array([0, ...partials]);
      cache.set(name, ctx.createPeriodicWave(new Float32Array(imag.length), imag));
    }
    return cache.get(name);
  }

  /* Vibrato em "cents", que entra aos poucos */
  function vibrato(voice, target, rate, cents, delay) {
    const depth = gain(0, target.detune);
    depth.gain.setValueAtTime(0, voice.start + delay);
    depth.gain.linearRampToValueAtTime(cents, voice.start + delay + 0.4);
    osc(voice, rate, depth);
  }

  function shaperCurve() {
    if (!cache.has("dist")) {
      const c = new Float32Array(1024);
      for (let i = 0; i < 1024; i++) c[i] = Math.tanh(((i / 1023) * 2 - 1) * 2.2);
      cache.set("dist", c);
    }
    return cache.get("dist");
  }

  /* Timbres das flautas: harmônicos, sopro, ataque e vibrato */
  const FLUTES = {
    flautaDoce: { partials: [1, 0.1, 0.2, 0.03, 0.05], peak: 0.17, attack: 0.04, breath: 0.012, chiff: 0.05, vib: [4.6, 5, 0.35] },
    flautaTransversal: { partials: [1, 0.38, 0.14, 0.07, 0.04, 0.02], peak: 0.2, attack: 0.09, breath: 0.035, chiff: 0.09, vib: [5.2, 16, 0.2] },
    flautaPa: { partials: [1, 0.03, 0.22, 0.01, 0.06], peak: 0.17, attack: 0.08, breath: 0.12, chiff: 0.3, vib: [4, 6, 0.4] },
    pifaro: { partials: [1, 0.55, 0.32, 0.18, 0.08], peak: 0.16, attack: 0.02, breath: 0.03, chiff: 0.1, vib: [6, 9, 0.15] },
  };

  /* Cada instrumento monta a voz e devolve quanto tempo ela pode durar */
  const BUILD = {
    piano(v, f, t) {
      const decay = 2.2 * Math.pow(262 / f, 0.4); // grave dura mais
      v.amp.gain.value = 1.4;
      [[1, 0.34, 1], [2.001, 0.13, 0.6], [3.004, 0.06, 0.4], [4.01, 0.03, 0.25]].forEach(([mult, peak, d]) => {
        const g = gain(0, v.amp);
        adsr(g.gain, t, peak, 0.005, decay * d, 0);
        osc(v, f * mult, g);
      });
      const hammer = gain(0, v.amp);
      adsr(hammer.gain, t, 0.08, 0.002, 0.03, 0);
      noiseSource(v, filter("bandpass", Math.min(f * 6, 6000), hammer, 1));
      v.minHold = 0.25;
      v.releaseTime = 0.25;
      return decay + 0.1;
    },
    violao(v, f, t, midi) {
      v.amp.gain.value = 0.95;
      pluck(v, stringBuffer(midi, 0.45), filter("lowpass", 3800, v.amp));
      v.minHold = 0.3;
      v.releaseTime = 0.2;
      return 1.9;
    },
    guitarra(v, f, t, midi) {
      v.amp.gain.value = 0.42;
      const shaper = ctx.createWaveShaper();
      shaper.curve = shaperCurve();
      shaper.oversample = "2x";
      shaper.connect(filter("lowpass", 3200, v.amp));
      pluck(v, stringBuffer(midi, 0.9), shaper); // uma única altura: melodia clara
      v.minHold = 0.3;
      v.releaseTime = 0.18;
      return 1.9;
    },
    violino(v, f, t) {
      adsr(v.amp.gain, t, 0.15, 0.12, 0.25, 0.85);
      const body = filter("peaking", 2800, filter("lowpass", 4200, v.amp), 1.2, 5);
      const o = osc(v, f, filter("peaking", 450, body, 1.5, 6), "sawtooth");
      vibrato(v, o, 5.6, 18, 0.18);
      v.minHold = 0.3;
      v.releaseTime = 0.16;
      return 8;
    },
  };

  Object.keys(FLUTES).forEach((id) => {
    const p = FLUTES[id];
    BUILD[id] = (v, f, t) => {
      adsr(v.amp.gain, t, p.peak, p.attack, 0.2, 0.85);
      const o = osc(v, f, v.amp, wave(id, p.partials));
      vibrato(v, o, p.vib[0], p.vib[1], p.vib[2]);
      // sopro: ruído filtrado, forte no ataque e suave depois
      const air = gain(0, v.amp);
      adsr(air.gain, t, (p.breath + p.chiff) * 4, 0.015, 0.12, p.breath / (p.breath + p.chiff));
      noiseSource(v, filter("bandpass", Math.min(f * 2, 7000), air, 3));
      v.minHold = 0.28;
      v.releaseTime = 0.12;
      return 8; // segura enquanto o dedo estiver na nota (no máximo 8 s)
    };
  });

  /* Timbres da primeira versão do jogo (opção "Som antigo" no controle dos pais).
   * Duram um tempo fixo, como antes. */
  const CLASSIC = {
    piano(v, f, t) {
      adsr(v.amp.gain, t, 0.5, 0.005, 1.6, 0);
      osc(v, f, v.amp, "triangle");
      osc(v, f * 2, v.amp);
      return 1.8;
    },
    violao(v, f, t) {
      const lp = filter("lowpass", 3500, v.amp, 1);
      lp.frequency.setValueAtTime(3500, t);
      lp.frequency.exponentialRampToValueAtTime(400, t + 1);
      adsr(v.amp.gain, t, 0.45, 0.003, 1.4, 0);
      osc(v, f, lp, "sawtooth");
      osc(v, f * 0.5, lp, "triangle");
      return 1.5;
    },
    guitarra(v, f, t) {
      const shaper = ctx.createWaveShaper();
      const curve = new Float32Array(1024);
      for (let i = 0; i < 1024; i++) curve[i] = Math.tanh(((i / 1023) * 2 - 1) * 6);
      shaper.curve = curve;
      shaper.connect(filter("lowpass", 2600, v.amp, 1));
      const pre = gain(0.6, shaper);
      adsr(v.amp.gain, t, 0.22, 0.005, 1.2, 0.23);
      v.amp.gain.exponentialRampToValueAtTime(0.0001, t + 1.6);
      osc(v, f, pre, "sawtooth");
      osc(v, f * 1.5, pre, "sawtooth");
      return 1.7;
    },
    flautaDoce: (v, f, t) => classicFlute(v, f * 2, t, false),
    flautaTransversal: (v, f, t) => classicFlute(v, f, t, true),
    violino(v, f, t) {
      const lp = filter("lowpass", 3000, v.amp, 3);
      swell(v.amp.gain, t, 0.25, 0.15, 0.7, 1.3);
      const o = osc(v, f * 2, lp, "sawtooth");
      const depth = gain(0, o.frequency);
      depth.gain.setValueAtTime(0, t);
      depth.gain.linearRampToValueAtTime(8, t + 0.25);
      osc(v, 5.5, depth);
      return 1.4;
    },
  };

  function swell(param, t, peak, attack, holdUntil, end) {
    param.setValueAtTime(0.0001, t);
    param.exponentialRampToValueAtTime(peak, t + attack);
    param.setValueAtTime(peak, t + holdUntil);
    param.exponentialRampToValueAtTime(0.0001, t + end);
  }

  function classicFlute(v, f, t, transverse) {
    swell(v.amp.gain, t, 0.35, 0.06, 0.5, 0.9);
    const o = osc(v, f, v.amp, transverse ? "sine" : "triangle");
    if (transverse) {
      const depth = gain(0, o.frequency);
      depth.gain.setValueAtTime(0, t);
      depth.gain.linearRampToValueAtTime(6, t + 0.2);
      osc(v, 5, depth);
    }
    const air = gain(transverse ? 0.12 : 0.05, v.amp);
    noiseSource(v, filter("bandpass", f * 2, air, 2));
    return 1;
  }

  function pluck(voice, string, to) {
    const s = ctx.createBufferSource();
    s.buffer = string.buffer;
    s.playbackRate.value = string.rate;
    s.connect(to);
    voice.add(s);
  }

  /* Toca uma nota. Com "dur", solta sozinha; sem "dur", espera voice.release(). */
  function playNote(inst, midi, opts = {}) {
    if (!context()) return null;
    const t = opts.when !== undefined ? opts.when : ctx.currentTime;
    const old = classic && CLASSIC[inst]; // flauta de pã e pífaro não existiam antes
    const voice = createVoice(t, opts.bus, !old, opts.vel);
    const life = (old || BUILD[inst] || BUILD.piano)(voice, freq(midi), t, midi);
    voice.finish(t + life);
    if (opts.dur !== undefined) {
      voice.minHold = Math.min(voice.minHold, opts.dur);
      voice.releaseTime = Math.min(voice.releaseTime, 0.1);
      voice.release(t + opts.dur);
    } else if (old) {
      voice.release = () => {}; // como antes: soltar o dedo não corta a nota
    }
    return voice;
  }

  const DRUMS = {
    bumbo: { tone: [150, 45, 0.4, 0.9] },
    caixa: { tone: [220, 120, 0.12, 0.35], noise: [0.2, "highpass", 1500, 0.4] },
    chimbal: { noise: [0.06, "highpass", 7000, 0.25] },
    tom: { tone: [180, 90, 0.35, 0.65] },
    prato: { noise: [1.2, "highpass", 5000, 0.28] },
    palma: { noise: [0.12, "bandpass", 1200, 0.6], repeat: [0, 0.012, 0.024] },
    clique: { tone: [1200, 900, 0.05, 0.35] },
  };

  function playDrum(id, opts = {}) {
    const d = DRUMS[id];
    if (!d || !context()) return;
    const t = opts.when !== undefined ? opts.when : ctx.currentTime;
    const voice = createVoice(t, opts.bus, id !== "bumbo", opts.vel);
    const out = voice.amp;
    let end = 0;
    if (d.tone) {
      const [from, to, dur, peak] = d.tone;
      const g = gain(0, out);
      adsr(g.gain, t, peak, 0.002, dur, 0);
      const o = osc(voice, from, g);
      o.frequency.setValueAtTime(from, t);
      o.frequency.exponentialRampToValueAtTime(to, t + dur);
      end = dur;
    }
    if (d.noise) {
      const [dur, type, f, peak] = d.noise;
      (d.repeat || [0]).forEach((delay) => {
        const g = gain(0, out);
        g.gain.setValueAtTime(0.0001, t + delay);
        g.gain.exponentialRampToValueAtTime(peak, t + delay + 0.002);
        g.gain.exponentialRampToValueAtTime(0.0001, t + delay + dur);
        noiseSource(voice, filter(type, f, g), t + delay);
      });
      end = Math.max(end, dur + 0.03);
    }
    voice.finish(t + end + 0.05);
  }

  const api = {
    init,
    context,
    resume,
    createBus,
    playNote,
    playDrum,
    freq,
    now: () => (ctx ? ctx.currentTime : 0),
    ready: () => ctx !== null,
    setClassic(on) {
      classic = on;
    },
    setVolume(v) {
      volume = v / 100;
      if (master) master.gain.value = volume;
    },
  };
  root.Sound = api;
})(window);
