'use strict';
// Языки. Программа написана по-русски, а здесь готовый текст на экране заменяется по словарю (lang.txt, names-lang.txt).
// В строках словаря {0}, {1} — места для чисел и слов. Чего нет в словаре, остаётся по-русски. data-raw не трогаем.
const LANGS = [['ru', 'Русский'], ['en', 'English'], ['tr', 'Türkçe'], ['az', 'Azərbaycan']], SPEAK = {ru: 'ru-RU', en: 'en-US', tr: 'tr-TR', az: 'az-AZ'};
let langAsk = false; // первый вход: спросить язык
const LANG = (() => {
  const saved = localStorage.getItem('lang');
  if (LANGS.some(l => l[0] === saved)) return saved;
  if (localStorage.getItem('deenState') || localStorage.getItem('nzSet2')) return 'ru'; // приложением уже пользовались
  langAsk = true;
  const code = (navigator.language || 'ru').slice(0, 2);
  return LANGS.some(l => l[0] === code) ? code : 'en';
})();
document.documentElement.lang = LANG;
document.title = {ru: 'Ислам', tr: 'İslam', az: 'İslam'}[LANG] || 'Islam';
document.querySelector('meta[name=apple-mobile-web-app-title]').content = document.title; // имя значка на экране
function langFirst() { // выше всех тот язык, на котором сам телефон
  if (!langAsk) return;
  const box = document.createElement('div');
  box.id = 'langask'; box.dataset.raw = ''; box.setAttribute('role', 'dialog');
  box.innerHTML = `<img src="icon-192.png" alt=""><p>Choose your language<br>Dilinizi seçin<br>Выберите язык</p>${[...LANGS].sort((a, b) => (b[0] === LANG) - (a[0] === LANG)).map(([id, t]) => `<button class="${id === LANG ? 'gold' : ''}" data-act="lang" data-id="${id}">${t}</button>`).join('')}`;
  document.body.append(box);
}
const words = {map: {}, rules: [], cache: new Map()};
function tr(text) {
  const s = text.trim().replace(/\s+/g, ' ');
  if (!/[а-яё]/i.test(s)) return text;
  if (words.cache.has(s)) return text.replace(text.trim(), () => words.cache.get(s));
  let out = words.map[s];
  if (out === undefined) for (const [re, to] of words.rules) { const m = re.exec(s); if (m) { out = to.replace(/\{(\d)\}/g, (_, i) => tr(m[+i + 1])); break; } }
  out ??= s;
  if (words.cache.size > 3000) words.cache.clear();
  words.cache.set(s, out);
  return text.replace(text.trim(), () => out);
}
function trNode(n) {
  if (n.nodeType === 3) { if (!n.parentElement?.closest('[data-raw],textarea,script,style')) { const t = tr(n.nodeValue); if (t !== n.nodeValue) n.nodeValue = t; } return; }
  if (n.nodeType !== 1 || n.matches('script,style')) return;
  for (const a of ['placeholder', 'aria-label', 'title', 'data-label']) { const v = n.getAttribute(a); if (v) { const t = tr(v); if (t !== v) n.setAttribute(a, t); } }
  n.childNodes.forEach(trNode);
}
async function langStart() {
  if (LANG === 'ru') return;
  const all = await json('data/lang.json'), i = LANGS.findIndex(l => l[0] === LANG) - 1;
  for (const [ru, row] of Object.entries(all)) {
    if (!ru.includes('{')) { words.map[ru] = row[i]; continue; }
    words.rules.push([new RegExp('^' + ru.replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace(/\{\d\}/g, '(.+?)') + '$'), row[i]]);
  }
  words.rules.sort((a, b) => b[0].source.length - a[0].source.length); // сначала самые точные
  trNode(document.body);
  new MutationObserver(list => { for (const m of list) { if (m.type === 'characterData') trNode(m.target); else m.addedNodes.forEach(trNode); } }).observe(document.body, {childList: true, subtree: true, characterData: true});
}
ACT.lang = id => { localStorage.setItem('lang', id); location.reload(); };
