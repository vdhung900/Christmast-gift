/* ================= SCENE: sky, snow, parallax world, tree, shared FX ================= */
const SVGNS = 'http://www.w3.org/2000/svg';
const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const pick = arr => arr[(Math.random() * arr.length) | 0];

/* ---------- sprite helpers (offscreen canvases) ---------- */
function makeCanvas(w, h){ const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function glowSprite(size, stops){
  const c = makeCanvas(size, size), g = c.getContext('2d'), r = size / 2;
  const grd = g.createRadialGradient(r, r, 0, r, r, r);
  stops.forEach(([o, col]) => grd.addColorStop(o, col));
  g.fillStyle = grd; g.fillRect(0, 0, size, size);
  return c;
}

/* =====================================================================
   App.fx — shared particle bursts on #fx (defined at top level, usable ASAP)
   ===================================================================== */
const FX = (() => {
  const MAX = 350;
  let cv = null, ctx = null, W = 0, H = 0, dpr = 1, running = false, last = 0;
  const pool = [];      // inactive particle objects
  const live = [];      // active particles
  for (let i = 0; i < MAX; i++) pool.push({});

  const S = 64; // sprite size
  let sprites = null;
  function heartPath(g, cx, cy, s){
    // unit heart centred around (cx,cy) with half-size s
    g.beginPath();
    g.moveTo(cx, cy + s * .78);
    g.bezierCurveTo(cx - s * 1.05, cy + s * .05, cx - s * .78, cy - s * .92, cx, cy - s * .38);
    g.bezierCurveTo(cx + s * .78, cy - s * .92, cx + s * 1.05, cy + s * .05, cx, cy + s * .78);
    g.closePath();
  }
  function heartSprite(base, light, deep){
    const c = makeCanvas(S, S), g = c.getContext('2d'), m = S / 2;
    // soft glow behind
    const glow = g.createRadialGradient(m, m, 0, m, m, m);
    glow.addColorStop(0, light.replace('1)', '.35)')); glow.addColorStop(1, light.replace('1)', '0)'));
    g.fillStyle = glow; g.fillRect(0, 0, S, S);
    const grd = g.createRadialGradient(m - 6, m - 8, 1, m, m, S * .42);
    grd.addColorStop(0, light); grd.addColorStop(.55, base); grd.addColorStop(1, deep);
    g.fillStyle = grd; heartPath(g, m, m + 2, S * .3); g.fill();
    // specular
    g.fillStyle = 'rgba(255,248,235,.55)';
    g.beginPath(); g.ellipse(m - 7, m - 5, 3.2, 1.8, -.7, 0, Math.PI * 2); g.fill();
    return c;
  }
  function starSprite(){
    const c = makeCanvas(S, S), g = c.getContext('2d'), m = S / 2;
    const glow = g.createRadialGradient(m, m, 0, m, m, m);
    glow.addColorStop(0, 'rgba(255,240,200,.75)'); glow.addColorStop(.25, 'rgba(230,204,148,.25)'); glow.addColorStop(1, 'rgba(230,204,148,0)');
    g.fillStyle = glow; g.fillRect(0, 0, S, S);
    g.fillStyle = '#fff6dc';
    const R = S * .46, r = S * .07;
    g.beginPath();
    for (let i = 0; i < 8; i++){
      const a = i * Math.PI / 4 - Math.PI / 2, rr = i % 2 ? r : R;
      const x = m + Math.cos(a) * rr, y = m + Math.sin(a) * rr;
      i ? g.lineTo(x, y) : g.moveTo(x, y);
    }
    g.closePath(); g.fill();
    return c;
  }
  function buildSprites(){
    sprites = {
      heart: [
        heartSprite('rgba(156,52,68,1)', 'rgba(214,104,122,1)', 'rgba(78,15,28,1)'),   // wine-light
        heartSprite('rgba(217,121,138,1)', 'rgba(255,190,196,1)', 'rgba(150,60,78,1)'), // rose
        heartSprite('rgba(230,204,148,1)', 'rgba(255,244,214,1)', 'rgba(168,123,53,1)') // champagne
      ],
      spark: glowSprite(S, [[0, 'rgba(255,250,230,1)'], [.12, 'rgba(255,226,160,.95)'], [.35, 'rgba(212,169,90,.38)'], [1, 'rgba(212,169,90,0)']]),
      star: starSprite(),
      snow: glowSprite(S, [[0, 'rgba(255,255,255,1)'], [.35, 'rgba(248,244,238,.8)'], [1, 'rgba(248,244,238,0)']])
    };
  }

  function ensure(){
    if (!cv){ cv = document.getElementById('fx'); if (!cv) return false; ctx = cv.getContext('2d'); }
    if (!sprites) buildSprites();
    const w = window.innerWidth, h = window.innerHeight, d = (window.App && App.dpr) ? App.dpr() : Math.min(window.devicePixelRatio || 1, 2);
    if (w !== W || h !== H || d !== dpr){
      W = w; H = h; dpr = d;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    }
    return true;
  }

  function spawn(x, y, kind, o){
    const p = pool.length ? pool.pop() : (live.length ? live.shift() : null);
    if (!p) return;
    const a = o.angle + (Math.random() - .5) * o.spread;
    let sp, life, size;
    switch (kind){
      case 'heart': sp = rand(1.6, 4.2); life = rand(70, 115); size = rand(13, 22); break;
      case 'spark': sp = rand(2.2, 6.5); life = rand(45, 85);  size = rand(10, 18); break;
      case 'star':  sp = rand(1.4, 4.6); life = rand(60, 100); size = rand(12, 22); break;
      default:      sp = rand(1, 3.4);   life = rand(70, 120); size = rand(5, 10);  kind = 'snow';
    }
    sp *= o.power;
    p.k = kind; p.x = x; p.y = y;
    p.vx = Math.cos(a) * sp; p.vy = Math.sin(a) * sp;
    p.life = life * o.life; p.age = 0;
    p.size = size * o.size;
    p.rot = kind === 'heart' ? rand(-.45, .45) : rand(0, Math.PI);
    p.vr = kind === 'heart' ? rand(-.012, .012) : rand(-.05, .05);
    p.g = o.gravity * (kind === 'heart' ? .18 : kind === 'snow' ? .12 : kind === 'star' ? .2 : .3);
    p.drag = kind === 'spark' ? .955 : .965;
    p.wob = rand(0, 6.28); p.wf = rand(.05, .11);
    p.img = kind === 'heart' ? sprites.heart[(Math.random() * 3) | 0] : sprites[kind];
    p.tw = rand(0, 6.28);
    live.push(p);
  }

  function frame(t){
    if (!live.length){ running = false; ctx && ctx.clearRect(0, 0, cv.width, cv.height); return; }
    const dt = clamp((t - (last || t)) / 16.67, .5, 3); last = t;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, cv.width, cv.height);
    for (let i = live.length - 1; i >= 0; i--){
      const p = live[i];
      p.age += dt;
      if (p.age >= p.life){ live.splice(i, 1); pool.push(p); continue; }
      const dr = Math.pow(p.drag, dt);
      p.vx *= dr; p.vy = p.vy * dr + p.g * dt;
      p.wob += p.wf * dt;
      const sway = (p.k === 'heart' || p.k === 'snow') ? Math.sin(p.wob) * .35 : 0;
      p.x += (p.vx + sway) * dt; p.y += p.vy * dt;
      p.rot += p.vr * dt;
      const k = p.age / p.life;
      let alpha = k < .12 ? k / .12 : k > .55 ? 1 - (k - .55) / .45 : 1;
      let sc = p.size;
      if (p.k === 'star'){ p.tw += .25 * dt; sc *= .75 + .35 * Math.abs(Math.sin(p.tw)); }
      else if (p.k === 'spark'){ sc *= 1 - k * .5; }
      else if (p.k === 'heart'){ sc *= k < .15 ? .6 + .4 * (k / .15) : 1; }
      if (alpha <= 0) continue;
      ctx.globalAlpha = alpha;
      ctx.globalCompositeOperation = (p.k === 'spark' || p.k === 'star') ? 'lighter' : 'source-over';
      const c = Math.cos(p.rot) * dpr, s = Math.sin(p.rot) * dpr;
      ctx.setTransform(c, s, -s, c, p.x * dpr, p.y * dpr);
      ctx.drawImage(p.img, -sc, -sc, sc * 2, sc * 2);
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    requestAnimationFrame(frame);
  }

  return {
    burst(x, y, opts){
      if (!ensure()) return;
      const o = Object.assign({ kinds: ['heart', 'spark'], count: 18, power: 1, spread: Math.PI * 2,
        angle: -Math.PI / 2, life: 1, size: 1, gravity: .4 }, opts || {});
      let n = Math.round(o.count * (window.App && App.reduced ? .45 : 1));
      n = clamp(n, 1, MAX);
      const kinds = o.kinds && o.kinds.length ? o.kinds : ['heart'];
      for (let i = 0; i < n; i++) spawn(x, y, kinds[i % kinds.length], o);
      if (!running){ running = true; last = 0; requestAnimationFrame(frame); }
    },
    clear(){
      while (live.length) pool.push(live.pop());
      if (ctx) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height); }
    },
    _resize(){ if (cv) ensure(); }
  };
})();
App.fx = { burst: FX.burst, clear: FX.clear };

/* =====================================================================
   Scene module
   ===================================================================== */
App.register('scene', {
  init(){
    const reduced = !!App.reduced;
    const sceneEl = document.getElementById('scene');
    const skyCv = document.getElementById('sky');
    const snowCv = document.getElementById('snow');
    if (!sceneEl || !skyCv || !snowCv) return;
    const sky = skyCv.getContext('2d');
    const snow = snowCv.getContext('2d');
    let W = 0, H = 0, DPR = 1;

    /* ---------------- procedural SVG: tree ---------------- */
    function el(tag, attrs, parent){
      const n = document.createElementNS(SVGNS, tag);
      for (const k in attrs) n.setAttribute(k, attrs[k]);
      if (parent) parent.appendChild(n);
      return n;
    }
    const f1 = v => Math.round(v * 10) / 10;

    function buildTree(){
      const tiersG = document.getElementById('sc-tiers');
      const wiresG = document.getElementById('sc-wires');
      const ornG = document.getElementById('sc-orns');
      const lightsG = document.getElementById('sc-lights');
      if (!tiersG || tiersG.childNodes.length) return;
      const CX = 200;
      const tiers = [
        { t: 66,  b: 172, w: 62 },
        { t: 112, b: 252, w: 94 },
        { t: 170, b: 338, w: 124 },
        { t: 240, b: 428, w: 152 },
        { t: 318, b: 526, w: 180 }
      ];
      const halfAt = (tr, y) => tr.w * clamp((y - tr.t) / (tr.b - tr.t), 0, 1);
      const frag = document.createDocumentFragment();
      const tipsAll = [];
      // draw from bottom tier to top so upper skirts overlap
      for (let i = tiers.length - 1; i >= 0; i--){
        const tr = tiers[i], h = tr.b - tr.t;
        const n = Math.max(4, Math.round(tr.w / 21));
        const tips = [];
        for (let j = 0; j <= n; j++){
          const u = j / n;
          const x = CX - tr.w + u * 2 * tr.w + (j && j < n ? rand(-3, 3) : 0);
          const y = tr.b + Math.sin(Math.PI * u) * 9 + (j && j < n ? rand(-2, 3) : 0);
          tips.push([x, y]);
        }
        // left side with small branch notches, apex → left tip
        let d = `M${CX},${tr.t}`;
        const notches = 3;
        for (let s = 1; s <= notches; s++){
          const u = s / (notches + 1);
          const yy = tr.t + h * u * .96, ww = tr.w * Math.pow(u, .92);
          d += ` Q${f1(CX - ww * .7)},${f1(yy - h * .06)} ${f1(CX - ww - 4)},${f1(yy + 4)} L${f1(CX - ww + 7)},${f1(yy - 1)}`;
        }
        d += ` Q${f1(CX - tr.w * .9)},${f1(tr.b - h * .12)} ${f1(tips[0][0])},${f1(tips[0][1])}`;
        for (let j = 0; j < n; j++){
          const [x0, y0] = tips[j], [x1, y1] = tips[j + 1];
          const mx = (x0 + x1) / 2, my = Math.min(y0, y1) - 12 - rand(0, 4);
          d += ` Q${f1(mx - 3)},${f1(my)} ${f1(x1)},${f1(y1)}`;
        }
        d += ` Q${f1(CX + tr.w * .9)},${f1(tr.b - h * .12)} ${f1(CX + tr.w - 7)},${f1(tr.b - h * .2)}`;
        for (let s = notches; s >= 1; s--){
          const u = s / (notches + 1);
          const yy = tr.t + h * u * .96, ww = tr.w * Math.pow(u, .92);
          d += ` L${f1(CX + ww + 4)},${f1(yy + 4)} Q${f1(CX + ww * .7)},${f1(yy - h * .06)} ${f1(CX + ww * .62)},${f1(yy - h * .1)}`;
        }
        d += ' Z';
        const g = el('g', { class: 'sc-tier' });
        el('path', { d, fill: 'url(#sc-g-tier)' }, g);
        el('path', { d, fill: 'url(#sc-g-tier-shade)' }, g);
        // needle strokes (texture)
        let nd = '';
        const strokes = Math.round(tr.w / 6);
        for (let k = 0; k < strokes; k++){
          const yy = rand(tr.t + h * .3, tr.b - 6), hw = halfAt(tr, yy) * .9;
          const x = CX + rand(-hw, hw), side = x < CX ? -1 : 1;
          const len = rand(8, 18);
          nd += `M${f1(x)},${f1(yy)} q${f1(side * len * .5)},${f1(len * .2)} ${f1(side * len)},${f1(len * .55)} `;
        }
        el('path', { d: nd, fill: 'none', stroke: '#4d8068', 'stroke-opacity': '.28', 'stroke-width': '1.3', 'stroke-linecap': 'round' }, g);
        let nd2 = '';
        for (let k = 0; k < strokes * .6; k++){
          const yy = rand(tr.t + h * .35, tr.b - 4), hw = halfAt(tr, yy) * .85;
          const x = CX + rand(-hw, hw), side = x < CX ? -1 : 1, len = rand(7, 14);
          nd2 += `M${f1(x)},${f1(yy)} q${f1(side * len * .45)},${f1(len * .25)} ${f1(side * len)},${f1(len * .5)} `;
        }
        el('path', { d: nd2, fill: 'none', stroke: '#06120d', 'stroke-opacity': '.35', 'stroke-width': '1.2', 'stroke-linecap': 'round' }, g);
        // snow on branch tips (crescents, brighter on the moonlit right)
        let sd = '';
        tips.forEach(([x, y], j) => {
          if (Math.random() < .18) return;
          const s = rand(.8, 1.25) * (i < 2 ? .85 : 1), yy = y - 5;
          sd += `M${f1(x - 10 * s)},${f1(yy + 3 * s)} C${f1(x - 6 * s)},${f1(yy - 3.5 * s)} ${f1(x + 6 * s)},${f1(yy - 4 * s)} ${f1(x + 10 * s)},${f1(yy + 2 * s)} C${f1(x + 4 * s)},${f1(yy)} ${f1(x - 4 * s)},${f1(yy + .5)} ${f1(x - 10 * s)},${f1(yy + 3 * s)} Z `;
        });
        // snow ledges along side notches
        for (let s = 1; s <= notches; s++){
          const u = s / (notches + 1), yy = tr.t + h * u * .96, ww = tr.w * Math.pow(u, .92);
          sd += `M${f1(CX + ww - 10)},${f1(yy - 3)} C${f1(CX + ww - 4)},${f1(yy - 6)} ${f1(CX + ww + 2)},${f1(yy - 2)} ${f1(CX + ww + 4)},${f1(yy + 3)} C${f1(CX + ww - 2)},${f1(yy)} ${f1(CX + ww - 6)},${f1(yy - 1)} ${f1(CX + ww - 10)},${f1(yy - 3)} Z `;
          if (Math.random() < .6) sd += `M${f1(CX - ww + 10)},${f1(yy - 3)} C${f1(CX - ww + 4)},${f1(yy - 6)} ${f1(CX - ww - 2)},${f1(yy - 2)} ${f1(CX - ww - 4)},${f1(yy + 3)} C${f1(CX - ww + 2)},${f1(yy)} ${f1(CX - ww + 6)},${f1(yy - 1)} ${f1(CX - ww + 10)},${f1(yy - 3)} Z `;
        }
        el('path', { d: sd, fill: '#e3ebea', 'fill-opacity': '.82' }, g);
        frag.appendChild(g);
        tipsAll[i] = tips;
      }
      tiersG.appendChild(frag);

      // garland wires + lights
      const lightCols = [['#ffd98a', 'url(#sc-g-halo-gold)'], ['#ffc4c6', 'url(#sc-g-halo-rose)'], ['#fff1cf', 'url(#sc-g-halo-champ)']];
      const lg = [0, 1, 2, 3].map(k => el('g', { class: `sc-lg sc-lg-${k}` }, lightsG));
      let wd = '', li = 0;
      tiers.forEach((tr, i) => {
        const h = tr.b - tr.t;
        const ay = tr.t + h * .42, by = tr.t + h * .78;
        const A = [CX - halfAt(tr, ay) * .92, ay], B = [CX + halfAt(tr, by) * .92, by];
        const C = [CX - tr.w * .05, tr.b + h * .05];
        wd += `M${f1(A[0])},${f1(A[1])} Q${f1(C[0])},${f1(C[1])} ${f1(B[0])},${f1(B[1])} `;
        const count = 4 + i * 2;
        for (let k = 0; k < count; k++){
          const t = .06 + (k / (count - 1)) * .88;
          const x = (1 - t) * (1 - t) * A[0] + 2 * (1 - t) * t * C[0] + t * t * B[0];
          const y = (1 - t) * (1 - t) * A[1] + 2 * (1 - t) * t * C[1] + t * t * B[1];
          const [core, halo] = lightCols[li % 3];
          const g = lg[li % 4];
          el('circle', { cx: f1(x), cy: f1(y), r: 9, fill: halo }, g);
          el('circle', { cx: f1(x), cy: f1(y), r: 2.3, fill: core }, g);
          li++;
        }
      });
      el('path', { d: wd }, wiresG);

      // ornaments hanging below branch tips
      const ornFills = ['url(#sc-g-orn-wine)', 'url(#sc-g-orn-gold)', 'url(#sc-g-orn-wine)', 'url(#sc-g-orn-champ)'];
      let oi = 0;
      tiers.forEach((tr, i) => {
        const tips = tipsAll[i];
        const r = 6.5 + i * 1.1;
        for (let j = 1; j < tips.length - 1; j += 2){
          if (i === 0 && j > 2) break;
          const [x, y] = tips[(j + i) % (tips.length - 2) + 1] || tips[j];
          const og = el('g', { class: 'sc-orn' }, ornG);
          const cy = y + r + 4;
          el('path', { d: `M${f1(x)},${f1(y - 3)} L${f1(x)},${f1(cy - r - 1)}`, stroke: '#d4a95a', 'stroke-opacity': '.6', 'stroke-width': '.8', fill: 'none' }, og);
          el('rect', { x: f1(x - 2.2), y: f1(cy - r - 2.6), width: 4.4, height: 3.4, rx: 1, fill: '#c9a15a' }, og);
          el('circle', { cx: f1(x), cy: f1(cy), r: f1(r), fill: ornFills[oi % 4] }, og);
          el('ellipse', { cx: f1(x - r * .35), cy: f1(cy - r * .38), rx: f1(r * .28), ry: f1(r * .16), fill: '#fff', 'fill-opacity': '.65', transform: `rotate(-35 ${f1(x - r * .35)} ${f1(cy - r * .38)})` }, og);
          el('circle', { cx: f1(x + r * .3), cy: f1(cy + r * .42), r: f1(r * .09), fill: '#fff', 'fill-opacity': '.35' }, og);
          oi++;
        }
      });
    }

    /* ---------------- procedural SVG: pines on hills ---------------- */
    function pinePath(x, y, h, w, levels){
      const k = levels || 4;
      const R = [], L = [];
      for (let i = 1; i <= k; i++){
        const yi = y - h + h * (i / k) * .9, wi = w * (i / k);
        R.push(`${f1(x + wi)},${f1(yi)}`);
        if (i < k) R.push(`${f1(x + wi * .42)},${f1(yi - h * .02)}`);
        L.unshift(`${f1(x - wi)},${f1(yi)}`);
        if (i < k) L.unshift(`${f1(x - wi * .42)},${f1(yi - h * .02)}`);
      }
      const tw = Math.max(1.5, w * .08), base = y - h * .1;
      return `M${f1(x)},${f1(y - h)} L${R.join(' L')} L${f1(x + tw)},${f1(base)} L${f1(x + tw)},${f1(y)} L${f1(x - tw)},${f1(y)} L${f1(x - tw)},${f1(base)} L${L.join(' L')} Z`;
    }
    function pineSnow(x, y, h, w, levels){
      const k = levels || 4;
      // small snow caps: the apex + a short ledge on the outer part of each level (moonlit right side)
      let d = `M${f1(x - w * .08)},${f1(y - h + h * .1)} L${f1(x)},${f1(y - h)} L${f1(x + w * .1)},${f1(y - h + h * .1)} `;
      for (let i = 2; i <= k; i++){
        const yi = y - h + h * (i / k) * .9, wi = w * (i / k);
        const yp = y - h + h * ((i - 1) / k) * .9 - h * .02, xp = x + (w * ((i - 1) / k)) * .42;
        const u = .55;
        d += `M${f1(xp + (x + wi - xp) * u)},${f1(yp + (yi - yp) * u)} L${f1(x + wi)},${f1(yi)} `;
        if (i % 2) d += `M${f1(x - wi * .8)},${f1(yi - (yi - yp) * .2)} L${f1(x - wi)},${f1(yi)} `;
      }
      return d;
    }
    function ridgeSampler(pathEl){
      const pts = [];
      try{
        const len = pathEl.getTotalLength();
        for (let s = 0; s <= len; s += 8){ const p = pathEl.getPointAtLength(s); pts.push([p.x, p.y]); }
      }catch(e){}
      return x => {
        for (let i = 1; i < pts.length; i++){
          if (pts[i][0] >= x && pts[i][1] < 600){ const a = pts[i - 1], b = pts[i]; const u = (x - a[0]) / ((b[0] - a[0]) || 1); return a[1] + (b[1] - a[1]) * clamp(u, 0, 1); }
        }
        return 300;
      };
    }
    function buildForest(){
      const fb = document.getElementById('sc-far-pines-back');
      const ff = document.getElementById('sc-far-pines-front');
      const mb = document.getElementById('sc-mid-pines-back');
      const mf = document.getElementById('sc-mid-pines-front');
      if (!fb || fb.childNodes.length) return;
      // far: tiny clusters along ridges
      const rb = ridgeSampler(document.getElementById('sc-ridge-back'));
      const rf = ridgeSampler(document.getElementById('sc-ridge-front'));
      let d1 = '', d2 = '';
      for (let x = 10; x < 1600; x += rand(9, 26)){
        if (Math.random() < .35) { x += rand(20, 70); continue; }
        const h = rand(16, 34); d1 += pinePath(x, rb(x) + 6, h, h * .3, 3) + ' ';
      }
      for (let x = 0; x < 1600; x += rand(10, 24)){
        if (Math.random() < .3) { x += rand(30, 90); continue; }
        const h = rand(24, 50); d2 += pinePath(x, rf(x) + 8, h, h * .3, 3) + ' ';
      }
      el('path', { d: d1 }, fb);
      el('path', { d: d2 }, ff);
      // mid: two rows of snow-dusted pines
      let mbd = '', mbs = '', mfd = '', mfs = '';
      for (let x = -20; x < 1640; x += rand(26, 52)){
        if (Math.random() < .22) { x += rand(30, 80); continue; }
        const h = rand(90, 170), w = h * rand(.26, .32), y = 540 + rand(-6, 4);
        mbd += pinePath(x, y, h, w, 5) + ' ';
        mbs += pineSnow(x, y, h, w, 5);
      }
      for (let x = -10; x < 1640; x += rand(48, 110)){
        if (Math.random() < .3) { x += rand(40, 120); continue; }
        const h = rand(150, 250), w = h * rand(.26, .31), y = 560 + rand(-4, 8);
        mfd += pinePath(x, y, h, w, 6) + ' ';
        mfs += pineSnow(x, y, h, w, 6);
      }
      el('path', { d: mbd, fill: '#183236' }, mb);
      el('path', { d: mbs, fill: 'none', stroke: '#b9cacb', 'stroke-opacity': '.28', 'stroke-width': '2.2', 'stroke-linecap': 'round' }, mb);
      el('path', { d: mfd, fill: '#0e211e' }, mf);
      el('path', { d: mfs, fill: 'none', stroke: '#c9d6d5', 'stroke-opacity': '.4', 'stroke-width': '2.6', 'stroke-linecap': 'round' }, mf);
    }

    function buildGlints(){
      const box = document.getElementById('sc-glints');
      if (!box || box.childNodes.length) return;
      const n = reduced ? 0 : 14;
      for (let i = 0; i < n; i++){
        const s = document.createElement('span');
        s.className = 'sc-glint';
        s.style.left = rand(2, 98).toFixed(1) + '%';
        s.style.bottom = rand(4, 80).toFixed(1) + '%';
        s.style.animationDelay = (-rand(0, 9)).toFixed(2) + 's';
        s.style.animationDuration = rand(3.5, 7).toFixed(2) + 's';
        box.appendChild(s);
      }
    }

    try{ buildForest(); }catch(e){ console.error('[scene] forest', e); }
    try{ buildTree(); }catch(e){ console.error('[scene] tree', e); }
    buildGlints();

    /* ---------------- sky ---------------- */
    const bg = makeCanvas(1, 1), bgx = bg.getContext('2d');
    const starDot = glowSprite(32, [[0, 'rgba(255,255,255,1)'], [.2, 'rgba(250,244,230,.85)'], [.5, 'rgba(230,220,200,.18)'], [1, 'rgba(230,220,200,0)']]);
    const starWarm = glowSprite(32, [[0, 'rgba(255,250,235,1)'], [.2, 'rgba(255,232,190,.8)'], [.5, 'rgba(230,204,148,.18)'], [1, 'rgba(230,204,148,0)']]);
    const flare = (() => { // cross flare for bright stars
      const c = makeCanvas(48, 48), g = c.getContext('2d');
      const lg1 = g.createLinearGradient(0, 24, 48, 24);
      lg1.addColorStop(0, 'rgba(255,245,220,0)'); lg1.addColorStop(.5, 'rgba(255,245,220,.8)'); lg1.addColorStop(1, 'rgba(255,245,220,0)');
      g.fillStyle = lg1; g.fillRect(0, 23.3, 48, 1.4);
      const lg2 = g.createLinearGradient(24, 0, 24, 48);
      lg2.addColorStop(0, 'rgba(255,245,220,0)'); lg2.addColorStop(.5, 'rgba(255,245,220,.8)'); lg2.addColorStop(1, 'rgba(255,245,220,0)');
      g.fillStyle = lg2; g.fillRect(23.3, 0, 1.4, 48);
      return c;
    })();
    let stars = [];
    function makeStars(){
      const area = W * H;
      let n = clamp(Math.round(area / 2300), 110, 340);
      if (reduced) n = Math.round(n * .7);
      stars = [];
      for (let i = 0; i < n; i++){
        const y = Math.pow(Math.random(), 1.35) * .7; // denser toward top
        const big = Math.random() < .06;
        stars.push({
          x: Math.random(), y,
          r: big ? rand(1.6, 2.4) : rand(.45, 1.35),
          a: big ? rand(.75, 1) : rand(.3, .85),
          ph: rand(0, 6.28), sp: rand(.6, 2.2) * .001,
          amp: rand(.2, .55), big, warm: Math.random() < .25
        });
      }
    }
    function paintBg(){
      bg.width = skyCv.width; bg.height = skyCv.height;
      const g = bgx, w = bg.width, h = bg.height;
      const lin = g.createLinearGradient(0, 0, 0, h);
      lin.addColorStop(0, '#050f14'); lin.addColorStop(.32, '#0a1a20'); lin.addColorStop(.55, '#11262b');
      lin.addColorStop(.7, '#1d2c2e'); lin.addColorStop(.82, '#2a2d2c'); lin.addColorStop(1, '#2b2a2a');
      g.fillStyle = lin; g.fillRect(0, 0, w, h);
      // warm horizon glow (left, behind the tree) + cool moonlit right
      let rg = g.createRadialGradient(w * .2, h * .78, 0, w * .2, h * .78, Math.max(w, h) * .6);
      rg.addColorStop(0, 'rgba(212,169,90,.13)'); rg.addColorStop(.5, 'rgba(168,123,53,.05)'); rg.addColorStop(1, 'rgba(168,123,53,0)');
      g.fillStyle = rg; g.fillRect(0, 0, w, h);
      rg = g.createRadialGradient(w * .82, h * .12, 0, w * .82, h * .12, Math.max(w, h) * .55);
      rg.addColorStop(0, 'rgba(150,190,200,.07)'); rg.addColorStop(1, 'rgba(150,190,200,0)');
      g.fillStyle = rg; g.fillRect(0, 0, w, h);
      // milky haze band (diagonal)
      g.save();
      g.translate(w * .5, h * .3); g.rotate(-.42);
      const span = Math.hypot(w, h);
      for (let i = 0; i < 26; i++){
        const x = rand(-span * .55, span * .55), y = rand(-h * .05, h * .05), r = rand(.08, .2) * span;
        const hg = g.createRadialGradient(x, y, 0, x, y, r);
        hg.addColorStop(0, `rgba(170,195,205,${rand(.025, .05).toFixed(3)})`); hg.addColorStop(1, 'rgba(170,195,205,0)');
        g.fillStyle = hg; g.fillRect(x - r, y - r, r * 2, r * 2);
      }
      const dots = Math.round(span / DPR * 1.4);
      for (let i = 0; i < dots; i++){
        const x = rand(-span * .55, span * .55);
        const y = (Math.random() + Math.random() + Math.random() - 1.5) * h * .09;
        g.fillStyle = `rgba(235,240,240,${rand(.05, .32).toFixed(2)})`;
        const s = rand(.4, 1) * DPR; g.fillRect(x, y, s, s);
      }
      g.restore();
      // faint static dust stars across sky
      const dust = Math.round(W * H / 900);
      for (let i = 0; i < dust; i++){
        g.fillStyle = `rgba(240,240,235,${rand(.04, .22).toFixed(2)})`;
        const s = rand(.35, .8) * DPR; g.fillRect(Math.random() * w, Math.pow(Math.random(), 1.3) * h * .72, s, s);
      }
    }
    // shooting stars
    const shooters = [];
    let nextShoot = performance.now() + rand(2500, 5000);
    function spawnShooter(now){
      const dir = Math.random() < .5 ? -1 : 1;
      const ang = rand(.32, .6); // radians below horizontal
      shooters.push({
        x: W * (dir > 0 ? rand(.05, .6) : rand(.4, .95)), y: H * rand(.04, .32),
        vx: Math.cos(ang) * dir, vy: Math.sin(ang),
        speed: rand(.75, 1.15) * Math.max(W, 600) / 1000, // px per ms
        len: rand(110, 210) * (W < 500 ? .75 : 1),
        t0: now, dur: rand(700, 1100)
      });
      nextShoot = now + (reduced ? rand(14000, 24000) : rand(4000, 9000));
    }
    function drawSky(now){
      sky.setTransform(1, 0, 0, 1, 0, 0);
      sky.globalCompositeOperation = 'source-over';
      sky.globalAlpha = 1;
      sky.drawImage(bg, 0, 0);
      sky.setTransform(DPR, 0, 0, DPR, 0, 0);
      for (let i = 0; i < stars.length; i++){
        const s = stars[i];
        const tw = reduced ? 1 : 1 - s.amp * (.5 + .5 * Math.sin(now * s.sp + s.ph));
        const a = s.a * tw;
        sky.globalAlpha = a;
        const sz = s.r * 5;
        const x = s.x * W, y = s.y * H;
        sky.drawImage(s.warm ? starWarm : starDot, x - sz, y - sz, sz * 2, sz * 2);
        if (s.big){
          sky.globalAlpha = a * .55;
          const fz = s.r * 6 * (.8 + .3 * tw);
          sky.drawImage(flare, x - fz, y - fz, fz * 2, fz * 2);
        }
      }
      sky.globalAlpha = 1;
      // shooting stars
      if (now > nextShoot) spawnShooter(now);
      sky.globalCompositeOperation = 'lighter';
      for (let i = shooters.length - 1; i >= 0; i--){
        const s = shooters[i], k = (now - s.t0) / s.dur;
        if (k >= 1){ shooters.splice(i, 1); continue; }
        const dist = (now - s.t0) * s.speed;
        const hx = s.x + s.vx * dist, hy = s.y + s.vy * dist;
        const fade = k < .15 ? k / .15 : 1 - Math.pow((k - .15) / .85, 1.6);
        const L = s.len * (.4 + .6 * Math.min(1, k * 2.5));
        const tx = hx - s.vx * L, ty = hy - s.vy * L;
        const gr = sky.createLinearGradient(hx, hy, tx, ty);
        gr.addColorStop(0, `rgba(255,246,220,${(.95 * fade).toFixed(3)})`);
        gr.addColorStop(.25, `rgba(240,210,150,${(.45 * fade).toFixed(3)})`);
        gr.addColorStop(1, 'rgba(212,169,90,0)');
        sky.strokeStyle = gr; sky.lineWidth = 1.6; sky.lineCap = 'round';
        sky.beginPath(); sky.moveTo(hx, hy); sky.lineTo(tx, ty); sky.stroke();
        sky.globalAlpha = fade;
        sky.drawImage(starWarm, hx - 6, hy - 6, 12, 12);
        sky.globalAlpha = 1;
      }
      sky.globalCompositeOperation = 'source-over';
    }

    /* ---------------- snow ---------------- */
    const flakeImg = [
      glowSprite(16, [[0, 'rgba(248,244,238,.9)'], [.45, 'rgba(248,244,238,.35)'], [1, 'rgba(248,244,238,0)']]),
      glowSprite(24, [[0, 'rgba(255,255,255,1)'], [.4, 'rgba(248,244,238,.55)'], [1, 'rgba(248,244,238,0)']]),
      glowSprite(32, [[0, 'rgba(255,255,255,1)'], [.3, 'rgba(250,247,242,.75)'], [.6, 'rgba(248,244,238,.22)'], [1, 'rgba(248,244,238,0)']])
    ];
    const LAYERS = [
      { r: [.7, 1.3],  vy: [.3, .55], a: .45, sway: .25, wind: .35 },
      { r: [1.4, 2.2], vy: [.6, 1],   a: .7,  sway: .45, wind: .7 },
      { r: [2.4, 3.6], vy: [1.1, 1.7], a: .9, sway: .7,  wind: 1.15 }
    ];
    let flakes = [];
    function resetFlake(f, top){
      const L = LAYERS[f.l];
      f.r = rand(L.r[0], L.r[1]);
      f.x = Math.random() * (W + 80) - 40;
      f.y = top ? -10 - Math.random() * 40 : Math.random() * H;
      f.vy = rand(L.vy[0], L.vy[1]) * (reduced ? .7 : 1);
      f.ph = rand(0, 6.28); f.fq = rand(.006, .016);
      f.a = L.a * rand(.7, 1);
    }
    function makeFlakes(){
      let n = clamp(Math.round(W * H / 3600), 70, 180);
      if (reduced) n = Math.round(n * .5);
      if (flakes.length === n) return;
      flakes = [];
      for (let i = 0; i < n; i++){
        const u = Math.random(), f = { l: u < .45 ? 0 : u < .8 ? 1 : 2 };
        resetFlake(f, false); flakes.push(f);
      }
    }
    let wind = .25, windT = .25;
    function drawSnow(dt){
      snow.setTransform(DPR, 0, 0, DPR, 0, 0);
      snow.clearRect(0, 0, W, H);
      wind += (windT - wind) * .02 * dt;
      for (let i = 0; i < flakes.length; i++){
        const f = flakes[i], L = LAYERS[f.l];
        f.ph += f.fq * dt;
        f.y += f.vy * dt;
        f.x += (wind * L.wind + Math.sin(f.ph) * L.sway) * dt;
        if (f.y > H + 10){ resetFlake(f, true); }
        if (f.x > W + 40) f.x -= W + 80; else if (f.x < -40) f.x += W + 80;
        snow.globalAlpha = f.a;
        const s = f.r * 2.4;
        snow.drawImage(flakeImg[f.l], f.x - s, f.y - s, s * 2, s * 2);
      }
      snow.globalAlpha = 1;
    }

    /* ---------------- sizing ---------------- */
    function resize(){
      W = window.innerWidth; H = window.innerHeight; DPR = App.dpr();
      skyCv.width = Math.round(W * DPR); skyCv.height = Math.round(H * DPR);
      snowCv.width = Math.round(W * DPR); snowCv.height = Math.round(H * DPR);
      makeStars(); paintBg(); makeFlakes();
      FX._resize();
    }
    resize();
    let rzT = 0;
    window.addEventListener('resize', () => { clearTimeout(rzT); rzT = setTimeout(resize, 160); });

    /* ---------------- parallax ---------------- */
    const planes = [
      ['.sc-far', 7], ['.sc-mid', 15], ['.sc-near', 24], ['.sc-bokeh', 42]
    ].map(([sel, d]) => ({ el: sceneEl.querySelector(sel), d, lx: 1e9, ly: 1e9 })).filter(p => p.el);
    const par = { tx: 0, ty: 0, x: 0, y: 0, px: 0, py: 0, tilt: false };
    if (!reduced) planes.forEach(p => p.el.classList.add('sc-live'));
    window.addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse' && par.tilt) return;
      par.px = clamp((e.clientX / (W || 1)) * 2 - 1, -1, 1);
      par.py = clamp((e.clientY / (H || 1)) * 2 - 1, -1, 1);
    }, { passive: true });
    let beta0 = null;
    function onTilt(e){
      if (e.gamma == null || e.beta == null) return;
      if (beta0 === null) beta0 = e.beta;
      par.tilt = true;
      // slowly re-centre so the neutral holding angle drifts to zero
      beta0 += (e.beta - beta0) * .004;
      par.px = clamp(e.gamma / 28, -1, 1);
      par.py = clamp((e.beta - beta0) / 28, -1, 1);
    }
    let tiltOn = false;
    function enableTilt(){
      if (tiltOn || reduced) return;
      tiltOn = true;
      window.addEventListener('deviceorientation', onTilt, { passive: true });
    }
    const DOE = window.DeviceOrientationEvent;
    if (DOE && typeof DOE.requestPermission !== 'function' && App.coarse) enableTilt();
    App.on('envelope:open', () => {
      try{
        if (DOE && typeof DOE.requestPermission === 'function' && !tiltOn){
          DOE.requestPermission().then(r => { if (r === 'granted') enableTilt(); }).catch(() => {});
        }
      }catch(e){}
    });
    function updateParallax(now, dt){
      if (reduced) return;
      const idleX = Math.sin(now * .00011) * .32 + Math.sin(now * .000047 + 1.3) * .18;
      const idleY = Math.sin(now * .00008 + .7) * .22;
      par.tx = clamp(par.px * .85 + idleX, -1.2, 1.2);
      par.ty = clamp(par.py * .85 + idleY, -1.2, 1.2);
      const k = 1 - Math.pow(1 - .055, dt);
      par.x += (par.tx - par.x) * k; par.y += (par.ty - par.y) * k;
      windT = .22 + par.x * .55;
      for (let i = 0; i < planes.length; i++){
        const p = planes[i];
        const x = -par.x * p.d, y = -par.y * p.d * .4;
        if (Math.abs(x - p.lx) > .05 || Math.abs(y - p.ly) > .05){
          p.lx = x; p.ly = y;
          p.el.style.transform = `translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,0)`;
        }
      }
    }

    /* ---------------- tree: dazzle ---------------- */
    const tree = document.getElementById('sc-tree');
    const treeWrap = document.getElementById('sc-treewrap');
    let dazzle = false, dzTimers = [];
    function starPoint(){
      const s = tree && tree.querySelector('.sc-star-body');
      if (!s) return [W * .2, H * .5];
      const r = s.getBoundingClientRect();
      return [r.left + r.width / 2, r.top + r.height / 2];
    }
    function dazzleOff(){
      dazzle = false;
      dzTimers.forEach(clearTimeout); dzTimers = [];
      if (tree){ tree.classList.remove('sc-dazzle', 'sc-tap'); tree.setAttribute('aria-pressed', 'false'); }
      treeWrap && treeWrap.classList.remove('sc-dazzling');
    }
    function dazzleOn(){
      dazzle = true;
      tree.classList.remove('sc-tap'); void tree.getBoundingClientRect(); tree.classList.add('sc-tap');
      tree.classList.add('sc-dazzle'); tree.setAttribute('aria-pressed', 'true');
      treeWrap && treeWrap.classList.add('sc-dazzling');
      const [x, y] = starPoint();
      App.fx.burst(x, y, { kinds: ['spark', 'star', 'spark'], count: 40, power: 1.25, gravity: .35, size: 1 });
      dzTimers.push(setTimeout(() => { const [a, b] = starPoint(); App.fx.burst(a, b, { kinds: ['star', 'spark'], count: 18, power: .9, gravity: .25, size: .9 }); }, 450));
      dzTimers.push(setTimeout(() => { const [a, b] = starPoint(); App.fx.burst(a, b, { kinds: ['spark', 'star', 'heart'], count: 20, power: 1.05, gravity: .3, size: .85 }); }, 1100));
      dzTimers.push(setTimeout(dazzleOff, 4000));
    }
    if (tree){
      tree.setAttribute('aria-pressed', 'false');
      tree.addEventListener('click', () => { dazzle ? dazzleOff() : dazzleOn(); });
      tree.addEventListener('keydown', e => {
        if (e.key === 'Enter' || e.key === ' '){ e.preventDefault(); dazzle ? dazzleOff() : dazzleOn(); }
      });
      tree.addEventListener('animationend', e => { if (e.animationName === 'scSway') tree.classList.remove('sc-tap'); });
    }

    /* ---------------- global tap ---------------- */
    window.addEventListener('pointerdown', e => {
      if (e.target && e.target.closest && e.target.closest('button, a, [data-interactive]')) return;
      App.fx.burst(e.clientX, e.clientY, {
        kinds: ['heart', 'spark', 'heart', 'spark', 'star'], count: 10, power: .62, size: .78, gravity: .12, life: .85
      });
    }, { passive: true });

    /* ---------------- reset ---------------- */
    App.on('reset', () => { dazzleOff(); App.fx.clear(); });

    /* ---------------- main loop ---------------- */
    let raf = 0, last = 0, skyTick = 0;
    function loop(now){
      raf = requestAnimationFrame(loop);
      const dt = clamp((now - (last || now)) / 16.67, .2, 3); last = now;
      updateParallax(now, dt);
      drawSnow(dt);
      // sky at ~30fps (twinkle is slow) — halves its cost
      if ((skyTick++ & 1) === 0) drawSky(now);
    }
    function start(){ if (!raf){ last = 0; raf = requestAnimationFrame(loop); } }
    function stop(){ if (raf){ cancelAnimationFrame(raf); raf = 0; } }
    document.addEventListener('visibilitychange', () => { document.hidden ? stop() : start(); });
    drawSky(performance.now());
    if (!document.hidden) start();
  }
});
