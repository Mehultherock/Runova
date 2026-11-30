/// <reference lib="webworker" />
const CACHE = "runova-shell-v1";
const ASSETS = ["/", "/index.html"];

const ctx = self as unknown as ServiceWorkerGlobalScope;

ctx.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(ASSETS)).then(() => ctx.skipWaiting()));
});

ctx.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => ctx.clients.claim()),
  );
});

ctx.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  event.respondWith(
    fetch(request)
      .then((response) => {
        const copy = response.clone();
        caches.open(CACHE).then((cache) => cache.put(request, copy)).catch(() => undefined);
        return response;
      })
      .catch(() => caches.match(request).then((cached) => cached ?? caches.match("/index.html") as Promise<Response>)),
  );
});

ctx.addEventListener("message", (event) => {
  const data = event.data as { type?: string };
  if (data?.type === "SYNC_STATUS") {
    caches.open(CACHE).then((cache) => cache.keys()).then((keys) => {
      void ctx.clients.matchAll().then((clients) => clients.forEach((client) => client.postMessage({
        type: "SYNC_STATUS_RESULT",
        cachedAssets: keys.length,
        online: navigator.onLine,
      })));
    });
  }
});

export {};
