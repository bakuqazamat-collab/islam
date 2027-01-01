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
// Флаги рисуем сами: на Windows и части телефонов флажков-смайликов нет
const FLAGS = {
  ru: '<path fill="#fff" d="M0 0h60v40H0z"/><path fill="#0039a6" d="M0 13.3h60V40H0z"/><path fill="#d52b1e" d="M0 26.7h60V40H0z"/>',
  en: '<path fill="#012169" d="M0 0h60v40H0z"/><path stroke="#fff" stroke-width="8" d="M0 0l60 40M60 0L0 40"/><path stroke="#c8102e" stroke-width="3" d="M0 0l60 40M60 0L0 40"/><path stroke="#fff" stroke-width="13" d="M30 0v40M0 20h60"/><path stroke="#c8102e" stroke-width="8" d="M30 0v40M0 20h60"/>',
  tr: '<path fill="#e30a17" d="M0 0h60v40H0z"/><circle cx="21" cy="20" r="10" fill="#fff"/><circle cx="23.5" cy="20" r="8" fill="#e30a17"/><polygon fill="#fff" points="30.50,20.00 33.92,18.85 33.95,15.24 36.10,18.15 39.55,17.06 37.45,20.00 39.55,22.94 36.10,21.85 33.95,24.76 33.92,21.15"/>',
  az: '<path fill="#00b5e2" d="M0 0h60v13.4H0z"/><path fill="#ef3340" d="M0 13.3h60v13.4H0z"/><path fill="#509e2f" d="M0 26.7h60V40H0z"/><circle cx="28" cy="20" r="6" fill="#fff"/><circle cx="29.8" cy="20" r="5" fill="#ef3340"/><polygon fill="#fff" points="38.40,20.00 36.44,20.80 37.26,22.76 35.30,21.94 34.50,23.90 33.70,21.94 31.74,22.76 32.56,20.80 30.60,20.00 32.56,19.20 31.74,17.24 33.70,18.06 34.50,16.10 35.30,18.06 37.26,17.24 36.44,19.20"/>',
};
const flagsHtml = () => `${LANGS.map(([id, t]) => `<button class="${id === LANG ? 'on' : ''}" data-act="lang" data-id="${id}" lang="${id}" aria-label="${t}" aria-pressed="${id === LANG}"><svg viewBox="0 0 60 40" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${FLAGS[id]}</svg></button>`).join('')}`;
ACT.lang = id => { localStorage.setItem('lang', id); if (id !== LANG || langAsk) location.reload(); };
$('#flags').innerHTML = flagsHtml();
