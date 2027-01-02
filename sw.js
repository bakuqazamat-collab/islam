// Всё нужное кладётся в телефон сразу: приложение открывается мгновенно и без интернета.
// VERSION и CORE подставляет build.py: поменялся любой файл, телефон тихо скачает новую версию целиком.
const VERSION = 'islam-4438afe927', CORE = ["./", "app.css", "app.js", "azan.js", "azan/silence.dat", "cities.txt", "data/ask.json", "data/audio.json", "data/lang.json", "data/lessons.json", "data/quran/100.json", "data/quran/102.json", "data/quran/104.json", "data/quran/16.json", "data/quran/18.json", "data/quran/19.json", "data/quran/2.json", "data/quran/23.json", "data/quran/25.json", "data/quran/3.json", "data/quran/31.json", "data/quran/36.json", "data/quran/39.json", "data/quran/41.json", "data/quran/49.json", "data/quran/50.json", "data/quran/56.json", "data/quran/57.json", "data/quran/67.json", "data/quran/76.json", "data/quran/87.json", "data/quran/89.json", "data/quran/91.json", "data/quran/92.json", "data/quran/95.json", "data/quran/99.json", "data/stories.json", "deen.css", "deen.js", "i18n.js", "icon-180.png", "icon-192.png", "iman.js", "iman.json", "manifest.json", "me.js", "metro.js", "namaz.js", "qibla.js", "speak.js", "start.js", "theme.css", "widget-code.txt", "widget-run.js", "widgets.js", "wmm.js", "zikr.js"], AUDIO = 'islam-audio', TALES = 'islam-stories';
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(VERSION).then(c => c.addAll(CORE.map(u => new Request(u, {cache: 'reload'}))))); });
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('islam-') && k !== VERSION && k !== AUDIO && k !== TALES) await caches.delete(k);
  await clients.claim();
})()));
async function audio(req) { // айфон просит звук кусками (Range), из кэша отдаём так же
  const hit = await (await caches.open(AUDIO)).match(req.url);
  if (!hit) return fetch(req);
  const m = /bytes=(\d+)-(\d*)/.exec(req.headers.get('range') || '');
  if (!m) return hit;
  const all = await hit.blob(), from = +m[1], to = m[2] ? Math.min(+m[2], all.size - 1) : all.size - 1;
  return new Response(all.slice(from, to + 1, all.type), {status: 206, headers: {'Content-Type': all.type || 'audio/mpeg', 'Accept-Ranges': 'bytes', 'Content-Length': to - from + 1, 'Content-Range': `bytes ${from}-${to}/${all.size}`}});
}
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (u.pathname.endsWith('.mp3')) return e.respondWith(audio(e.request));
  e.respondWith(caches.open(VERSION).then(c => c.match(e.request, {ignoreSearch: true})).then(r => r || fetch(e.request)));
});
