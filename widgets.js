'use strict';
// Виджеты для айфона через бесплатное приложение Scriptable. Код один (widget-code.txt), вид выбирается номером.
// Картинки на этой странице рисует тот же самый код: ниже маленькая замена Scriptable для браузера.
const WIDGETS = [
  [1, 'Следующий намаз', 'small', 'Время и сколько осталось'], [2, 'Все намазы на сегодня', 'medium', 'Можно поставить и большой'], [3, 'Вопрос дня', 'medium', 'Одна мысль, над которой подумать'],
  [4, 'Зикр дня', 'medium', 'Арабский, произношение и перевод'], [5, 'Имя Аллаха дня', 'medium', 'Каждый день новое из 99'], [6, 'Экран блокировки', 'accessoryRectangular', 'Номер писать не нужно'], [7, 'Тасбих', 'small', 'Нажми на виджет, и откроется счётчик']];
async function widgetCode() {
  const [body, asks, L] = await Promise.all([fetch('widget-code.txt').then(r => r.text()), json('data/ask.json'), json('data/lessons.json')]);
  const css = getComputedStyle(document.documentElement), c = n => css.getPropertyValue(n).trim(), {opt, place} = window.nzWidget();
  const D = {
    stamp: Date.now(), place, ask: asks.map(r => r[LANGS.findIndex(l => l[0] === LANG)]),
    look: {top: c('--bg1'), bottom: c('--bg2'), gold: c('--g2'), ink: c('--text'), dim: c('--dim')},
    zikr: ZIKR.map(z => [z.ar, tr(z.t), tr(z.m)]),
    names: L.names.map(n => [n.ar, LANG === 'ru' ? n.ru : words.map[n.az] || n.az, tr(n.mean), tr(n.line)]),
    words: {fajr: 'Фаджр', sunrise: 'Восход', dhuhr: 'Зухр', asr: 'Аср', maghrib: 'Магриб', isha: 'Иша', next: 'Следующий намаз', think: 'Вопрос дня', zikr: 'Зикр дня', name: 'Имя', tasbih: 'Тасбих', again: 'Сначала', goal: 'Цель', here: 'Моё место', saved: 'Место сохранено, виджеты скоро обновятся', nogeo: 'Не получилось узнать место. Разреши Scriptable геолокацию в настройках айфона.'},
  };
  for (const k in D.words) D.words[k] = tr(D.words[k]);
  return `// Ислам: виджеты для Scriptable. Номер виджета пишется в поле Parameter.\nglobalThis.nzOpt = ${JSON.stringify(opt)};\n${nzTimes}\nconst D = ${JSON.stringify(D)};\n${body}`;
}

// ---------- замена Scriptable для браузера ----------
function fakeScriptable(family, kind) {
  const el = (css, tag = 'div') => { const e = document.createElement(tag); e.style.cssText = css; return e; };
  class Color { constructor(hex, a = 1) { this.css = a === 1 ? hex : `color-mix(in srgb,${hex} ${a * 100}%,transparent)`; } }
  class Size { constructor(w, h) { this.width = w; this.height = h; } }
  class Rect { constructor(x, y, w, h) { Object.assign(this, {x, y, w, h}); } }
  const font = weight => size => ({weight, size});
  const Font = {boldRoundedSystemFont: font(700), semiboldRoundedSystemFont: font(600), regularRoundedSystemFont: font(400)};
  class Text {
    constructor(s) { this.e = el('min-width:0;line-height:1.2;white-space:pre-wrap;overflow-wrap:anywhere'); this.e.textContent = s; this.e.dir = 'auto'; this.e.style.textAlign = 'left'; }
    set font(f) { this.e.style.fontSize = f.size + 'px'; this.e.style.fontWeight = f.weight; }
    set textColor(c) { this.e.style.color = c.css; }
    set lineLimit(n) { if (n === 1) this.e.style.whiteSpace = 'nowrap'; else Object.assign(this.e.style, {display: '-webkit-box', webkitBoxOrient: 'vertical', webkitLineClamp: n, overflow: 'hidden'}); this.e.dataset.lines = n; }
    set minimumScaleFactor(k) { this.e.dataset.min = k; }
    applyTimerStyle() { const s = Math.max(0, Math.round((this.when - Date.now()) / 1e3)), p = n => String(n).padStart(2, '0'); this.e.textContent = (s >= 3600 ? Math.floor(s / 3600) + ':' : '') + p(Math.floor(s / 60) % 60) + ':' + p(s % 60); }
    centerAlignText() { this.e.style.textAlign = 'center'; this.e.style.alignSelf = 'center'; }
  }
  class Stack {
    constructor(css = 'display:flex;min-width:0') { this.e = el(css); }
    add(x) { this.e.append(x.e); return x; }
    addText(s) { return this.add(new Text(s)); }
    addDate(d) { const t = new Text(''); t.when = d; return this.add(t); }
    addStack() { return this.add(new Stack()); }
    addSpacer(n) { this.e.append(el(n === undefined ? 'flex:1 1 0' : `flex:0 0 ${n}px`)); }
    addImage(src) { const i = el('flex:none', 'img'); i.src = src; i.alt = ''; this.e.append(i); return {set imageSize(s) { i.width = s.width; i.height = s.height; }}; }
    layoutVertically() { this.e.style.flexDirection = 'column'; }
    centerAlignContent() { this.e.style.alignItems = 'center'; }
    setPadding(...p) { this.e.style.padding = p.map(x => x + 'px').join(' '); }
    set size(s) { if (s.width) { this.e.style.width = s.width + 'px'; this.e.style.flex = 'none'; } }
    set backgroundGradient(g) { this.e.style.background = `linear-gradient(${g.colors.map(c => c.css).join(',')})`; }
  }
  class ListWidget extends Stack { constructor() { super('display:flex;flex-direction:column;justify-content:center;box-sizing:border-box;width:100%;height:100%;overflow:hidden'); } }
  class DrawContext {
    set size(s) { this.c = el('', 'canvas'); this.c.width = s.width; this.c.height = s.height; this.g = this.c.getContext('2d'); }
    paint(c) { const probe = el(`color:${c.css}`); document.body.append(probe); this.g.fillStyle = getComputedStyle(probe).color; probe.remove(); }
    setFillColor(c) { this.paint(c); } setTextColor(c) { this.paint(c); } setTextAlignedCenter() {}
    fillEllipse(r) { this.g.beginPath(); this.g.arc(r.x + r.w / 2, r.y + r.h / 2, r.w / 2, 0, 7); this.g.fill(); }
    setFont(f) { this.f = f; }
    drawTextInRect(s, r) { Object.assign(this.g, {font: `${this.f.weight} ${this.f.size}px system-ui`, textAlign: 'center', textBaseline: 'top'}); this.g.fillText(s, r.x + r.w / 2, r.y); }
    getImage() { return this.c.toDataURL(); }
  }
  const out = {};
  return {out, api: {
    Color, Size, Rect, Font, ListWidget, DrawContext, LinearGradient: class {}, Keychain: {contains: () => false},
    config: {runsInWidget: true, widgetFamily: family}, args: {queryParameters: {}, widgetParameter: String(kind)},
    URLScheme: {forRunningScript: () => 'scriptable:///run/x'}, Script: {setWidget: w => { out.w = w; }, complete() {}},
  }};
}
async function widgetDraw(box, code, family, kind) {
  const {out, api} = fakeScriptable(family, kind), old = globalThis.nzOpt, part = re => JSON.parse(re.exec(code)[1]);
  globalThis.nzOpt = part(/^globalThis\.nzOpt = (.*);$/m);
  await widgetRun(api, part(/^const D = (.*);$/m)); // тот же widget-code.txt, обёрнутый сборщиком: eval на сайте запрещён
  globalThis.nzOpt = old;
  box.replaceChildren(out.w.e);
  // айфон уменьшает текст, который не влез: делаем так же
  for (const t of box.querySelectorAll('[data-min]')) for (let size = parseFloat(t.style.fontSize), low = size * t.dataset.min; size > low && (t.scrollWidth > t.clientWidth + 1 || t.scrollHeight > t.clientHeight + 1 || out.w.e.scrollHeight > out.w.e.clientHeight + 1); size -= 0.5) t.style.fontSize = size + 'px';
  return out.w;
}
async function widgetsPage(el) {
  el.innerHTML = `<p class="hint">Код один на все виджеты. Какой показать, решает номер.</p>
  <div class="row"><button class="gold" data-act="wCopy">📋 Скопировать код виджетов</button></div><div id="wcode"></div>
  ${WIDGETS.map(([n, t, size, note]) => `<div class="wcard"><h2><b>${n}</b> <span>${t}</span></h2><p class="hint">${note}</p><div class="wbox ${size}" data-raw data-w="${n}"></div></div>`).join('')}
  <h2>Как поставить</h2><ol class="steps"><li>Поставь из App Store бесплатное приложение Scriptable.</li><li>Нажми здесь «Скопировать код виджетов» (с телефона).</li><li>В Scriptable нажми «+», вставь код и назови «Ислам».</li><li>Удержи палец на экране телефона → «+» → Scriptable → выбери размер.</li><li>Удержи новый виджет → «Изменить виджет». Script: Ислам. Parameter: номер виджета, например 3.</li><li>Для другого виджета повтори шаги 4 и 5 с другим номером.</li></ol>
  <h2>На экран блокировки</h2><p class="hint">Удержи палец на экране блокировки → «Настроить» → добавь виджет Scriptable → нажми на него и выбери Script: Ислам.</p>
  <p class="hint">Город, язык и цвет берутся из приложения. Поменял их: скопируй код заново и вставь вместо старого. Работает без интернета.</p>`;
  const code = await widgetCode();
  for (const [n, , size] of WIDGETS) await widgetDraw(el.querySelector(`[data-w="${n}"]`), code, size, n);
}
ACT.wCopy = () => {
  const made = widgetCode();
  const show = async () => { const box = $('#wcode'); box.innerHTML = '<textarea readonly data-raw></textarea>'; box.firstChild.value = await made; box.firstChild.select(); }; // не дали скопировать: можно выделить руками
  const ok = () => toast('📋 Код скопирован, вставь его в Scriptable');
  try { // айфон разрешает копировать, только если запись началась сразу по нажатию
    return navigator.clipboard.write([new ClipboardItem({'text/plain': made.then(s => new Blob([s], {type: 'text/plain'}))})]).then(ok, show);
  } catch { return show(); }
};
