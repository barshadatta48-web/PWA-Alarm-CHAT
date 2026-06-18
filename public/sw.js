// Service Worker for PWA Meeting Reminder System
const CACHE_NAME = 'meeting-reminder-cache-v1';
const ASSETS_TO_CACHE = [
  '/',
  '/index.html',
  '/src/main.tsx',
  '/src/App.tsx',
  '/src/index.css'
];

// Install Event
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      // Warm up cache but allow failing safely if some assets are not available yet
      return cache.addAll(ASSETS_TO_CACHE).catch((err) => {
        console.warn('Pre-cache warning during install (dynamic assets will cache on demand):', err);
      });
    })
  );
  self.skipWaiting();
});

// Activate Event
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.map((key) => {
          if (key !== CACHE_NAME) {
            return caches.delete(key);
          }
        })
      );
    })
  );
  self.clients.claim();
});

// Cache-First with Network Fallback Strategy
self.addEventListener('fetch', (event) => {
  // Only handle standard GET requests
  if (event.request.method !== 'GET') return;
  
  // Skip dev server hot reload web socket or chrome extension queries
  if (!event.request.url.startsWith(self.location.origin)) return;

  event.respondWith(
    caches.match(event.request).then((cachedResponse) => {
      if (cachedResponse) {
        return cachedResponse;
      }
      return fetch(event.request).then((networkResponse) => {
        if (!networkResponse || networkResponse.status !== 200 || networkResponse.type !== 'basic') {
          return networkResponse;
        }
        const responseToCache = networkResponse.clone();
        caches.open(CACHE_NAME).then((cache) => {
          cache.put(event.request, responseToCache);
        });
        return networkResponse;
      }).catch(() => {
        // Fallback for offline mode if page isn't cached
        if (event.request.mode === 'navigate') {
          return caches.match('/');
        }
      });
    })
  );
});

// Push Notification Listener (CRITICAL)
self.addEventListener('push', (event) => {
  console.log('[Service Worker] Push Event received.');
  
  let data = {
    title: 'Meeting Impending!',
    body: 'You have a meeting starting soon.',
    meetingUrl: '/',
    importance: 'high',
    timestamp: Date.now()
  };

  if (event.data) {
    try {
      data = event.data.json();
    } catch (e) {
      data = {
        title: 'Meeting Reminder',
        body: event.data.text(),
        meetingUrl: '/',
        importance: 'high',
        timestamp: Date.now()
      };
    }
  }

  // OS-level notification options
  const options = {
    body: data.body,
    icon: '/icon.png', // Fallback PWA Icon
    badge: '/badge.png', // Android notification bar badge
    vibrate: [300, 100, 300, 100, 400], // High relevance alerting rhythm
    data: {
      meetingUrl: data.meetingUrl || '/',
      timestamp: data.timestamp
    },
    // Keep notification on-screen until user explicitly interacts (crucial for PWA alarms)
    requireInteraction: true,
    actions: [
      {
        action: 'join',
        title: '🚀 Join Meeting',
      },
      {
        action: 'snooze',
        title: '⏰ Snooze 5m',
      },
      {
        action: 'dismiss',
        title: 'Dismiss',
      }
    ],
    tag: 'meeting-alert-' + (data.meetingId || 'general'), // Prevents notification flooding
    renotify: true // Vibrates/announces even if matching tag exists
  };

  // Broadcast to all active client tabs to trigger sound/audio player if tab is active
  self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
    clients.forEach((client) => {
      client.postMessage({
        type: 'TRIGGER_ALARM_SOUND',
        importance: data.importance || 'high',
        title: data.title
      });
    });
  });

  event.waitUntil(
    self.registration.showNotification(data.title, options)
  );
});

// Notification Click Handler
self.addEventListener('notificationclick', (event) => {
  const notification = event.notification;
  const action = event.action;
  const meetingUrl = notification.data?.meetingUrl || '/';

  console.log('[Service Worker] Notification click action:', action);

  notification.close();

  if (action === 'dismiss') {
    return;
  }

  // Handle action types
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      // Standard snooze or join action
      if (action === 'snooze') {
        // Echo snooze back to clients to calculate new alarm
        clientList.forEach((client) => {
          client.postMessage({
            type: 'RE_SCHEDULE_SNOOZE',
            meetingUrl: meetingUrl
          });
        });
        return;
      }

      // Try to focus existing tab
      for (const client of clientList) {
        if (client.url.includes(self.location.origin) && 'focus' in client) {
          client.postMessage({ type: 'NAVIGATE', url: meetingUrl });
          return client.focus();
        }
      }

      // Or open a new window
      if (self.clients.openWindow) {
        return self.clients.openWindow(meetingUrl);
      }
    })
  );
});
