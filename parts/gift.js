/* Gift: teaser box -> opening -> hearts gather into one beating heart -> messages -> finale/replay */
const GF = {
  root: null, box: null, mover: null, canvas: null, ctx: null, copy: null, replay: null, hit: null,
  timers: [], raf: 0,
  state: 'idle',            // idle | teaser | opening | heart | leaving
  teaserShown: false, opened: false,
  L: null,                  // layout
  parts: [], sprites: null, t0: 0, assembledAt: 0, heartAlpha: 0, impulse: 0, impulseAt: 0,
  boxPos: null              // {x,y} viewport centre of the opened box
};

const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const easeOutCubic = u => 1 - Math.pow(1 - u, 3);
const easeInOutCubic = u => u < .5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
const easeOutSine = u => Math.sin(u * Math.PI / 2);

function later(fn, ms){ const id = setTimeout(fn, ms); GF.timers.push(id); return id; }
function clearTimers(){ GF.timers.forEach(clearTimeout); GF.timers.length = 0; }
function cls(name, on){ GF.root.classList.toggle(name, on !== false); }

/* ---------------- heart geometry (unit space: width = 1) ---------------- */
const HEART = (() => {
  const N = 720, pts = [];
  for (let i = 0; i < N; i++){
    const t = i / N * Math.PI * 2, s = Math.sin(t);
    pts.push([16 * s * s * s, -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t))]);
  }
  let minY = Infinity, maxY = -Infinity;
  pts.forEach(p => { minY = Math.min(minY, p[1]); maxY = Math.max(maxY, p[1]); });
  const yc = (minY + maxY) / 2;
  const poly = pts.map(p => [p[0] / 32, (p[1] - yc) / 32]);   // centred bbox, width 1
  const ratio = (maxY - minY) / 32;                             // height / width

  // arc-length resampled outline
  const cum = [0];
  for (let i = 1; i <= N; i++){
    const a = poly[i - 1], b = poly[i % N];
    cum.push(cum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const per = cum[N], nOut = 66, outline = [];
  let j = 0;
  for (let k = 0; k < nOut; k++){
    const d = k / nOut * per;
    while (cum[j + 1] < d) j++;
    const f = (d - cum[j]) / (cum[j + 1] - cum[j] || 1);
    const a = poly[j], b = poly[(j + 1) % N];
    outline.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]);
  }

  const inside = (x, y) => {
    let c = false;
    for (let i = 0, k = N - 1; i < N; k = i++){
      const [xi, yi] = poly[i], [xk, yk] = poly[k];
      if ((yi > y) !== (yk > y) && x < (xk - xi) * (y - yi) / (yk - yi) + xi) c = !c;
    }
    return c;
  };
  const distToOutline = (x, y) => {
    let m = Infinity;
    for (let i = 0; i < N; i += 4) m = Math.min(m, Math.hypot(poly[i][0] - x, poly[i][1] - y));
    return m;
  };
  // jittered hex grid interior
  const sp = .066, interior = [];
  for (let row = 0, y = -ratio / 2; y <= ratio / 2; row++, y += sp * .866){
    for (let x = -.5 + (row % 2 ? sp / 2 : 0); x <= .5; x += sp){
      const px = x + (Math.random() - .5) * sp * .35, py = y + (Math.random() - .5) * sp * .35;
      if (inside(px, py) && distToOutline(px, py) > sp * .62) interior.push([px, py]);
    }
  }
  return { ratio, outline, interior };
})();

/* ---------------- sprites ---------------- */
function heartPath(c, s){ // heart centred at 0,0 with width s
  const w = s / 2;
  c.beginPath();
  c.moveTo(0, w * .62);
  c.bezierCurveTo(-w * .2, w * .44, -w, w * .02, -w, -w * .38);
  c.bezierCurveTo(-w, -w * .78, -w * .62, -w * .98, -w * .33, -w * .98);
  c.bezierCurveTo(-w * .14, -w * .98, -w * .03, -w * .84, 0, -w * .66);
  c.bezierCurveTo(w * .03, -w * .84, w * .14, -w * .98, w * .33, -w * .98);
  c.bezierCurveTo(w * .62, -w * .98, w, -w * .78, w, -w * .38);
  c.bezierCurveTo(w, w * .02, w * .2, w * .44, 0, w * .62);
  c.closePath();
}
function makeSprites(){
  const defs = [
    { fill: '#d9798a', hi: '#f2b8c0', glow: 'rgba(217,121,138,.75)' },  // rose
    { fill: '#c45468', hi: '#e8a0ab', glow: 'rgba(196,84,104,.7)' },    // rose-wine
    { fill: '#9c3444', hi: '#cf6f7d', glow: 'rgba(156,52,68,.75)' },    // wine light
    { fill: '#7a1f2e', hi: '#b24a5a', glow: 'rgba(156,52,68,.65)' },    // wine
    { fill: '#e6cc94', hi: '#fff3d6', glow: 'rgba(230,204,148,.8)' },   // champagne
    { fill: '#d4a95a', hi: '#f4dca6', glow: 'rgba(212,169,90,.75)' }    // gold
  ];
  const B = 48, P = 96;
  return defs.map(d => {
    const cv = document.createElement('canvas');
    cv.width = cv.height = P;
    const c = cv.getContext('2d');
    c.translate(P / 2, P / 2 + 2);
    c.shadowColor = d.glow; c.shadowBlur = 16;
    heartPath(c, B);
    const g = c.createLinearGradient(-B / 2, -B / 2, B / 3, B / 2);
    g.addColorStop(0, d.hi); g.addColorStop(.45, d.fill); g.addColorStop(1, d.fill);
    c.fillStyle = g; c.fill();
    c.shadowBlur = 0;
    // tiny specular highlight
    c.globalAlpha = .55; c.fillStyle = '#fff8ea';
    c.beginPath(); c.ellipse(-B * .2, -B * .26, B * .09, B * .055, -.6, 0, Math.PI * 2); c.fill();
    return { cv, half: P / 2, B };
  });
}
function pickColor(outline){
  const r = Math.random();
  if (outline) return r < .38 ? 0 : r < .58 ? 1 : r < .72 ? 2 : r < .9 ? 4 : 5;
  return r < .26 ? 0 : r < .44 ? 1 : r < .64 ? 2 : r < .78 ? 3 : r < .92 ? 4 : 5;
}

/* ---------------- layout ---------------- */
function computeLayout(){
  const W = window.innerWidth, H = window.innerHeight;
  const cs = getComputedStyle(GF.root);
  const safeTop = parseFloat(cs.paddingTop) || 0;   // padding-top = var(--safe-top)
  const top = safeTop + 18;
  const bottom = H - (parseFloat(cs.paddingBottom) || 0) - 22;
  const copyH = GF.copy.offsetHeight || 160;
  const gap = clamp(H * .028, 14, 30);
  const R = HEART.ratio;
  let S = W >= 768 ? 340 : Math.min(W * .7, 300);
  const avail = bottom - top - gap - copyH;
  if (S * R > avail) S = Math.max(Math.min(W * .5, 150), avail / R);
  const hh = S * R;
  let cy = H * .4;
  const lo = top + hh / 2, hi = bottom - copyH - gap - hh / 2;
  cy = lo <= hi ? clamp(cy, lo, hi) : (top + bottom - copyH - gap) / 2;
  const L = { W, H, S, hh, cx: W / 2, cy, ty: cy + hh / 2 + gap };
  const st = GF.root.style;
  st.setProperty('--gf-cy', cy.toFixed(1) + 'px');
  st.setProperty('--gf-hw', (S * 1.04).toFixed(1) + 'px');
  st.setProperty('--gf-hh', (hh * 1.06).toFixed(1) + 'px');
  st.setProperty('--gf-ty', L.ty.toFixed(1) + 'px');
  GF.L = L;
  return L;
}
function sizeCanvas(){
  const dpr = App.dpr(), W = window.innerWidth, H = window.innerHeight;
  GF.canvas.width = Math.round(W * dpr); GF.canvas.height = Math.round(H * dpr);
  GF.dpr = dpr;
}

/* ---------------- particles ---------------- */
function buildParticles(origin){
  const L = GF.L, list = [];
  const add = (pt, outline) => list.push({
    tx: pt[0], ty: pt[1], outline,
    size: outline ? rand(.85, 1.15) / 19 : rand(.72, 1.15) / 20.5,
    color: pickColor(outline),
    tilt: rand(-.2, .2),
    spin: rand(-2.4, 2.4), rot0: rand(-.8, .8),
    ph: rand(0, Math.PI * 2), wf: rand(1.1, 2.1), wa: rand(5, 13),
    base: outline ? rand(.9, 1) : rand(.72, .95)
  });
  HEART.outline.forEach(p => add(p, true));
  HEART.interior.forEach(p => add(p, false));

  const spreadX = Math.min(L.W * .46, L.S * 1.05);
  list.forEach((p, i) => {
    p.emit = (i / list.length) * .85 + rand(0, .18);                 // s after T0
    p.ox = origin.x + rand(-1, 1) * L.S * .2;
    p.oy = origin.y + rand(-4, 6);
    p.sx = clamp(L.cx + rand(-1, 1) * spreadX, 18, L.W - 18);        // scatter point
    p.sy = clamp(L.cy + rand(-.95, .55) * L.hh * 1.05, 24, L.H * .78);
    p.rise = rand(1.05, 1.45);
    // gather sweeps round the heart (angle) with randomness
    const ang = Math.atan2(p.ty, p.tx);                             // -pi..pi
    const sweep = ((ang + Math.PI * 1.5) % (Math.PI * 2)) / (Math.PI * 2);
    p.gs = 1.5 + sweep * .5 + rand(0, .25);
    p.gd = rand(1.15, 1.45);
    p.curve = rand(-1, 1) * L.S * .22;
    p.start = null;
  });
  GF.parts = list;
  GF.assembledAt = Math.max(...list.map(p => p.gs + p.gd));
}

function beatAt(t){ // t seconds since assembled
  const ph = ((t % 1.4) + 1.4) % 1.4;
  const pulse = (s, pk, e, amp) => ph < s || ph > e ? 0 :
    ph < pk ? amp * easeOutSine((ph - s) / (pk - s)) : amp * (1 - easeInOutCubic((ph - pk) / (e - pk)));
  return pulse(0, .11, .3, .06) + pulse(.3, .39, .66, .034);
}

function frame(now){
  GF.raf = requestAnimationFrame(frame);
  const c = GF.ctx, L = GF.L, dpr = GF.dpr, sp = GF.sprites;
  const t = (now - GF.t0) / 1000;
  if (App.reduced) GF.heartAlpha = clamp(t / .9, 0, 1);
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.clearRect(0, 0, GF.canvas.width, GF.canvas.height);

  const ta = t - GF.assembledAt;
  const ramp = clamp(ta / .9, 0, 1);
  let beat = (App.reduced ? .25 : 1) * beatAt(Math.max(0, ta)) * ramp;
  if (GF.impulse){
    const k = (now - GF.impulseAt) / 1000;
    if (k > 1.2) GF.impulse = 0; else beat += .05 * Math.exp(-k * 4) * Math.sin(Math.min(k * 9, Math.PI)) * GF.impulse;
  }
  const scale = 1 + beat;

  // warm glow under the assembled heart
  const glowA = clamp((ta + .6) / 1.6, 0, 1) * GF.heartAlpha;
  if (glowA > 0){
    const r = L.S * .9 * (1 + beat * 1.4);
    const g = c.createRadialGradient(L.cx * dpr, L.cy * dpr, 0, L.cx * dpr, L.cy * dpr, r * dpr);
    const a = (.2 + beat * 2.2) * glowA;
    g.addColorStop(0, `rgba(230,170,150,${(a * .9).toFixed(3)})`);
    g.addColorStop(.38, `rgba(212,169,90,${(a * .42).toFixed(3)})`);
    g.addColorStop(1, 'rgba(212,169,90,0)');
    c.fillStyle = g;
    c.fillRect((L.cx - r) * dpr, (L.cy - r) * dpr, r * 2 * dpr, r * 2 * dpr);
  }

  const parts = GF.parts;
  for (let i = 0; i < parts.length; i++){
    const p = parts[i];
    const te = t - p.emit;
    if (te <= 0) continue;
    const tgx = L.cx + p.tx * L.S * scale, tgy = L.cy + p.ty * L.S * scale;
    const fsz = p.size * L.S * scale;
    let x, y, rot, sz, a;
    const wob = Math.sin(t * p.wf + p.ph) * p.wa;

    if (App.reduced){
      x = tgx; y = tgy; rot = p.tilt; sz = fsz; a = p.base * GF.heartAlpha;
    } else {
      // floating position
      const u = clamp(te / p.rise, 0, 1), eu = easeOutCubic(u);
      const cx1 = p.ox + (p.sx - p.ox) * .15, cy1 = p.oy - Math.abs(p.oy - p.sy) * .95 - 30;
      const inv = 1 - eu;
      const fx = inv * inv * p.ox + 2 * inv * eu * cx1 + eu * eu * p.sx + wob * eu;
      const fy = inv * inv * p.oy + 2 * inv * eu * cy1 + eu * eu * p.sy - Math.max(0, te - p.rise) * 9;
      const fRot = p.rot0 + p.spin * te * .35;
      const fSz = fsz * (.35 + .8 * eu);
      const tg = t - p.gs;
      if (tg <= 0){
        x = fx; y = fy; rot = fRot; sz = fSz;
      } else {
        if (!p.start) p.start = { x: fx, y: fy, r: fRot, s: fSz };
        const v = clamp(tg / p.gd, 0, 1), ev = easeInOutCubic(v);
        const sx = p.start.x, sy = p.start.y;
        const dx = tgx - sx, dy = tgy - sy, len = Math.hypot(dx, dy) || 1;
        const bend = Math.sin(Math.PI * ev) * p.curve;
        x = sx + dx * ev + (-dy / len) * bend + wob * (1 - ev) * .4;
        y = sy + dy * ev + (dx / len) * bend;
        rot = p.start.r + (p.tilt - p.start.r) * ev;
        sz = p.start.s + (fsz - p.start.s) * ev;
      }
      a = p.base * clamp(te / .35, 0, 1);
    }
    if (ta > 0){ // settled shimmer + breathing
      const tw = .86 + .14 * Math.sin(t * 2.3 + p.ph);
      a *= tw;
      x += Math.sin(t * .9 + p.ph) * .6; y += Math.cos(t * .8 + p.ph) * .6;
    }
    if (a <= .01) continue;
    const s = sp[p.color], k = sz / s.B * dpr;
    const cos = Math.cos(rot) * k, sin = Math.sin(rot) * k;
    c.globalAlpha = Math.min(1, a);
    c.setTransform(cos, sin, -sin, cos, x * dpr, y * dpr);
    c.drawImage(s.cv, -s.half, -s.half);
  }
  c.globalAlpha = 1;
}

function startHearts(origin){
  sizeCanvas();
  if (!GF.sprites) GF.sprites = makeSprites();
  buildParticles(origin);
  GF.heartAlpha = 1;
  GF.t0 = performance.now();
  if (App.reduced){
    GF.assembledAt = 0; GF.heartAlpha = 0;
  }
  cancelAnimationFrame(GF.raf);
  GF.raf = requestAnimationFrame(frame);
}

/* ---------------- box travel ---------------- */
function boxTarget(){
  const L = GF.L, S = GF.mover.offsetWidth || 164;
  return { x: L.cx, y: clamp(L.cy + L.hh * .12, S / 2 + 20, L.H - S / 2 - 20), S };
}
function moveBox(animate){
  const m = GF.mover;
  const prev = m.style.transform;
  m.style.transition = 'none';
  m.style.transform = '';
  const r = m.getBoundingClientRect();
  const tg = boxTarget();
  const dx = tg.x - (r.left + r.width / 2), dy = tg.y - (r.top + r.height / 2);
  const to = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) scale(1)`; // same fn list as CSS
  if (animate){
    m.style.transform = prev || '';
    void m.offsetWidth;
    m.style.willChange = 'transform';
    m.style.transition = 'transform 1.05s cubic-bezier(.6,0,.2,1)';
  }
  m.style.transform = to;
  GF.boxPos = { x: tg.x, y: tg.y, S: tg.S };
}

/* ---------------- choreography ---------------- */
function showTeaser(){
  if (GF.teaserShown || GF.opened) return;
  GF.teaserShown = true; GF.state = 'teaser';
  cls('is-teaser');
}

function openGift(){
  if (!GF.teaserShown || GF.opened) return;
  GF.opened = true; GF.state = 'opening';
  App.go('gift');
  computeLayout();
  cls('is-open');
  GF.box.setAttribute('aria-hidden', 'true');
  GF.box.tabIndex = -1;

  const R = App.reduced;
  if (R){
    later(() => { cls('is-boxout'); }, 50);
    later(() => { cls('is-boxgone'); }, 400);
    later(() => { GF.state = 'heart'; cls('is-heart'); startHearts({ x: GF.L.cx, y: GF.L.cy }); }, 200);
    later(() => cls('is-title'), 700);
    later(() => cls('is-sub'), 2200);
    later(() => { App.go('finale'); cls('is-replay'); }, 2900);
    return;
  }

  moveBox(true);
  later(() => { GF.mover.style.willChange = ''; cls('is-untie'); }, 950);
  later(() => cls('is-lid'), 1750);
  later(() => cls('is-light'), 1880);
  let heartStart = 2050;
  later(() => {
    const b = GF.boxPos, mouthY = b.y - b.S / 2 + b.S * .47;
    App.fx && App.fx.burst(b.x, mouthY, { kinds: ['spark', 'star', 'heart'], count: 60, angle: -Math.PI / 2, spread: Math.PI * .8, power: 1.3 });
    GF.state = 'heart'; cls('is-heart');
    startHearts({ x: b.x, y: mouthY });
    // timings depending on assembly
    const asm = GF.assembledAt * 1000;
    later(() => cls('is-boxout'), 1500);
    later(() => cls('is-boxgone'), 2900);
    later(() => cls('is-title'), asm - 250);
    later(() => cls('is-sub'), asm - 250 + 1800);
    later(() => { App.go('finale'); cls('is-replay'); }, asm - 250 + 1800 + 700);
  }, heartStart);
}

function onHeartTap(e){
  if (App.stage !== 'finale' || GF.state !== 'heart') return;
  const x = e.clientX || GF.L.cx, y = e.clientY || GF.L.cy;
  App.fx && App.fx.burst(x, y, { kinds: ['heart', 'spark'], count: 16, power: .8, spread: Math.PI * 2, size: .9 });
  GF.impulse = 1; GF.impulseAt = performance.now();
}

function onReplay(){
  if (GF.state === 'leaving' || App.stage !== 'finale') return;
  closeWish(true);
  GF.state = 'leaving';
  cls('is-leaving');
  later(() => {
    cancelAnimationFrame(GF.raf); GF.raf = 0;   // heart is hidden now; stop drawing it
    App.go('memories');
  }, 700);
}

function reset(){
  clearTimers();
  closeWish(true);
  cancelAnimationFrame(GF.raf); GF.raf = 0;
  const r = GF.root;
  r.classList.add('gf-hard');
  ['is-teaser','is-open','is-untie','is-lid','is-light','is-boxout','is-boxgone',
   'is-heart','is-title','is-sub','is-replay','is-leaving'].forEach(c => r.classList.remove(c));
  GF.mover.style.transition = 'none';
  GF.mover.style.transform = '';
  GF.mover.style.willChange = '';
  GF.box.removeAttribute('aria-hidden');
  GF.box.tabIndex = 0;
  if (GF.ctx){ GF.ctx.setTransform(1, 0, 0, 1, 0, 0); GF.ctx.clearRect(0, 0, GF.canvas.width, GF.canvas.height); }
  GF.parts = []; GF.impulse = 0; GF.heartAlpha = 0;
  GF.teaserShown = false; GF.opened = false; GF.state = 'idle';
  void r.offsetWidth;
  requestAnimationFrame(() => requestAnimationFrame(() => {
    r.classList.remove('gf-hard');
    GF.mover.style.transition = '';
  }));
}

/* ---------------- wish ---------------- */
// Web3Forms (web3forms.com): Access Key gắn với Gmail của anh. Thư em gửi sẽ về hộp thư đó.
const WEB3FORMS_KEY = 'b8ae0ed0-251d-41b8-ba9f-4909a7aa0f9c';
const WISH_KEY = 'xmas-wish-draft';
function store(v){ try { v == null ? localStorage.removeItem(WISH_KEY) : localStorage.setItem(WISH_KEY, v); } catch (e) {} }
function quizScore(){
  const all = [...GF.checks], done = all.filter(c => c.checked);
  return { n: done.length, total: all.length, all };
}
function showStep(step){
  const quiz = step === 'quiz';
  GF.stepQuiz.hidden = !quiz; GF.stepWish.hidden = quiz;
  GF.wsheet.setAttribute('aria-labelledby', quiz ? 'gf-qtitle' : 'gf-wtitle');
  GF.wsheet.scrollTop = 0;
  if (!quiz) {
    const { n, total } = quizScore();
    GF.wstars.innerHTML = '<b>' + '★'.repeat(n) + '</b>' + '☆'.repeat(total - n);
    GF.wscore.textContent =
      n === total ? `Bé ngoan tuyệt đối ${n}/${total} điều! Ông già Noel thưởng bé 1 điều ước, bé viết vào đây nhé.`
      : n * 2 >= total ? `Bé ngoan được ${n}/${total} điều, giỏi lắm! Ông già Noel thưởng bé 1 điều ước, bé viết vào đây nhé.`
      : `Bé mới ngoan ${n}/${total} điều thôi, nhưng bé có cố gắng nên vẫn được 1 điều ước nè.`;
    GF.wmsg.textContent = '';
  }
}
function toWish(){
  if (!quizScore().n) { GF.qmsg.textContent = 'Bé tích ít nhất 1 ô đi nào, ông già Noel biết bé ngoan mà 😚'; return; }
  GF.qmsg.textContent = '';
  GF.quizDone = true;
  showStep('wish');
  setTimeout(() => GF.wtext.focus({ preventScroll: true }), 250);
}
function openWish(e){
  if (App.stage !== 'finale' && App.stage !== 'memories') return;
  GF.opener = (e && e.currentTarget) || GF.wish;
  const s = GF.wsheet;
  if (!GF.wtext.value) { try { GF.wtext.value = localStorage.getItem(WISH_KEY) || ''; } catch (e) {} }
  GF.qmsg.textContent = '';
  showStep(GF.quizDone ? 'wish' : 'quiz');
  s.hidden = false;
  requestAnimationFrame(() => requestAnimationFrame(() => s.classList.add('is-open')));
  if (GF.quizDone) setTimeout(() => GF.wtext.focus({ preventScroll: true }), 350);
}
function closeWish(now){
  const s = GF.wsheet;
  if (!s || s.hidden) return;
  s.classList.remove('is-open');
  GF.wtext.blur();
  if (now === true) s.hidden = true;
  else setTimeout(() => { if (!s.classList.contains('is-open')) s.hidden = true; }, 450);
  if (now !== true) (GF.opener || GF.wish).focus({ preventScroll: true });
}
/* Nội dung mail: viết như một lá thư, không phải bảng form */
function buildLetter(wish){
  const { n, total, all } = quizScore();
  const when = new Date().toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' });
  const lines = all.map(c => (c.checked ? '✅ ' : '⬜ ') + c.closest('label').textContent.trim());
  return {
    subject: `💌 Thư Giáng sinh của bé: ngoan ${n}/${total} điều và 1 điều ước`,
    text: [
      'Ông già Noel ơi 🎅',
      '',
      'Năm nay bé đã tự chấm điểm mình nè:',
      ...lines,
      '',
      `Bé ngoan được ${n}/${total} điều, nên bé xin ông 1 điều ước:`,
      '',
      '🌟 ' + wish,
      '',
      'Ông nhớ nhờ anh ấy biến nó thành sự thật nhé ❤️',
      '',
      'Thương ông,',
      'Bà chã húi',
      '',
      '— Gửi lúc ' + when,
    ].join('\n'),
  };
}
async function sendWish(e){
  e && e.preventDefault && e.preventDefault();
  if (GF.sending) return;
  if (!GF.quizDone) { toWish(); return; }
  const wish = GF.wtext.value.trim();
  if (!wish) { GF.wmsg.textContent = 'Bé viết điều ước trước đã nhé.'; GF.wtext.focus(); return; }
  const btn = GF.wsend, label = btn.textContent;
  GF.sending = true; btn.disabled = true; GF.wback.disabled = true; btn.textContent = 'Đang gửi thư...';
  GF.wmsg.textContent = 'Ông già Noel đang nhận thư, bé chờ xíu nhé...';
  const letter = buildLetter(wish);
  let ok = false;
  for (let attempt = 0; attempt < 2 && !ok; attempt++) {
    try {
      const ctl = new AbortController(); const to = setTimeout(() => ctl.abort(), 45000);
      const res = await fetch('https://api.web3forms.com/submit', {
        method: 'POST', signal: ctl.signal,
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify({ access_key: WEB3FORMS_KEY, subject: letter.subject, from_name: 'Bà chã húi 🎅', 'Thư của bé': letter.text }),
      });
      clearTimeout(to);
      const data = await res.json().catch(() => ({}));
      ok = res.ok && String(data.success) === 'true';
    } catch (err) { ok = false; }
  }
  GF.sending = false; btn.disabled = false; GF.wback.disabled = false; btn.textContent = label;
  if (!ok) { GF.wmsg.textContent = 'Thư chưa gửi được, bé kiểm tra mạng rồi bấm gửi lại nhé. Thư vẫn được giữ nguyên.'; return; }
  store(null); GF.wtext.value = '';
  GF.wmsg.textContent = 'Thư đã bay đến ông già Noel rồi 💌';
  ['gf-wish', 'mm-wish'].forEach(id => {
    const b = document.getElementById(id); if (!b) return;
    b.classList.add('is-sent'); b.querySelector('span').textContent = 'Đã gửi thư cho ông già Noel';
  });
  const r = btn.getBoundingClientRect();
  App.fx && App.fx.burst(r.left + r.width / 2, r.top, { kinds: ['heart', 'star', 'spark'], count: 34, power: 1, spread: Math.PI * 2 });
  setTimeout(() => closeWish(), 2200);
}

function onResize(){
  if (!GF.opened) return;
  computeLayout();
  if (GF.state === 'heart' || GF.state === 'leaving'){
    sizeCanvas();
  }
  if (!GF.root.classList.contains('is-boxgone') && !App.reduced) moveBox(false);
}

App.register('gift', {
  init(){
    GF.root = document.getElementById('gf-root');
    if (!GF.root) return;
    GF.box = document.getElementById('gf-box');
    GF.mover = GF.root.querySelector('.gf-mover');
    GF.canvas = document.getElementById('gf-canvas');
    GF.ctx = GF.canvas.getContext('2d');
    GF.copy = GF.root.querySelector('.gf-copy');
    GF.replay = document.getElementById('gf-replay');
    GF.hit = GF.root.querySelector('.gf-heart-hit');
    GF.wish = document.getElementById('gf-wish');
    GF.wsheet = document.getElementById('gf-wsheet');
    GF.wtext = document.getElementById('gf-wtext');
    GF.wmsg = document.getElementById('gf-wmsg');
    GF.wsend = document.getElementById('gf-wsend');
    GF.wish.addEventListener('click', openWish);
    const mmWish = document.getElementById('mm-wish');
    if (mmWish) mmWish.addEventListener('click', openWish);
    App.on('stage', st => { if (st !== 'finale' && st !== 'memories') closeWish(true); });
    document.getElementById('gf-wform').addEventListener('submit', sendWish);
    document.getElementById('gf-wclose').addEventListener('click', () => closeWish());
    document.getElementById('gf-wx').addEventListener('click', () => closeWish());
    GF.stepQuiz = document.getElementById('gf-step-quiz');
    GF.stepWish = document.getElementById('gf-step-wish');
    GF.checks = GF.stepQuiz.querySelectorAll('input[type=checkbox]');
    GF.qmsg = document.getElementById('gf-qmsg');
    GF.wstars = document.getElementById('gf-wstars');
    GF.wscore = document.getElementById('gf-wscore');
    GF.wback = document.getElementById('gf-wback');
    document.getElementById('gf-wnext').addEventListener('click', toWish);
    GF.wback.addEventListener('click', () => showStep('quiz'));
    GF.checks.forEach(c => c.addEventListener('change', () => { GF.qmsg.textContent = ''; }));
    GF.wsheet.addEventListener('click', e => { if (e.target === GF.wsheet) closeWish(); });
    GF.wsheet.addEventListener('keydown', e => { if (e.key === 'Escape') closeWish(); });
    GF.wtext.addEventListener('input', () => { GF.wmsg.textContent = ''; store(GF.wtext.value); });

    App.on('letter:done', () => {
      if (GF.teaserShown || GF.opened) return;
      later(() => { if (App.stage === 'letter') showTeaser(); }, 800);
    });
    App.on('reset', reset);

    GF.box.addEventListener('click', openGift);
    GF.hit.addEventListener('pointerdown', onHeartTap);
    GF.replay.addEventListener('click', onReplay);

    let rz = 0;
    window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(onResize, 120); });
  }
});
