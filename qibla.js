'use strict';
// Кибла: направление по большому кругу до Каабы. Компас телефона показывает магнитный север,
// поэтому к нему прибавляется магнитное склонение места (модель WMM-2025). Интернет не нужен.
const KAABA = [21.422487, 39.826206];
function qiblaAngle(lat, lng) {
  const r = Math.PI / 180, d = (KAABA[1] - lng) * r;
  return (Math.atan2(Math.sin(d), Math.cos(lat * r) * Math.tan(KAABA[0] * r) - Math.sin(lat * r) * Math.cos(d)) / r + 360) % 360;
}
function qiblaKm(lat, lng) {
  const r = Math.PI / 180;
  const h = Math.sin((KAABA[0] - lat) * r / 2) ** 2 + Math.cos(lat * r) * Math.cos(KAABA[0] * r) * Math.sin((KAABA[1] - lng) * r / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}
function declination(lat, lng, year) { // магнитное склонение, градусы на восток, на уровне моря
  const r = Math.PI / 180, A = 6378.137, e2 = 0.00669437999, sl = Math.sin(lat * r), cl = Math.cos(lat * r);
  const N = A / Math.sqrt(1 - e2 * sl * sl), x = N * cl, z = N * (1 - e2) * sl, R = Math.hypot(x, z);
  const c = z / R, s = Math.max(1e-6, x / R), dt = year - 2025; // косинус и синус полярного угла
  const P = [[1]], D = [[0]]; // полиномы Лежандра в нормировке Шмидта и их производные
  let north = 0, east = 0;
  for (let n = 1; n <= 12; n++) {
    P[n] = []; D[n] = [];
    for (let m = 0; m <= n; m++) {
      if (m === n) {
        const k = n === 1 ? 1 : Math.sqrt((2 * n - 1) / (2 * n));
        P[n][n] = k * s * P[n - 1][n - 1]; D[n][n] = k * (s * D[n - 1][n - 1] + c * P[n - 1][n - 1]);
      } else {
        const q = Math.sqrt(n * n - m * m), w = n - 2 >= m ? Math.sqrt((n - 1) ** 2 - m * m) : 0;
        P[n][m] = ((2 * n - 1) * c * P[n - 1][m] - w * (P[n - 2]?.[m] || 0)) / q;
        D[n][m] = ((2 * n - 1) * (c * D[n - 1][m] - s * P[n - 1][m]) - w * (D[n - 2]?.[m] || 0)) / q;
      }
    }
  }
  for (const [n, m, g0, h0, dg, dh] of WMM) {
    const g = g0 + dt * dg, h = h0 + dt * dh, a = (6371.2 / R) ** (n + 2), cm = Math.cos(m * lng * r), sm = Math.sin(m * lng * r);
    north += a * (g * cm + h * sm) * D[n][m];
    east += a * m * (g * sm - h * cm) * P[n][m] / s;
  }
  return Math.atan2(east, north) / r;
}

const qibla = {on: false, heading: null, shown: 0, raf: 0, bad: false, hit: false, at: 0};
const turn = (from, to) => ((to - from + 540) % 360) - 180; // кратчайший поворот
function qiblaPage(el) {
  const [name, lat, lng] = nzPlace(), angle = qiblaAngle(lat, lng);
  const now = new Date();
  qibla.angle = angle; qibla.decl = declination(lat, lng, now.getFullYear() + now.getMonth() / 12);
  const ticks = Array.from({length: 72}, (_, i) => `<path d="M150 ${i % 18 ? 16 : 10}V${i % 6 ? 24 : 32}" transform="rotate(${i * 5} 150 150)"/>`).join('');
  el.innerHTML = `<div class="row"><button data-act="qiblaHere">📍 Моё место</button><button class="gold" data-act="qiblaStart">🧭 Включить компас</button></div>
  <div class="compass" id="compass"><svg viewBox="0 0 300 300" aria-hidden="true"><circle class="rim" cx="150" cy="150" r="144"/>
    <g id="dial"><g class="ticks">${ticks}</g>${[['С', 0], ['В', 90], ['Ю', 180], ['З', 270]].map(([t, a]) => `<text class="${a ? '' : 'north'}" x="150" y="54" transform="rotate(${a} 150 150)">${t}</text>`).join('')}
      <g transform="rotate(${angle} 150 150)"><path class="arrow" d="M150 62L170 160L150 148L130 160Z"/><g transform="translate(150 40)"><rect class="kaaba" x="-15" y="-15" width="30" height="30" rx="3"/><path class="belt" d="M-15 -6h30"/></g></g></g>
    <path class="mark" d="M150 -2l9 16h-18z"/></svg></div>
  <div class="qmsg" id="qmsg" role="status">Кибла: ${Math.round(angle)}° от севера по часовой стрелке</div>
  <p class="hint">Место: ${esc(name)}. До Каабы ${Math.round(qiblaKm(lat, lng)).toLocaleString('ru-RU')} км.</p>
  <p class="hint">Держи телефон ровно, как поднос, подальше от металла, машины и магнитного чехла. Если стрелка врёт, несколько раз нарисуй телефоном в воздухе восьмёрку.</p>`;
  qibla.heading = null; qibla.hit = false; qibla.shown = 0;
  if (qibla.on) qiblaTick();
}
function qiblaRead(e) {
  let m = null;
  if (typeof e.webkitCompassHeading === 'number') { // айфон
    qibla.bad = e.webkitCompassAccuracy < 0 || e.webkitCompassAccuracy > 25;
    if (e.webkitCompassAccuracy >= 0) m = e.webkitCompassHeading;
  } else if (e.absolute && e.alpha !== null) m = 360 - e.alpha; // Android
  if (m === null) return;
  qibla.heading = (m + (screen.orientation?.angle || 0) + qibla.decl + 360) % 360;
}
function qiblaTick(at = performance.now()) {
  const part = 1 - Math.exp(-Math.min(500, Math.max(0, at - qibla.at)) / 90); // плавность одинаковая на быстрых и медленных телефонах
  qibla.at = at;
  cancelAnimationFrame(qibla.raf);
  const dial = $('#dial');
  if (!dial || $('#qibla').hidden) return; // ушли с вкладки: не тратим батарею
  if (qibla.heading !== null) {
    qibla.shown += turn(qibla.shown, -qibla.heading) * part;
    dial.setAttribute('transform', `rotate(${qibla.shown.toFixed(2)} 150 150)`);
    const off = turn(qibla.heading, qibla.angle), hit = Math.abs(off) <= 3;
    if (hit && !qibla.hit) navigator.vibrate?.(60);
    qibla.hit = hit;
    $('#compass').classList.toggle('hit', hit);
    const text = hit ? '🕋 Кибла прямо перед тобой' : `Повернись ${off > 0 ? 'вправо' : 'влево'} на ${Math.round(Math.abs(off))}°`;
    const msg = $('#qmsg'), full = text + (qibla.bad ? '. Компас неточный: нарисуй восьмёрку' : '');
    if (msg.textContent !== full) msg.textContent = full;
  }
  qibla.raf = requestAnimationFrame(qiblaTick);
}
Object.assign(ACT, {
  qiblaHere: async () => { toast('Определяю место…'); await nzLocate(); qiblaPage($('#qibla')); toast('📍 Место обновлено'); },
  qiblaStart: async () => {
    if (!qibla.on) {
      try { // айфон спрашивает разрешение только по нажатию
        if (typeof DeviceOrientationEvent !== 'undefined' && DeviceOrientationEvent.requestPermission && await DeviceOrientationEvent.requestPermission() !== 'granted') return toast('Без разрешения компас не работает', true);
      } catch { return toast('Компас не разрешён', true); }
      addEventListener('deviceorientationabsolute', qiblaRead);
      addEventListener('deviceorientation', qiblaRead);
      qibla.on = true;
    }
    qiblaTick();
    setTimeout(() => { if (qibla.heading === null && !$('#qibla').hidden) toast('На этом устройстве нет компаса. Смотри угол от севера.', true); }, 2500);
  },
});
