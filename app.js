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
  return `<h2>Цвет</h2>${pick('theme', THEMES)}<h2>Узор</h2>${pick('pattern', [['stars', 'Звёзды'], ['net', 'Соты'], ['none', 'Без узора']])}<h2>Форма</h2>${pick('shape', [['round', 'Мягкая'], ['strict', 'Строгая']])}
  <h2>Озвучка без интернета</h2><p class="hint">Тексты уже в телефоне. Готовые записи занимают около ${AUDIO_MB} МБ, лучше качать по Wi-Fi. Уроки без записи читает голос телефона.</p>
  <div class="row"><button class="gold" id="keep" data-act="keepAll">⬇️ Скачать готовые записи</button></div>
  <h2>Мой прогресс</h2><p class="hint">Уроки, имена и дни подряд хранятся только на этом телефоне. Код нужен, чтобы перенести их на другой телефон или сохранить копию.</p>
  <div class="row"><button class="gold" data-act="copyProgress">📋 Скопировать мой код</button></div>
  <textarea id="code" placeholder="Вставь сюда код прогресса" aria-label="Код прогресса" autocapitalize="off" spellcheck="false"></textarea>
  <div class="row"><button data-act="pasteProgress">⬇️ Загрузить из кода</button></div>
  <h2>Значок на экран айфона</h2><p class="hint">Открой сайт в Safari → «Поделиться» → «На экран „Домой“». Сначала добавь значок, потом загружай код уже внутри приложения.</p>`;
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
  copyProgress: () => {
    const code = pack(readState());
    const show = () => { $('#code').value = code; $('#code').select(); };
    if (!navigator.clipboard) return show();
    navigator.clipboard.writeText(code).then(() => toast('📋 Код скопирован'), show);
  },
  pasteProgress: () => {
    let s;
    try { s = unpack($('#code').value); } catch { s = null; }
    if (!s || typeof s.done !== 'object' || typeof s.names !== 'object' || !Array.isArray(s.days)) return toast('Это не похоже на код прогресса', true);
    const old = readState(); // объединяем, чтобы ничего не потерять
    const names = {...s.names};
    for (const [n, v] of Object.entries(old.names || {})) if (!names[n] || v.box > names[n].box) names[n] = v;
    localStorage.setItem('deenState', JSON.stringify({voice: 'g1', done: {...s.done, ...old.done}, names, days: [...new Set([...s.days, ...(old.days || [])])].sort()}));
    $('#code').value = '';
    toast(`✅ Загружено: уроков ${Object.keys(s.done).length}, имён ${Object.keys(s.names).length}`);
  },
});

// ---------- вкладки ----------
const TITLES = {namaz: 'Время намаза', qibla: 'Найти киблу', iman: 'Зарядка имана', more: 'Настройки'};
async function showTab(name) {

  document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === name));
  for (const k in TITLES) $('#' + k).hidden = name !== k;
  if (name !== 'iman') $('#iman').innerHTML = ''; // видео не играет за спиной
  if (TITLES[name]) $('#title').textContent = TITLES[name];
  if (name === 'deen' || name === 'names') {
    await deenOpen();
    if (name === 'names') ACT.dgo('names');
    return;
  }
  if (!dBox.hidden) deenClose();
  if (name === 'namaz') namazPage($('#namaz'));
  else if (name === 'qibla') qiblaPage($('#qibla'));
  else if (name === 'iman') await imanPage($('#iman'));
  else $('#more').innerHTML = moreHtml();
  scrollTo(0, 0);
}
document.addEventListener('click', e => {
  const tab = e.target.closest('#tabs [data-tab]');
  if (tab) return showTab(tab.dataset.tab).catch(() => toast('Не открылось. Проверь интернет.', true));
  const b = e.target.closest('[data-act]');
  if (b && ACT[b.dataset.act]) Promise.resolve(ACT[b.dataset.act](b.dataset.id)).catch(() => {});
});
function start() {
  showTab('namaz');
  json('data/lessons.json').catch(() => {}); // уроки заранее, чтобы вкладка открывалась сразу
  if (!('serviceWorker' in navigator)) return;
  // вышла новая версия: страница сама обновится один раз (но не посреди звука или видео)
  if (navigator.serviceWorker.controller) navigator.serviceWorker.addEventListener('controllerchange', () => { if (!player.key && !$('#iman iframe')) location.reload(); }, {once: true});
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
