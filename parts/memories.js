/* ===== CHỈNH Ở ĐÂY =====
   Ngày bắt đầu yêu nhau (giờ Việt Nam).
   Ảnh: chép ảnh vào thư mục photos/ cạnh index.html, đặt tên 1.jpg, 2.jpg, ...
   rồi ghi chú thích (có thể để trống). Ảnh nào không có file sẽ tự ẩn. */
const LOVE_START = '2026-07-28T00:00:00+07:00';
const PHOTOS = [
  { src: 'photos/8.jpg', caption: '' },
  { src: 'photos/1.jpg', caption: '' },
  { src: 'photos/2.jpg', caption: '' },
  { src: 'photos/3.jpg', caption: '' },
  { src: 'photos/4.jpg', caption: '' },
  { src: 'photos/5.jpg', caption: '' },
  { src: 'photos/6.jpg', caption: '' },
  { src: 'photos/7.jpg', caption: '' },
  { src: 'photos/9.jpg', caption: '' },
  { src: 'photos/10.jpg', caption: '' },
];
/* ======================== */

const START = new Date(LOVE_START).getTime();
const TILTS = [-3.2, 2.4, -1.6, 3, -2.6, 1.8, -2.2, 2.8];
let root, track, scroller, lb, lbImg, lbCap, nums = {}, last = {};
let tickId = 0, timers = [], loaded = 0, settled = 0, built = false;
const later = (fn, ms) => { const id = setTimeout(fn, ms); timers.push(id); return id; };
const pad = n => String(n).padStart(2, '0');

function buildPhotos() {
  if (built) return;
  built = true;
  const demo = /[?&]mau\b/.test(location.search);
  root.classList.toggle('mm-demo', demo);
  PHOTOS.forEach((p, i) => {
    const li = document.createElement('li');
    li.className = 'mm-photo mm-missing';
    li.style.setProperty('--i', i);
    li.style.setProperty('--r', TILTS[i % TILTS.length] + 'deg');
    li.innerHTML =
      '<span class="mm-swing"><span class="mm-clip"></span><span class="mm-frame">' +
      '<span class="mm-media"><img class="mm-pic" alt="" decoding="async"></span>' +
      '<span class="mm-cap"></span></span></span>';
    const img = li.querySelector('.mm-pic');
    li.querySelector('.mm-media').dataset.hint = 'Ảnh ' + (i + 1) + '\n' + p.src;
    li.querySelector('.mm-cap').textContent = p.caption || '';
    img.alt = p.caption || 'Ảnh kỷ niệm ' + (i + 1);
    const done = ok => {
      settled++;
      if (ok) {
        loaded++; li.classList.remove('mm-missing');
        // frame follows the photo's own shape (portrait / landscape / square), clamped
        const ar = img.naturalWidth / img.naturalHeight || .8;
        li.style.setProperty('--ar', Math.min(1.6, Math.max(.66, ar)).toFixed(3));
      }
      if (settled === PHOTOS.length) finishLoading(demo);
    };
    img.addEventListener('load', () => done(true), { once: true });
    img.addEventListener('error', () => done(false), { once: true });
    img.src = p.src;
    li.addEventListener('click', () => { if (!li.classList.contains('mm-missing')) openLightbox(img.src, p.caption); });
    track.appendChild(li);
  });
  if (!PHOTOS.length) finishLoading(demo);
}
function finishLoading(demo) {
  const shown = demo ? PHOTOS.length : loaded;
  root.classList.toggle('mm-single', shown <= 1);
  root.querySelector('.mm-gallery').hidden = shown === 0;
}

function openLightbox(src, cap) {
  lbImg.src = src; lbImg.alt = cap || 'Ảnh kỷ niệm';
  lbCap.textContent = cap || '';
  lb.classList.add('open');
}
function closeLightbox() { lb.classList.remove('open'); }

/* ---------- counter ---------- */
function render() {
  let s = Math.max(0, Math.floor((Date.now() - START) / 1000));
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
