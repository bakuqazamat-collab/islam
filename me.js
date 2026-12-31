'use strict';
// «Мой путь»: свой прогресс у каждого телефона, без регистрации. Хранится только здесь.
const who = store('me', {name: '', face: '🌙'});
const FACES = ['🌙', '⭐', '🕌', '🌴', '🦁', '🦅', '🌹', '🐪'];
const LEVELS = [[0, '🌱', 'Росток'], [20, '🌿', 'Саженец'], [80, '🌳', 'Дерево'], [250, '🌴', 'Роща'], [700, '🏞️', 'Сад']];
function meCount() {
  const s = readState(), days = new Set(s.days || []), iman = store('imanHist', {list: []});
  let streak = 0;
  for (let i = days.has(dayStr()) ? 0 : -1; days.has(dayStr(i)); i--) streak++;
  return {names: Object.keys(s.names || {}).length, sure: Object.values(s.names || {}).filter(x => x.box > 0).length, lessons: Object.keys(s.done || {}).length, tales: Object.keys(read_.done).length, zikr: zTotal(), videos: iman.list.length, streak, days: days.size};
}
const BADGES = [['✨', 'Первое имя', c => c.names >= 1], ['🖐️', '5 имён Аллаха', c => c.names >= 5], ['💫', '33 имени', c => c.names >= 33], ['👑', 'Все 99 имён', c => c.names >= 99], ['📿', '100 зикров', c => c.zikr >= 100], ['🌴', '1000 зикров', c => c.zikr >= 1000], ['🚇', 'Первая история', c => c.tales >= 1], ['📚', '10 уроков', c => c.lessons >= 10], ['🔥', '3 дня подряд', c => c.streak >= 3], ['🏔️', '30 дней подряд', c => c.streak >= 30]];
function mePage(el) {
  const c = meCount(), points = c.names * 5 + (c.lessons + c.tales) * 3 + Math.floor(c.zikr / 10) + c.days;
  const at = LEVELS.findLastIndex ? LEVELS.findLastIndex(l => points >= l[0]) : LEVELS.filter(l => points >= l[0]).length - 1, level = LEVELS[at], next = LEVELS[at + 1];
  const cell = (n, t) => `<div><b>${n}</b><span>${t}</span></div>`;
  el.innerHTML = `<div class="mecard"><div class="face">${who.face}</div><input id="mename" maxlength="24" placeholder="Как тебя зовут?" aria-label="Имя" value="${esc(who.name)}"><p>${level[1]} <b>${level[2]}</b></p>
    <div class="dprog"><b style="width:${next ? (points - level[0]) / (next[0] - level[0]) * 100 : 100}%"></b></div>${next ? `<small>До уровня «${next[2]}» осталось ${next[0] - points}</small>` : ''}</div>
  <div class="faces">${FACES.map(f => `<button class="${who.face === f ? 'on' : ''}" data-act="meFace" data-id="${f}" aria-label="Значок ${f}">${f}</button>`).join('')}</div>
  <div class="stats">${cell(c.names + ' / 99', 'имён Аллаха')}${cell(c.streak, 'дней подряд')}${cell(c.zikr, 'зикров')}${cell(c.tales, 'историй')}${cell(c.lessons, 'уроков')}${cell(c.videos, 'видео')}</div>
  <h2>Награды</h2><div class="badges">${BADGES.map(([i, t, ok]) => `<div class="${ok(c) ? 'ok' : ''}"><i>${i}</i><span>${t}</span></div>`).join('')}</div>
  <h2>Перенести на другой телефон</h2><p class="hint">Регистрация не нужна: всё сохраняется само и только на этом телефоне. Код нужен, чтобы перенести прогресс или сохранить копию.</p>
  <div class="row"><button class="gold" data-act="copyProgress">📋 Скопировать мой код</button></div>
  <textarea id="code" placeholder="Вставь сюда код прогресса" aria-label="Код прогресса" autocapitalize="off" spellcheck="false"></textarea>
  <div class="row"><button data-act="pasteProgress">⬇️ Загрузить из кода</button></div>`;
}
const APP_KEYS = ['zikr', 'metro', 'imanHist', 'me'];
Object.assign(ACT, {
  meFace: f => { who.face = f; localStorage.setItem('me', JSON.stringify(who)); mePage($('#me')); },
  copyProgress: () => {
    const code = pack({done: {}, names: {}, days: [], ...readState(), app: Object.fromEntries(APP_KEYS.map(k => [k, JSON.parse(localStorage.getItem(k))]))});
    const show = () => { $('#code').value = code; $('#code').select(); };
    if (!navigator.clipboard) return show();
    navigator.clipboard.writeText(code).then(() => toast('📋 Код скопирован'), show);
  },
  pasteProgress: () => {
    let s;
    try { s = unpack($('#code').value); } catch { s = null; }
    if (!s || typeof s.done !== 'object' || typeof s.names !== 'object' || !Array.isArray(s.days)) return toast('Это не похоже на код прогресса', true);
    const old = readState(), names = {...s.names}; // объединяем, чтобы ничего не потерять
    for (const [n, v] of Object.entries(old.names || {})) if (!names[n] || v.box > names[n].box) names[n] = v;
    localStorage.setItem('deenState', JSON.stringify({voice: 'g1', done: {...s.done, ...old.done}, names, days: [...new Set([...s.days, ...(old.days || [])])].sort()}));
    const a = s.app || {};
    for (const [k, n] of Object.entries(a.zikr?.all || {})) if (Number.isFinite(n)) zk.all[k] = Math.max(zk.all[k] || 0, n);
    zSave();
    Object.assign(read_.done, a.metro?.done); metroSave();
    if (!who.name && typeof a.me?.name === 'string') { who.name = a.me.name.slice(0, 24); localStorage.setItem('me', JSON.stringify(who)); }
    if (Array.isArray(a.imanHist?.list)) { ih.list = [...ih.list, ...a.imanHist.list.filter(v => !ih.list.some(o => o.id === v.id))]; ihSave(); }
    toast('✅ Прогресс загружен'); mePage($('#me'));
  },
});
document.addEventListener('change', e => { if (e.target.id === 'mename') { who.name = e.target.value.trim(); localStorage.setItem('me', JSON.stringify(who)); toast('✅ Сохранено'); } });
