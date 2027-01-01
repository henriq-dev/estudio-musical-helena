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

// pedacinho maior que 8 teclas: o teclado acompanha
assert.strictEqual(Notes.windowAt([48, 50, 72, 74], 0), 48);
assert.strictEqual(Notes.windowAt([48, 50, 72, 74], 2), 72);
assert.strictEqual(Songs.parseScore("C4\tD4 | E4").length, 2, "tabulação e pedacinhos");

// gravações da outra versão (MIDI, -1 = pausa) aparecem, mesmo já existindo a lista nova
const other = [{ v: 2, id: "u9", name: "Outra", emoji: "🌈", bpm: 100, parts: [[[60, 1], [-1, 1], [85, 2]]] }];
memory.clear();
memory.set(Store.KEYS.songs, "[]");
memory.set(Store.KEYS.legacy, JSON.stringify(other));
assert.deepStrictEqual(Store.customSongs()[0].parts[0], [[60, 1], [null, 1], [73, 2]]);
assert.strictEqual(Store.customSongs().length, 1, "não duplica");
Store.saveSongs([]);
assert.strictEqual(Store.customSongs().length, 0, "apagada não volta");

// quem já usava a nossa: original apagada não volta
memory.clear();
memory.set(Store.KEYS.songs, "[]");
memory.set(Store.KEYS.legacy, old);
assert.strictEqual(Store.customSongs().length, 0);

// todo arquivo guardado para uso offline existe, e nada vem de fora
const fs = require("fs");
const path = require("path");
const root = path.join(__dirname, "..");
const file = (f) => fs.readFileSync(path.join(root, f), "utf8");
const core = file("sw.js").match(/const CORE = \[([\s\S]*?)\];/)[1].match(/"[^"]+"/g).map((s) => s.slice(1, -1));
core.filter((f) => f !== "./").forEach((f) => assert(fs.existsSync(path.join(root, f)), "falta " + f));
["index.html", "style.css", "script.js"].forEach((f) => assert(!/(src|href)="https?:|url\(["']?https?:/.test(file(f)), f));

console.log("Todos os testes passaram.");
