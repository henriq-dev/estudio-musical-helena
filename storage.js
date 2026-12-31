/* Tudo o que fica guardado no aparelho, sempre validado antes de usar. */
(function (root) {
  "use strict";

  const Notes = root.Notes || require("./notes.js");

  const KEYS = {
    settings: "helena-config",
    done: "helena-musiquinhas",
    legacy: "helena-musicas-novas", // formato antigo: nunca é alterado nem apagado
    songs: "helena-musicas-v2",
  };
  const OLD_SCALE = [60, 62, 64, 65, 67, 69, 71, 72]; // posição 0–7 -> MIDI
  const DEFAULTS = { voice: true, volume: 80, speed: 1, countIn: false, backing: false, classic: false };

  let unreadable = []; // músicas que não entendemos continuam guardadas

  function read(key) {
    try {
      const raw = root.localStorage.getItem(key);
      return raw === null ? undefined : JSON.parse(raw);
    } catch (e) {
      return null; // existe, mas está ilegível
    }
  }

  function write(key, value) {
    try {
      root.localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (e) {
      return false;
    }
  }

  const isObject = (v) => v !== null && typeof v === "object" && !Array.isArray(v);

  function settings() {
    const saved = read(KEYS.settings);
    const out = { ...DEFAULTS };
    if (!isObject(saved)) return out;
    ["voice", "countIn", "backing", "classic"].forEach((k) => typeof saved[k] === "boolean" && (out[k] = saved[k]));
    if (Number.isFinite(saved.volume)) out.volume = Math.min(100, Math.max(10, saved.volume));
    if ([0.7, 1, 1.3].includes(saved.speed)) out.speed = saved.speed;
    return out;
  }

  const done = () => {
    const saved = read(KEYS.done);
    return isObject(saved) ? saved : {};
  };

  function validSong(s) {
    return (
      isObject(s) &&
      typeof s.id === "string" &&
      typeof s.name === "string" &&
      Number.isFinite(s.bpm) && s.bpm >= 30 && s.bpm <= 300 &&
      Array.isArray(s.parts) && s.parts.length > 0 && s.parts.length <= 40 &&
      s.parts.every(
        (p) =>
          Array.isArray(p) && p.length > 0 && p.length <= 80 &&
          p.every((n) => Array.isArray(n) && (n[0] === null || Notes.isValid(n[0])) && n[1] > 0 && n[1] <= 8) &&
          p.some((n) => n[0] !== null)
      )
    );
  }

  /* Converte uma música antiga [posição, tempos] para [MIDI, tempos] */
  function migrate(s) {
    if (!isObject(s) || !Array.isArray(s.parts)) return s;
    const parts = s.parts.map((p) =>
      Array.isArray(p) ? p.map((n) => (Array.isArray(n) ? [OLD_SCALE[n[0]], n[1]] : n)) : p
    );
    return { ...s, parts };
  }

  function customSongs() {
    let list = read(KEYS.songs);
    if (list === null || (list !== undefined && !Array.isArray(list))) {
      // dado estragado: guarda uma cópia antes de qualquer gravação
      try {
        root.localStorage.setItem(KEYS.songs + ".backup", root.localStorage.getItem(KEYS.songs));
      } catch (e) { /* sem armazenamento */ }
      list = undefined;
    }
    if (list === undefined) {
      const old = read(KEYS.legacy);
      list = Array.isArray(old) ? old.map(migrate) : [];
    }
    unreadable = list.filter((s) => !validSong(s));
    return list.filter(validSong).slice(0, 60);
  }

  const api = {
    KEYS,
    settings,
    done,
    customSongs,
    validSong,
    saveSettings: (v) => write(KEYS.settings, v),
    saveDone: (v) => write(KEYS.done, v),
    saveSongs: (list) => write(KEYS.songs, list.concat(unreadable)),
  };
  root.Store = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
