'use strict';
// Оболочка: вкладки, хранение прогресса на телефоне и ответы вместо сервера Пульта. Наружу ничего не отправляется.
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const ACT = {}, antAudio = new Audio();
let toastTimer = 0;
function toast(text, bad) {
  const t = $('#toast');
  t.textContent = text; t.className = bad ? 'bad' : ''; t.hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, bad ? 7000 : 3500);
}

const files = {};
const json = path => files[path] ||= fetch(path).then(r => { if (!r.ok) throw new Error('Нет файла'); return r.json(); }).catch(e => { delete files[path]; throw e; });
async function key16(rows) { // тот же ключ, что в build.py
  const b = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(rows.join('|')));
  return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('').slice(0, 16);
}
async function keepAudio(keys, step) {
  const box = await caches.open('islam-audio'), have = new Set((await box.keys()).map(r => r.url));
  const need = keys.filter(k => !have.has(new URL(`audio/${k}.mp3`, location.href).href));
  let done = keys.length - need.length;
  step?.(done);
  await Promise.all(Array.from({length: 4}, async () => { while (need.length) { await box.add(`audio/${need.pop()}.mp3`); step?.(++done); } }));
}
async function sound(rows) {
  const k = await key16(rows);
  if (!(await json('data/audio.json')).includes(k)) return null;
  keepAudio([k]).catch(() => {}); // послушал один раз, дальше играет и без интернета
  return {url: `audio/${k}.mp3`};
}
const readState = () => { try { return JSON.parse(localStorage.getItem('deenState')) || {}; } catch { return {}; } };
const API = {
  deen_load: async () => ({...await json('data/lessons.json'), state: readState()}),
  deen_save: p => { localStorage.setItem('deenState', JSON.stringify(p.state)); return {ok: true}; },
  deen_surah: p => json(`data/quran/${+p.surah}.json`),
  deen_prepare: () => ({ok: true}),
  ant_voice: async p => { const s = await sound(p.parts); if (!s) { toast('Этот урок ещё не озвучен', true); throw new Error('нет записи'); } return s; },
  deen_join: async p => { const s = await sound(p.urls); if (!s) throw new Error('нет склейки'); return s; },
};
async function call(name, params = {}) {
  try { return await API[name](params); } catch (e) {
    if (e instanceof TypeError) toast('Нет интернета', true);
    throw e;
  }
}

// ---------- внешний вид ----------
const AUDIO_MB = 140;
const THEMES = [['emerald', 'Изумруд', '#12573d'], ['medina', 'Ночь', '#1d4a86'], ['kaaba', 'Чёрное золото', '#131210'], ['garnet', 'Гранат', '#7a2338'], ['violet', 'Фиолет', '#4b3382'], ['light', 'Светлая', '#fffdf6']];
let look = {theme: 'emerald', pattern: 'stars', shape: 'round'};
try { Object.assign(look, JSON.parse(localStorage.getItem('look'))); } catch {}
const themeColor = () => (THEMES.find(t => t[0] === look.theme) || THEMES[0])[2];
function lookPaint() {
  Object.assign(document.documentElement.dataset, look);
  $('meta[name=theme-color]').content = themeColor();
}
lookPaint();

// ---------- перенос прогресса ----------
const pack = o => btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(o))));
const unpack = s => JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\s/g, '')), c => c.charCodeAt(0))));
function moreHtml() {
  const pick = (what, list) => `<div class="chips">${list.map(([id, t, c]) => `<button class="${look[what] === id ? 'on' : ''}" data-act="look" data-id="${what}:${id}">${c ? `<span class="swatch" style="background:${c}"></span>` : ''}${t}</button>`).join('')}</div>`;
  return `<div class="hub"><button data-tab="qibla"><i>🧭</i>Кибла</button><button data-tab="names"><i>✨</i>99 имён</button><button data-tab="me"><i>🌱</i>Мой путь</button><button data-tab="widgets"><i>🧩</i>Виджеты</button></div>
  <h2>🌐 Язык</h2><div class="chips two" data-raw>${LANGS.map(([id, t]) => `<button class="${LANG === id ? 'on' : ''}" data-act="lang" data-id="${id}">${t}</button>`).join('')}</div>${LANG === 'ru' ? '' : '<p class="hint">Большие уроки и видео пока на русском, перевод готовится.</p>'}
  <h2>Цвет</h2>${pick('theme', THEMES)}<h2>Узор</h2>${pick('pattern', [['stars', 'Звёзды'], ['net', 'Соты'], ['none', 'Без узора']])}<h2>Форма</h2>${pick('shape', [['round', 'Мягкая'], ['strict', 'Строгая']])}
  <h2>Озвучка без интернета</h2><p class="hint">Тексты уже в телефоне. Готовые записи занимают около ${AUDIO_MB} МБ, лучше качать по Wi-Fi. Уроки без записи читает голос телефона.</p>
  <div class="row"><button class="gold" id="keep" data-act="keepAll">⬇️ Скачать готовые записи</button></div>
  <h2>Значок на экран айфона</h2><p class="hint">Открой сайт в Safari → «Поделиться» → «На экран „Домой“». Сначала добавь значок, потом загружай код уже внутри приложения («Мой путь»).</p>`;
}
Object.assign(ACT, {
  look: id => { const [k, v] = id.split(':'); look[k] = v; localStorage.setItem('look', JSON.stringify(look)); lookPaint(); $('#more').innerHTML = moreHtml(); },
  keepAll: async () => {
    const b = $('#keep');
    b.disabled = true;
    try {
      const keys = await json('data/audio.json');
      navigator.storage?.persist?.();
      await keepAudio(keys, n => { b.textContent = `Скачиваю: ${Math.floor(n / keys.length * 100)}%`; });
      b.textContent = '✅ Записи на телефоне';
    } catch { b.disabled = false; b.textContent = '⬇️ Продолжить скачивание'; toast('Прервалось. Нажми ещё раз, скачанное не пропадёт.', true); }
  },
});

// ---------- вкладки ----------
const TITLES = {namaz: 'Время намаза', zikr: 'Зикр', qibla: 'Найти киблу', iman: 'Зарядка имана', metro: 'В метро', me: 'Мой путь', widgets: 'Виджеты', more: 'Ещё'};
let tabNow = '';
async function showTab(name) {
  if (tabNow === 'iman' && name !== 'iman') imanLeave();
  if (tabNow === 'metro' && name !== 'metro') metroQuiet();
  tabNow = name;
  const lit = {qibla: 'more', names: 'more', me: 'more', widgets: 'more'}[name] || name;
  document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === lit));
  for (const k in TITLES) $('#' + k).hidden = name !== k;
  $('#flags').hidden = name !== 'namaz';
  if (TITLES[name]) $('#title').textContent = TITLES[name];
  if (name === 'deen' || name === 'names') {
    await deenOpen();
    if (name === 'names') ACT.dgo('names');
    return;
  }
  if (!dBox.hidden) deenClose();
  if (name === 'namaz') namazPage($('#namaz'));
  else if (name === 'qibla') qiblaPage($('#qibla'));
  else if (name === 'zikr') zikrPage($('#zikr'));
  else if (name === 'metro') await metroPage($('#metro'));
  else if (name === 'widgets') await widgetsPage($('#widgets'));
  else if (name === 'me') mePage($('#me'));
  else if (name === 'iman') await imanPage($('#iman'));
  else $('#more').innerHTML = moreHtml();
  scrollTo(0, 0);
}
document.addEventListener('click', e => {
  const tab = e.target.closest('button[data-tab]');
  if (tab) return showTab(tab.dataset.tab).catch(() => toast('Не открылось. Проверь интернет.', true));
  const b = e.target.closest('[data-act]');
  if (b && ACT[b.dataset.act]) Promise.resolve(ACT[b.dataset.act](b.dataset.id)).catch(() => {});
});
async function start() {
  langFirst();
  await langStart().catch(() => {});
  showTab('namaz');
  setTimeout(tenMore, 3000); // не мешаем открытию
  json('data/lessons.json').catch(() => {}); // уроки заранее, чтобы вкладка открывалась сразу
  if (!('serviceWorker' in navigator)) return;
  // вышла новая версия: страница сама обновится один раз (но не посреди звука или видео)
  if (navigator.serviceWorker.controller) navigator.serviceWorker.addEventListener('controllerchange', () => { if (!player.key && !vPlaying() && !reading && !azan.armed && !azan.now) location.reload(); }, {once: true});
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
