'use strict';
// Азан. Приложение открыто: включается сам в своё время. Экран погашен: сайт не может проснуться по часам,
// поэтому кнопка «Поставить» запускает одну длинную запись «тишина → азан»: телефон её доигрывает и с погашенным экраном.
const AZAN_NAMES = {fajr: 'Фаджр (Субх)', dhuhr: 'Зухр', asr: 'Аср', maghrib: 'Магриб', isha: 'Иша'};
const MUEZZINS = [['mecca', 'Мекка, Али Ахмад Мулла', 1], ['medina', 'Медина, мечеть Пророка ﷺ', 1], ['alafasy', 'Мишари Рашид аль-Афаси', 1], ['basit', 'Абдуль-Басит Абдус-Самад', 1], ['qatami', 'Насир аль-Катами', 0]];
const HUSH = {sec: 2299 * 576 / 22050, buf: null, url: ''}, AZAN_REACH = 12 * 36e5; // ставим не дальше чем на 12 часов
let AZ = {on: {}, voice: 'mecca'};
try { Object.assign(AZ, JSON.parse(localStorage.getItem('azan'))); } catch {}
const azanSave = () => localStorage.setItem('azan', JSON.stringify(AZ));
const azan = {a: new Audio(), own: null, armed: null, now: '', last: Date.now(), ready: false};
const azanFile = k => { // для Фаджра своя запись, со словами «намаз лучше сна»
  if (AZ.voice === 'own') return 'azan/own.mp3';
  const m = MUEZZINS.find(x => x[0] === AZ.voice) || MUEZZINS[0];
  return `azan/${k !== 'fajr' ? m[0] : m[2] ? m[0] + '-fajr' : 'mecca-fajr'}.mp3`;
};
const clock = ms => new Date(ms).toLocaleTimeString('ru-RU', {hour: '2-digit', minute: '2-digit'});
function azanNext() { // ближайшие включённые намазы, по порядку
  const now = Date.now(), list = [];
  for (const day of [0, 1]) { const t = nzMoments(day); for (const k in AZAN_NAMES) if (AZ.on[k] && t[k] > now) list.push({k, at: t[k]}); }
  return list.sort((a, b) => a.at - b.at);
}
async function azanBytes(file) {
  const box = await caches.open('islam-audio').catch(() => null);
  let r = await box?.match(file);
  if (!r) { r = await fetch(file); if (!r.ok) throw new Error('нет записи'); await box?.put(file, r.clone()).catch(() => {}); }
  return r.arrayBuffer();
}
const azanKeep = () => { if (Object.values(AZ.on).some(Boolean)) Promise.all([...new Set(['fajr', 'dhuhr'].map(azanFile))].map(azanBytes)).catch(() => {}); };
async function azanInit() {
  HUSH.buf = await (await fetch('azan/silence.dat')).arrayBuffer();
  HUSH.url = URL.createObjectURL(new Blob([HUSH.buf], {type: 'audio/mpeg'}));
  const own = await (await caches.open('islam-audio')).match('azan/own.mp3');
  if (own) azan.own = URL.createObjectURL(await own.blob());
}
// айфон разрешает звук только элементу, который хоть раз запустили нажатием
function azanUnlock(a = azan.a) {
  if (!HUSH.url || !a.paused) return;
  a.src = HUSH.url;
  a.play().then(() => { if (a.src === HUSH.url && !azan.armed) a.pause(); }).catch(() => {});
}
document.addEventListener('click', () => { if (!azan.ready && !azan.armed && !azan.now && Object.values(AZ.on).some(Boolean)) { azan.ready = true; azanUnlock(); } }, true);

function azanBar() {
  const bar = $('#azanbar');
  bar.hidden = !azan.now;
  if (azan.now) bar.innerHTML = `<b>🕌 ${esc(azan.now)}</b><button data-act="azanStop">Остановить</button>`;
}
function azanStop() {
  clearTimeout(azan.wake);
  azan.armed = null; azan.test = false; azan.now = ''; azan.job = (azan.job || 0) + 1;
  azan.a.pause(); azan.a.onended = null;
  azanBar(); azanPaint();
}
function azanTitle(t) { if (navigator.mediaSession) navigator.mediaSession.metadata = new MediaMetadata({title: t, artist: 'Ислам'}); }
async function azanPlay(k, label = 'Азан: ' + AZAN_NAMES[k]) { // сразу, вслух
  if (player.key) player.stop();
  metroQuiet(); if (vPlaying()) vCmd('pauseVideo');
  const a = azan.a, file = azanFile(k);
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch {}
  a.onended = azanStop;
  a.src = AZ.voice === 'own' && azan.own ? azan.own : file;
  azan.now = label; azanBar(); azanTitle(label);
  try { await a.play(); } catch (e) { if (e.name !== 'AbortError') { azanStop(); toast(e.name === 'NotAllowedError' ? `🕌 Время намаза: ${AZAN_NAMES[k]}. Нажми на экран, чтобы звук заработал.` : 'Запись азана не открылась. Нужен интернет в первый раз.', true); } }
}
// list: [{k, at}], всё, что попадает в 12 часов, собирается в одну запись
async function azanArm(list) {
  const near = list.filter(x => x.at - Date.now() < AZAN_REACH);
  if (!list.length) return toast('Сначала включи хотя бы один намаз', true);
  if (!near.length) return toast(`До ближайшего азана больше 12 часов. Поставь позже, ${clock(list[0].at)} ещё далеко.`, true);
  const a = azan.a;
  azanStop();
  const job = azan.job;
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch {}
  azan.armed = near; azan.ready = true;
  a.src = HUSH.url; a.play().catch(() => {}); // прямо в нажатии, дальше можно менять запись
  azanPaint();
  try {
    const own = AZ.voice === 'own', parts = [];
    const sounds = own ? {} : Object.fromEntries(await Promise.all([...new Set(near.map(x => azanFile(x.k)))].map(async f => [f, await azanBytes(f)])));
    if (job !== azan.job) return;
    let pos = Date.now();
    for (const x of own ? near.slice(0, 1) : near) {
      const gap = Math.max(0, x.at - pos) / 1000, whole = Math.floor(gap / HUSH.sec);
      for (let i = 0; i < whole; i++) parts.push(HUSH.buf);
      parts.push(HUSH.buf.slice(0, Math.round(HUSH.buf.byteLength * (gap - whole * HUSH.sec) / HUSH.sec)));
      x.from = Math.max(pos, x.at);
      if (own) break;
      const s = sounds[azanFile(x.k)];
      parts.push(s);
      pos = x.from + s.byteLength / 8; // 64 кбит/с: 8 байт на миллисекунду
      x.to = pos;
    }
    if (azan.blob) URL.revokeObjectURL(azan.blob);
    azan.blob = URL.createObjectURL(new Blob(parts, {type: 'audio/mpeg'}));
    a.onended = () => {
      if (own) { a.onended = () => azanAgain(job); a.src = azan.own; a.play().catch(() => {}); near[0].from = Date.now(); near[0].to = Infinity; } else azanAgain(job);
    };
    a.src = azan.blob;
    azan.began = Date.now();
    await a.play();
    azanTitle(`Азан ${clock(near[0].at)}: ${AZAN_NAMES[near[0].k]}`);
    azanPaint();
  } catch (e) { if (job === azan.job) { azanStop(); toast('Не получилось поставить азан. Нужен интернет, чтобы один раз скачать запись.', true); } }
}
function azanAgain(job) { // доиграло: ставим следующие, если они близко
  if (job !== azan.job) return;
  const list = azan.test ? [] : azanNext();
  azan.test = false; azanStop();
  if (list.length && list[0].at - Date.now() < AZAN_REACH) azanArm(list);
}
setInterval(() => {
  const now = Date.now();
  if (azan.armed) {
    const cur = azan.armed.find(x => x.from <= now && now < x.to);
    const label = cur ? 'Азан: ' + AZAN_NAMES[cur.k] : '';
    if (label !== azan.now) { azan.now = label; azanBar(); }
    if (azan.a.paused && azan.began && now - azan.began > 3000 && !azan.a.ended) { azanStop(); toast('Азан сбился: звук прервало другое приложение или звонок. Поставь ещё раз.', true); }
  } else if (now - azan.last < 90000) { // приложение открыто
    const t = nzMoments(0);
    for (const k in AZAN_NAMES) if (AZ.on[k] && t[k] > azan.last && t[k] <= now) azanPlay(k);
  }
  azan.last = now;
}, 1000);

function azanHtml() {
  const next = azanNext()[0], own = AZ.voice === 'own';
  const state = azan.armed ? `<div class="azstate">✅ Азан поставлен: ${azan.armed.map(x => `${AZAN_NAMES[x.k]} в ${clock(x.at)}`).join(', ')}. Экран можно гасить, приложение не закрывай.</div><div class="row"><button data-act="azanStop">✕ Отменить</button></div>`
    : `<div class="row"><button class="gold" data-act="azanArm">🌙 Поставить и погасить экран</button></div>`;
  return `<h2>🔔 Азан</h2><p class="hint">Выбери, на какие намазы включать.</p>
  <div class="chips az">${Object.entries(AZAN_NAMES).map(([k, t]) => `<button class="${AZ.on[k] ? 'on' : ''}" aria-pressed="${!!AZ.on[k]}" data-act="azanOn" data-id="${k}">${AZ.on[k] ? '🔔' : '🔕'} ${t}</button>`).join('')}</div>
  <label class="azvoice">Муэдзин<select id="azvoice">${MUEZZINS.map(([id, t]) => `<option value="${id}"${AZ.voice === id ? ' selected' : ''}>${t}</option>`).join('')}${azan.own || own ? `<option value="own"${own ? ' selected' : ''}>Мой азан</option>` : ''}</select></label>
  <div class="row"><button data-act="azanTry">▶ Послушать</button><label class="btn">➕ Свой азан<input id="azfile" type="file" accept="audio/*" hidden></label></div>
  ${next || azan.armed ? `<p class="hint">${next ? `Ближайший азан: ${AZAN_NAMES[next.k]} в ${clock(next.at)}. Пока приложение открыто, он включится сам.` : ''}</p>${state}
  <p class="hint">«Поставить» работает до 12 часов вперёд. Прибавь громкость, а на ночь подключи зарядку. Другая музыка, видео или звонок могут сбить азан, поэтому на Фаджр пока ставь и обычный будильник.</p>
  <div class="row"><button data-act="azanTest">⏱ Проверка: азан через 1 минуту</button></div>` : ''}`;
}
function azanPaint() { const b = $('#azan'); if (b) b.innerHTML = azanHtml(); }
document.addEventListener('change', async e => {
  if (e.target.id === 'azvoice') { AZ.voice = e.target.value; azanSave(); azanStop(); azanKeep(); }
  if (e.target.id === 'azfile' && e.target.files[0]) {
    const f = e.target.files[0];
    if (f.size > 30e6) return toast('Файл больше 30 МБ, возьми покороче', true);
    const url = URL.createObjectURL(f), probe = new Audio();
    const ok = await new Promise(r => { probe.onloadedmetadata = () => r(true); probe.onerror = () => r(false); probe.src = url; });
    if (!ok) return toast('Этот файл не похож на звук', true);
    try { await (await caches.open('islam-audio')).put('azan/own.mp3', new Response(f, {headers: {'Content-Type': f.type || 'audio/mpeg'}})); } catch { return toast('На телефоне не хватило места', true); }
    azan.own = url; AZ.voice = 'own'; azanSave(); azanStop(); toast('✅ Твой азан добавлен');
  }
});
Object.assign(ACT, {
  azanOn: k => { AZ.on[k] = !AZ.on[k]; azanSave(); if (azan.armed) { azanStop(); toast('Список изменился: поставь азан заново'); } else azanPaint(); azanKeep(); },
  azanTry: () => azan.now ? azanStop() : azanPlay('dhuhr', 'Проба азана'),
  azanStop: () => azanStop(),
  azanArm: () => azanArm(azanNext()),
  azanTest: () => { const p = azanArm([{k: 'dhuhr', at: Date.now() + 60000}]); azan.test = true; toast('Погаси экран. Через минуту должен зазвучать азан.'); return p; },
  // «Зарядка» с погашенным экраном: наш озвученный урок (видео YouTube при блокировке останавливает сам YouTube)
  listenDark: async () => {
    azanUnlock(player.a);
    await showTab('deen');
    const all = ['reason', 'surprise', 'prophet', 'sahaba'].flatMap(k => deen[k].map(x => ({k, x})));
    const left = all.filter(v => !dst().done[v.x.id]), from = left.length ? left : all;
    const v = from[Math.floor(Math.random() * from.length)];
    deenView = v.k; deenId = v.x.id;
    await deenDraw();
    return ACT.dsay('s');
  },
});
azanInit().then(azanKeep).catch(() => {});
