/* Service worker: o jogo abre e toca sem internet.
 * Ao publicar uma versão nova, aumente o número de VERSION. */
const PREFIX = "estudio-helena-";
const CACHE = PREFIX + "v8";
const CORE = [
  "./", "index.html", "style.css", "notes.js", "songs.js", "storage.js", "audio.js", "backing.js",
  "script.js", "pwa.js", "manifest.webmanifest", "img/capa.png",
  "fonts/fredoka-latin-500-normal.woff2", "fonts/fredoka-latin-600-normal.woff2",
  "fonts/fredoka-latin-700-normal.woff2", "fonts/pacifico-latin-400-normal.woff2",
  "icons/favicon.png", "icons/icon-192.png", "icons/icon-512.png",
  "icons/icon-maskable-192.png", "icons/icon-maskable-512.png", "icons/apple-touch-icon.png",
];

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches.open(CACHE)
      .then((c) => c.addAll(CORE.map((u) => new Request(u, { cache: "reload" }))))
      .then(() => self.skipWaiting())
  );
});

// Apaga apenas versões antigas DESTE app.
self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith(PREFIX) && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

const known = new Set(CORE.map((u) => new URL(u, self.location).href));

// Só cuida dos arquivos do jogo. Cada versão usa sempre os seus próprios arquivos.
self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = req.mode === "navigate" ? req.url.split(/[?#]/)[0] : req.url;
  if (!known.has(url)) return;
  e.respondWith(caches.open(CACHE).then(async (c) => (await c.match(url)) || fetch(req)));
});
