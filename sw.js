/* SHADOW & FLAME - service worker (offline cache) */
const CACHE = 'shadow-flame-v1';
const ASSETS = [
  './',
  './index.html',
  './style.css',
  './manifest.json',
  './icon.svg',
  './js/main.js',
  './js/engine/audio.js',
  './js/engine/camera.js',
  './js/engine/i18n.js',
  './js/engine/input.js',
  './js/engine/loop.js',
  './js/engine/save.js',
  './js/animation/animator.js',
  './js/animation/ik.js',
  './js/animation/poses.js',
  './js/animation/renderer.js',
  './js/animation/skeleton.js',
  './js/animation/springs.js',
  './js/combat/fighter.js',
  './js/combat/hitboxes.js',
  './js/combat/magic.js',
  './js/combat/match.js',
  './js/combat/weapons.js',
  './js/ai/bosses.js',
  './js/ai/brain.js',
  './js/ai/profiles.js',
  './js/world/arenas.js',
  './js/world/backgrounds.js',
  './js/world/particles.js',
  './js/data/armor.js',
  './js/data/enemies.js',
  './js/data/story.js',
  './js/data/strings.js',
  './js/ui/dialogue.js',
  './js/ui/forge.js',
  './js/ui/hud.js',
  './js/ui/lab.js',
  './js/ui/map.js',
  './js/ui/menus.js',
  './js/ui/shop.js',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    caches.match(e.request).then((hit) =>
      hit ||
      fetch(e.request)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(e.request, copy)).catch(() => {});
          return res;
        })
        .catch(() => caches.match('./index.html'))
    )
  );
});
