'use strict';
// Зикры: сказал вслух, нажал, и картина меняется. Награды только из достоверных хадисов, без выдуманных чисел.
const ZIKR = [
  {id: 'palm', i: '🌴', ar: 'سُبْحَانَ اللَّهِ الْعَظِيمِ وَبِحَمْدِهِ', t: 'СубханАллахиль-Азыми ва бихамдих', m: 'Пречист Аллах Великий, и хвала Ему', h: 'Кто это скажет, тому сажают пальму в Раю.', src: 'ат-Тирмизи, 3464', scene: 'ground', items: ['🌴'], unit: 'Пальм в саду', goal: 33},
  {id: 'trees', i: '🌳', ar: 'سُبْحَانَ اللَّهِ وَالْحَمْدُ لِلَّهِ وَلَا إِلَهَ إِلَّا اللَّهُ وَاللَّهُ أَكْبَرُ', t: 'СубханАллах, валь-хамду лиЛлях, ва ля иляха илля-Ллах, ва-Ллаху акбар', m: 'Пречист Аллах, хвала Аллаху, нет бога, кроме Аллаха, Аллах велик', h: 'За каждое из этих слов тебе сажают дерево в Раю.', src: 'Ибн Маджа, 3807', scene: 'ground', items: ['🌳', '🌲', '🌳', '🌿'], unit: 'Деревьев в саду', goal: 33},
  {id: 'treasure', i: '💎', ar: 'لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ', t: 'Ля хауля ва ля куввата илля биЛлях', m: 'Нет силы и мощи ни у кого, кроме как от Аллаха', h: 'Это одно из сокровищ Рая.', src: 'аль-Бухари, 6384', scene: 'ground', items: ['💎'], unit: 'Сказано раз', goal: 33},
  {id: 'sea', i: '🌊', ar: 'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ', t: 'СубханАллахи ва бихамдих', m: 'Пречист Аллах, и хвала Ему', h: 'Кто скажет это сто раз за день, тому прощаются грехи, даже если их как пены морской.', src: 'аль-Бухари, 6405', scene: 'sea', unit: 'Сказано раз', goal: 100},
  {id: 'scale', i: '⚖️', ar: 'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ سُبْحَانَ اللَّهِ الْعَظِيمِ', t: 'СубханАллахи ва бихамдих, субханАллахиль-Азым', m: 'Пречист Аллах, и хвала Ему, пречист Аллах Великий', h: 'Два слова: лёгкие для языка, тяжёлые на Весах, любимые у Милостивого.', src: 'аль-Бухари, 6406', scene: 'scale', unit: 'Сказано раз', goal: 33},
  {id: 'shield', i: '🛡️', ar: 'لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ', t: 'Ля иляха илля-Ллаху вахдаху ля шарика лях, ляхуль-мульку ва ляхуль-хамду ва хува аля кулли шайин кадир', m: 'Нет бога, кроме одного Аллаха, у Него нет сотоварища. Ему власть и хвала, и Он над всем мощен', h: 'Сто раз за день: как освободить десять рабов, сто добрых дел записано, сто плохих стёрто, и защита от шайтана до вечера.', src: 'аль-Бухари, 3293', scene: 'ring', unit: 'Сказано раз', goal: 100},
  {id: 'salawat', i: '🌟', ar: 'اللَّهُمَّ صَلِّ عَلَى مُحَمَّدٍ', t: 'Аллахумма салли аля Мухаммад', m: 'О Аллах, благослови Мухаммада ﷺ', h: 'Кто один раз попросит благословения для Пророка ﷺ, того Аллах благословит десять раз.', src: 'Муслим, 408', scene: 'sky', items: ['🌟'], unit: 'Сказано раз', goal: 33},
  {id: 'rain', i: '🌧️', ar: 'أَسْتَغْفِرُ اللَّهَ', t: 'Астагфируллах', m: 'Прошу у Аллаха прощения', h: 'Пророк ﷺ каялся по сто раз в день. А Нух, мир ему, говорил своему народу: просите прощения, и Он пошлёт вам обильный дождь.', src: 'Муслим, 2702; Коран, 71:10–11', scene: 'ground', rain: true, items: ['🌷', '🌼', '🌱', '🌸'], unit: 'Сказано раз', goal: 100},
  {id: 'thousand', i: '⭐', ar: 'سُبْحَانَ اللَّهِ', t: 'СубханАллах', m: 'Пречист Аллах', h: 'Сто раз: записывается тысяча добрых дел или стирается тысяча плохих.', src: 'Муслим, 2698', scene: 'sky', items: ['⭐', '✨'], unit: 'Сказано раз', goal: 100},
  {id: 'hamd', i: '🤲', ar: 'الْحَمْدُ لِلَّهِ', t: 'Альхамдулиллях', m: 'Хвала Аллаху', h: 'Эти слова наполняют Весы.', src: 'Муслим, 223', scene: 'scale', unit: 'Сказано раз', goal: 33},
];
const store = (k, d) => { try { return Object.assign(d, JSON.parse(localStorage.getItem(k))); } catch { return d; } };
const zk = store('zikr', {cur: 'palm', goal: 33, n: 0, all: {}, day: '', today: 0});
const zNow = () => ZIKR.find(z => z.id === zk.cur) || ZIKR[0];
const zTotal = () => Object.values(zk.all).reduce((a, b) => a + b, 0);
const zSave = () => localStorage.setItem('zikr', JSON.stringify(zk));
function touchDay() { // день засчитан, даже если открыт только зикр или история
  const s = Object.assign({done: {}, names: {}, days: [], voice: 'g1'}, readState()), d = dayStr();
  if (s.days.includes(d)) return;
  s.days.push(d);
  localStorage.setItem('deenState', JSON.stringify(s));
  if (deen?.state && !deen.state.days.includes(d)) deen.state.days.push(d);
}
function zScene(z, all, fresh) {
  const frac = x => x - Math.floor(x);
  if (z.scene === 'sea') {
    const left = all && !(all % 100) ? 0 : 100 - all % 100;
    return `<div class="zs sea">${Array.from({length: left}, (_, i) => `<i style="left:${frac(i * 0.7549) * 96}%;top:${34 + frac(i * 0.5698) * 60}%;--s:${8 + i % 5 * 4}px"></i>`).join('')}<b>${left ? '' : '🌅'}</b></div>`;
  }
  if (z.scene === 'scale') {
    const k = all && !(all % 33) ? 33 : all % 33, turn = 14 - k / 33 * 28;
    const pan = (x, full) => `<g transform="rotate(${-turn} ${x} 60)"><path d="M${x} 60l-34 62h68z" fill="none" stroke="var(--g1)" stroke-width="2"/><path d="M${x - 40} 122h80a40 22 0 0 1-80 0z" fill="var(--g3)"/>${full}</g>`;
    const orbs = Array.from({length: k}, (_, i) => `<circle cx="${230 - 27 + i % 7 * 9}" cy="${117 - Math.floor(i / 7) * 9}" r="5" fill="#ffe9a8"${i === k - 1 && fresh ? ' class="new"' : ''}/>`).join('');
    return `<div class="zs"><svg viewBox="0 0 320 200" aria-hidden="true"><path d="M160 40v140M120 184h80" stroke="var(--g1)" stroke-width="7" stroke-linecap="round"/><g class="beam" transform="rotate(${-turn} 160 60)"><path d="M90 60h140" stroke="var(--g2)" stroke-width="6" stroke-linecap="round"/>${pan(90, '<circle cx="90" cy="112" r="9" fill="#0006"/>')}${pan(230, orbs)}</g></svg></div>`;
  }
  if (z.scene === 'ring') {
    const k = all && !(all % 100) ? 100 : all % 100;
    return `<div class="zs mid"><div class="shield${k === 100 ? ' full' : ''}" style="--p:${k}%"><b>🛡️</b><span>${k}%</span></div></div>`;
  }
  const per = z.items.length > 3 && !z.rain ? 4 : 1, count = all * per, page = count ? Math.floor((count - 1) / 40) : 0, here = count - page * 40;
  const things = Array.from({length: here}, (_, i) => {
    const y = z.scene === 'sky' ? 4 + frac(i * 0.5698 + 0.1) * 62 : 42 + frac(i * 0.5698 + 0.3) * 44, size = z.scene === 'sky' ? 18 + i % 4 * 5 : 16 + (y - 42) * 0.62;
    return `<i class="${i >= here - per && fresh ? 'new' : ''}" style="left:${3 + frac(i * 0.7549 + 0.5) * 88}%;top:${y}%;font-size:${size}px;z-index:${Math.round(y)}">${z.items[i % z.items.length]}</i>`;
  }).join('');
  const drops = z.rain && fresh ? Array.from({length: 16}, (_, i) => `<u style="left:${i * 6.3 + 2}%;animation-delay:${i % 5 * 60}ms"></u>`).join('') : '';
  return `<div class="zs ${z.scene}">${drops}${things}${page ? `<em>${z.scene === 'sky' ? 'Небо' : 'Сад'} ${page + 1}</em>` : ''}</div>`;
}
function zikrHtml(fresh) {
  const z = zNow(), all = zk.all[z.id] || 0, done = zk.n >= zk.goal;
  return `<div class="zpick">${ZIKR.map(x => `<button class="${x.id === z.id ? 'on' : ''}" data-act="zPick" data-id="${x.id}" aria-label="${x.t}">${x.i}</button>`).join('')}</div>
  <div id="zscene">${zScene(z, all, fresh)}</div>
  <p class="hint zcount"><span>${z.unit}: <b>${all * (z.id === 'trees' ? 4 : 1)}</b></span><span>Сегодня: <b>${zk.day === dayStr() ? zk.today : 0}</b></span></p>
  <button class="ztap${done ? ' done' : ''}" data-act="zTap"><em dir="rtl" lang="ar">${z.ar}</em><b>${z.t}</b><q>${z.m}</q><strong>${zk.n}<small> / ${zk.goal}</small></strong><span>${done ? '✓ готово, нажми ещё раз' : 'Скажи и нажми'}</span></button>
  <div class="zinfo"><p class="reward">${z.i} <span>${z.h}</span></p><small>${z.src}</small></div>
  <div class="chips">${[33, 99, 100].map(g => `<button class="${zk.goal === g ? 'on' : ''}" data-act="zGoal" data-id="${g}">${g}</button>`).join('')}<input id="zown" type="number" min="1" max="100000" inputmode="numeric" placeholder="своё" aria-label="Своя цель" value="${[33, 99, 100].includes(zk.goal) ? '' : zk.goal}"></div>
  <div class="row"><button data-act="zMinus">− 1</button><button data-act="zReset">↺ Сначала</button></div>
  <p class="hint">Картинки только напоминают о хадисе. Настоящую награду знает и даёт один Аллах.</p>`;
}
const zikrPage = (el, fresh) => { const b = el.querySelector('.zpick'), x = b?.scrollLeft; el.innerHTML = zikrHtml(fresh); if (b) el.querySelector('.zpick').scrollLeft = x; };
Object.assign(ACT, {
  zPick: id => { zk.cur = id; zk.n = 0; zk.goal = zNow().goal; zSave(); zikrPage($('#zikr')); },
  zTap: () => {
    if (zk.day !== dayStr()) Object.assign(zk, {day: dayStr(), today: 0});
    if (zk.n >= zk.goal) zk.n = 0;
    zk.n++; zk.today++; zk.all[zk.cur] = (zk.all[zk.cur] || 0) + 1;
    navigator.vibrate?.(zk.n === zk.goal ? [200, 100, 200] : 15);
    zSave(); touchDay(); zikrPage($('#zikr'), true);
  },
  zMinus: () => { if (!zk.n) return; zk.n--; zk.today = Math.max(0, zk.today - 1); zk.all[zk.cur] = Math.max(0, (zk.all[zk.cur] || 0) - 1); zSave(); zikrPage($('#zikr')); },
  zReset: () => { zk.n = 0; zSave(); zikrPage($('#zikr')); },
  zGoal: g => { zk.goal = +g; zk.n = 0; zSave(); zikrPage($('#zikr')); },
});
document.addEventListener('change', e => { if (e.target.id === 'zown' && +e.target.value >= 1) ACT.zGoal(Math.min(100000, Math.floor(+e.target.value))); });
