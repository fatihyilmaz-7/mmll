/* LangRoom Service Worker — Web Push (T-0064)
 * Uygulama içi bildirimler /api/notifications üzerinden, sistem bildirimleri
 * bu service worker üzerinden gösterilir.
 */
self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("push", (event) => {
  if (!event.data) return;

  let payload = { title: "MyMultiLangLab", body: "Yeni bildiriminiz var.", data: {} };
  try {
    payload = { ...payload, ...event.data.json() };
  } catch (err) {
    payload.body = event.data.text();
  }

  const title = payload.title || "MyMultiLangLab";
  const options = {
    body: payload.body || "",
    data: payload.data || {},
    tag: (payload.data && payload.data.conversation_id) || "langroom-notification",
    renotify: true,
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();

  const data = event.notification.data || {};
  const targetUrl = data.url || "/";

  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if ("focus" in client) {
          client.navigate(targetUrl);
          return client.focus();
        }
      }
      return self.clients.openWindow(targetUrl);
    })
  );
});
