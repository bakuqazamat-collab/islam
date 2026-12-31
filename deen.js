'use strict';
// «Религия»: отдельное большое окно поверх Пульта. 4 блока: имена, Коран, Пророк ﷺ, сподвижники.
const DEEN_BLOCKS = {
  reason: ['تَفَكُّر', 'Рассуждение', 'Поговорить по душам: дунья, ахират, твоя жизнь'],
  surprise: ['عَجَبًا', 'Неожиданное', 'Не знаю, чего хочу. Удиви меня'],
  names: ['أَسْمَاءُ ٱللَّٰهِ', 'Имена Аллаха', 'Учу, прохожу тест, повторяю'],
  quran: ['ٱلْقُرْآن', 'Коран', 'Понемногу, но так, чтобы осталось в сердце'],
  prophet: ['مُحَمَّد ﷺ', 'Любовь к Пророку ﷺ', 'Каким он был с людьми и с нами'],
  sahaba: ['ٱلصَّحَابَة', 'Сподвижники', 'Истории, которые поднимают иман'],
};
const DEEN_VOICES = [['g1', 'Друг 1'], ['g2', 'Друг 2'], ['g3', 'Друг 3'], ['g4', 'Друг 4']];
const dVoice = () => DEEN_VOICES.some(v => v[0] === dst().voice) ? dst().voice : 'g1'; // старый выбор заменяется живым
const GAPS = [1, 3, 7, 16, 35, 90]; // через сколько дней снова спросить имя
let deen = null, deenView = 'home', deenId = null, quiz = null, batch = null, quizList = [], deenSeq = 0;

const dBox = document.createElement('div');
dBox.id = 'deen'; dBox.hidden = true;
document.body.append(dBox);

const dayStr = (plus = 0) => new Date(Date.now() + plus * 864e5).toLocaleDateString('sv-SE');
const dst = () => deen.state;
const dSave = () => call('deen_save', {state: dst()});
const dTouch = () => { if (!dst().days.includes(dayStr())) dst().days.push(dayStr()); };
function streak() {
  let n = 0;
  const from = dst().days.includes(dayStr()) ? 0 : -1;
  while (dst().days.includes(dayStr(from - n))) n++;
  return n;
}
const nextItem = key => deen[key].find(x => !dst().done[x.id]);
const shuffle = a => a.map(x => [Math.random(), x]).sort((p, q) => p[0] - q[0]).map(x => x[1]);
const learned = () => deen.names.filter(x => dst().names[x.n]?.box > 0);
const due = () => deen.names.filter(x => dst().names[x.n] && dst().names[x.n].due <= dayStr());
const fresh = () => deen.names.filter(x => !dst().names[x.n]).reverse(); // учим с конца
const mine = () => deen.names.filter(x => dst().names[x.n]);

async function deenOpen() {
  deen = await call('deen_load');
  deen.state = Object.assign({done: {}, names: {}, days: [], voice: 'brian'}, deen.state);
  deenView = 'home'; dBox.hidden = false;
  deenDraw(); deenWarm();
}
// новые тексты дописываются сами (pult/refill.py): подхватываем их, не закрывая окно
async function deenFresh() {
  try { const d = await call('deen_load'); for (const k of ['quran', 'prophet', 'sahaba', 'reason', 'surprise']) deen[k] = d[k]; } catch (e) {}
}
function deenClose() { player.stop(); dBox.hidden = true; nightPaint(); }
// ночной режим: выбор запоминается на этом устройстве
const isNight = () => localStorage.getItem('deenNight') === '1';
const themeMeta = document.querySelector('meta[name=theme-color]'), dayColor = themeMeta?.content;
function nightPaint() {
  const on = isNight();
  dBox.classList.toggle('night', on);
  document.documentElement.classList.toggle('deen-night', on && !dBox.hidden);
  if (themeMeta) themeMeta.content = on && !dBox.hidden ? '#050807' : themeColor();
}
// прогресс общий для ноутбука и телефона: вернулись к окну, берём свежий, чтобы старый его не затёр
async function deenSync() {
  if (!deen || dBox.hidden || document.hidden) return;
  const next = Object.assign({done: {}, names: {}, days: [], voice: 'brian'}, (await call('deen_load')).state);
  if (JSON.stringify(next) === JSON.stringify(deen.state)) return;
  deen.state = next;
  if (deenView === 'home' || deenView === 'names') deenDraw(false);
}
addEventListener('focus', () => deenSync().catch(() => {}));
document.addEventListener('visibilitychange', () => deenSync().catch(() => {}));

// ---------- скорость голоса: плавный ползунок, одна на все вкладки ----------
const SPEED_MIN = 0.7, SPEED_MAX = 2;
const speedFit = v => Math.round(Math.min(SPEED_MAX, Math.max(SPEED_MIN, +v || 1)) * 100) / 100;
let voiceSpeed = speedFit(localStorage.getItem('voiceSpeed'));
const speedRow = () => `<div class="speed"><span>Скорость</span><button data-speed="-0.01" title="Чуть медленнее">−</button><input type="range" min="${SPEED_MIN}" max="${SPEED_MAX}" step="0.01" value="${voiceSpeed}" aria-label="Скорость голоса"><button data-speed="0.01" title="Чуть быстрее">+</button><b>${voiceSpeed.toFixed(2)}×</b><button data-speed="1" data-set title="Обычная скорость">1×</button></div>`;
const speedApply = a => { a.defaultPlaybackRate = voiceSpeed; a.playbackRate = voiceSpeed; };
function speedSet(v) {
  voiceSpeed = speedFit(v);
  localStorage.setItem('voiceSpeed', voiceSpeed);
  [player.a, antAudio, ...document.querySelectorAll('audio')].forEach(speedApply);
  document.querySelectorAll('.speed').forEach(row => {
    row.querySelector('input').value = voiceSpeed;
    row.querySelector('b').textContent = voiceSpeed.toFixed(2) + '×';
  });
}
document.addEventListener('input', e => { if (e.target.matches('.speed input')) speedSet(e.target.value); });
document.addEventListener('click', e => {
  const b = e.target.closest('[data-speed]');
  if (b) speedSet('set' in b.dataset ? 1 : voiceSpeed + +b.dataset.speed);
});
// каждый новый звук начинается на выбранной скорости
document.addEventListener('play', e => speedApply(e.target), true);

// ---------- проигрыватель: все куски (чтец и голос) заранее склеиваются в одну запись, чтобы играло и с выключенным экраном ----------
const player = {
  a: new Audio(), list: [], i: 0, key: null, job: 0,
  stop() { this.job++; this.key = null; this.list = []; this.a.pause(); this.a.removeAttribute('src'); this.paint(); },
  async start(key, steps) {
    if (this.key === key) { this.toggle(); return; }
    this.stop(); this.key = key;
    // айфон: «это прослушивание», тогда звук не гаснет вместе с экраном
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {}
    if (typeof music !== 'undefined' && music.i >= 0) ytCmd('pauseVideo');
    this.paint();
    const job = this.job;
    try {
      const urls = [];
      for (const s of steps) {
        if (typeof s === 'string') { urls.push(s); continue; }
        const r = await call('ant_voice', {voice: s.voice || dVoice(), parts: s.parts, warm: true}, 'Готовлю голос (в первый раз может занять пару минут). Экран пока не выключай…');
        if (job !== this.job) return;
        if (r.note) toast(r.note, true);
        urls.push(r.url);
      }
      let list = urls;
      if (urls.length > 1 || urls[0]?.startsWith('https')) {
        // не склеилось: играем по кускам, как раньше
        try { list = [(await call('deen_join', {urls}, 'Собираю в одну запись…')).url]; } catch (e) {}
        if (job !== this.job) return;
      }
      this.list = list; this.i = 0; this.step();
    } catch (e) { if (job === this.job) this.stop(); }
  },
  toggle() { if (!this.a.getAttribute('src')) return this.stop(); if (this.a.paused) this.a.play(); else this.a.pause(); },
  async step() {
    const url = this.list[this.i], job = this.job;
    if (!url) return this.stop();
    this.a.src = url; speedApply(this.a);
    if (navigator.mediaSession) navigator.mediaSession.metadata = new MediaMetadata({title: DEEN_BLOCKS[this.key.startsWith('q:') ? 'quran' : this.key.startsWith('n:') || this.key === 'rep' ? 'names' : deenView]?.[1] || 'Религия', artist: 'Ислам'});
    // телефон может не дать звук после долгой подготовки: тогда остаётся кнопка «Продолжить»
    try { await this.a.play(); } catch (e) { if (e.name !== 'NotAllowedError' && job === this.job) return this.stop(); }
    this.paint();
  },
  paint() {
    dBox.querySelectorAll('[data-say]').forEach(b => b.textContent = b.dataset.say !== this.key ? b.dataset.label : this.a.paused ? '▶ Продолжить' : '⏸ Пауза');
    const s = dBox.querySelector('[data-act=dstop]');
    if (s) s.hidden = !this.key;
  },
};
player.a.onended = () => { player.i++; player.step(); };
player.a.onplay = player.a.onpause = () => player.paint();

// ---------- одна кнопка в самый низ (и обратно наверх): длинный текст не нужно листать пальцем ----------
const atBottom = () => dBox.scrollHeight - dBox.scrollTop - dBox.clientHeight < 60;
function jumpPaint() {
  const b = dBox.querySelector('.djump');
  if (!b) return;
  b.hidden = dBox.scrollHeight - dBox.clientHeight < 200;
  b.textContent = atBottom() ? '⬆' : '⬇';
  b.setAttribute('aria-label', atBottom() ? 'В самый верх' : 'В самый низ');
}
dBox.addEventListener('scroll', jumpPaint, {passive: true});

const spoken = t => t.replace(/\s*ﷺ/g, '');
const storyParts = x => [x.title + '.', ...x.text, ...(x.you || [])].map(spoken);
const verses = (all, x) => all.filter(a => a.n >= x.from && a.n <= x.to);
const ruParts = ay => ['Перевод.', ...ay.map(a => a.ru)];
const talkParts = x => ['Как кино.', ...x.movie, 'Простыми словами.', ...x.simple, 'А в жизни.', ...x.life].map(spoken);
async function quranData(x) {
  const ay = verses(await call('deen_surah', {surah: x.surah}), x);
  return {ay, recite: ay.map(a => `https://cdn.islamic.network/quran/audio/128/ar.alafasy/${a.g}.mp3`), ru: {parts: ruParts(ay)}, talk: {parts: talkParts(x)}};
}

// следующие истории озвучиваются заранее в фоне (делает сам Пульт, окно не ждёт)
const deenWarm = () => call('deen_prepare', {voice: dVoice()});

// ---------- размер букв: арабский и русский отдельно, запоминается на этом устройстве ----------
const zoomGet = k => Math.min(2.2, Math.max(0.7, +localStorage.getItem('deenZoom_' + k) || 1));
function zoomPaint() { for (const k of ['arz', 'ruz']) dBox.style.setProperty('--' + k, zoomGet(k)); }
const zoomRow = (k, t) => `<div class="dzoom"><span>${t}</span><button data-act="dzoom" data-id="${k}:-1" aria-label="${t}: мельче">A−</button><button data-act="dzoom" data-id="${k}:1" aria-label="${t}: крупнее">A+</button></div>`;

// ---------- экраны ----------
const sayBtn = (key, label) => `<button class="gold" data-act="dsay" data-id="${key}" data-say="${key}" data-label="${label}">${label}</button>`;
const voiceRow = () => `<div class="dvoices">${DEEN_VOICES.map(([k, t]) => `<button class="${dVoice() === k ? 'on' : ''}" data-act="dvoice" data-id="${k}">${t}</button>`).join('')}</div>`;
const paras = a => a.map(p => `<p>${esc(p)}</p>`).join('');

function homeHtml() {
  const info = {names: `Выучено ${learned().length} из 99` + (due().length ? ` · ждут теста: ${due().length}` : '')};
  for (const k of ['quran', 'prophet', 'sahaba', 'reason', 'surprise']) {
    const left = deen[k].filter(x => !dst().done[x.id]).length, today = deen[k].some(x => dst().done[x.id] === dayStr());
    info[k] = (today ? '✓ сегодня пройдено · ' : '') + (left ? `приготовлено впереди: ${left}` : 'всё пройдено');
  }
  return `<div class="dhero"><div class="bism">بِسْمِ ٱللَّٰهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ</div><p>«Разве не поминанием Аллаха утешаются сердца?» <small>Коран, 13:28</small></p></div>
  <div class="dgrid">${Object.entries(DEEN_BLOCKS).map(([k, [ar, t, s]]) => `<button class="dcard" data-act="dgo" data-id="${k}"><em>${ar}</em><b>${t}</b><span>${s}</span><i>${info[k]}</i></button>`).join('')}</div>`;
}

async function deenDraw(top = true) {
  const my = ++deenSeq;
  let body;
  if (deenView === 'home') body = homeHtml();
  else if (deenView === 'names') body = namesHtml();
  else if (deenView === 'learn') body = learnHtml();
  else if (deenView === 'quiz') body = quizHtml();
  else if (deenView === 'repeat') body = repeatHtml();
  else body = await itemHtml(deenView);
  if (my !== deenSeq) return; // пока грузились аяты, открыли другой экран
  dBox.innerHTML = `<header>${deenView === 'home' ? '<span></span>' : '<button data-act="dgo" data-id="home">← К урокам</button>'}<span class="dstreak">🌿 Дней подряд: <b>${streak()}</b></span><span><button data-act="dnight">${isNight() ? '☀️ День' : '🌙 Ночь'}</button> <button data-act="dclose">✕ Закрыть</button></span></header><section>${body}</section><button class="djump" data-act="djump" hidden></button>`;
  if (top) dBox.scrollTop = 0;
  nightPaint(); zoomPaint(); player.paint(); jumpPaint();
}

async function itemHtml(key) {
  const list = deen[key], x = list.find(v => v.id === deenId) || nextItem(key);
  const [ar, title] = DEEN_BLOCKS[key];
  const past = list.filter(v => dst().done[v.id]);
  const pastHtml = past.length ? `<div class="dpast"><h3>Уже пройдено (можно перечитать)</h3>${past.map(v => `<button data-act="dread" data-id="${v.id}">${esc(v.title)}</button>`).join('')}</div>` : '';
  const h = `<div class="dtitle"><em>${ar}</em><h1>${title}</h1></div>`;
  if (!x) return h + `<div class="dpaper"><p>Машаллах, пройдено всё, что было приготовлено. Новые появятся с обновлением.</p></div>${pastHtml}`;
  deenId = x.id;
  let main_, bar;
  if (key === 'quran') {
    let q;
    try { q = await quranData(x); } catch (e) { return h + '<div class="dpaper"><p>Аяты не загрузились. Проверь интернет и открой блок ещё раз.</p></div>'; }
    bar = sayBtn('q:all', '🔊 Слушать всё') + sayBtn('q:ar', '🕌 Только чтец') + sayBtn('q:talk', '💬 Только объяснение');
    main_ = `<h2>${esc(x.title)}</h2><small>Сура ${x.surah}, аяты ${x.from}–${x.to}</small>${q.ay.map(a => `<div class="ayah"><div class="ar" dir="rtl">${a.ar}</div><p><b>${a.n}.</b> ${esc(a.ru)}</p></div>`).join('')}<h3>🎬 Как кино</h3>${paras(x.movie)}<h3>Простыми словами</h3>${paras(x.simple)}<h3>А в жизни</h3>${paras(x.life)}<div class="dsrc">Арабский текст и перевод Э. Кулиева: alquran.cloud. Чтец: Мишари аль-Афаси. Объяснение написал Claude по смыслу аятов, это не тафсир учёного.</div>`;
  } else {
    bar = sayBtn('s', '🔊 Слушать');
    main_ = `<h2>${esc(x.title)}</h2><small>${esc(x.sub)}</small>${paras(x.text)}${x.you ? `<div class="dyou">${paras(x.you)}</div>` : ''}<div class="dsrc">Источник: ${esc(x.src)} ${key === 'reason' ? 'Это размышление друга, не фетва: по вопросам права спроси знающего.' : 'Пересказ своими словами.'}</div>`;
  }
  const doneBtn = dst().done[x.id] ? `<button class="gold" data-act="dgo" data-id="${key}">К новой →</button>` : `<button class="gold" data-act="ddone" data-id="${x.id}">✅ Готово. Давай следующую</button>`;
  const other = key === 'surprise' && list.filter(v => !dst().done[v.id]).length > 1 ? '<button data-act="dother">🎲 Удиви другим</button>' : '';
  return h + `<div class="dbar">${bar}${other}<button data-act="dstop" hidden>⏹ Стоп</button>${voiceRow()}${speedRow()}${key === 'quran' ? zoomRow('arz', 'Арабский') : ''}${zoomRow('ruz', 'Русский')}</div><div class="dpaper">${main_}</div><div class="dend">${doneBtn}</div>${pastHtml}`;
}

function namesHtml() {
  const f = fresh().length, d = due().length, m = mine().length;
  return `<div class="dtitle"><em>${DEEN_BLOCKS.names[0]}</em><h1>Имена Аллаха</h1></div>
  <div class="dprog"><b style="width:${learned().length / 99 * 100}%"></b></div><p class="dcenter">Пройдено: <b>${m}</b> из 99 · подтверждено тестом: <b>${learned().length}</b></p>
  <div class="dend">${f ? '<button class="gold" data-act="dlearn">📖 Учить новое имя</button>' : ''}${m ? '<button class="gold" data-act="drepeat">🔁 Повторить все мои</button><button class="gold" data-act="dsurprise">⚡ Тест-сюрприз</button>' : ''}${d ? `<button class="gold" data-act="dreview">🧠 Пора проверить (${Math.min(d, 10)} из ${d})</button>` : ''}</div>
  <p class="dcenter">Зелёные сданы на тесте, жёлтые пройдены, но ещё ждут проверки. Нажми на имя, чтобы открыть его.</p>
  <div class="dnames">${deen.names.map(x => { const s = dst().names[x.n]; return `<button class="${s ? s.box > 0 ? 'ok' : 'wait' : ''}" data-act="dname" data-id="${x.n}"><b>${esc(x.az)}</b><span>${esc(x.mean)}</span></button>`; }).join('')}</div>
  <div class="dsrc">О том, что у Аллаха 99 имён: аль-Бухари и Муслим. Перечень по порядку взят из версии ат-Тирмизи (многие учёные считают само перечисление слабым). Значения даны кратко.</div>`;
}
// все пройденные имена, каждый раз в новом порядке
function repeatHtml() {
  return `<div class="dtitle"><h1>Повторение: ${quizList.length}</h1></div><p class="dcenter">Порядок каждый раз новый.</p><div class="dbar">${sayBtn('rep', '🔊 Слушать все')}<button data-act="dstop" hidden>⏹ Стоп</button>${voiceRow()}${speedRow()}${zoomRow('ruz', 'Русский')}</div><div class="dpaper">${quizList.map(x => `<div class="drep"><h3>${esc(x.az)}</h3><b>${esc(x.mean)}</b><p>${esc(x.line)}</p></div>`).join('')}</div><div class="dend"><button class="gold" data-act="dsurprise">⚡ Теперь тест-сюрприз</button></div>`;
}
const nameCard = x => `<div class="dpaper dname1"><div class="azbig">${esc(x.az)}</div><small>${esc(x.ru)}</small><h2>${esc(x.mean)}</h2><p>${esc(x.line)}</p>${sayBtn('n:' + x.n, '🔊 Произнести')}</div><div class="dbar">${speedRow()}</div>`;
function learnHtml() {
  const x = batch.list[batch.i];
  const buttons = batch.one
    ? (dst().names[x.n] ? `<button data-act="dforget" data-id="${x.n}">Убрать отметку</button>` : `<button class="gold" data-act="dknow" data-id="${x.n}">Я это имя уже знаю</button>`) + '<button data-act="dgo" data-id="names">К списку</button>'
    : '<button class="gold" data-act="dquiznew">🧠 Запомнил, давай тест</button>';
  return `<p class="dcenter">${batch.one ? '' : 'Новое имя. Не спеши: прочитай, послушай, повтори вслух и подумай, где Аллах уже сделал это в твоей жизни.'}</p>${nameCard(x)}<div class="dend">${buttons}</div>`;
}

// Тест: у каждого раза свой набор форматов и свой порядок. После ошибки вопрос возвращается в конец.
const QUIZ_TYPES = ['mean', 'name', 'deed', 'recall'];
function startQuiz(list, extra = []) {
  player.stop();
  const queue = shuffle(list.flatMap(x => shuffle(QUIZ_TYPES).slice(0, 2).map(type => ({x, type}))));
  // после нового имени добавляем пару вопросов по старым, чтобы не забывались
  for (const x of extra) queue.push({x, type: shuffle(QUIZ_TYPES)[0]});
  quiz = {queue: shuffle(queue), total: queue.length, right: 0, wrong: new Set(), names: [...list, ...extra], pick: null, opts: null, shown: false};
  deenView = 'quiz'; deenDraw();
}
function quizHtml() {
  if (!quiz.queue.length) {
    const bad = quiz.names.filter(x => quiz.wrong.has(x.n));
    return `<div class="dpaper dcenter"><h2>${bad.length ? 'Альхамдулиллях, тест пройден' : 'Машаллах, без единой ошибки'}</h2><p>${bad.length ? 'Эти пока путаются, завтра спрошу снова: <b>' + bad.map(x => esc(x.az)).join(', ') + '</b>' : 'Всё засчитано. Позже спрошу ещё раз, чтобы не забылось.'}</p><p>А теперь сделай дуа, обратившись к Аллаху одним из этих имён.</p></div><div class="dend"><button class="gold" data-act="dgo" data-id="names">К именам</button></div>`;
  }
  const q = quiz.queue[0];
  quiz.opts ||= shuffle([q.x, ...shuffle(deen.names.filter(v => v.n !== q.x.n)).slice(0, 3)]);
  const done = quiz.pick !== null, bar = `<div class="dprog"><b style="width:${quiz.right / quiz.total * 100}%"></b></div>`;
  if (q.type === 'recall') {
    return `${bar}<div class="dpaper dcenter"><p>Без вариантов. Вспомни имя и произнеси вслух:</p><h2>${esc(q.x.mean)}</h2>${quiz.shown ? `<div class="azbig">${esc(q.x.az)}</div>` : ''}</div><div class="dend">${quiz.shown ? '<button class="gold" data-act="drecall" data-id="1">✅ Вспомнил верно</button><button data-act="drecall" data-id="0">Не вспомнил</button>' : '<button class="gold" data-act="dshow">Показать ответ</button>'}</div>`;
  }
  const ask = {
    mean: `<div class="azbig">${esc(q.x.az)}</div><p>Что означает это имя?</p>`,
    name: `<p>Какое это имя?</p><h2>${esc(q.x.mean)}</h2>`,
    deed: `<p>О каком имени эти слова?</p><h2>${esc(q.x.line)}</h2>`,
  }[q.type];
  return `${bar}<div class="dpaper dcenter">${ask}</div>
  <div class="dopts">${quiz.opts.map(o => `<button ${done ? 'disabled' : ''} class="${done && o.n === q.x.n ? 'ok' : done && o.n === quiz.pick ? 'bad' : ''}" data-act="dans" data-id="${o.n}">${esc(q.type === 'mean' ? o.mean : o.az)}</button>`).join('')}</div>
  ${done && quiz.pick !== q.x.n ? `<p class="dcenter">Правильно: <b>${esc(q.x.az)}</b>: ${esc(q.x.mean)}. ${esc(q.x.line)}</p><div class="dend"><button class="gold" data-act="dnext">Понял, дальше</button></div>` : ''}`;
}
async function quizNext() {
  const q = quiz.queue.shift();
  if (quiz.pick === q.x.n) quiz.right++; else quiz.queue.push(q);
  quiz.pick = null; quiz.opts = null; quiz.shown = false;
  if (!quiz.queue.length) {
    for (const x of quiz.names) {
      const old = dst().names[x.n]?.box || 0;
      const box = quiz.wrong.has(x.n) ? 0 : Math.min(GAPS.length, old + 1);
      dst().names[x.n] = {box, due: dayStr(box ? GAPS[box - 1] : 1)};
    }
    dTouch(); await dSave();
  }
  if (deenView === 'quiz') deenDraw(false);
}

Object.assign(ACT, {
  deen: () => deenOpen(),
  dclose: () => deenClose(),
  dnight: () => { localStorage.setItem('deenNight', isNight() ? '0' : '1'); deenDraw(false); },
  dgo: id => { player.stop(); deenView = id; deenId = null; deenDraw(); },
  dread: id => { player.stop(); deenId = id; deenDraw(); },
  ddone: async id => { player.stop(); dst().done[id] = dayStr(); dTouch(); await dSave(); deenId = null; await deenFresh(); await deenDraw(); deenWarm(); },
  dother: () => { player.stop(); deenId = shuffle(deen.surprise.filter(v => !dst().done[v.id] && v.id !== deenId))[0].id; deenDraw(); },
  dstop: () => player.stop(),
  dzoom: id => { const [k, d] = id.split(':'); localStorage.setItem('deenZoom_' + k, (zoomGet(k) + d * 0.1).toFixed(2)); zoomPaint(); jumpPaint(); },
  djump: () => dBox.scrollTo({top: atBottom() ? 0 : dBox.scrollHeight, behavior: 'smooth'}),
  dvoice: async id => { player.stop(); dst().voice = id; await dSave(); deenDraw(false); deenWarm(); },
  dsay: async id => {
    if (player.key === id) return player.toggle();
    if (id.startsWith('n:')) { const x = deen.names[id.slice(2) - 1]; return player.start(id, [{voice: 'ar', parts: [x.ar]}, {parts: [x.mean + '. ' + x.line]}]); }
    if (id === 'rep') return player.start(id, [{parts: quizList.map(x => `${x.ru}. ${x.mean}. ${x.line}`)}]);
    const x = deen[deenView].find(v => v.id === deenId);
    if (id === 's') return player.start(id, [{parts: storyParts(x)}]);
    const q = await quranData(x);
    player.start(id, id === 'q:ar' ? q.recite : id === 'q:talk' ? [q.talk] : [...q.recite, q.ru, q.talk]);
  },
  dlearn: () => { player.stop(); batch = {list: fresh().slice(0, 1), i: 0}; deenView = 'learn'; deenDraw(); },
  dname: id => { player.stop(); batch = {list: [deen.names[id - 1]], i: 0, one: true}; deenView = 'learn'; deenDraw(); },
  drepeat: () => { player.stop(); quizList = shuffle(mine()).slice(0, 60); deenView = 'repeat'; deenDraw(); },
  dknow: async id => { dst().names[id] = {box: 0, due: dayStr()}; await dSave(); player.stop(); deenView = 'names'; deenDraw(); },
  dforget: async id => { delete dst().names[id]; await dSave(); deenDraw(false); },
  dquiznew: () => startQuiz(batch.list, shuffle(mine().filter(v => v.n !== batch.list[0].n)).slice(0, 3)),
  dsurprise: () => startQuiz(shuffle(mine()).slice(0, 8)),
  dshow: () => { quiz.shown = true; deenDraw(false); },
  drecall: id => { const q = quiz.queue[0]; quiz.pick = +id ? q.x.n : -1; if (!+id) quiz.wrong.add(q.x.n); quizNext(); },
  dreview: () => startQuiz(shuffle(due()).slice(0, 10)),
  dans: id => {
    if (quiz.pick !== null) return;
    const q = quiz.queue[0];
    quiz.pick = +id;
    if (quiz.pick !== q.x.n) quiz.wrong.add(q.x.n);
    deenDraw(false);
    if (quiz.pick === q.x.n) { const cur = quiz; setTimeout(() => { if (quiz === cur) quizNext(); }, 700); }
  },
  dnext: () => quizNext(),
});
