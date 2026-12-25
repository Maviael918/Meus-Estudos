const CACHE_NAME = "meus-estudos-v91";
const APP_SHELL = [
  "./",
  "./index.html",
  "./style.css",
  "./study-rewards.css",
  "./game-journey.css",
  "./saude-leve.css",
  "./tribunal.css",
  "./app.js",
  "./tribunal-debate.js",
  "./tribunal-veredito.css",
  "./tema-escuro.css",
  "./tribunal-veredito-juiz.webp",
  "./tribunal-veredito-advogado.webp",
  "./tribunal-veredito-testemunha.webp",
  "./pernambuco-question-bank.js",
  "./study-lessons.js",
  "./tribunal-historia-bebida.js",
  "./mvlsystem-logo.svg",
  "./simulador/index.html",
  "./simulador/simulador.js",
  "./simulador/simulador.css",
  "./supabase-config.js",
  "./supabase-client.js",
  "./manifest.webmanifest",
  "./icons/study-icon-180.png",
  "./icons/study-icon-192.png",
  "./icons/study-icon-512.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys
        .filter((key) => (key.startsWith("cidade-em-construcao-") || key.startsWith("meus-estudos-")) && key !== CACHE_NAME)
        .map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || "./", self.registration.scope).href;
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if (client.url.startsWith(self.registration.scope)) {
          return client.navigate(target).then((windowClient) => windowClient?.focus());
        }
      }
      return self.clients.openWindow(target);
    })
  );
});

self.addEventListener("push", (event) => {
  if (!event.data) return;
  const message = event.data.json();
  event.waitUntil(self.registration.showNotification(message.title, {
    body: message.body,
    tag: message.tag,
    icon: "./icons/study-icon-192.png",
    data: { url: message.url || "./#estudos" }
  }));
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.put("./index.html", copy)));
          }
          return response;
        })
        .catch(async () => (await caches.match(request)) || (await caches.match("./index.html")))
    );
    return;
  }

  event.respondWith(
    fetch(request).then((response) => {
      if (response.ok) {
        const copy = response.clone();
        event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)));
      }
      return response;
    }).catch(async (error) => {
      const cached = await caches.match(request);
      if (cached) return cached;
      throw error;
    })
  );
});
