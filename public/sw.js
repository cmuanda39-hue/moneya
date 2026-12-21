const CACHE_NAME = "moneya-shell-v2";
const OFFLINE_URL = "/offline.html";

const APP_ROUTES = [
  "/",
  "/login",
  "/register",
  "/account-type",
  "/dashboard",
  "/history",
  "/savings",
  "/settings"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      cache.addAll([OFFLINE_URL, "/moneya-logo.webp"])
    )
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) =>
            key.startsWith("moneya-shell-") && key !== CACHE_NAME
          )
          .map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);

  if (request.method !== "GET" || url.origin !== self.location.origin) {
    return;
  }

  if (url.pathname.startsWith("/api/")) {
    return;
  }

  // Pages MONEYA : réseau d'abord, copie locale ensuite.
  if (request.mode === "navigate") {
    event.respondWith(
      (async () => {
        try {
          const response = await fetch(request);

          if (response.ok && APP_ROUTES.includes(url.pathname)) {
            const cache = await caches.open(CACHE_NAME);
            await cache.put(request, response.clone());
          }

          return response;
        } catch {
          const cached = await caches.match(request);
          if (cached) return cached;

          return (await caches.match(OFFLINE_URL)) ||
            new Response("MONEYA est hors connexion.", {
              headers: {
                "Content-Type": "text/plain; charset=utf-8"
              }
            });
        }
      })()
    );
    return;
  }

  // Ressources Next.js, logo et polices : cache local.
  if (
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.startsWith("/fonts/") ||
    url.pathname === "/moneya-logo.webp"
  ) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE_NAME);
        const cached = await cache.match(request);

        if (cached) return cached;

        try {
          const response = await fetch(request);

          if (response.ok) {
            await cache.put(request, response.clone());
          }

          return response;
        } catch {
          return new Response("", { status: 503 });
        }
      })()
    );
  }
});
