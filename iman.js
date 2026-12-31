'use strict';
// «Зарядка имана»: случайный ролик до 15 минут из проверенного списка iman.json, без повторов, пока не кончатся.
let imanList = [], imanMax = +localStorage.getItem('imanMax') || 15, imanNow = null;
const imanSeen = () => { try { return JSON.parse(localStorage.getItem('imanSeen')) || []; } catch { return []; } };
async function imanPage(el) {
  imanList = await json('iman.json');
  imanNow = null;
  imanDraw(el);
}
function imanDraw(el = $('#iman')) {
  const v = imanNow;
  el.innerHTML = `${v ? `<div class="video"><iframe src="https://www.youtube-nocookie.com/embed/${v.id}?playsinline=1&rel=0&autoplay=1" title="${esc(v.t)}" allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div>
    <h2>${esc(v.t)}</h2><p class="hint">${esc(v.c)} · ${Math.ceil(v.s / 60)} мин</p>
    <div class="row"><button class="gold" data-act="imanGo">🔋 Ещё одно</button><a class="btn" href="https://youtu.be/${v.id}" target="_blank" rel="noopener">Открыть в YouTube</a></div>`
    : `<button class="charge" data-act="imanGo"><i>🔋</i><b>Зарядить иман</b><span>Нажми, и я подберу видео</span></button>`}
  <div class="chips">${[5, 10, 15].map(m => `<button class="${imanMax === m ? 'on' : ''}" data-act="imanMax" data-id="${m}">до ${m} мин</button>`).join('')}</div>
  <p class="hint">Нужен интернет. Видео принадлежат своим авторам на YouTube.</p>`;
}
Object.assign(ACT, {
  imanMax: id => { imanMax = +id; localStorage.setItem('imanMax', id); imanDraw(); },
  imanGo: () => {
    if (!navigator.onLine) return toast('Для видео нужен интернет', true);
    const fit = imanList.filter(v => v.s <= imanMax * 60);
    let seen = imanSeen(), left = fit.filter(v => !seen.includes(v.id));
    if (!left.length) { seen = seen.filter(id => id === imanNow?.id); left = fit.filter(v => !seen.includes(v.id)); }
    imanNow = left[Math.floor(Math.random() * left.length)];
    localStorage.setItem('imanSeen', JSON.stringify([...seen, imanNow.id]));
    imanDraw(); scrollTo(0, 0);
  },
});
