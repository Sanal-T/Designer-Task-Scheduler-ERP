// Service Worker for INTER EXT WORKFLOW ERP System
// Handles background system push notifications (Windows desktop notifications)

self.addEventListener('install', (event) => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

// Listen for push notifications if Web Push API is used
self.addEventListener('push', (event) => {
  let data = {};
  if (event.data) {
    try {
      data = event.data.json();
    } catch (e) {
      data = { title: 'INTER EXT WORKFLOW ERP', body: event.data.text() };
    }
  }

  const title = data.title || 'New Task Notification';
  const options = {
    body: data.body || 'You have a new update in INTER EXT WORKFLOW ERP.',
    icon: '/logo.png',
    badge: '/favicon.png',
    vibrate: [150, 80, 150],
    data: data.data || { url: '/' },
    tag: data.tag || 'task-update',
    renotify: true,
    requireInteraction: true
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

// Click on system notification opens or focuses the ERP workstation window
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const urlToOpen = (event.notification.data && event.notification.data.url) || '/';

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ('focus' in client) {
          if (client.url && client.url.includes(self.location.origin)) {
            client.focus();
            if ('navigate' in client && urlToOpen !== '/') {
              client.navigate(urlToOpen);
            }
            return;
          }
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(urlToOpen);
      }
    })
  );
});
