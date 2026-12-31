/* Testes sem navegador:  node tests/test.js */
const assert = require("assert");
const Notes = require("../notes.js");
const Songs = require("../songs.js");

const memory = new Map();
globalThis.localStorage = {
  getItem: (k) => (memory.has(k) ? memory.get(k) : null),
  setItem: (k, v) => memory.set(k, String(v)),
};
const Store = require("../storage.js");

// notas
assert.strictEqual(Notes.fromName("C4"), 60);
assert.strictEqual(Notes.fromName("Db4"), Notes.fromName("C#4"));
assert.throws(() => Notes.fromName("H4"));

// repertório: toda música cabe em 8 teclas brancas, pedacinho por pedacinho
for (const song of Songs.builtIn()) {
  for (const part of song.parts) {
    const midis = part.map((n) => n.midi).filter((m) => m !== null);
    const whites = Notes.whitesFrom(Notes.windowFor(midis));
    midis.forEach((m) => assert(m >= whites[0] && m <= whites[7], song.name));
  }
}
assert.strictEqual(Songs.parseScore("C4    D4\n  E4").at(0).length, 3, "espaços extras");

// gravação: intervalo regular = 1 tempo
const events = [60, 61, 62, 64].map((midi, i) => ({ midi, on: i * 500, off: i * 500 + 450, sustained: true }));
const song = Songs.buildSong(events, "t", "🎵");
assert.strictEqual(song.bpm, 120);
assert.deepStrictEqual(song.parts[0].slice(0, 3), [[60, 1], [61, 1], [62, 1]]);
assert(Store.validSong(song));

// gravações antigas são convertidas e o original não muda
const old = JSON.stringify([{ id: "u1", name: "Antiga", emoji: "🌈", bpm: 100, parts: [[[0, 1], [4, 1], [7, 2]]] }]);
memory.set(Store.KEYS.legacy, old);
assert.deepStrictEqual(Store.customSongs()[0].parts[0].map((n) => n[0]), [60, 67, 72]);
assert.strictEqual(memory.get(Store.KEYS.legacy), old);

// dados estragados não derrubam nem são perdidos
memory.set(Store.KEYS.songs, "{quebrado");
assert.doesNotThrow(() => Store.customSongs());
assert.strictEqual(memory.get(Store.KEYS.songs + ".backup"), "{quebrado");
memory.set(Store.KEYS.settings, '{"speed":-4,"volume":"x"}');
assert.strictEqual(Store.settings().speed, 1);
assert.strictEqual(Store.settings().volume, 80);

console.log("Todos os testes passaram.");
