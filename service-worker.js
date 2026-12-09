// Retires the service worker that the previous version of this site (a
// React app, until 2026) installed at this same path. Browsers that still
// have it check this file for updates, install this version instead, and it
// clears the old caches, unregisters itself, and reloads the page so the
// current site loads. This site doesn't use a service worker itself.
// Keep this file for a while so returning visitors get cleaned up.

self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.map((key) => caches.delete(key)));
      await self.registration.unregister();
      const windows = await self.clients.matchAll({ type: "window" });
      for (const client of windows) client.navigate(client.url);
    })(),
  );
});
