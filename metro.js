'use strict';
// «В метро»: истории по остановкам, целиком в телефоне. Перевод истории лежит рядом с ней (stories.txt).
let tales = [], tale = null, stop_ = 0, reading = 0;
const read_ = store('metro', {done: {}, pos: {}});
const metroSave = () => localStorage.setItem('metro', JSON.stringify(read_));
const inLang = t => t[LANG] || t.ru;
// Истории десятками: первая в приложении, следующие телефон забирает сам, когда непрочитанных осталось мало, и хранит у себя.
let ten = null, tenBusy = false; // ten: какая десятка открыта в списке
const TEN = 10, tenBox = () => caches.open('islam-stories'); // это имя sw.js не стирает
async function talesLoad() {
  const all = [...await json('data/stories.json')];
  try { const box = await tenBox(); for (let n = 2, r; (r = await box.match(`stories/${n}.json`)); n++) all.push(...await r.json()); } catch {}
  tales = all;
}
async function tenMore() {
  if (tenBusy || !navigator.onLine) return;
  tenBusy = true;
  try {
    await talesLoad();
    const marks = await fetch('stories/list.json', {cache: 'no-store'}).then(r => r.ok ? r.json() : []), box = await tenBox();
    const take = async n => { const r = await fetch(`stories/${n}.json?${marks[n - 2]}`); if (!r.ok) throw 0; await r.clone().json(); await box.put(`stories/${n}.json`, r); (read_.ten ??= {})[n] = marks[n - 2]; metroSave(); };
    let have = tales.length / TEN, fresh = 0;
    for (let n = 2; n <= have; n++) if (marks[n - 2] && read_.ten?.[n] !== marks[n - 2]) await take(n); // историю поправили: берём исправленную
    while (have <= marks.length && tales.filter(x => !read_.done[x.id]).length <= 3) { await take(++have); await talesLoad(); fresh += TEN; }
    await talesLoad();
    if (fresh) { ten = null; toast('🎁 Пришли новые истории: ' + fresh); if (!$('#metro').hidden && !tale) metroDraw(false); }
  } catch {} finally { tenBusy = false; } // нет сети: попробуем в следующий раз
}
addEventListener('online', tenMore);
document.addEventListener('visibilitychange', () => document.hidden || tenMore());
async function metroPage(el) { await talesLoad(); el.innerHTML = metroHtml(); tenMore(); }
function metroHtml() {
  if (tale) {
    const t = inLang(tale), last = stop_ === t.p.length - 1;
    return `<div class="tale"><div class="stops">${t.p.map((_, i) => `<i class="${i <= stop_ ? 'on' : ''}"></i>`).join('')}</div>
    <p class="hint">Остановка ${stop_ + 1} из ${t.p.length}</p><h2 data-raw>${tale.i} ${esc(t.t)}</h2><p class="big" data-raw>${esc(t.p[stop_])}</p>
    ${last ? `<p class="hint">Источник: ${esc(tale.src)}. Пересказ своими словами.</p>` : ''}
    <div class="row"><button data-act="mBack">${stop_ ? '← Назад' : '← К историям'}</button><button class="gold" data-act="mNext">${last ? '✅ Прочитал' : 'Дальше →'}</button></div>
    <div class="row"><button data-act="mSay">${reading ? '⏹ Стоп' : '🔊 Слушать'}</button>${stop_ ? '<button data-act="mList">К историям</button>' : ''}</div></div>`;
  }
  const next = tales.find(x => !read_.done[x.id]), tens = Math.ceil(tales.length / TEN);
  const now = ten ?? (next ? Math.floor(tales.indexOf(next) / TEN) : tens - 1);
  return `<p class="hint">Вместо игр и ленты: одна история, пара остановок. Работает без интернета.</p>
  ${next ? `<button class="ride" data-act="mOpen" data-id="${next.id}"><i>🚇</i><b>Поехали</b><span data-raw>${esc(inLang(next).t)}</span></button>` : '<p class="big">Машаллах, все истории прочитаны. Любую можно перечитать.</p>'}
  <h2>Все истории</h2>${tens > 1 ? `<div class="chips">${Array.from({length: tens}, (_, i) => `<button class="${i === now ? 'on' : ''}" data-act="mTen" data-id="${i}">Истории ${i * TEN + 1}–${(i + 1) * TEN}</button>`).join('')}</div>` : ''}
  <div class="tales">${tales.slice(now * TEN, now * TEN + TEN).map(x => `<button data-act="mOpen" data-id="${x.id}"><i>${x.i}</i><span><b data-raw>${esc(inLang(x).t)}</b><small>${read_.done[x.id] ? '✓ прочитано' : 'около 2 минут'}</small></span></button>`).join('')}</div>
  <p class="hint">Когда непрочитанных останется мало, новые загрузятся сами, как только появится интернет. Прочитанные остаются здесь.</p>
  <div class="row"><button data-tab="deen">📖 Ещё истории в Уроках</button></div>`;
}
const metroDraw = (top = true) => { $('#metro').innerHTML = metroHtml(); if (top) scrollTo(0, 0); };
function metroQuiet() { if (!reading) return; reading = 0; synth?.cancel(); if (!$('#metro').hidden) metroDraw(false); }
function metroGo(i) { stop_ = i; read_.pos[tale.id] = i; metroSave(); metroDraw(); }
Object.assign(ACT, {
  mTen: i => { ten = +i; metroDraw(false); },
  mOpen: id => { tale = tales.find(x => x.id === id); metroGo(read_.done[id] ? 0 : Math.min(read_.pos[id] || 0, 6)); },
  mList: () => { metroQuiet(); tale = null; metroDraw(); },
  mBack: () => { metroQuiet(); if (stop_) metroGo(stop_ - 1); else ACT.mList(); },
  mNext: () => {
    metroQuiet();
    if (stop_ < inLang(tale).p.length - 1) return metroGo(stop_ + 1);
    read_.done[tale.id] = dayStr(); read_.pos[tale.id] = 0; metroSave(); touchDay();
    tale = null; ten = null; metroDraw(); toast('✅ История прочитана'); tenMore();
  },
  mSay: async () => {
    if (reading) return metroQuiet();
    if (!synth) return toast('На этом телефоне нет голоса для чтения', true);
    player.stop(); synth.cancel();
    const my = reading = Date.now(), pages = inLang(tale).p;
    metroDraw(false);
    while (reading === my) {
      for (const p of pieces(pages[stop_] + ' ')) { if (reading !== my) return; await sayPiece(p, SPEAK[LANG]); }
      if (reading !== my) return;
      if (stop_ === pages.length - 1) return metroQuiet();
      metroGo(stop_ + 1);
    }
  },
});
