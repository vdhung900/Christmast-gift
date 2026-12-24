/* ===== CHỈNH Ở ĐÂY =====
   Ngày bắt đầu yêu nhau (giờ Việt Nam).
   Ảnh: chạy `python3 photos.py <thư-mục-ảnh>` để tự sắp theo ngày chụp và cập nhật danh sách này,
   hoặc tự sửa tay. `ar` là tỉ lệ rộng/cao của ảnh; `caption` là chú thích (có thể để trống). */
const LOVE_START = '2026-07-28T00:00:00+07:00';
// Ảnh đầu tiên trong danh sách luôn đứng đầu; các ảnh còn lại được xáo ngẫu nhiên mỗi lần mở.
const PHOTOS = [
  { src: 'photos/p00.jpg', ar: 1.0, caption: '' },
  { src: 'photos/p01.jpg', ar: 1.5, caption: '' },
  { src: 'photos/p02.jpg', ar: 1.5, caption: '' },
  { src: 'photos/p03.jpg', ar: 1.5, caption: '' },
  { src: 'photos/p04.jpg', ar: 1.489, caption: '' },
  { src: 'photos/p05.jpg', ar: 1.5, caption: '' },
  { src: 'photos/p06.jpg', ar: 1.5, caption: '' },
  { src: 'photos/p07.jpg', ar: 1.5, caption: '' },
  { src: 'photos/p08.jpg', ar: 0.75, caption: '' },
  { src: 'photos/p09.jpg', ar: 0.672, caption: '' },
  { src: 'photos/p10.jpg', ar: 0.667, caption: '' },
  { src: 'photos/p11.jpg', ar: 0.667, caption: '' },
  { src: 'photos/p12.jpg', ar: 0.75, caption: '' },
  { src: 'photos/p13.jpg', ar: 1.333, caption: '' },
  { src: 'photos/p14.jpg', ar: 1.333, caption: '' },
  { src: 'photos/p15.jpg', ar: 0.75, caption: '' },
  { src: 'photos/p16.jpg', ar: 0.75, caption: '' },
  { src: 'photos/p17.jpg', ar: 0.75, caption: '' },
  { src: 'photos/p18.jpg', ar: 1.333, caption: '' },
  { src: 'photos/p19.jpg', ar: 0.667, caption: '' },
  { src: 'photos/p20.jpg', ar: 0.667, caption: '' },
  { src: 'photos/p21.jpg', ar: 0.667, caption: '' },
  { src: 'photos/p22.jpg', ar: 0.667, caption: '' },
  { src: 'photos/p23.jpg', ar: 1.489, caption: '' },
  { src: 'photos/p24.jpg', ar: 0.75, caption: '' },
  { src: 'photos/p25.jpg', ar: 1.5, caption: '' },
  { src: 'photos/p26.jpg', ar: 1.5, caption: '' },
  { src: 'photos/p27.jpg', ar: 1.5, caption: '' },
  { src: 'photos/p28.jpg', ar: 1.5, caption: '' },
  { src: 'photos/p29.jpg', ar: 1.5, caption: '' },
  { src: 'photos/p30.jpg', ar: 0.75, caption: '' },
  { src: 'photos/p31.jpg', ar: 1.0, caption: '' },
  { src: 'photos/p32.jpg', ar: 1.0, caption: '' },
  { src: 'photos/p33.jpg', ar: 1.0, caption: '' },
  { src: 'photos/p34.jpg', ar: 1.0, caption: '' },
  { src: 'photos/p35.jpg', ar: 1.0, caption: '' },
  { src: 'photos/p36.jpg', ar: 1.0, caption: '' },
  { src: 'photos/p37.jpg', ar: 1.5, caption: '' },
  { src: 'photos/p38.jpg', ar: 1.0, caption: '' },
  { src: 'photos/p39.jpg', ar: 1.0, caption: '' },
  { src: 'photos/p40.jpg', ar: 1.0, caption: '' },
  { src: 'photos/p41.jpg', ar: 1.0, caption: '' },
  { src: 'photos/p42.jpg', ar: 1.0, caption: '' },
  { src: 'photos/p43.jpg', ar: 0.667, caption: '' },
  { src: 'photos/p44.jpg', ar: 0.667, caption: '' },
];
/* ======================== */

const START = new Date(LOVE_START).getTime();
const TILTS = [-3.2, 2.4, -1.6, 3, -2.6, 1.8, -2.2, 2.8];
const EAGER = 4;   // photos loaded right away; the rest load as she swipes
let root, track, scroller, lb, lbImg, lbCap, nums = {}, last = {};
let tickId = 0, timers = [], built = false, io = null;
const later = (fn, ms) => { const id = setTimeout(fn, ms); timers.push(id); return id; };
const pad = n => String(n).padStart(2, '0');
const clampAr = ar => Math.min(1.6, Math.max(.66, ar || .8)).toFixed(3);

function buildPhotos() {
  if (built) return;
  built = true;
  root.classList.toggle('mm-demo', /[?&]mau\b/.test(location.search));
  root.classList.toggle('mm-single', PHOTOS.length <= 1);
  root.querySelector('.mm-gallery').hidden = PHOTOS.length === 0;
  const rest = PHOTOS.slice(1);
  for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
  const list = PHOTOS.slice(0, 1).concat(rest);
  // only frames on screen sway, so 40+ photos stay cheap on a phone
  io = 'IntersectionObserver' in window
    ? new IntersectionObserver(es => es.forEach(e => e.target.classList.toggle('mm-vis', e.isIntersecting)), { root: scroller, rootMargin: '0px 200px' })
    : null;
  list.forEach((p, i) => {
    const li = document.createElement('li');
    li.className = 'mm-photo' + (io ? '' : ' mm-vis');
    li.style.setProperty('--i', Math.min(i, 6));
    li.style.setProperty('--s', i);
    li.style.setProperty('--r', TILTS[i % TILTS.length] + 'deg');
    li.style.setProperty('--ar', clampAr(p.ar));
    li.innerHTML =
      '<span class="mm-swing"><span class="mm-clip"></span><span class="mm-frame">' +
      '<span class="mm-media"><img class="mm-pic" alt="" decoding="async"></span>' +
      '<span class="mm-cap"></span></span></span>';
    const img = li.querySelector('.mm-pic');
    li.querySelector('.mm-media').dataset.hint = 'Ảnh ' + (i + 1) + '\n' + p.src;
    li.querySelector('.mm-cap').textContent = p.caption || '';
    img.alt = p.caption || 'Ảnh kỷ niệm ' + (i + 1);
    if (i >= EAGER) img.loading = 'lazy';
    img.addEventListener('load', () => { if (!p.ar) li.style.setProperty('--ar', clampAr(img.naturalWidth / img.naturalHeight)); }, { once: true });
    img.addEventListener('error', () => li.classList.add('mm-missing'), { once: true });
    img.src = p.src;
    li.addEventListener('click', () => { if (!li.classList.contains('mm-missing')) openLightbox(img.src, p.caption); });
    track.appendChild(li);
    if (io) io.observe(li);
  });
}

function openLightbox(src, cap) {
  lbImg.src = src; lbImg.alt = cap || 'Ảnh kỷ niệm';
  lbCap.textContent = cap || '';
  lb.classList.add('open');
}
function closeLightbox() { lb.classList.remove('open'); }

/* ---------- counter ---------- */
function render() {
  const s = Math.max(0, Math.floor((Date.now() - START) / 1000));
  const v = { d: String(Math.floor(s / 86400)), h: pad(Math.floor(s % 86400 / 3600)), m: pad(Math.floor(s % 3600 / 60)), s: pad(s % 60) };
  for (const k in v) {
    if (last[k] === v[k]) continue;
    const el = nums[k];
    el.textContent = v[k];
    if (last[k] !== undefined && !App.reduced) { el.classList.remove('tick'); void el.offsetWidth; el.classList.add('tick'); }
    last[k] = v[k];
  }
}
function startClock() {
  stopClock();
  const loop = () => { render(); tickId = setTimeout(loop, 1000 - (Date.now() % 1000) + 5); };
  loop();
}
function stopClock() { clearTimeout(tickId); tickId = 0; }

/* ---------- stage flow ---------- */
function show() {
  buildPhotos();
  last = {};
  startClock();
  scroller.scrollLeft = 0;
  root.classList.remove('is-leaving', 'is-swiped', 'is-nudge');
  requestAnimationFrame(() => requestAnimationFrame(() => root.classList.add('is-in')));
  // photos first; tug the strip to show it slides; then the counter; then replay
  const nudge = () => {
    if (App.reduced || root.classList.contains('is-swiped') || root.classList.contains('mm-single')) return;
    root.classList.remove('is-nudge'); void root.offsetWidth; root.classList.add('is-nudge');
  };
  later(nudge, 1700);
  later(nudge, 7500);
  later(() => root.classList.add('is-replay'), App.reduced ? 300 : 3400);
  later(() => {
    const r = root.querySelector('.mm-days').getBoundingClientRect();
    App.fx && App.fx.burst(r.left + r.width / 2, r.top + r.height / 2, { kinds: ['spark', 'star', 'heart'], count: 26, power: .8, size: .8 });
  }, 2500);
}
function replay() {
  if (root.classList.contains('is-leaving')) return;
  root.classList.add('is-leaving');
  later(() => {
    App.fx && App.fx.clear();
    App.emit('reset');
    App.go('intro');
  }, 700);
}
function reset() {
  timers.forEach(clearTimeout); timers = [];
  stopClock(); closeLightbox();
  root.classList.add('mm-hard');
  root.classList.remove('is-in', 'is-replay', 'is-leaving', 'is-swiped', 'is-nudge');
  void root.offsetWidth;
  requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove('mm-hard')));
}

App.register('memories', {
  init() {
    root = document.getElementById('mm-root');
    if (!root) return;
    track = root.querySelector('.mm-track');
    scroller = root.querySelector('.mm-scroller');
    lb = root.querySelector('.mm-lightbox');
    lbImg = root.querySelector('.mm-lb-img');
    lbCap = root.querySelector('.mm-lb-cap');
    root.querySelectorAll('.mm-num').forEach(el => { nums[el.dataset.u] = el; });
    lb.addEventListener('click', closeLightbox);
    document.addEventListener('keydown', e => { if (e.key === 'Escape') closeLightbox(); });
    scroller.addEventListener('scroll', () => { if (scroller.scrollLeft > 20) root.classList.add('is-swiped'); }, { passive: true });
    document.getElementById('mm-replay').addEventListener('click', replay);
    App.on('stage', s => { if (s === 'memories') show(); });
    App.on('reset', reset);
    document.addEventListener('visibilitychange', () => {
      if (App.stage !== 'memories') return;
      document.hidden ? stopClock() : startClock();
    });
  }
});
