'use strict';
// «Зарядка имана»: случайный ролик из проверенного списка iman.json. Видео не теряется при переходе на другую вкладку, есть история и избранное.
let imanList = [], imanMax = +localStorage.getItem('imanMax') || 15, imanStar = false;
const ih = store('imanHist', {list: [], seen: [], now: null, app: false});
const ihSave = () => localStorage.setItem('imanHist', JSON.stringify(ih));
if (!ih.list.length) try { ih.list = [...new Set(JSON.parse(localStorage.getItem('imanSeen')) || [])].reverse().map(id => ({id, at: 0})); ih.seen = ih.list.map(v => v.id); } catch {}
const vid = {state: -1, back: false};
const vFrame = () => $('#ivid iframe');
const vSend = m => vFrame()?.contentWindow.postMessage(JSON.stringify(m), '*');
const vCmd = func => vSend({event: 'command', func, args: ''});
const vPlaying = () => !!vFrame() && (vid.state === 1 || vid.state === 3);
addEventListener('message', e => { // плеер YouTube сам говорит, где он сейчас: запоминаем секунду
  if (!/^https:\/\/www\.youtube(-nocookie)?\.com$/.test(e.origin) || typeof e.data !== 'string') return;
  let d; try { d = JSON.parse(e.data); } catch { return; }
  if (typeof d.info?.playerState === 'number') vid.state = d.info.playerState;
  if (ih.now && d.info?.currentTime && Math.abs(d.info.currentTime - (ih.now.t || 0)) > 4) { ih.now.t = Math.floor(d.info.currentTime); ihSave(); }
});
function imanLeave() { vid.back = vPlaying(); if (vid.back) vCmd('pauseVideo'); }
async function imanPage(el) {
  imanList = await json('iman.json');
  if ($('#ivid')) { if (vid.back) vCmd('playVideo'); vid.back = false; return imanLower(); } // видео на том же месте
  el.innerHTML = '<div id="ivid"></div><div id="ilist"></div>';
  imanVideo(false); imanLower();
}
const vFind = id => imanList.find(v => v.id === id);
const imanMine = () => imanList.filter(v => v.l === LANG); // новые видео только на языке приложения
const starBtn = id => { const on = ih.list.find(v => v.id === id)?.fav; return `<button class="star${on ? ' on' : ''}" data-act="imanFav" data-id="${id}" aria-label="В избранное" aria-pressed="${!!on}">${on ? '⭐' : '☆'}</button>`; };
function imanVideo(play) {
  const v = ih.now && imanMine().find(x => x.id === ih.now.id); // сменил язык: прежнее видео остаётся в истории
  vid.state = -1;
  if (!v) { $('#ivid').innerHTML = '<button class="charge" data-act="imanGo"><i>🔋</i><b>Зарядить иман</b><span>Нажми, и я подберу видео</span></button>'; return; }
  const from = ih.now.t > 5 && ih.now.t < v.s - 10 ? ih.now.t : 0;
  $('#ivid').innerHTML = `${ih.app ? '' : `<div class="video"><iframe src="https://www.youtube-nocookie.com/embed/${v.id}?playsinline=1&rel=0&enablejsapi=1&start=${from}&autoplay=${play ? 1 : 0}" title="${esc(v.t)}" allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div>`}
    <div class="vt"><h2 data-raw>${esc(v.t)}</h2>${starBtn(v.id)}</div><p class="hint"><span data-raw>${esc(v.c)}</span><span> · ${Math.ceil(v.s / 60)} мин</span></p>
    ${v.q ? `<div class="think"><b>🤔 Подумай, пока смотришь</b><p data-raw>${esc(v.q)}</p></div>` : ''}
    <div class="row"><button class="gold" data-act="imanGo">🔋 Новое видео</button><a class="btn" href="https://youtu.be/${v.id}" target="_blank" rel="noopener">Открыть в YouTube</a></div>`;
  const f = vFrame(); if (f) f.onload = () => vSend({event: 'listening', id: 1, channel: 'widget'});
}
function imanLower() {
  const list = ih.list.filter(v => vFind(v.id) && (!imanStar || v.fav));
  $('#ilist').innerHTML = `<div class="chips">${[5, 10, 15].map(m => `<button class="${imanMax === m ? 'on' : ''}" data-act="imanMax" data-id="${m}">до ${m} мин</button>`).join('')}</div>
  <h2>🕘 История</h2><div class="chips"><button class="${imanStar ? '' : 'on'}" data-act="imanTab" data-id="">Все видео</button><button class="${imanStar ? 'on' : ''}" data-act="imanTab" data-id="1">⭐ Избранное</button></div>
  <div class="hist">${list.map(x => { const v = vFind(x.id); return `<div><button data-act="imanPlay" data-id="${v.id}"><b data-raw>${esc(v.t)}</b><small><span data-raw>${esc(v.c)}</span><span> · ${Math.ceil(v.s / 60)} мин</span>${x.at ? ` · ${new Date(x.at).toLocaleDateString(LANG)}` : ''}</small></button>${starBtn(v.id)}</div>`; }).join('') || `<p class="hint">${imanStar ? 'Нажми ☆ у видео, и оно останется здесь.' : 'Здесь появятся видео, которые ты смотрел.'}</p>`}</div>
  <h2>С погашенным экраном</h2><label class="sw"><span>У меня YouTube Premium</span><input type="checkbox" id="ytapp"${ih.app ? ' checked' : ''}></label>
  <p class="hint">${ih.app ? 'Видео сразу открывается в приложении YouTube. С Premium звук там идёт и при погашенном экране.' : 'YouTube внутри других приложений при блокировке останавливает видео сам. Включи, если у тебя Premium: видео будет открываться в приложении YouTube.'}</p>
  <div class="row"><button data-act="listenDark">🎧 Урок без Premium, экран можно гасить</button></div>
  <p class="hint">Здесь только проверенные суннитские источники.</p>
  <p class="hint">Для видео нужен интернет. Видео принадлежат своим авторам на YouTube.</p>`;
}
function imanStart(id) {
  if (!navigator.onLine) return toast('Для видео нужен интернет', true);
  if (player.key) player.stop();
  const old = ih.list.find(v => v.id === id);
  ih.list = [{id, at: Date.now(), fav: old?.fav}, ...ih.list.filter(v => v !== old)];
  if (!ih.seen.includes(id)) ih.seen.push(id);
  ih.now = {id, t: 0}; ihSave(); touchDay();
  if (ih.app) Object.assign(document.createElement('a'), {href: 'https://youtu.be/' + id, target: '_blank', rel: 'noopener'}).click();
  imanVideo(true); imanLower(); scrollTo(0, 0);
}
Object.assign(ACT, {
  imanMax: id => { imanMax = +id; localStorage.setItem('imanMax', id); imanLower(); },
  imanTab: id => { imanStar = !!id; imanLower(); },
  imanPlay: imanStart,
  imanFav: id => { const v = ih.list.find(x => x.id === id); v.fav = !v.fav; ihSave(); document.querySelectorAll(`.star[data-id="${id}"]`).forEach(b => { b.outerHTML = starBtn(id); }); },
  imanGo: () => {
    const fit = imanMine().filter(v => v.s <= imanMax * 60);
    let left = fit.filter(v => !ih.seen.includes(v.id));
    if (!left.length) { ih.seen = ih.seen.filter(id => id === ih.now?.id || !fit.some(v => v.id === id)); left = fit.filter(v => !ih.seen.includes(v.id)); } // круг пройден
    imanStart(left[Math.floor(Math.random() * left.length)].id);
  },
});
document.addEventListener('change', e => { if (e.target.id === 'ytapp') { ih.app = e.target.checked; ihSave(); imanVideo(false); imanLower(); } });
