/* Música de fundo: três estilos, todos em Dó maior. */
(function (root) {
  "use strict";

  const Sound = root.Sound;
  const C = [48, 52, 55];
  const Am = [45, 48, 52];
  const F = [41, 45, 48];
  const G = [43, 47, 50];
  const LEVEL = 0.45;
  const DUCK = 0.1;

  function tone(bus, midi, t, dur, type, peak) {
    const c = Sound.context();
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.value = Sound.freq(midi);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + Math.min(0.3 * dur, 0.4));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(bus.node);
    o.start(t);
    o.stop(t + dur + 0.05);
    o.onended = () => g.disconnect();
  }

  const TRACKS = {
    calmo: {
      bpm: 72,
      chords: [C, Am, F, G],
      step(bus, s, t, ch, sd) {
        if (s % 16 === 0) ch.forEach((m) => tone(bus, m + 12, t, sd * 16, "sine", 0.1));
        if (s % 4 === 0) tone(bus, ch[0], t, sd * 3, "sine", 0.22);
        if (s % 2 === 0) Sound.playNote("piano", ch[(s / 2) % 3] + 24, { when: t, bus, vel: 0.35 });
      },
    },
    rock: {
      bpm: 120,
      chords: [C, G, Am, F],
      step(bus, s, t, ch, sd) {
        const b = s % 16;
        if (b === 0 || b === 6 || b === 8 || b === 10) Sound.playDrum("bumbo", { when: t, bus });
        if (b === 4 || b === 12) Sound.playDrum("caixa", { when: t, bus });
        if (s % 2 === 0) {
          Sound.playDrum("chimbal", { when: t, bus, vel: 0.7 });
          tone(bus, ch[0], t, sd * 1.8, "triangle", 0.3);
        }
        if (s === 0) Sound.playDrum("prato", { when: t, bus, vel: 0.6 });
        if (b === 0 || b === 8)
          [ch[0] + 12, ch[0] + 19].forEach((m) => Sound.playNote("guitarra", m, { when: t, bus, vel: 0.6 }));
      },
    },
    baile: {
      bpm: 124,
      chords: [Am, F, C, G],
      step(bus, s, t, ch, sd) {
        const b = s % 16;
        if (b % 4 === 0) {
          Sound.playDrum("bumbo", { when: t, bus });
          tone(bus, ch[0], t, sd, "triangle", 0.3);
        }
        if (b % 4 === 2) {
          Sound.playDrum("chimbal", { when: t, bus });
          tone(bus, ch[0] + 12, t, sd, "triangle", 0.25);
        }
        if (b === 4 || b === 12) Sound.playDrum("palma", { when: t, bus, vel: 0.8 });
        if (b === 2 || b === 7 || b === 10)
          ch.forEach((m) => Sound.playNote("piano", m + 12, { when: t, bus, vel: 0.3 }));
      },
    },
  };

  // Relógio num Worker: não "dorme" quando a aba fica em segundo plano.
  function makeTimer(fn, ms) {
    try {
      const url = URL.createObjectURL(
        new Blob(["setInterval(()=>postMessage(0)," + ms + ")"], { type: "text/javascript" })
      );
      const w = new Worker(url);
      w.onmessage = fn;
      return { stop() { w.terminate(); URL.revokeObjectURL(url); } };
    } catch (e) {
      const id = setInterval(fn, ms);
      return { stop: () => clearInterval(id) };
    }
  }

  let session = null;
  let ducked = false;

  function start(style, onBeat) {
    stop();
    const c = Sound.context();
    if (!c) return;
    const track = TRACKS[style];
    const sd = 60 / track.bpm / 4; // semicolcheia
    const me = { bus: Sound.createBus(ducked ? DUCK : LEVEL) };
    let step = 0;
    let next = c.currentTime + 0.1;
    me.timer = makeTimer(() => {
      // âncora: se atrasou (tela bloqueada etc.), pula em vez de despejar notas em rajada
      if (next < c.currentTime - 0.05) next = c.currentTime + 0.05;
      while (next < c.currentTime + 0.25) {
        const chord = track.chords[Math.floor(step / 16) % track.chords.length];
        track.step(me.bus, step % 64, next, chord, sd);
        if (step % 4 === 0 && onBeat) {
          setTimeout(() => session === me && onBeat(), Math.max(0, (next - c.currentTime) * 1000));
        }
        step++;
        next += sd;
      }
    }, 25);
    session = me;
  }

  // Não chama Sound.context(): parar nunca deve "acordar" o áudio.
  function stop() {
    if (!session) return;
    const { bus, timer } = session;
    session = null;
    timer.stop();
    bus.stop();
  }

  /* Abaixa o fundo enquanto a melodia é tocada */
  function duck(on) {
    ducked = on;
    if (!session) return;
    session.bus.node.gain.setTargetAtTime(on ? DUCK : LEVEL, Sound.now(), 0.08);
  }

  root.Backing = { start, stop, duck };
})(window);
