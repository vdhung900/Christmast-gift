const PARAS = [
  'Thêm 1 ngày lễ nữa anh đón cùng em.',
  'Chúc em iu một mùa Giáng sinh an lành và ấm áp.',
  'Mong mọi điều ước của em trong đêm Giáng sinh đều trở thành hiện thực còn điều ước của anh là có chuyện gì hay khó khăn gì ta cũng sẽ cùng nhau vượt qua được mặc dù dạo gần đây có hơi trục trặc chút xíu.',
  'Anh iu em nhớ em nhìu 🥺'
].map(s => s.normalize('NFC'));
const EMPHASIS = [
  'Thêm 1 ngày lễ nữa anh đón cùng em',
  'có chuyện gì hay khó khăn gì ta cũng sẽ cùng nhau vượt qua được',
  'Anh iu em nhớ em nhìu'
].map(s => s.normalize('NFC'));

const seg = (typeof Intl !== 'undefined' && Intl.Segmenter) ? new Intl.Segmenter('vi', { granularity: 'grapheme' }) : null;
const graphemes = s => seg ? Array.from(seg.segment(s), x => x.segment) : Array.from(s);

let root, env, card, scroller, textEl, stageEl;
let timers = new Set(), raf = 0, anims = [];
let chars = [], ems = [], writeStart = 0, writeIdx = 0, emIdx = 0;
let opened = false, writing = false, doneEmitted = false, lastScrollCheck = 0;

const later = (fn, ms) => { const id = setTimeout(() => { timers.delete(id); fn(); }, ms); timers.add(id); return id; };
const cls = (c, on = true) => root.classList.toggle(c, on);
const fx = (x, y, o) => { try { App.fx && App.fx.burst(x, y, o); } catch (e) {} };

/* ---------- build letter text ---------- */
function build() {
  textEl.textContent = '';
  chars = []; ems = [];
  let t = 0;
  const jitter = () => 34 + Math.random() * 22;
  PARAS.forEach((para, pi) => {
    const p = document.createElement('p');
    p.className = 'lt-p';
    // split paragraph into [text, isEm] segments
    const segs = [];
    let rest = para;
    while (rest.length) {
      let hit = null;
      for (const e of EMPHASIS) { const i = rest.indexOf(e); if (i >= 0 && (!hit || i < hit.i)) hit = { i, e }; }
      if (!hit) { segs.push([rest, false]); break; }
      if (hit.i > 0) segs.push([rest.slice(0, hit.i), false]);
      segs.push([hit.e, true]);
      rest = rest.slice(hit.i + hit.e.length);
    }
    segs.forEach(([txt, isEm]) => {
      const host = isEm ? document.createElement('span') : p;
      if (isEm) { host.className = 'lt-em'; p.appendChild(host); }
      const parts = txt.split(/( )/);
      parts.forEach(part => {
        if (!part) return;
        if (part === ' ') { host.appendChild(document.createTextNode(' ')); t += 30; return; }
        const w = document.createElement('span');
        w.className = 'lt-w';
        graphemes(part).forEach(g => {
          const c = document.createElement('span');
          c.className = 'lt-c';
          c.textContent = g;
          w.appendChild(c);
          t += jitter();
          chars.push({ el: c, t });
          if (g === ',') t += 240;
          else if (g === '.' || g === '!' || g === '?') t += 480;
        });
        host.appendChild(w);
      });
      if (isEm) ems.push({ el: host, t: t + 120 });
    });
    textEl.appendChild(p);
    t += pi < PARAS.length - 1 ? 650 : 0;
  });
}

/* ---------- typing loop ---------- */
function tick(now) {
  raf = 0;
  if (!writing) return;
  const el = now - writeStart;
  let last = null;
  while (writeIdx < chars.length && chars[writeIdx].t <= el) { last = chars[writeIdx].el; last.classList.add('on'); writeIdx++; }
  while (emIdx < ems.length && ems[emIdx].t <= el) { ems[emIdx].el.classList.add('lit'); emIdx++; }
  if (last && now - lastScrollCheck > 140) { lastScrollCheck = now; follow(last); }
  if (writeIdx >= chars.length && emIdx >= ems.length) { finishWriting(); return; }
  raf = requestAnimationFrame(tick);
}
function follow(el) {
  const bottom = el.offsetTop + el.offsetHeight + 34;
  const view = scroller.scrollTop + scroller.clientHeight;
  if (bottom > view) scroller.scrollTo({ top: bottom - scroller.clientHeight + 24, behavior: App.reduced ? 'auto' : 'smooth' });
}
function startWriting() {
  if (App.reduced) { revealAll(); return; }
  writing = true; cls('is-writing');
  writeStart = performance.now(); writeIdx = 0; emIdx = 0;
  raf = requestAnimationFrame(tick);
}
function revealAll() {
  writing = false; if (raf) cancelAnimationFrame(raf), raf = 0;
  root.classList.add('lt-all');
  textEl.classList.add('lt-all');
  chars.forEach(c => c.el.classList.add('on'));
  ems.forEach(e => e.el.classList.add('lit'));
  writeIdx = chars.length; emIdx = ems.length;
  finishWriting(true);
}
function finishWriting(fast) {
  writing = false; cls('is-writing', false);
  later(() => { cls('is-sign1'); scrollEnd(); }, fast ? 150 : 500);
  later(() => { cls('is-sign2'); scrollEnd(); }, fast ? 650 : 1500);
  later(() => {
    if (doneEmitted || App.stage !== 'letter') return;
    doneEmitted = true;
    App.emit('letter:done');
  }, fast ? 1700 : 3200);
}
function scrollEnd() { scroller.scrollTo({ top: scroller.scrollHeight, behavior: App.reduced ? 'auto' : 'smooth' }); }

/* ---------- opening choreography ---------- */
function open() {
  if (opened || App.stage !== 'intro') return;
  opened = true;
  App.emit('envelope:open');
  App.go('opening');
  const R = App.reduced;
  const k = R ? 0.35 : 1;
  cls('is-opening'); cls('is-press');
  const er = () => env.getBoundingClientRect();

  later(() => {
    cls('is-press', false); cls('is-crack');
    const r = er();
    fx(r.left + r.width / 2, r.top + r.height * .54, { kinds: ['spark', 'heart'], count: 14, power: .6, size: .8 });
  }, 160 * k);
  later(() => cls('is-flap'), 520 * k);
  later(() => cls('is-flap-back'), 980 * k);
  later(() => {
    const r = er(), x = r.left + r.width / 2, y = r.top + r.height * .12;
    fx(x, y, { kinds: ['spark', 'star'], count: 40, angle: -Math.PI / 2, spread: Math.PI * .9, power: 1.2 });
    later(() => fx(x, y + 10, { kinds: ['heart', 'snow', 'heart'], count: 22, angle: -Math.PI / 2, spread: Math.PI * 1.3, power: .85, gravity: -.05 }), 160);
  }, 1150 * k);
  later(() => cls('is-slide'), 1250 * k);
  later(handoff, 2350 * k);
}

function handoff() {
  const paper = root.querySelector('.lt-paper');
  const from = paper.getBoundingClientRect();
  cls('is-card');
  card.style.transform = 'none';
  const to = card.getBoundingClientRect();
  card.style.transform = '';
  paper.style.opacity = '0';
  cls('is-sink');
  const dx = from.left - to.left, dy = from.top - to.top, sx = from.width / to.width, sy = from.height / to.height;
  const dur = App.reduced ? 1 : 1150;
  if (card.animate) {
    const a = card.animate([
      { transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})` },
      { transform: 'none' }
    ], { duration: dur, easing: 'cubic-bezier(.22,1,.36,1)' });
    anims.push(a);
  }
  later(() => {
    App.go('letter');
    cls('is-content');
    later(() => cls('is-title'), 120);
    later(startWriting, App.reduced ? 400 : 1700);
  }, dur * .82);
}

/* ---------- reset ---------- */
function reset() {
  timers.forEach(clearTimeout); timers.clear();
  if (raf) cancelAnimationFrame(raf), raf = 0;
  anims.forEach(a => { try { a.cancel(); } catch (e) {} }); anims = [];
  opened = false; writing = false; doneEmitted = false;
  // drop all state instantly
  root.className = 'lt-root lt-hard';
  root.querySelector('.lt-paper').style.opacity = '';
  textEl.classList.remove('lt-all');
  build();
  scroller.scrollTop = 0;
  void root.offsetWidth;
  root.classList.remove('lt-hard');
  requestAnimationFrame(() => requestAnimationFrame(() => cls('is-in')));
}

App.register('letter', {
  init() {
    root = document.getElementById('lt-root');
    env = document.getElementById('lt-envelope');
    card = root.querySelector('.lt-card');
    scroller = root.querySelector('.lt-scroll');
    textEl = root.querySelector('.lt-text');
    stageEl = root.querySelector('.lt-stage');
    build();
    env.addEventListener('click', open);
    card.addEventListener('click', () => { if (writing) revealAll(); });
    App.on('reset', reset);
    const go = () => requestAnimationFrame(() => requestAnimationFrame(() => cls('is-in')));
    if (document.fonts && document.fonts.ready) Promise.race([document.fonts.ready, App.wait(1200)]).then(go); else go();
  }
});
