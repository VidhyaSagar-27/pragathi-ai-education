// Pragathi Learnspaces Service Worker for Browser Web Push Notifications

self.addEventListener('push', (event) => {
  if (!event.data) return;

  try {
    const data = event.data.json();
    const title = data.title || 'Pragathi Learnspaces';
    const options = {
      body: data.message || 'You have a new update from Pragathi Learnspaces.',
      icon: '/icon-192x192.png?v=4',
      badge: '/favicon-48x48.png?v=4',
      data: {
        url: data.url || '/student',
      },
      vibrate: [100, 50, 100],
    };

    event.waitUntil(self.registration.showNotification(title, options));
  } catch (err) {
    const text = event.data.text();
    event.waitUntil(
      self.registration.showNotification('Pragathi Learnspaces', {
        body: text,
        icon: '/icon-192x192.png?v=4',
        data: { url: '/student' },
      })
    );
  }
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = event.notification.data?.url || '/student';

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if (client.url.includes(targetUrl) && 'focus' in client) {
          return client.focus();
        }
      }
      if (clients.openWindow) {
        return clients.openWindow(targetUrl);
      }
    })
  );
});
