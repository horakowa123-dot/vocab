const CACHE_NAME = 'vocab-target-pwa-v5';

const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './assets/icon.svg',
  './css/styles.css',
  './js/app.js',
  './js/icons.js',
  './js/store.js',
  './js/data/defaultDeck.js',
  './js/utils/csvParser.js',
  './js/utils/textFormat.js',
  './js/components/detailPanel.js',
  './js/views/homeView.js',
  './js/views/blockMenuView.js',
  './js/views/studySetupView.js',
  './js/views/learnCheckView.js',
  './js/views/tryQuizView.js',
  './js/views/deckManagerView.js',
  './js/views/wordListView.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  event.respondWith(
    fetch(event.request)
      .then((response) => {
        if (response && response.status === 200 && response.type === 'basic') {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
        }
        return response;
      })
      .catch(() => caches.match(event.request).then((cached) => cached || caches.match('./index.html')))
  );
});
