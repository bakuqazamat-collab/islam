'use strict';
// Урок без готовой записи читает голос самого телефона, в момент нажатия. Готовые записи играют как раньше.
const talk = {on: false, paused: false, job: 0};
const synth = window.speechSynthesis;
const real = {start: player.start, stop: player.stop, toggle: player.toggle, paint: player.paint};
const pieces = t => t.match(/[^.!?…]+[.!?…]*[»")]*\s*/g)?.reduce((a, s) => { // короткими кусками: длинный текст браузеры обрывают
  if (a.length && (a[a.length - 1] + s).length < 180) a[a.length - 1] += s; else a.push(s);
  return a;
}, []) || [];
function sayPiece(text, lang) {
  return new Promise(done => {
    const u = new SpeechSynthesisUtterance(text);
    const voice = synth.getVoices().filter(v => v.lang.replace('_', '-').startsWith(lang.slice(0, 2))).sort((a, b) => /premium|enhanced|natural|улучш/i.test(b.name) - /premium|enhanced|natural|улучш/i.test(a.name))[0];
    if (voice) u.voice = voice;
    u.lang = lang; u.rate = voiceSpeed; u.onend = u.onerror = done;
    talk.u = u; // без ссылки браузер может потерять событие конца
    synth.speak(u);
  });
}
player.start = async function (key, steps) {
  if (this.key === key) return this.toggle();
  if (synth) { synth.cancel(); synth.speak(new SpeechSynthesisUtterance('')); } // айфон разрешает голос только сразу после нажатия
  const saved = await Promise.all(steps.map(s => typeof s === 'string' ? true : sound(s.parts))).catch(() => null);
  if (saved?.every(Boolean)) { synth?.cancel(); return real.start.call(this, key, steps); }
  if (!synth) return toast('На этом телефоне нет голоса для чтения', true);
  this.stop();
  this.key = key; talk.on = true; talk.paused = false;
  const job = ++talk.job, off = () => job !== talk.job;
  this.paint();
  const recite = steps.filter(s => typeof s === 'string');
  if (recite.length) { // сначала чтец одной записью, потом перевод и объяснение
    const file = await sound(recite).catch(() => null);
    for (const url of file ? [file.url] : recite) {
      if (off()) return;
      this.a.src = url; speedApply(this.a);
      talk.audio = true;
      await new Promise(done => { talk.done = done; this.a.play().catch(done); this.a.onerror = done; });
      talk.audio = false;
    }
  }
  for (const s of steps) {
    if (typeof s === 'string') continue;
    for (const part of s.parts) for (const p of pieces(part + ' ')) {
      if (off()) return;
      await sayPiece(LANG === 'ru' ? p : tr(p), s.voice === 'ar' ? 'ar-SA' : LANG !== 'ru' && !/[а-яё]/i.test(tr(p)) ? SPEAK[LANG] : 'ru-RU');
    }
  }
  if (!off()) this.stop();
};
const ended = player.a.onended;
player.a.onended = () => { if (talk.on) talk.done?.(); else ended(); };
player.stop = function () { talk.job++; talk.on = talk.paused = talk.audio = false; talk.done?.(); synth?.cancel(); real.stop.call(this); };
player.toggle = function () {
  if (!talk.on) return real.toggle.call(this);
  talk.paused = !talk.paused;
  if (talk.audio) { if (talk.paused) this.a.pause(); else this.a.play(); }
  else if (talk.paused) synth.pause(); else synth.resume();
  this.paint();
};
player.paint = function () {
  real.paint.call(this);
  if (talk.on) dBox.querySelectorAll('[data-say]').forEach(b => { if (b.dataset.say === this.key) b.textContent = talk.paused ? '▶ Продолжить' : '⏸ Пауза'; });
};
