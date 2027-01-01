/* O Estúdio Musical da Helena Sophia — interface e modos de jogo. */
(() => {
  "use strict";

  const $ = (id) => document.getElementById(id);

  /* =====================================================================
   * 1. DADOS
   * ===================================================================== */
  const INSTRUMENTS = [
    { id: "piano", emoji: "🎹", name: "Piano", color: "c-sky" },
    { id: "violao", emoji: "🪕", name: "Violão", color: "c-peach" },
    { id: "guitarra", emoji: "🎸", name: "Guitarra", color: "c-pink" },
    { id: "flautas", emoji: "🪈", name: "Flautas", color: "c-mint" },
    { id: "violino", emoji: "🎻", name: "Violino", color: "c-gold" },
    { id: "bateria", emoji: "🥁", name: "Bateria", color: "c-secondary" },
  ];
  const FLUTES = [
    { id: "flautaTransversal", name: "Transversal" },
    { id: "flautaDoce", name: "Doce" },
    { id: "flautaPa", name: "De pã" },
    { id: "pifaro", name: "Pífaro" },
  ];
  const DRUMS = [
    { id: "bumbo", emoji: "💥", name: "Bumbo", key: "a", color: "c-secondary" },
    { id: "caixa", emoji: "🥁", name: "Caixa", key: "s", color: "c-pink" },
    { id: "chimbal", emoji: "✨", name: "Chimbal", key: "d", color: "c-gold" },
    { id: "tom", emoji: "🔵", name: "Tom", key: "f", color: "c-sky" },
    { id: "prato", emoji: "🌟", name: "Prato", key: "g", color: "c-peach" },
    { id: "palma", emoji: "👏", name: "Palmas", key: "h", color: "c-mint" },
  ];
  const STYLES = [
    { id: "calmo", emoji: "🌙", name: "Calminho" },
    { id: "rock", emoji: "🤘", name: "Rock" },
    { id: "baile", emoji: "💃", name: "Baile" },
  ];
  const REGISTERS = [
    { start: 48, name: "Grave", emoji: "🐭" },
    { start: 60, name: "Médio", emoji: "🐰" },
    { start: 72, name: "Agudo", emoji: "🦒" },
  ];
  const WHITE_KEYS = "asdfghjk";
  const BLACK_KEYS = "wertyui"; // fica logo acima da branca de mesma posição
  const SPARKS = ["🎵", "🎶", "⭐", "💖", "✨", "🌸"];
  const CONFETTI = ["🎉", "⭐", "💖", "🎵", "🌸", "✨", "🎶", "🎈"];
  const EMOJIS = ["🌈", "🦄", "🐶", "🐱", "🌟", "🎈", "🍓", "🚀"];

  const settings = Store.settings();
  Sound.setVolume(settings.volume);
  Sound.setClassic(settings.classic);

  const custom = (c) => ({
    id: c.id, emoji: String(c.emoji || "🎵"), name: c.name, bpm: c.bpm, meter: 4, pickup: 0, custom: true, raw: c,
    parts: c.parts.map((p) => p.map(([midi, beats]) => ({ midi, beats }))),
  });
  const songs = Songs.builtIn().concat(Store.customSongs().map(custom));

  const state = { started: false, inst: "piano", flute: "flautaTransversal", register: 1, sharps: false, style: null };
  const mode = {
    on: false, id: songs[0].id, part: 0, pos: 0, wrong: 0,
    listening: false, party: false, done: Store.done(),
  };
  const timers = { help: null, part: null, celebrate: null, speech: null };
  const rec = { on: false, events: [], pending: null, emoji: EMOJIS[0] };

  const boardEl = $("board");
  const progressEl = $("progress");

  /* =====================================================================
   * 2. UTILITÁRIOS
   * ===================================================================== */
  function make(tag, className, attrs) {
    const e = document.createElement(tag);
    if (className) e.className = className;
    for (const k in attrs || {}) e.setAttribute(k, attrs[k]);
    return e;
  }

  function restart(elem, cls) {
    elem.classList.remove(cls);
    void elem.offsetWidth; // reinicia a animação
    elem.classList.add(cls);
  }

  let sparkId = 0;
  function spark(x, y) {
    const box = $("sparks");
    const e = make("span", "spark");
    e.textContent = SPARKS[++sparkId % SPARKS.length];
    e.style.left = x + "px";
    e.style.top = y + "px";
    while (box.children.length >= 20) box.firstChild.remove();
    box.append(e);
    setTimeout(() => e.remove(), 1100);
  }

  function hit(elem) {
    if (!elem) return;
    restart(elem, "lit");
    clearTimeout(elem.litTimer);
    elem.litTimer = setTimeout(() => elem.classList.remove("lit"), 180);
    const r = elem.getBoundingClientRect();
    spark(r.left + r.width / 2, r.top);
  }

  let toastTimer = null;
  function toast(text) {
    const t = $("toast");
    t.textContent = text;
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => (t.hidden = true), 5000);
  }
  const saved = (ok) => {
    if (!ok) toast("Não consegui salvar neste aparelho. Vale só até fechar o jogo.");
  };

  // Fala em voz alta (para quem ainda não lê). Respeita o volume escolhido.
  function say(text) {
    try {
      if (!settings.voice || !("speechSynthesis" in window)) return;
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = "pt-BR";
      u.rate = 0.95;
      u.pitch = 1.2;
      u.volume = settings.volume / 100;
      speechSynthesis.speak(u);
    } catch (e) { /* sem voz: tudo bem */ }
  }
  function hush() {
    clearTimeout(timers.speech);
    try {
      if ("speechSynthesis" in window) speechSynthesis.cancel();
    } catch (e) { /* ignora */ }
  }

  const instId = () => (state.inst === "flautas" ? state.flute : state.inst);
  const isStrings = () => ["violao", "guitarra", "violino"].includes(state.inst);
  const isSustained = () => state.inst === "violino" || state.inst === "flautas";
  const curInstrument = () => INSTRUMENTS.find((i) => i.id === state.inst);
  const curSong = () => songs.find((s) => s.id === mode.id) || songs[0];
  const curPart = () => curSong().parts[mode.part];
  const curSeq = () => curPart().filter((n) => n.midi !== null); // só as notas, sem pausas
  const keyEl = (midi) => boardEl.querySelector('[data-midi="' + midi + '"]');

  /* =====================================================================
   * 3. TOCAR (ligar e soltar cada nota)
   * ===================================================================== */
  const held = new Map(); // id do dedo ou tecla -> voz que está soando

  function press(id, midi, elem) {
    release(id);
    const voice = Sound.playNote(instId(), midi);
    hit(elem);
    const event = recordNote(midi);
    held.set(id, { voice, event });
    songPress(midi);
  }

  function release(id) {
    const h = held.get(id);
    if (!h) return;
    held.delete(id);
    if (h.event) h.event.off = performance.now();
    // piano e cordas continuam soando; flautas e violino param ao soltar
    if (h.voice && isSustained()) h.voice.release();
  }
  const releaseAll = () => Array.from(held.keys()).forEach(release);

  function playPad(id, elem) {
    Sound.playDrum(id);
    hit(elem);
  }

  // Toca ao encostar; Enter/Espaço também funcionam.
  function bindNote(btn, midi) {
    btn.addEventListener("pointerdown", (e) => {
      if (e.button === 0) press("p" + e.pointerId, midi, btn);
    });
    btn.addEventListener("click", (e) => {
      if (e.detail !== 0) return;
      const id = "click" + midi;
      press(id, midi, btn);
      setTimeout(() => release(id), 500);
    });
  }

  /* Deslizar nas cordas: cada dedo tem sua própria posição. */
  function bindStrum(grid) {
    const fingers = new Map();
    grid.addEventListener("pointerdown", (e) => {
      const b = e.target.closest("[data-midi]");
      fingers.set(e.pointerId, { x: e.clientX, y: e.clientY, last: b });
    });
    grid.addEventListener("pointermove", (e) => {
      const f = fingers.get(e.pointerId);
      if (!f || !e.buttons) return;
      // âncora: confere o caminho inteiro, não só onde o dedo está agora
      const steps = Math.max(1, Math.ceil(Math.hypot(e.clientX - f.x, e.clientY - f.y) / 6));
      for (let i = 1; i <= steps; i++) {
        const under = document.elementFromPoint(
          f.x + ((e.clientX - f.x) * i) / steps,
          f.y + ((e.clientY - f.y) * i) / steps
        );
        const target = under && under.closest("[data-midi]");
        if (target && grid.contains(target) && target !== f.last) {
          f.last = target;
          press("p" + e.pointerId, Number(target.dataset.midi), target);
        }
      }
      f.x = e.clientX;
      f.y = e.clientY;
    });
    ["pointerup", "pointercancel"].forEach((t) => grid.addEventListener(t, (e) => fingers.delete(e.pointerId)));
  }
  ["pointerup", "pointercancel"].forEach((t) => window.addEventListener(t, (e) => release("p" + e.pointerId)));

  /* =====================================================================
   * 4. DESENHO DA TELA
   * ===================================================================== */
  function renderInstruments() {
    const nav = $("instruments");
    nav.replaceChildren();
    INSTRUMENTS.forEach((i) => {
      const b = make("button", "toy inst " + i.color, {
        type: "button", "aria-label": i.name, "aria-pressed": String(state.inst === i.id),
      });
      b.innerHTML = '<span class="emoji">' + i.emoji + '</span><span class="label">' + i.name + "</span>";
      b.disabled = mode.on && i.id === "bateria";
      b.addEventListener("click", () => {
        releaseAll();
        state.inst = i.id;
        renderInstruments();
        renderBoard();
      });
      nav.append(b);
    });
  }

  function chip(label, pressed, onClick, attrs) {
    const b = make("button", "toy chip", { type: "button", "aria-pressed": String(pressed), ...attrs });
    b.textContent = label;
    b.addEventListener("click", onClick);
    return b;
  }

  function renderToolbar() {
    const bar = $("toolbar");
    bar.replaceChildren();
    if (state.inst === "flautas") {
      const group = make("div", "seg", { role: "group", "aria-label": "Tipo de flauta" });
      FLUTES.forEach((f) =>
        group.append(chip(f.name, state.flute === f.id, () => {
          releaseAll();
          state.flute = f.id;
          renderBoard();
          Sound.playNote(f.id, 72, { dur: 0.6 });
        }))
      );
      bar.append(group);
    }
    if (state.inst !== "bateria" && !mode.on) {
      const group = make("div", "seg", { role: "group", "aria-label": "Altura das notas" });
      REGISTERS.forEach((r, i) =>
        group.append(chip(r.emoji + " " + r.name, state.register === i, () => setRegister(i)))
      );
      bar.append(group);
      if (state.inst !== "piano") {
        bar.append(chip("♯ ♭", state.sharps, () => {
          state.sharps = !state.sharps;
          renderBoard();
        }, { "aria-label": "Mostrar sustenidos e bemóis" }));
      }
    }
    bar.hidden = !bar.children.length;
  }

  function setRegister(i) {
    releaseAll();
    state.register = Math.min(2, Math.max(0, i));
    renderBoard();
  }

  /* Trecho do teclado mostrado agora: na música, ele segue a melodia */
  const windowStart = () =>
    mode.on ? Notes.windowAt(curSeq().map((n) => n.midi), mode.pos) : REGISTERS[state.register].start;

  const keyLabel = (midi, whites) =>
    Notes.name(midi) + (mode.on || state.register !== 1 ? octaveMark(midi, whites) : "");
  const octaveMark = (midi) => (midi < 60 ? '<small> grave</small>' : midi >= 72 ? '<small> agudo</small>' : "");

  const accLabel = (midi) => "<span>" + Notes.name(midi) + "</span><span>" + Notes.flatName(midi) + "</span>";

  function noteButton(midi, className, html) {
    const b = make("button", className, {
      type: "button", "data-midi": String(midi),
      "aria-label": Notes.fullName(midi) + " " + Notes.register(midi),
    });
    b.innerHTML = html;
    bindNote(b, midi);
    return b;
  }

  /* Sustenidos visíveis: [nota, posição da branca anterior] */
  const accidentals = (whites) =>
    whites.slice(0, 7).map((w, i) => [w + 1, i]).filter(([m]) => Notes.isAccidental(m));

  let shownStart = null; // onde começa o teclado desenhado agora

  function renderBoard() {
    shownStart = state.inst === "bateria" ? null : windowStart();
    releaseAll(); // o botão pressionado vai ser recriado: solta a nota antes
    renderToolbar();
    const inst = curInstrument();
    $("current").textContent = inst.emoji + " " + inst.name;
    boardEl.replaceChildren();

    if (state.inst === "bateria") {
      const grid = make("div", "drums");
      DRUMS.forEach((d) => {
        const b = make("button", "toy pad " + d.color, { type: "button", "data-k": d.id, "aria-label": d.name });
        b.innerHTML = '<span class="emoji">' + d.emoji + '</span><span class="name">' + d.name + "</span>";
        b.addEventListener("pointerdown", (e) => e.button === 0 && playPad(d.id, b));
        b.addEventListener("click", (e) => e.detail === 0 && playPad(d.id, b));
        grid.append(b);
      });
      boardEl.append(stage(grid));
      setHint("Teclado: A S D F G H");
    } else {
      const whites = Notes.whitesFrom(windowStart());
      const blacks = accidentals(whites);
      const needsSharps = mode.on && curSeq().some((n) => Notes.isAccidental(n.midi));

      if (state.inst === "piano") {
        const piano = make("div", "piano");
        whites.forEach((m) =>
          piano.append(noteButton(m, "toy key", '<span class="dot ' + Notes.color(m) + '"></span>' + keyLabel(m)))
        );
        blacks.forEach(([m, after]) => {
          const b = noteButton(m, "black", accLabel(m));
          b.style.setProperty("--after", after);
          piano.append(b);
        });
        boardEl.append(stage(piano));
      } else {
        if (state.sharps || needsSharps) {
          const row = make("div", "acc-row");
          blacks.forEach(([m]) => row.append(noteButton(m, "toy acc", accLabel(m))));
          boardEl.append(row);
        }
        const strings = isStrings();
        const grid = make("div", "notes" + (strings ? " strings" : ""));
        whites.forEach((m) => {
          const label = "<span>" + keyLabel(m) + "</span>";
          grid.append(noteButton(m, "toy note " + Notes.color(m),
            strings ? '<span class="line"></span>' + label + '<span class="line"></span>' : label));
        });
        if (strings) bindStrum(grid);
        boardEl.append(stage(grid));
      }
      setHint("Teclado: A S D F G H J K · W E T Y U (♯) · Z X (altura)", isStrings());
    }
    decorate();
  }

  function stage(child) {
    const s = make("div", "stage");
    s.append(child);
    return s;
  }

  function setHint(kbd, strings) {
    const hint = $("hint");
    hint.replaceChildren();
    if (strings) hint.append("Passe o dedo pelas cordas! ");
    const k = make("span", "hint-kbd");
    k.textContent = kbd;
    hint.append(k);
  }

  function renderStyles() {
    const box = $("styles");
    box.replaceChildren();
    STYLES.forEach((s) => {
      const on = state.style === s.id;
      const b = make("button", "toy style-btn", { type: "button", "aria-pressed": String(on) });
      b.innerHTML = '<span class="icon">' + (on ? "⏸" : s.emoji) + "</span>" + s.name;
      b.addEventListener("click", () => toggleStyle(s.id));
      box.append(b);
    });
  }

  function toggleStyle(id) {
    if (state.style === id) return stopStyle();
    state.style = id;
    renderStyles();
    Backing.start(id, () => {
      const icon = document.querySelector('.style-btn[aria-pressed="true"] .icon');
      if (icon) restart(icon, "beat");
    });
  }

  function stopStyle() {
    Backing.stop();
    state.style = null;
    renderStyles();
  }

  /* =====================================================================
   * 5. MODO MUSIQUINHAS
   * ===================================================================== */
  function renderSongs() {
    const list = $("song-list");
    list.replaceChildren();
    songs.forEach((sg) => {
      const b = make("button", "toy song-btn", {
        type: "button", "aria-pressed": String(sg.id === mode.id), "aria-label": sg.name,
      });
      const em = make("span", "emoji");
      em.textContent = sg.emoji;
      const nm = make("span", "nm");
      nm.textContent = sg.name;
      b.append(em, nm);
      if (mode.done[sg.id]) {
        const star = make("span", "star");
        star.textContent = "⭐";
        b.append(star);
      }
      b.addEventListener("click", () => pickSong(sg.id));
      list.append(b);
    });
    const on = list.querySelector('[aria-pressed="true"]');
    if (on) list.scrollLeft = on.offsetLeft - list.clientWidth / 2 + on.clientWidth / 2;
  }

  function resetProgress() {
    mode.part = 0;
    mode.pos = 0;
    mode.wrong = 0;
  }

  function pickSong(id) {
    stopListen();
    closeParty();
    mode.id = id;
    resetProgress();
    renderSongs();
    renderBoard();
    say("Vamos tocar " + curSong().name + "!");
  }

  function setMode(on) {
    if (mode.on === on) return;
    cancelRecording();
    stopListen();
    closeParty();
    hush();
    releaseAll();
    mode.on = on;
    resetProgress();
    $("mode-free").setAttribute("aria-pressed", String(!on));
    $("mode-songs").setAttribute("aria-pressed", String(on));
    $("songs").hidden = !on;
    if (on && state.inst === "bateria") state.inst = "piano";
    renderInstruments();
    renderBoard();
    if (on) {
      renderSongs();
      say("Vamos tocar!");
    }
  }

  function applyGuide(midi, strong) {
    clearTimeout(timers.help);
    boardEl.querySelectorAll(".guide").forEach((e) => e.classList.remove("guide", "help"));
    const e = midi === null ? null : keyEl(midi);
    if (!e) return;
    e.classList.add("guide");
    if (mode.listening) return;
    if (strong) e.classList.add("help");
    else timers.help = setTimeout(() => e.classList.add("help"), 5000);
  }

  function refreshGuide(strong) {
    const note = curSeq()[mode.pos];
    applyGuide(mode.on && !mode.listening && !mode.party && note ? note.midi : null, strong);
  }

  function renderProgress() {
    const seq = curSeq();
    const sig = mode.id + ":" + mode.part;
    if (progressEl.dataset.sig !== sig) {
      progressEl.dataset.sig = sig;
      progressEl.replaceChildren(...seq.map(() => make("i")));
    }
    Array.from(progressEl.children).forEach((el, i) => {
      el.className = Notes.color(seq[i].midi) + (i < mode.pos ? " done" : "") + (i === mode.pos ? " cur" : "");
      // âncora: a bolinha da vez mostra o nome da nota
      el.textContent = i === mode.pos ? "🐥 " + Notes.name(seq[i].midi) : "";
    });
    const next = seq[mode.pos];
    $("progress-text").textContent =
      next && !mode.listening ? "Toque " + Notes.fullName(next.midi) + ", nota " + (mode.pos + 1) + " de " + seq.length : "";
  }

  function decorate() {
    progressEl.hidden = !mode.on;
    if (!mode.on) return;
    const sg = curSong();
    const stars = sg.parts.length > 1
      ? "  " + sg.parts.map((_, i) => (i < mode.part ? "⭐" : "☆")).join("") : "";
    $("current").textContent = sg.emoji + " " + sg.name + " · " + curInstrument().emoji + stars;
    $("hint").textContent = "👆 Toque na tecla que está brilhando!";
    renderProgress();
    refreshGuide();
  }

  function songPress(midi) {
    if (!mode.on || mode.listening || mode.party) return;
    const seq = curSeq();
    const want = seq[mode.pos];
    if (!want) return;
    if (midi !== want.midi) {
      // tecla errada: o som toca, e a tecla certa balança de leve
      const e = keyEl(want.midi);
      if (!e) return;
      restart(e, "nudge");
      setTimeout(() => e.classList.remove("nudge"), 400);
      if (++mode.wrong >= 3) e.classList.add("help");
      return;
    }
    mode.pos++;
    mode.wrong = 0;
    renderProgress();
    if (mode.pos < seq.length) {
      if (windowStart() === shownStart) return refreshGuide();
      applyGuide(null);
      timers.part = setTimeout(renderBoard, 350); // deixa a nota soar antes de mudar
      return;
    }
    mode.party = true;
    applyGuide(null);
    if (mode.part < curSong().parts.length - 1) timers.part = setTimeout(partDone, 500);
    else timers.celebrate = setTimeout(() => celebrate(curSong()), 600);
  }

  // Sons de festa num canal próprio, para poderem ser interrompidos.
  let fxBus = null;
  function fx() {
    if (!Sound.context()) return null;
    if (!fxBus) fxBus = Sound.createBus(1);
    return fxBus;
  }
  function stopFx() {
    if (fxBus) fxBus.stop();
    fxBus = null;
  }

  function partDone() {
    if (!mode.on || !mode.party) return;
    const bus = fx();
    const t = Sound.now() + 0.05;
    [72, 76, 79].forEach((m, i) => Sound.playNote("piano", m, { when: t + i * 0.1, vel: 0.9, bus }));
    Sound.playDrum("palma", { when: t + 0.3, bus });
    for (let i = 0; i < 6; i++)
      spark(innerWidth * (0.15 + Math.random() * 0.7), innerHeight * (0.3 + Math.random() * 0.3));
    say("Muito bem!");
    timers.part = setTimeout(() => {
      if (!mode.on || !mode.party) return;
      mode.party = false;
      mode.part++;
      mode.pos = 0;
      mode.wrong = 0;
      renderBoard(); // o próximo pedacinho pode usar outra região do teclado
    }, 1600);
  }

  /* ---------- Ouvir: notas agendadas no relógio do áudio ---------- */
  let listen = null;

  /* Escolhe o acorde que mais combina com as notas do compasso */
  function chordFor(midis) {
    const chords = [[48, 52, 55], [43, 47, 50], [41, 45, 48], [45, 48, 52]];
    const score = (ch) => midis.filter((m) => ch.some((c) => c % 12 === m % 12)).length;
    return chords.reduce((best, ch) => (score(ch) > score(best) ? ch : best));
  }

  /* Transforma a música numa lista de acontecimentos com a posição em tempos */
  function timeline(sg, partIndexes) {
    const events = [];
    let beat = 0;
    partIndexes.forEach((p) => {
      let pos = 0;
      sg.parts[p].forEach((n) => {
        if (n.midi !== null) events.push({ beat, beats: n.beats, midi: n.midi, part: p, pos: pos++ });
        beat += n.beats;
      });
    });
    return { events, length: beat };
  }

  function startListen(all) {
    if (!mode.on || mode.party || !Sound.context()) return;
    stopListen();
    hush();
    releaseAll();
    const sg = curSong();
    const { events, length } = timeline(sg, all ? sg.parts.map((_, i) => i) : [mode.part]);
    const spb = 60 / (sg.bpm * settings.speed);
    const meter = sg.meter || 4;
    const inst = instId();
    const bus = Sound.createBus(1);
    const me = { bus, all, back: mode.part, timeouts: [], next: 0 };
    listen = me;
    mode.listening = true;
    mode.pos = 0;
    updateListenButtons();
    applyGuide(null);
    renderProgress();
    Backing.duck(true);

    const count = settings.countIn ? meter : 0;
    const start = Sound.now() + 0.12 + count * spb;
    for (let i = 0; i < count; i++)
      Sound.playDrum("clique", { when: start - (count - i) * spb, bus, vel: i ? 0.7 : 1 });

    if (settings.backing) {
      for (let bar = sg.pickup || 0; bar < length; bar += meter) {
        const midis = events.filter((e) => e.beat >= bar && e.beat < bar + meter).map((e) => e.midi);
        if (!midis.length) continue;
        chordFor(midis).forEach((m) =>
          Sound.playNote("flautaDoce", m, { when: start + bar * spb, dur: meter * spb * 0.9, vel: 0.22, bus })
        );
      }
    }

    const at = (time, fn) =>
      me.timeouts.push(setTimeout(() => listen === me && fn(), Math.max(0, (time - Sound.now()) * 1000)));

    // âncora: agenda um pouco à frente; o relógio do áudio garante o ritmo
    const schedule = () => {
      while (me.next < events.length && start + events[me.next].beat * spb < Sound.now() + 0.3) {
        const e = events[me.next++];
        const time = start + e.beat * spb;
        const dur = e.beats * spb * 0.9;
        const inBar = (((e.beat - (sg.pickup || 0)) % meter) + meter) % meter;
        Sound.playNote(inst, e.midi, { when: time, dur, vel: inBar === 0 ? 1 : 0.8, bus });
        at(time, () => {
          if (e.part !== mode.part) {
            mode.part = e.part;
            renderBoard();
          }
          mode.pos = e.pos;
          if (windowStart() !== shownStart) renderBoard();
          mode.pos = e.pos + 1;
          renderProgress();
          applyGuide(e.midi);
          hit(keyEl(e.midi));
        });
        at(time + Math.min(dur, 0.6), () => applyGuide(null));
      }
    };
    schedule();
    me.clock = setInterval(schedule, 60);
    at(start + length * spb + 0.3, () => stopListen(true));
  }

  // natural = a música acabou sozinha
  function stopListen(natural) {
    if (!listen) return;
    const me = listen;
    listen = null;
    clearInterval(me.clock);
    me.timeouts.forEach(clearTimeout);
    if (natural) setTimeout(me.bus.stop, 2000); // espera a última nota sumir
    else me.bus.stop(); // silencia na hora
    Backing.duck(false);
    mode.listening = false;
    mode.pos = 0;
    updateListenButtons();
    if (!mode.on) return;
    if (mode.part !== me.back) {
      mode.part = me.back;
      renderBoard();
    } else {
      renderProgress();
      refreshGuide(natural === true);
    }
    if (natural) say("Agora é sua vez!");
  }

  function updateListenButtons() {
    [["listen", false, "👂", "Ouvir trecho"], ["listen-all", true, "🎼", "Ouvir a música inteira"]].forEach(
      ([id, all, icon, label]) => {
        const on = !!listen && listen.all === all;
        const b = $(id);
        b.setAttribute("aria-pressed", String(on));
        b.setAttribute("aria-label", on ? "Parar" : label);
        b.querySelector(".emoji").textContent = on ? "⏹" : icon;
      }
    );
  }

  const toggleListen = (all) => (listen && listen.all === all ? stopListen() : startListen(all));

  /* ---------- Comemoração ---------- */
  function celebrate(sg) {
    if (!mode.on || !mode.party || curSong() !== sg) return;
    mode.done[sg.id] = true;
    saved(Store.saveDone(mode.done));
    renderSongs();
    $("party-sub").textContent = "Você tocou “" + sg.name + "”!";
    $("stickers").textContent = songs.filter((s) => mode.done[s.id]).map((s) => s.emoji).join(" ");
    const box = $("confetti");
    box.replaceChildren();
    for (let i = 0; i < 40; i++) {
      const e = make("span", "conf");
      e.textContent = CONFETTI[i % CONFETTI.length];
      e.style.left = Math.random() * 100 + "%";
      e.style.fontSize = 1.2 + Math.random() * 1.4 + "rem";
      e.style.animationDelay = (Math.random() * 1.6).toFixed(2) + "s";
      e.style.animationDuration = (2.4 + Math.random() * 2).toFixed(2) + "s";
      box.append(e);
    }
    $("party").showModal();
    const bus = fx();
    const t = Sound.now() + 0.05;
    [60, 64, 67, 72, 76, 79].forEach((m, i) => Sound.playNote("piano", m, { when: t + i * 0.09, vel: 0.7, bus }));
    [72, 76, 79, 84].forEach((m) => Sound.playNote("piano", m, { when: t + 0.7, vel: 0.7, bus }));
    Sound.playDrum("prato", { when: t + 0.7, vel: 0.9, bus });
    [0.8, 1.0, 1.2].forEach((d) => Sound.playDrum("palma", { when: t + d, bus }));
    timers.speech = setTimeout(() => say("Parabéns, Helena! Você tocou " + sg.name + "!"), 1500);
    $("again").focus({ preventScroll: true });
  }

  function closeParty() {
    clearTimeout(timers.part);
    clearTimeout(timers.celebrate);
    clearTimeout(timers.speech); // terceiro temporizador: a fala de "Parabéns"
    stopFx();
    if ($("party").open) $("party").close();
    $("confetti").replaceChildren();
    mode.party = false;
  }

  function playAgain() {
    hush();
    closeParty();
    resetProgress();
    renderBoard();
  }

  /* =====================================================================
   * 6. CONTROLE DOS PAIS E GRAVAÇÃO
   * ===================================================================== */
  const TOGGLES = [["opt-voice", "voice"], ["opt-count", "countIn"], ["opt-back", "backing"], ["opt-classic", "classic"]];

  function renderParent() {
    TOGGLES.forEach(([id, key]) => {
      $(id).setAttribute("aria-pressed", String(settings[key]));
      $(id).textContent = settings[key] ? "Ligada" : "Desligada";
    });
    $("opt-vol").value = String(settings.volume);
    $("opt-speed").querySelectorAll("button").forEach((b) =>
      b.setAttribute("aria-pressed", String(Number(b.dataset.v) === settings.speed))
    );
    const mine = $("mine");
    mine.replaceChildren();
    songs.filter((s) => s.custom).forEach((sg) => {
      const row = make("div", "mine-row");
      const label = make("span");
      label.textContent = sg.emoji + " " + sg.name;
      const del = make("button", "toy chip", { type: "button", "aria-label": "Apagar " + sg.name });
      del.textContent = "🗑";
      // âncora: primeiro toque pergunta, segundo toque apaga
      del.addEventListener("click", () => {
        if (del.dataset.armed) return removeSong(sg);
        del.dataset.armed = "1";
        del.textContent = "Apagar mesmo?";
        del.setAttribute("aria-label", "Confirmar apagar " + sg.name);
        setTimeout(() => {
          delete del.dataset.armed;
          del.textContent = "🗑";
          del.setAttribute("aria-label", "Apagar " + sg.name);
        }, 4000);
      });
      row.append(label, del);
      mine.append(row);
    });
  }

  const persistSongs = () => saved(Store.saveSongs(songs.filter((s) => s.custom).map((s) => s.raw)));

  function removeSong(sg) {
    songs.splice(songs.indexOf(sg), 1);
    persistSongs();
    delete mode.done[sg.id];
    saved(Store.saveDone(mode.done));
    if (mode.id === sg.id) {
      stopListen();
      closeParty();
      mode.id = songs[0].id;
      resetProgress();
    }
    if (mode.on) {
      renderSongs();
      renderBoard();
    }
    renderParent();
  }

  function openParent() {
    stopListen();
    releaseAll();
    renderParent();
    $("parent").showModal();
  }

  /* Devolve o registro do evento, para marcarmos quando o dedo soltar */
  function recordNote(midi) {
    if (!rec.on) return null;
    const event = { midi, on: performance.now(), off: null, sustained: isSustained() };
    rec.events.push(event);
    const n = rec.events.length;
    $("rec-text").textContent = "🔴 Gravando · " + n + (n === 1 ? " nota" : " notas");
    if (n >= 60) setTimeout(finishRecording, 300);
    return event;
  }

  function startRecording() {
    $("parent").close();
    stopListen();
    closeParty();
    setMode(false);
    rec.on = true;
    rec.events = [];
    $("rec-text").textContent = "🔴 Gravando… toque a melodia";
    $("rec-bar").hidden = false;
    Sound.context();
  }

  function cancelRecording() {
    rec.on = false;
    rec.events = [];
    $("rec-bar").hidden = true;
  }

  function finishRecording() {
    if (!rec.on) return;
    if (rec.events.length < 3) {
      $("rec-text").textContent = "🔴 Toque pelo menos 3 notas";
      return;
    }
    releaseAll();
    rec.pending = rec.events.slice(0, 60);
    cancelRecording();
    rec.emoji = EMOJIS[0];
    $("song-name").value = "Minha música " + (songs.filter((s) => s.custom).length + 1);
    $("save-info").textContent = rec.pending.length + " notas gravadas. Dê um nome e escolha uma figurinha:";
    renderEmojiPick();
    $("savesong").showModal();
  }

  function renderEmojiPick() {
    const box = $("emoji-pick");
    box.replaceChildren();
    EMOJIS.forEach((em) => {
      const b = make("button", "toy emoji-opt", { type: "button", "aria-pressed": String(em === rec.emoji), "aria-label": em });
      b.textContent = em;
      b.addEventListener("click", () => {
        rec.emoji = em;
        renderEmojiPick();
      });
      box.append(b);
    });
  }

  function saveRecording() {
    if (!rec.pending) return;
    const name = $("song-name").value.trim() || "Minha música";
    const sg = custom(Songs.buildSong(rec.pending, name, rec.emoji));
    songs.push(sg);
    persistSongs();
    rec.pending = null;
    $("savesong").close();
    setMode(true);
    pickSong(sg.id);
  }

  /* =====================================================================
   * 7. EVENTOS
   * ===================================================================== */
  $("start").addEventListener("click", () => {
    Sound.context(); // o navegador só libera o som depois de um toque
    state.started = true;
    $("intro").hidden = true;
    $("app").hidden = false;
    renderInstruments();
    renderBoard();
    renderStyles();
  });
  $("mode-free").addEventListener("click", () => setMode(false));
  $("mode-songs").addEventListener("click", () => setMode(true));
  $("listen").addEventListener("click", () => toggleListen(false));
  $("listen-all").addEventListener("click", () => toggleListen(true));
  $("again").addEventListener("click", playAgain);
  $("next").addEventListener("click", () => {
    const i = songs.findIndex((s) => s.id === mode.id);
    pickSong(songs[(i + 1) % songs.length].id);
  });
  $("party").addEventListener("cancel", (e) => {
    e.preventDefault();
    playAgain();
  });

  // Engrenagem: segurar 3 segundos.
  const gear = $("gear");
  let gearTimer = null;
  const gearCancel = () => {
    clearTimeout(gearTimer);
    gear.classList.remove("holding");
  };
  gear.addEventListener("pointerdown", () => {
    gearCancel();
    restart(gear, "holding");
    gearTimer = setTimeout(() => {
      gearCancel();
      openParent();
    }, 3000);
  });
  ["pointerup", "pointerleave", "pointercancel"].forEach((t) => gear.addEventListener(t, gearCancel));
  gear.addEventListener("click", (e) => e.detail === 0 && openParent());
  document.addEventListener("contextmenu", (e) => e.target.closest("#board, #gear") && e.preventDefault());

  $("parent-close").addEventListener("click", () => $("parent").close());
  TOGGLES.forEach(([id, key]) =>
    $(id).addEventListener("click", () => {
      settings[key] = !settings[key];
      if (!settings.voice) hush();
      Sound.setClassic(settings.classic);
      if (key === "classic" && state.inst !== "bateria") Sound.playNote(instId(), 72, { dur: 0.7 });
      saved(Store.saveSettings(settings));
      renderParent();
    })
  );
  $("opt-vol").addEventListener("input", (e) => {
    settings.volume = Number(e.target.value);
    Sound.setVolume(settings.volume);
  });
  $("opt-vol").addEventListener("change", () => {
    saved(Store.saveSettings(settings));
    Sound.playNote("piano", 72);
  });
  $("opt-speed").addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    settings.speed = Number(b.dataset.v);
    saved(Store.saveSettings(settings));
    renderParent();
  });

  $("rec-start").addEventListener("click", startRecording);
  $("rec-done").addEventListener("click", finishRecording);
  $("rec-cancel").addEventListener("click", cancelRecording);
  $("save-ok").addEventListener("click", saveRecording);
  $("save-no").addEventListener("click", () => $("savesong").close());
  $("savesong").addEventListener("close", () => (rec.pending = null));

  window.addEventListener("keydown", (e) => {
    if (!state.started || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    // âncora: não tocar enquanto digita ou com uma janela aberta
    if (e.target.closest && e.target.closest("input, textarea, select, [contenteditable]")) return;
    if (document.querySelector("dialog[open]")) return;
    const k = e.key.toLowerCase();
    if (state.inst === "bateria") {
      const d = DRUMS.find((x) => x.key === k);
      if (d) playPad(d.id, boardEl.querySelector('[data-k="' + d.id + '"]'));
      return;
    }
    if (!mode.on && (k === "z" || k === "x")) return setRegister(state.register + (k === "z" ? -1 : 1));
    const whites = Notes.whitesFrom(windowStart());
    let midi = null;
    if (WHITE_KEYS.includes(k)) midi = whites[WHITE_KEYS.indexOf(k)];
    else if (BLACK_KEYS.includes(k)) {
      const found = accidentals(whites).find(([, i]) => i === BLACK_KEYS.indexOf(k));
      if (found) midi = found[0];
    }
    if (midi !== null) press("k" + e.code, midi, keyEl(midi));
  });
  window.addEventListener("keyup", (e) => release("k" + e.code));
  window.addEventListener("blur", releaseAll);

  function leave() {
    releaseAll();
    stopListen();
    stopFx();
    hush();
  }
  window.addEventListener("pagehide", () => {
    leave();
    stopStyle();
  });
  const touch = window.matchMedia && matchMedia("(hover: none) and (pointer: coarse)").matches;
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) return Sound.resume();
    leave();
    if (touch && state.style) stopStyle();
  });
  // qualquer toque reativa o áudio depois de uma interrupção
  document.addEventListener("pointerdown", () => Sound.resume(), true);
})();
