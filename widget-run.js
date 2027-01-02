// Собрано из widget-code.txt (build.py), руками не править
async function widgetRun({Color, Size, Rect, Font, ListWidget, DrawContext, LinearGradient, Keychain, config, args, URLScheme, Script, Alert, UITable, UITableRow, Location}, D) {
const ROWS = ["fajr", "sunrise", "dhuhr", "asr", "maghrib", "isha"], PRAY = ROWS.filter(k => k !== "sunrise");
const W = D.words, GOLD = new Color(D.look.gold), INK = new Color(D.look.ink), DIM = new Color(D.look.dim), FAINT = new Color(D.look.gold, 0.25);
const read = (k, d) => Keychain.contains(k) ? JSON.parse(Keychain.get(k)) : d;
const save = (k, v) => Keychain.set(k, JSON.stringify(v));
const family = config.widgetFamily || "medium", lock = family.startsWith("accessory");
const kind = parseInt(args.queryParameters.kind || args.widgetParameter) || (config.runsInWidget ? 1 : 0);
const today = new Date(), dayNo = Math.floor((today - today.getTimezoneOffset() * 6e4) / 864e5), pick = list => list[dayNo % list.length];
const T = read("nzTasbih", {n: 0, goal: 33, dhikr: 0, total: 0, day: ""});
if (T.day !== today.toDateString()) Object.assign(T, {n: 0, total: 0, day: today.toDateString()});
T.dhikr %= D.zikr.length;

// ---------- время намаза ----------
const hm = h => { const m = ((Math.round(h * 60) % 1440) + 1440) % 1440; return String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0"); };
function offset(zone, at) { // разница с Гринвичем в часах, с летним временем
  const p = {};
  for (const x of new Intl.DateTimeFormat("en-US", {timeZone: zone, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric"}).formatToParts(at)) p[x.type] = +x.value;
  return Math.round((Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - at) / 9e5) / 4;
}
function prayer() {
  const mine = read("islamPlace", null), here = mine && mine.stamp === D.stamp ? mine.place : D.place; // скопировал код заново: берём город из приложения
  const at = Date.now(), tz = here[3] ? offset(here[3], at) : -new Date().getTimezoneOffset() / 60;
  const now = new Date(at + tz * 36e5), nowH = now.getUTCHours() + now.getUTCMinutes() / 60 + now.getUTCSeconds() / 3600;
  const t = nzTimes(here[1], here[2], tz, now), exact = h => Math.round(h * 60) / 60;
  let next = PRAY.find(k => exact(t[k]) > nowH), h = next && exact(t[next]);
  if (!next) { next = "fajr"; h = exact(nzTimes(here[1], here[2], tz, new Date(+now + 864e5)).fajr) + 24; }
  return {t, next, time: hm(h), when: new Date(at + (h - nowH) * 36e5), city: here[0]};
}

// ---------- рисование ----------
const put = (to, s, size, color = INK, bold = false, lines = 1) => {
  const x = to.addText(s);
  x.font = bold ? Font.boldRoundedSystemFont(size) : Font.regularRoundedSystemFont(size);
  x.textColor = color; x.minimumScaleFactor = 0.5;
  if (lines) x.lineLimit = lines;
  return x;
};
const timer = (to, when, size, color = INK) => { const x = to.addDate(when); x.applyTimerStyle(); x.font = Font.semiboldRoundedSystemFont(size); x.textColor = color; x.lineLimit = 1; x.minimumScaleFactor = 0.5; return x; };
function lines(to, rows, p, size, gap) {
  rows.forEach((k, i) => {
    if (i) to.addSpacer(gap);
    const on = k === p.next, r = to.addStack();
    put(r, W[k], size, on ? GOLD : INK, on);
    r.addSpacer();
    put(r, hm(p.t[k]), size, on ? GOLD : INK, true);
  });
}
function ring(to, size) { // 33 бусины с числом внутри
  const d = new DrawContext();
  d.size = new Size(300, 300); d.opaque = false; d.respectScreenScale = true;
  const filled = T.n ? Math.max(1, Math.floor(Math.min(1, T.n / T.goal) * 33)) : 0;
  for (let i = 0; i < 33; i++) {
    const a = i / 33 * 2 * Math.PI - Math.PI / 2;
    d.setFillColor(i < filled ? GOLD : FAINT);
    d.fillEllipse(new Rect(150 + 137 * Math.cos(a) - 11, 150 + 137 * Math.sin(a) - 11, 22, 22));
  }
  d.setTextAlignedCenter();
  d.setTextColor(INK); d.setFont(Font.boldRoundedSystemFont(100)); d.drawTextInRect(String(T.n), new Rect(0, 78, 300, 120));
  d.setTextColor(DIM); d.setFont(Font.regularRoundedSystemFont(42)); d.drawTextInRect("/ " + T.goal, new Rect(0, 190, 300, 60));
  to.addImage(d.getImage()).imageSize = new Size(size, size);
}

const small = family === "small", large = family === "large";
const HOME = {
  1: w => { // следующий намаз
    const p = prayer();
    put(w, "🕌 " + W.next, small ? 12 : 14, DIM);
    w.addSpacer();
    put(w, W[p.next], small ? 24 : 30, GOLD, true);
    put(w, p.time, small ? 34 : 44, INK, true);
    w.addSpacer();
    const r = w.addStack(); r.centerAlignContent();
    put(r, "⏳ ", small ? 13 : 16);
    timer(r, p.when, small ? 15 : 18);
    if (!small) { r.addSpacer(); put(r, p.city, 14, DIM); }
    return new Date(+p.when + 3e4);
  },
  2: w => { // все намазы на сегодня
    const p = prayer();
    if (small) { lines(w, ROWS, p, 13, 4); return new Date(+p.when + 3e4); }
    const top = w.addStack(); top.centerAlignContent();
    put(top, "🕌 " + W[p.next], 15, GOLD, true); top.addSpacer(8); timer(top, p.when, 15); // сколько осталось до ближайшего
    w.addSpacer(large ? 18 : 10);
    if (large) { lines(w, ROWS, p, 22, 14); w.addSpacer(); put(w, p.city, 14, DIM); return new Date(+p.when + 3e4); }
    const two = w.addStack();
    [ROWS.slice(0, 3), ROWS.slice(3)].forEach((part, i) => { if (i) two.addSpacer(22); const c = two.addStack(); c.layoutVertically(); c.size = new Size(140, 0); lines(c, part, p, 16, 7); });
    return new Date(+p.when + 3e4);
  },
  3: w => { // вопрос дня
    put(w, "🤔 " + W.think, small ? 12 : 14, GOLD, true);
    w.addSpacer();
    put(w, pick(D.ask), small ? 15 : large ? 28 : 19, INK, false, 0);
    w.addSpacer();
  },
  4: w => { // зикр дня
    const [ar, say, mean] = pick(D.zikr);
    put(w, "📿 " + W.zikr, small ? 12 : 14, DIM);
    w.addSpacer();
    put(w, ar, small ? 20 : large ? 34 : 24, GOLD, true, small ? 2 : 3);
    w.addSpacer(6);
    put(w, say, small ? 13 : large ? 20 : 16, INK, true, 3);
    if (!small) { w.addSpacer(4); put(w, mean, large ? 18 : 13, DIM, false, 3); }
    w.addSpacer();
  },
  5: w => { // имя Аллаха дня
    const [ar, say, mean, line] = pick(D.names);
    put(w, "✨ " + W.name + " " + (dayNo % D.names.length + 1) + " / 99", small ? 12 : 14, DIM);
    w.addSpacer();
    if (small || large) { put(w, ar, small ? 30 : 56, GOLD, true); w.addSpacer(4); put(w, say, small ? 15 : 24, INK, true); put(w, mean, small ? 12 : 20, DIM, false, 2); if (large) { w.addSpacer(14); put(w, line, 20, INK, false, 0); } }
    else {
      const r = w.addStack(); r.centerAlignContent();
      const a = r.addStack(); a.size = new Size(110, 0); put(a, ar, 34, GOLD, true); r.addSpacer(12);
      const b = r.addStack(); b.layoutVertically(); put(b, say, 17, INK, true); put(b, mean, 13, DIM, false, 2); b.addSpacer(4); put(b, line, 13, INK, false, 4);
    }
    w.addSpacer();
  },
  7: w => { // тасбих
    const z = D.zikr[T.dhikr][1];
    if (small) { w.addSpacer(); const r = w.addStack(); r.addSpacer(); ring(r, 92); r.addSpacer(); w.addSpacer(6); put(w, z, 12, INK, false, 2).centerAlignText(); w.addSpacer(); return; }
    const r = w.addStack(); r.centerAlignContent();
    ring(r, large ? 150 : 110); r.addSpacer(16);
    const b = r.addStack(); b.layoutVertically(); put(b, "📿 " + W.tasbih, 14, DIM); b.addSpacer(6); put(b, z, 17, INK, true, 4);
  },
};
function lockWidget(w) { // экран блокировки: цвет там выбирает сам айфон
  const white = new Color("#ffffff");
  if (kind === 5 || kind === 4) {
    const [ar, say, mean] = pick(kind === 5 ? D.names : D.zikr);
    if (family === "accessoryInline") { put(w, say, 14, white); return; }
    put(w, say, 15, white, true, 2); if (family === "accessoryRectangular") put(w, mean, 12, white, false, 2);
    return;
  }
  const p = prayer();
  if (family === "accessoryInline") put(w, "🕌 " + W[p.next] + " " + p.time, 14, white);
  else if (family === "accessoryCircular") { w.addAccessoryWidgetBackground = true; w.setPadding(4, 4, 4, 4); put(w, W[p.next], 11, white).centerAlignText(); put(w, p.time, 17, white, true).centerAlignText(); }
  else { put(w, "🕌 " + W[p.next], 15, white, true); put(w, p.time, 22, white, true); timer(w, p.when, 13, white); }
  return new Date(+p.when + 3e4);
}
function widget() {
  const w = new ListWidget(), k = HOME[kind] ? kind : 1;
  let fresh;
  if (lock) fresh = lockWidget(w);
  else {
    const g = new LinearGradient();
    g.colors = [new Color(D.look.top), new Color(D.look.bottom)]; g.locations = [0, 1];
    w.backgroundGradient = g; w.setPadding(14, 15, 14, 15);
    fresh = HOME[k](w);
    w.url = URLScheme.forRunningScript() + (URLScheme.forRunningScript().includes("?") ? "&" : "?") + "kind=" + k;
  }
  w.refreshAfterDate = fresh || new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1, 0, 1);
  return w;
}

// ---------- когда скрипт открыли пальцем ----------
async function tasbih() {
  const table = new UITable();
  const draw = () => {
    table.removeAllRows();
    const row = (text, height, size, act) => {
      const r = new UITableRow(); r.height = height; r.dismissOnSelect = false; r.backgroundColor = new Color(D.look.bottom);
      const c = r.addText(text); c.centerAligned(); c.titleFont = Font.boldRoundedSystemFont(size); c.titleColor = size > 40 ? GOLD : INK;
      r.onSelect = () => { act(); save("nzTasbih", T); draw(); table.reload(); };
      table.addRow(r);
    };
    row(D.zikr[T.dhikr][1] + "  ›", 90, 20, () => { T.dhikr = (T.dhikr + 1) % D.zikr.length; T.n = 0; });
    row((T.n >= T.goal ? "✅ " : "") + T.n + " / " + T.goal, 320, 72, () => { if (T.n >= T.goal) T.n = 0; T.n++; T.total++; });
    row("− 1", 60, 22, () => { if (T.n) { T.n--; T.total--; } });
    row("↺ " + W.again, 60, 22, () => { T.n = 0; });
    row(W.goal + ": " + T.goal + "  ›", 60, 22, () => { T.goal = T.goal === 33 ? 99 : T.goal === 99 ? 100 : 33; T.n = 0; });
  };
  draw();
  await table.present(true);
}
async function say(title, text) { const a = new Alert(); a.title = title; a.message = text; a.addAction("OK"); await a.present(); }
async function menu() {
  const p = prayer(), a = new Alert();
  a.title = p.city; a.message = ROWS.map(k => W[k] + "  " + hm(p.t[k])).join("\n");
  a.addAction("📿 " + W.tasbih); a.addAction("📍 " + W.here); a.addCancelAction("OK");
  const n = await a.presentSheet();
  if (n === 0) return tasbih();
  if (n !== 1) return;
  try {
    Location.setAccuracyToKilometer();
    const g = await Location.current();
    save("islamPlace", {stamp: D.stamp, place: [W.here, g.latitude, g.longitude, null]});
    await say("📍", W.saved);
  } catch (e) { await say("📍", W.nogeo); }
}
if (config.runsInWidget) Script.setWidget(widget());
else if (kind === 3) await say("🤔 " + W.think, pick(D.ask));
else if (kind === 5) await say(pick(D.names).slice(0, 2).join("\n"), pick(D.names).slice(2).join("\n\n"));
else if (kind === 4 || kind === 7) await tasbih();
else await menu();
Script.complete();

}
