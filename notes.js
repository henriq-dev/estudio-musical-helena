/* Notas musicais. Cada nota é um número MIDI (Dó central = C4 = 60). */
(function (root) {
  "use strict";

  const LETTERS = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const PT = ["Dó", "Dó♯", "Ré", "Ré♯", "Mi", "Fá", "Fá♯", "Sol", "Sol♯", "Lá", "Lá♯", "Si"];
  const FLAT = { 1: "Ré♭", 3: "Mi♭", 6: "Sol♭", 8: "Lá♭", 10: "Si♭" };
  // âncora: a cor é sempre a mesma para a mesma nota, em qualquer oitava
  const COLORS = { 0: "c-destructive", 2: "c-peach", 4: "c-gold", 5: "c-mint", 7: "c-sky", 9: "c-secondary", 11: "c-pink" };
  const MIN = 48; // Dó3
  const MAX = 84; // Dó6

  const pc = (midi) => midi % 12;
  const isAccidental = (midi) => !(pc(midi) in COLORS);
  const isValid = (midi) => Number.isInteger(midi) && midi >= MIN && midi <= MAX;

  /* "C4", "F#4", "Bb3" -> MIDI */
  function fromName(text) {
    const m = /^([A-G])([#b]?)([2-6])$/.exec(text);
    if (!m) throw new Error("Nota inválida: " + text);
    const shift = m[2] === "#" ? 1 : m[2] === "b" ? -1 : 0;
    return 12 * (Number(m[3]) + 1) + LETTERS[m[1]] + shift;
  }

  const name = (midi) => PT[pc(midi)];
  const flatName = (midi) => FLAT[pc(midi)] || "";
  const fullName = (midi) => (isAccidental(midi) ? name(midi) + " ou " + flatName(midi) : name(midi));
  const color = (midi) => COLORS[pc(midi)] || "c-accidental";
  const register = (midi) => (midi < 60 ? "grave" : midi < 72 ? "médio" : "agudo");

  /* As 8 teclas brancas a partir de uma nota branca */
  function whitesFrom(start) {
    const list = [];
    for (let m = start; list.length < 8; m++) if (!isAccidental(m)) list.push(m);
    return list;
  }

  /* Escolhe o trecho do teclado em que todas as notas cabem (começa em Dó, se der) */
  function windowFor(midis) {
    const low = Math.min(...midis);
    const high = Math.max(...midis);
    const fits = (s) => !isAccidental(s) && s <= low && whitesFrom(s)[7] >= high;
    const octaveC = Math.floor(low / 12) * 12;
    if (fits(octaveC)) return octaveC;
    for (let s = low; s >= low - 12; s--) if (fits(s)) return s;
    return octaveC;
  }

  /* Quando o pedacinho não cabe em 8 teclas, divide em trechos que cabem
   * e devolve onde começa o teclado para a nota da posição "pos". */
  function windowAt(midis, pos) {
    const fits = (list) => {
      const whites = whitesFrom(windowFor(list));
      return Math.min(...list) >= whites[0] && Math.max(...list) <= whites[7];
    };
    let from = 0;
    for (let i = 1; i < midis.length; i++) {
      if (fits(midis.slice(from, i + 1))) continue;
      if (pos < i) return windowFor(midis.slice(from, i));
      from = i;
    }
    return windowFor(midis.slice(from));
  }

  const api = { windowAt, MIN, MAX, fromName, name, flatName, fullName, color, register, isAccidental, isValid, whitesFrom, windowFor };
  root.Notes = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
