// Keeps Job Hunt Life's files on the phone so the web version opens with no connection. Only this site's own files
// are cached; the writing helper's calls to the brain are never cached or touched.
const CACHE = "victis-job-hunt-life-20261213_2";
const SHELL = ["./", "index.html", "docs.js", "help.js", "victis-report-bug.js", "victis-delete-guard.js", "jszip.min.js", "manifest.json", "icon-192.png", "icon-512.png", "icon-maskable-512.png", "fonts/Inter-Regular.woff2", "fonts/Inter-Medium.woff2", "fonts/Inter-SemiBold.woff2", "fonts/Inter-Bold.woff2", "fonts/LICENSE-Inter.txt"];
const NAMES = SHELL.filter((f) => f !== "./" && f !== "index.html");

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) =>
      Promise.all(SHELL.map((url) => cache.add(new Request(url, { cache: "reload" })).catch(() => {})))
    ).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k.startsWith("victis-job-hunt-life-") && k !== CACHE).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  const isPage = req.mode === "navigate" || url.pathname.endsWith("/") || url.pathname.endsWith("/index.html");
  if (isPage) {
    event.respondWith(
      fetch(req).then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((cache) => cache.put("index.html", copy));
        }
        return res;
      }).catch(() => caches.match("index.html").then((hit) => hit || caches.match("./")))
    );
    return;
  }

  // The file's path inside the app (for example "docs.js" or "fonts/Inter-Regular.woff2").
  const scope = new URL(self.registration.scope).pathname;
  const name = url.pathname.startsWith(scope) ? url.pathname.slice(scope.length) : url.pathname.split("/").pop();
  if (!NAMES.includes(name)) return;
  // Network first for the app's scripts, so an update shows up; the cached copy when offline.
  event.respondWith(
    fetch(req).then((res) => {
      if (res && res.ok) {
        const copy = res.clone();
        caches.open(CACHE).then((cache) => cache.put(name, copy));
      }
      return res;
    }).catch(() => caches.match(name))
  );
});
