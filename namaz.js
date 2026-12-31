'use strict';
// Время намаза считается прямо на телефоне (по солнцу), интернет не нужен. nzOpt: метод, мазхаб и поправки.
globalThis.nzOpt = {fajr: 18, isha: 17, ishaMin: 0, shadow: 2, adj: {}};
function nzTimes(lat, lng, tz, date) {
  const O = globalThis.nzOpt;
  const rad = Math.PI / 180, fix = (a, m) => ((a % m) + m) % m;
  const day0 = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()) / 864e5 - 10957.5; // дни от 2000 года
  const sun = hour => { // склонение солнца и уравнение времени в этот час
    const d = day0 + (hour - tz) / 24;
    const g = (357.529 + 0.98560028 * d) * rad, q = fix(280.459 + 0.98564736 * d, 360);
    const L = (q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * rad, e = (23.439 - 3.6e-7 * d) * rad;
    const ra = fix(Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)) / rad / 15, 24);
    let eqt = q / 15 - ra;
    if (eqt > 12) eqt -= 24;
    if (eqt < -12) eqt += 24;
    return {decl: Math.asin(Math.sin(e) * Math.sin(L)), eqt};
  };
  const noon = hour => 12 + tz - lng / 15 - sun(hour).eqt;
  const at = (guess, alt, side) => { // час, когда солнце на высоте alt градусов; side: -1 утро, 1 вечер
    const {decl} = sun(guess);
    const a = typeof alt === 'function' ? alt(decl) : alt;
    const c = (Math.sin(a * rad) - Math.sin(lat * rad) * Math.sin(decl)) / (Math.cos(lat * rad) * Math.cos(decl));
    return noon(guess) + side * Math.acos(typeof alt === 'function' || alt > -1 ? Math.max(-1, Math.min(1, c)) : c) / rad / 15;
  };
  const t = {sunrise: at(6, -0.833, -1), dhuhr: noon(12), asr: at(15, decl => Math.atan(1 / (O.shadow + Math.tan(Math.abs(lat * rad - decl)))) / rad, 1), maghrib: at(18, -0.833, 1)};
  // на севере летом небо не темнеет до нужного угла: тогда берётся доля ночи (угол / 60)
  const night = 24 - (t.maghrib - t.sunrise);
  const part = (gap, angle) => Number.isFinite(gap) ? Math.min(gap, night * angle / 60) : night * angle / 60;
  t.fajr = t.sunrise - part(t.sunrise - at(5, -O.fajr, -1), O.fajr);
  t.isha = O.ishaMin ? t.maghrib + O.ishaMin / 60 : t.maghrib + part(at(19, -O.isha, 1) - t.maghrib, O.isha);
  for (const k in t) t[k] += (O.adj[k] || 0) / 60;
  return t;
}

(() => {
  const METHODS = [ // название, угол фаджра, угол иша, либо иша через N минут после магриба
    ['Всемирная исламская лига', 18, 17, 0], ['Карачи', 18, 18, 0], ['Умм аль-Кура (Мекка)', 18.5, 0, 90], ['Египет', 19.5, 17.5, 0], ['Северная Америка (ISNA)', 15, 15, 0], ['Россия, 16° и 15°', 16, 15, 0]];
  const NAMES = [['fajr', 'Фаджр'], ['sunrise', 'Восход'], ['dhuhr', 'Зухр'], ['asr', 'Аср'], ['maghrib', 'Магриб'], ['isha', 'Иша']];
  const DHIKR = ['СубханАллах', 'Альхамдулиллях', 'Аллаху акбар', 'Астагфируллах', 'Ля иляха илля-Ллах', 'Салават'];
  const GOALS = [33, 99, 100];
  const get = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
  const set = (k, v) => localStorage.setItem(k, JSON.stringify(v));
  let S = Object.assign({place: ['Баку', 40.41, 49.87, 'Asia/Baku'], method: 0, shadow: 2, adj: {}}, get('nzSet2', {}));
  let CITIES = [], picking = false, found = [], askTimer = 0, asked = '';
  let T = Object.assign({n: 0, goal: 33, dhikr: 0, rounds: 0, day: '', total: 0}, get('nzTasbih', {}));
  let root = null, timer = 0;

  const css = document.createElement('style');
  css.textContent = `
  #nzroot{max-width:560px}
  #nzroot .nz-bar{display:flex;gap:8px;flex-wrap:wrap;margin:10px 0}
  #nzroot .nz-bar button.on{border-color:var(--line);background:var(--sel)}
  #nzroot .nz-next{background:var(--card);border:1px solid var(--line);border-radius:18px;padding:14px;text-align:center;color:var(--text)}
  #nzroot .nz-next b{display:block;font-size:34px;color:var(--g2);font-variant-numeric:tabular-nums}
  #nzroot .nz-list{margin:10px 0;border:1px solid var(--line);border-radius:18px;overflow:hidden;background:var(--card)}
  #nzroot .nz-row{display:flex;justify-content:space-between;align-items:center;padding:12px 16px;border-top:1px solid var(--line);font-size:18px}
  #nzroot .nz-row:first-child{border-top:0}
  #nzroot .nz-row b{font-size:22px;font-variant-numeric:tabular-nums}
  #nzroot .nz-row small{color:var(--dim);font-size:12px}
  #nzroot .nz-row.on{background:var(--sel)}
  #nzroot .nz-tap{display:block;width:min(270px,72vw);aspect-ratio:1;border-radius:50%;margin:14px auto;font-size:76px;font-weight:900;border:6px solid var(--g2);background:radial-gradient(circle at 50% 35%,var(--c1),var(--bg3));color:var(--text);touch-action:manipulation;user-select:none;-webkit-user-select:none;font-variant-numeric:tabular-nums}
  #nzroot .nz-tap:active{transform:scale(.97)}
  #nzroot .nz-tap small{display:block;font-size:16px;font-weight:600;color:var(--g2)}
  #nzroot .nz-tap.done{border-color:#2fd98a}
  #nzroot .nz-note{color:var(--dim);font-size:12.5px;line-height:1.5;margin:8px 0}
  #nzroot input{width:92px;padding:9px;border-radius:11px;border:1px solid var(--line);background:var(--card);color:var(--text);font-size:16px}
  #nzroot select{padding:9px;border-radius:11px;border:1px solid var(--line);background:var(--card);color:var(--text);max-width:100%}
  #nzroot .nz-where button{flex:1;padding:12px 8px}
  #nzroot .nz-row small{display:block}
  #nzroot .nz-pick{border:1px solid var(--line);border-radius:18px;padding:12px;margin-bottom:12px;background:var(--card)}
  #nzroot .nz-pick input{width:100%;padding:13px}
  #nzroot .nz-pick button{display:flex;justify-content:space-between;align-items:center;gap:10px;width:100%;margin-top:6px;text-align:left}
  #nzroot .nz-pick small{color:var(--dim);text-align:right}
  #nzroot summary{padding:11px 4px;cursor:pointer;font-weight:600}
  #nzroot .nz-set{display:flex;justify-content:space-between;align-items:center;gap:10px;margin:10px 0}
  #nzroot .nz-set select{max-width:62%}
  #nzroot textarea{width:100%;height:120px;font-size:11px}`;
  document.head.append(css);

  // разница с Гринвичем в часах, с учётом летнего времени в этом городе
  const offset = (zone, at) => {
    const p = {};
    for (const {type, value} of new Intl.DateTimeFormat('en-US', {timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric'}).formatToParts(at)) p[type] = +value;
    return Math.round((Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - at) / 9e5) / 4;
  };
  const place = () => [S.place[0], S.place[1], S.place[2], offset(S.place[3], Date.now())];
  const opt = () => { const [, fajr, isha, ishaMin] = METHODS[S.method] || METHODS[0]; globalThis.nzOpt = {fajr, isha, ishaMin, shadow: S.shadow, adj: S.adj}; };
  const km = (a, b, c, d) => Math.hypot(a - c, (b - d) * Math.cos(a * Math.PI / 180)) * 111;
  async function loadCities() {
    if (CITIES.length) return;
    const text = await fetch('cities.txt').then(r => r.text());
    CITIES = text.trim().split('\n').flatMap(row => { const [land, zone, list] = row.split('|'); return list.split(';').map(c => { const [n, a, b] = c.split(','); return {n, land, p: [n, +a, +b, zone]}; }); });
  }
  const hm = h => { const m = ((Math.round(h * 60) % 1440) + 1440) % 1440; return String(m / 60 | 0).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };
  const left = sec => { const h = sec / 3600 | 0, m = (sec % 3600) / 60 | 0; return (h ? h + ' ч ' : '') + m + ' мин'; };

  function timesHtml() {
    opt();
    const [name, lat, lng, tz] = place();
    const now = new Date(Date.now() + tz * 36e5); // часы города
    const nowH = now.getUTCHours() + now.getUTCMinutes() / 60 + now.getUTCSeconds() / 3600;
    const t = nzTimes(lat, lng, tz, now);
    let next = NAMES.find(([k]) => t[k] > nowH), wait;
    const until = {fajr: 'sunrise', dhuhr: 'asr', asr: 'maghrib', maghrib: 'isha', isha: 'fajr'};
    const now_ = [...NAMES].reverse().find(([k]) => t[k] <= nowH) || NAMES[5], end = until[now_[0]];
    if (next) wait = t[next[0]] - nowH;
    else { next = NAMES[0]; wait = nzTimes(lat, lng, tz, new Date(+now + 864e5)).fajr + 24 - nowH; }
    return `<div class="nz-next">${esc(name)}, ${now.getUTCDate()}.${String(now.getUTCMonth() + 1).padStart(2, '0')}. Дальше: ${next[1]}<b>через ${left(Math.ceil(wait * 60) * 60)}</b>${end ? `Сейчас ${now_[1]}, выходит в ${hm(t[end])}` : 'Фаджр вышел, до Зухра обязательного намаза нет'}</div>
    <div class="nz-list">${NAMES.map(([k, ru]) => `<div class="nz-row${k === next[0] ? ' on' : ''}"><span>${ru}<small>${k === 'sunrise' ? 'Фаджр вышел' : 'выходит в ' + hm(t[until[k]])}</small></span><b>${hm(t[k])}</b></div>`).join('')}</div>`;
  }

  function pickHtml() {
    const row = (c, i, from) => `<button data-nz="pick" data-from="${from}" data-v="${i}"><b>${esc(c.n)}</b><small>${esc(c.land)}</small></button>`;
    const lands = [...new Set(CITIES.map(c => c.land))];
    return `<div class="nz-pick"><input id="nzfind" type="search" placeholder="Любой город мира" aria-label="Поиск города" autocomplete="off"><div id="nzfound"></div>
      <div id="nzlands">${lands.map(l => `<details><summary>${esc(l)}</summary>${CITIES.map((c, i) => c.land === l ? row(c, i, 'list') : '').join('')}</details>`).join('')}</div></div>`;
  }
  function drawFound(note = '') {
    const box = root.querySelector('#nzfound'); if (!box) return;
    box.innerHTML = found.map((c, i) => `<button data-nz="pick" data-from="found" data-v="${i}"><b>${esc(c.n)}</b><small>${esc(c.land)}</small></button>`).join('') + (note ? `<div class="nz-note">${note}</div>` : '');
    root.querySelector('#nzlands').hidden = !!asked;
  }
  function find(q) { // сначала свой список, потом весь мир (open-meteo.com, туда уходит только название города)
    asked = q = q.trim(); clearTimeout(askTimer);
    const low = s => s.toLowerCase().replace(/ё/g, 'е');
    found = q ? CITIES.filter(c => low(c.n).startsWith(low(q))) : [];
    drawFound(q.length > 1 ? 'Ищу по всему миру…' : '');
    if (q.length < 2) return;
    askTimer = setTimeout(async () => {
      try {
        const d = await fetch('https://geocoding-api.open-meteo.com/v1/search?count=10&language=ru&name=' + encodeURIComponent(q)).then(r => r.json());
        if (asked !== q) return;
        for (const r of d.results || []) if (r.timezone && !found.some(c => km(c.p[1], c.p[2], r.latitude, r.longitude) < 5)) found.push({n: r.name, land: [r.admin1, r.country].filter(Boolean).join(', '), p: [r.name, r.latitude, r.longitude, r.timezone]});
        drawFound(found.length ? '' : 'Не нашёл такой город');
      } catch { if (asked === q) drawFound('Поиск по миру работает с интернетом, города из списка есть и без него'); }
    }, 300);
  }

  function tasbihHtml() {
    const done = T.n >= T.goal;
    return `<h2>📿 Тасбих</h2>
    <div class="nz-bar"><select data-nzsel="dhikr">${DHIKR.map((d, i) => `<option value="${i}"${i === T.dhikr ? ' selected' : ''}>${d}</option>`).join('')}</select></div>
    <div class="nz-bar">${GOALS.map(g => `<button class="${T.goal === g ? 'on' : ''}" data-nz="goal" data-v="${g}">${g}</button>`).join('')}
      <input type="number" min="1" max="100000" inputmode="numeric" placeholder="своё" data-nzsel="own" value="${GOALS.includes(T.goal) ? '' : T.goal}"></div>
    <button class="nz-tap${done ? ' done' : ''}" data-nz="tap">${T.n}<small>${done ? '✓ готово, нажми ещё раз' : 'из ' + T.goal}</small></button>
    <div class="nz-bar"><button data-nz="minus">− 1</button><button data-nz="reset">↺ Сначала</button></div>
    <div class="nz-note">Кругов сегодня: ${T.rounds}. Всего сегодня: ${T.total}.</div>`;
  }

  // Код для Scriptable: виджет с временами, тап по нему открывает тасбих. Место берётся с телефона.
  const SCRIPT = String.raw`
const ROWS = [["fajr","Фаджр"],["sunrise","Восход"],["dhuhr","Зухр"],["asr","Аср"],["maghrib","Магриб"],["isha","Иша"]];
const DHIKR = ["СубханАллах","Альхамдулиллях","Аллаху акбар","Астагфируллах","Ля иляха илля-Ллах","Салават"];
const GOLD = new Color("#FFC94A"), INK = new Color("#F4F1E6"), BG = new Color("#14201B");
const read = (k, d) => Keychain.contains(k) ? JSON.parse(Keychain.get(k)) : d;
const save = (k, v) => Keychain.set(k, JSON.stringify(v));
const day = new Date().toDateString();
const T = read("nzTasbih", { n: 0, goal: 33, dhikr: 0, total: 0, day });
if (T.day !== day) Object.assign(T, { n: 0, total: 0, day });

async function widget() {
  const here = read("nzPlace", [40.41, 49.87]); // место узнаём только в приложении: в виджете запрос может зависнуть
  const tz = -new Date().getTimezoneOffset() / 60;
  const now = new Date(Date.now() + tz * 36e5);
  const nowH = now.getUTCHours() + now.getUTCMinutes() / 60;
  const t = nzTimes(here[0], here[1], tz, now);
  const found = ROWS.find(r => t[r[0]] > nowH);
  const next = found || ROWS[0];
  const hm = h => { const m = Math.round(h * 60) % 1440; return String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0"); };
  const GRAY = new Color("#F4F1E6", 0.7), FAINT = new Color("#F4F1E6", 0.2);
  const family = config.widgetFamily || "medium";
  const w = new ListWidget();
  w.backgroundColor = BG;
  w.setPadding(16, 16, 16, 16);

  const text = (stack, s, font, color) => { const x = stack.addText(s); x.font = font; x.textColor = color; x.lineLimit = 1; x.minimumScaleFactor = 0.6; return x; };
  // Кольцо из 33 бусин с числом внутри
  const ring = (stack, size) => {
    const d = new DrawContext();
    d.size = new Size(300, 300);
    d.opaque = false;
    d.respectScreenScale = true;
    const filled = T.n === 0 ? 0 : Math.max(1, Math.floor(Math.min(1, T.n / T.goal) * 33));
    for (let i = 0; i < 33; i++) {
      const a = (i / 33) * 2 * Math.PI - Math.PI / 2;
      d.setFillColor(i < filled ? GOLD : FAINT);
      d.fillEllipse(new Rect(150 + 137 * Math.cos(a) - 11, 150 + 137 * Math.sin(a) - 11, 22, 22));
    }
    d.setTextAlignedCenter();
    d.setTextColor(T.n >= T.goal ? GOLD : INK);
    d.setFont(Font.boldRoundedSystemFont(100));
    d.drawTextInRect(String(T.n), new Rect(0, 68, 300, 120));
    d.setTextColor(GRAY);
    d.setFont(Font.regularRoundedSystemFont(42));
    d.drawTextInRect("из " + T.goal, new Rect(0, 184, 300, 60));
    const row = stack.addStack();
    row.addSpacer();
    row.addImage(d.getImage()).imageSize = new Size(size, size);
    row.addSpacer();
  };
  const pill = stack => {
    const row = stack.addStack();
    row.addSpacer();
    const p = row.addStack();
    p.borderColor = FAINT;
    p.borderWidth = 1;
    p.cornerRadius = 14;
    p.setPadding(6, 12, 6, 12);
    text(p, DHIKR[T.dhikr], Font.semiboldRoundedSystemFont(13), INK);
    row.addSpacer();
  };

  if (family === "small") {
    text(w, next[1], Font.regularRoundedSystemFont(15), GRAY);
    text(w, hm(t[next[0]]), Font.boldRoundedSystemFont(34), GOLD);
    w.addSpacer();
    text(w, DHIKR[T.dhikr], Font.regularRoundedSystemFont(13), GRAY);
    w.addSpacer(6);
    const b = w.addStack();
    b.backgroundColor = GOLD;
    b.cornerRadius = 18;
    b.setPadding(9, 0, 9, 0);
    b.addSpacer();
    text(b, T.n + " из " + T.goal, Font.boldRoundedSystemFont(15), BG);
    b.addSpacer();
  } else if (family === "large") {
    text(w, "Дальше: " + next[1], Font.regularRoundedSystemFont(15), GRAY);
    text(w, hm(t[next[0]]), Font.boldRoundedSystemFont(34), GOLD);
    w.addSpacer(14);
    for (const part of [ROWS.slice(0, 3), ROWS.slice(3)]) {
      const line = w.addStack();
      for (const [k, ru] of part) {
        const cell = line.addStack();
        cell.layoutVertically();
        cell.size = new Size(100, 40);
        text(cell, ru, Font.regularRoundedSystemFont(14), k === next[0] ? GOLD : GRAY);
        text(cell, hm(t[k]), Font.boldRoundedSystemFont(16), k === next[0] ? GOLD : INK);
      }
      w.addSpacer(8);
    }
    w.addSpacer();
    ring(w, 130);
    w.addSpacer(8);
    pill(w);
  } else {
    const main = w.addStack();
    main.centerAlignContent();
    const list = main.addStack();
    list.layoutVertically();
    list.size = new Size(140, 0);
    for (const [k, ru] of ROWS) {
      const on = k === next[0];
      const line = list.addStack();
      text(line, ru, on ? Font.boldRoundedSystemFont(14) : Font.regularRoundedSystemFont(14), on ? GOLD : INK);
      line.addSpacer();
      text(line, hm(t[k]), on ? Font.boldRoundedSystemFont(14) : Font.semiboldRoundedSystemFont(14), on ? GOLD : INK);
      list.addSpacer(3);
    }
    main.addSpacer(12);
    const side = main.addStack();
    side.layoutVertically();
    ring(side, 86);
    side.addSpacer(8);
    pill(side);
  }
  w.url = URLScheme.forRunningScript();
  // обновить сразу после следующего намаза, но не реже раза в 15 минут
  const wait = found ? (t[next[0]] - nowH) * 36e5 + 60000 : 15 * 60000;
  w.refreshAfterDate = new Date(Date.now() + Math.min(wait, 15 * 60000));
  return w;
}

async function tasbih() {
  const table = new UITable();
  const draw = () => {
    table.removeAllRows();
    const row = (text, height, size, act) => {
      const r = new UITableRow();
      r.height = height;
      r.dismissOnSelect = false;
      const c = r.addText(text);
      c.centerAligned();
      c.titleFont = Font.boldRoundedSystemFont(size);
      c.titleColor = size > 40 ? GOLD : INK;
      r.backgroundColor = BG;
      r.onSelect = () => { act(); save("nzTasbih", T); draw(); table.reload(); };
      table.addRow(r);
    };
    row(DHIKR[T.dhikr] + "  ›", 60, 22, () => { T.dhikr = (T.dhikr + 1) % DHIKR.length; T.n = 0; });
    row((T.n >= T.goal ? "✅ " : "") + T.n + " / " + T.goal, 320, 72, () => {
      if (T.n >= T.goal) T.n = 0;
      T.n++; T.total++;
    });
    row("− 1", 60, 22, () => { if (T.n) { T.n--; T.total--; } });
    row("↺ Сначала", 60, 22, () => { T.n = 0; });
    row("Цель: " + T.goal + "  ›", 60, 22, () => { T.goal = T.goal === 33 ? 99 : T.goal === 99 ? 100 : 33; T.n = 0; });
  };
  draw();
  await table.present(true);
  try {
    Location.setAccuracyToKilometer();
    const p = await Location.current();
    save("nzPlace", [p.latitude, p.longitude]);
  } catch (e) {}
}

if (config.runsInWidget) Script.setWidget(await widget());
else await tasbih();
Script.complete();
`;
  function widgetCode() {
    opt();
    return '// Намаз и тасбих для Scriptable\nglobalThis.nzOpt = ' + JSON.stringify(globalThis.nzOpt) + ';\n' + nzTimes.toString() + '\n' + SCRIPT;
  }

  function settingsHtml() {
    return `<h2>Настройки</h2>
    <label class="nz-set">Мазхаб (для Асра)<select data-nzsel="shadow"><option value="2"${S.shadow === 2 ? ' selected' : ''}>Ханафи</option><option value="1"${S.shadow === 1 ? ' selected' : ''}>Шафии, малики, ханбали</option></select></label>
    <label class="nz-set">Метод расчёта<select data-nzsel="method">${METHODS.map((m, i) => `<option value="${i}"${S.method === i ? ' selected' : ''}>${m[0]}</option>`).join('')}</select></label>
    <details class="nz-adj"><summary>Подогнать под свою мечеть (± минуты)</summary>${NAMES.map(([k, ru]) => `<div class="nz-row"><span>${ru}</span><span><button data-nz="adj" data-v="${k}:-1" aria-label="${ru}: раньше">−</button> <b>${S.adj[k] || 0}</b> <button data-nz="adj" data-v="${k}:1" aria-label="${ru}: позже">+</button></span></div>`).join('')}</details>
    <div class="nz-note">Время считается по солнцу. Если в мечети другое, выбери метод или поправь минуты.</div>
    <h2>Виджет на айфон</h2>
    <div class="nz-note">1. Поставь из App Store бесплатное приложение Scriptable.<br>2. Нажми кнопку ниже (с телефона).<br>3. В Scriptable нажми «+», вставь код, назови «Намаз».<br>4. Удержи палец на экране телефона → «+» → Scriptable → маленький виджет → удержи его → «Изменить виджет» → Script: Намаз.<br>Один раз запусти скрипт кнопкой ▶ и разреши геолокацию. Нажатие на виджет открывает тасбих.</div>
    <div class="nz-bar"><button data-nz="widget">📋 Скопировать код виджета</button></div>
    <div id="nzcode"></div>`;
  }

  function draw() {
    root.innerHTML = `<div class="nz-bar nz-where"><button data-nz="here">📍 Моё место</button><button data-nz="picker" class="${picking ? 'on' : ''}">🔎 Список городов</button></div>${picking ? pickHtml() : ''}<div id="nztimes">${timesHtml()}</div><div id="nztas">${tasbihHtml()}</div>${settingsHtml()}`;
  }
  const drawTas = () => { set('nzTasbih', T); root.querySelector('#nztas').innerHTML = tasbihHtml(); };
  const drawAll = () => { set('nzSet2', S); draw(); };
  const newDay = () => { const d = new Date().toLocaleDateString('sv-SE'); if (T.day !== d) Object.assign(T, {day: d, total: 0, rounds: 0, n: 0}); };
  const buzz = p => navigator.vibrate?.(p); // на айфоне вибрации из браузера нет

  function click(e) {
    const el = e.target.closest('[data-nz]');
    if (!el) return;
    const what = el.dataset.nz, v = el.dataset.v;
    if (what === 'tap') {
      newDay();
      if (T.n >= T.goal) T.n = 0;
      T.n++; T.total++;
      if (T.n === T.goal) { T.rounds++; buzz([200, 100, 200]); } else buzz(15);
      return drawTas();
    }
    if (what === 'minus') { if (T.n) { if (T.n === T.goal && T.rounds) T.rounds--; T.n--; if (T.total) T.total--; } return drawTas(); }
    if (what === 'reset') { T.n = 0; return drawTas(); }
    if (what === 'goal') { T.goal = +v; T.n = 0; return drawTas(); }
    if (what === 'picker') { picking = !picking; asked = ''; found = []; return loadCities().then(draw, () => toast('Список городов не загрузился', true)); }
    if (what === 'pick') { S.place = (el.dataset.from === 'list' ? CITIES : found)[+v].p; picking = false; drawAll(); return scrollTo(0, 0); }
    if (what === 'adj') { const [k, d] = v.split(':'); S.adj[k] = Math.max(-60, Math.min(60, (S.adj[k] || 0) + +d)); drawAll(); root.querySelector('.nz-adj').open = true; return; }
    if (what === 'here') { toast('Определяю место…'); return window.nzLocate().then(() => { picking = false; draw(); toast('📍 ' + S.place[0]); }, () => {}); }
    if (what === 'widget') {
      const code = widgetCode();
      const show = () => { // если скопировать нельзя, показываем код, чтобы выделить руками
        const box = root.querySelector('#nzcode');
        box.innerHTML = '<textarea readonly></textarea>';
        box.firstChild.value = code; box.firstChild.select();
      };
      if (!navigator.clipboard) return show();
      navigator.clipboard.writeText(code).then(() => toast('📋 Код виджета скопирован'), show);
    }
  }

  function change(e) {
    const what = e.target.dataset.nzsel, v = e.target.value;
    if (what === 'shadow' || what === 'method') { S[what] = +v; return drawAll(); }
    if (what === 'dhikr') { T.dhikr = +v; T.n = 0; return drawTas(); }
    if (what === 'own') { const g = Math.floor(+v); if (g >= 1 && g <= 100000) { T.goal = g; T.n = 0; drawTas(); } }
  }

  window.nzPlace = place;
  // координаты остаются на телефоне; ~1 км точности хватает и для намаза, и для киблы
  window.nzLocate = () => new Promise((ok, no) => {
    const fail = e => { toast(e?.code === 1 ? 'Телефон не дал доступ к месту. Настройки → Конфиденциальность → Геолокация → твой браузер → «При использовании». Или выбери город из списка.' : 'Место не определилось. Попробуй ещё раз или выбери город из списка.', true); no(new Error('нет места')); };
    if (!navigator.geolocation) return fail();
    navigator.geolocation.getCurrentPosition(async p => {
      const a = +p.coords.latitude.toFixed(2), b = +p.coords.longitude.toFixed(2);
      await loadCities().catch(() => {});
      const near = CITIES.map(c => [km(a, b, c.p[1], c.p[2]), c.n]).sort((x, y) => x[0] - y[0])[0];
      S.place = [near && near[0] < 40 ? near[1] + ', моё место' : 'Моё место', a, b, Intl.DateTimeFormat().resolvedOptions().timeZone];
      set('nzSet2', S); ok();
    }, fail, {timeout: 15000, maximumAge: 600000});
  });
  window.namazPage = async el => {
    newDay();
    el.innerHTML = '<div id="nzroot"></div>';
    root = el.firstChild;
    root.addEventListener('click', click);
    root.addEventListener('change', change);
    root.addEventListener('input', e => { if (e.target.id === 'nzfind') find(e.target.value); });
    draw();
    clearInterval(timer);
    timer = setInterval(() => { // часы обновляются сами, тасбих не трогаем
      if (!root.isConnected) return clearInterval(timer);
      const box = root.querySelector('#nztimes'); if (box) box.innerHTML = timesHtml();
    }, 20000);
  };
})();
