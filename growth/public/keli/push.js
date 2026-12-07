self.addEventListener("push", (event) => {
  if (!event.data) return;
  const { title, body, path, tag } = event.data.json();
  if (typeof path !== "string" || !path.startsWith("/keli/jako?c=")) return;
  event.waitUntil(
    self.registration.showNotification(title, { body, tag, data: { path } }),
  );
});
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL(event.notification.data.path, self.location.origin);
  if (url.origin === self.location.origin)
    event.waitUntil(self.clients.openWindow(url.href));
});
