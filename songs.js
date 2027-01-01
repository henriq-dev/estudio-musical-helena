/* Repertório.
 * Para adicionar uma música, copie um bloco. Em "score":
 *   C4 = Dó central, F#4 = Fá sustenido, Bb4 = Si bemol
 *   :2 = dura 2 tempos (sem ":" dura 1)    -  = pausa    |  = separa os pedacinhos
 * meter = tempos por compasso; pickup = tempos antes do primeiro compasso. */
(function (root) {
  "use strict";

  const Notes = root.Notes || require("./notes.js");

  const LIST = [
    { id: "escada", emoji: "🪜", name: "Escadinha", bpm: 104, meter: 4,
      score: "C4 D4 E4 F4 G4 A4 B4 C5:2" },
    { id: "estrela", emoji: "⭐", name: "Brilha Estrelinha", bpm: 96, meter: 4,
      score: `C4 C4 G4 G4 A4 A4 G4:2 F4 F4 E4 E4 D4 D4 C4:2 |
              G4 G4 F4 F4 E4 E4 D4:2 G4 G4 F4 F4 E4 E4 D4:2 |
              C4 C4 G4 G4 A4 A4 G4:2 F4 F4 E4 E4 D4 D4 C4:2` },
    { id: "parabens", emoji: "🎂", name: "Parabéns", bpm: 100, meter: 3, pickup: 1,
      score: `G4:.75 G4:.25 A4 G4 C5 B4:2 G4:.75 G4:.25 A4 G4 D5 C5:2 |
              G4:.75 G4:.25 G5 E5 C5 B4 A4:2 F5:.75 F5:.25 E5 C5 D5 C5:2` },
    { id: "aranha", emoji: "🕷️", name: "Dona Aranha", bpm: 120, meter: 3, pickup: 0.5,
      score: `G3:.5 C4 C4:.5 C4 D4:.5 E4:1.5 E4 E4:.5 D4 C4:.5 D4 E4:.5 C4:2 |
              E4:1.5 E4 F4:.5 G4:1.5 G4:1.5 F4 E4:.5 F4 G4:.5 E4:2 |
              C4:1.5 C4 D4:.5 E4:1.5 E4:1.5 D4 C4:.5 D4 E4:.5 C4:2 |
              G3 G3:.5 C4 C4:.5 C4 D4:.5 E4:1.5 E4 E4:.5 D4 C4:.5 D4 E4:.5 C4:2` },
    { id: "gato", emoji: "🐱", name: "Atirei o Pau", bpm: 100, meter: 2,
      score: `G4:.5 F4:.5 E4:.5 D4:.5 E4:.5 F4:.5 G4:.5 G4:.5 G4 A4:.5 G4:.5 F4:.5 F4:.5 F4 |
              G4:.5 F4:.5 E4:.5 E4:.5 E4 C5:.5 C5:.5 A4:.5 A4:.5 A4 B4:.5 A4:.5 G4:.5 G4:.5 G4 |
              E4:.5 F4:.5 G4 E4:.5 F4:.5 G4 E4:.5 F4:.5 G4:.5 F4:.5 E4:.5 D4:.5 C4 C5 C5` },
    { id: "ciranda", emoji: "💃", name: "Cirandinha", bpm: 100, meter: 2,
      score: `G4:.5 C5:.5 C5:.5 E5:.5 E5:.5 G5:.5 G5 F5:.5 E5:.5 D5:.5 G5:.5 E5:.5 D5:.5 C5 |
              E5:.5 G5:.5 F5:.5 E5:.5 D5:.5 C5:.5 B4:.5 G4:.5 F5:.5 D5:.5 E5:.5 C5:.5 D5:.5 B4:.5 C5` },
    { id: "carneiro", emoji: "🐑", name: "Carneirinho", bpm: 104, meter: 4,
      score: `E4 D4 C4 D4 E4 E4 E4:2 D4 D4 D4:2 E4 G4 G4:2 |
              E4 D4 C4 D4 E4 E4 E4 E4 D4 D4 E4 D4 C4:2` },
    { id: "frei", emoji: "🔔", name: "Frei Jacó", bpm: 104, meter: 4,
      score: `C4 D4 E4 C4 C4 D4 E4 C4 E4 F4 G4:2 E4 F4 G4:2 |
              G4:.5 A4:.5 G4:.5 F4:.5 E4 C4 G4:.5 A4:.5 G4:.5 F4:.5 E4 C4 |
              C4 G3 C4:2 C4 G3 C4:2` },
    { id: "alegria", emoji: "😄", name: "Alegria", bpm: 112, meter: 4,
      score: `E4 E4 F4 G4 G4 F4 E4 D4 C4 C4 D4 E4 E4:1.5 D4:.5 D4:2 |
              E4 E4 F4 G4 G4 F4 E4 D4 C4 C4 D4 E4 D4:1.5 C4:.5 C4:2` },
    { id: "rema", emoji: "🚣", name: "Rema, Rema", bpm: 96, meter: 4,
      score: `C4 C4 C4 D4 E4:2 | E4 D4 E4 F4 G4:2 |
              C5:.5 C5:.5 C5:.5 G4:.5 G4:.5 G4:.5 E4:.5 E4:.5 E4:.5 C4:.5 C4:.5 C4:.5 | G4 F4 E4 D4 C4:2` },
    { id: "ponte", emoji: "🌉", name: "Ponte de Londres", bpm: 104, meter: 4,
      score: `G4 A4 G4 F4 E4 F4 G4:2 | D4 E4 F4:2 E4 F4 G4:2 |
              G4 A4 G4 F4 E4 F4 G4:2 | D4 G4 E4 C4:2` },
    { id: "paozinho", emoji: "🍞", name: "Pãozinho Quente", bpm: 100, meter: 4,
      score: `E4 D4 C4:2 E4 D4 C4:2 | C4:.5 C4:.5 C4:.5 C4:.5 D4:.5 D4:.5 D4:.5 D4:.5 | E4 D4 C4:2` },
    // Notas conferidas em cifras publicadas (transpostas quando preciso); ritmo ajustado aqui
    { id: "caicai", emoji: "🎈", name: "Cai Cai Balão", bpm: 104, meter: 4,
      score: `G4 G4 F4 E4:2 G4 G4 F4 E4:2 | G4 A4 G4 F4 E4 D4:2 |
              D4 E4 F4:2 D4 E4 F4:2 D4 E4 F4:2 | G4 A4 G4 F4 E4 D4 C4:2` },
    { id: "peixe", emoji: "🐟", name: "Peixe Vivo", bpm: 100, meter: 4,
      score: `E4 G4 G4 F4 F4 A4 A4 G4:2 | E4 G4 G4 F4 D4 F4 F4 E4:2 |
              C4 C4 A3 B3 C4 B3 A3 G3:2 | C4 C4 A3 B3 C4 B3 A3 G3:2` },
    { id: "rua", emoji: "🏡", name: "Se Essa Rua", bpm: 92, meter: 4,
      score: `E4 E4 A4 A4 E4 C4 A3 E4 G4 F4 E4 B3:2 | E4 E4 B4 B4 G#4 E4 F4 E4 C5 B4 A4:2 |
              E4 E4 A4 A4 A4 B4 C5 B4 A4 E4 G4 F4:2 | F4 F4 E4 B4 G#4 E4:2 | D4 C4 B3 A3:2` },
  ];

  /* Texto -> pedacinhos de notas. Aceita quantos espaços e quebras de linha quiser. */
  function parseScore(score) {
    return score.split("|").map((part) =>
      part.trim().split(/\s+/).map((token) => {
        const [pitch, len] = token.split(":");
        const beats = len === undefined ? 1 : Number(len);
        if (!(beats > 0 && beats <= 8)) throw new Error("Duração inválida: " + token);
        return { midi: pitch === "-" ? null : Notes.fromName(pitch), beats };
      })
    );
  }

  /* Transforma o que foi tocado (início e fim de cada nota) em música.
   * sustained = o instrumento segura a nota, então soltar cedo vira pausa. */
  function buildSong(events, name, emoji) {
    const gaps = events.slice(1).map((e, i) => e.on - events[i].on);
    const sorted = gaps.slice().sort((a, b) => a - b);
    const unit = Math.min(Math.max(sorted[Math.floor(sorted.length / 2)] || 600, 350), 900);
    const snap = (ms, lo, hi) => Math.min(Math.max(Math.round((ms / unit) * 2) / 2, lo), hi);

    const notes = [];
    events.forEach((e, i) => {
      const last = i === events.length - 1;
      const held = e.off ? e.off - e.on : unit;
      const span = last ? (e.sustained ? Math.max(held, unit) : unit * 2) : gaps[i];
      let beats = snap(span, 0.5, 8);
      let rest = 0;
      const silent = span - held;
      if (!last && e.sustained && silent >= unit * 0.5) rest = snap(silent, 0.5, beats - 0.5);
      else if (!e.sustained && beats > 4) rest = beats - 2; // pausa longa em instrumento percutido
      notes.push([e.midi, beats - rest]);
      if (rest > 0) notes.push([null, rest]);
    });

    const parts = [];
    let cur = [];
    notes.forEach((n, i) => {
      cur.push(n);
      const phraseEnd = (cur.length >= 8 && n[1] >= 2) || cur.length >= 14;
      if (phraseEnd && i < notes.length - 1) {
        parts.push(cur);
        cur = [];
      }
    });
    if (cur.length) {
      if (cur.length < 4 && parts.length) parts[parts.length - 1].push(...cur);
      else parts.push(cur);
    }
    return { id: "u" + Date.now(), emoji, name, bpm: Math.round(60000 / unit), parts };
  }

  const builtIn = () => LIST.map((s) => ({ meter: 4, pickup: 0, ...s, parts: parseScore(s.score) }));

  const api = { builtIn, parseScore, buildSong };
  root.Songs = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
