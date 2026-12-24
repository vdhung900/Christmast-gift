/* ===== CHỈNH Ở ĐÂY: chữ rải rác khắp trang ===== */
const DOODLE_TEXT = '50k';
/* =============================================== */

function scatter(layer) {
  layer.textContent = '';
  const W = innerWidth, H = innerHeight;
  const count = Math.round(Math.min(26, Math.max(12, (W * H) / 26000)));
  // jittered grid so the tags spread over the whole screen without clumping
  const cols = Math.max(3, Math.round(Math.sqrt(count * W / H)));
  const rows = Math.ceil(count / cols);
  const cells = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) cells.push([c, r]);
  cells.sort(() => Math.random() - .5);
  cells.slice(0, count).forEach(([c, r]) => {
    const s = document.createElement('span');
    s.className = 'ex-tag';
    s.textContent = DOODLE_TEXT;
    const x = (c + .15 + Math.random() * .7) / cols * 100;
    const y = (r + .15 + Math.random() * .7) / rows * 100;
    s.style.cssText =
      `--x:${x.toFixed(1)}%;--y:${y.toFixed(1)}%;` +
      `--r:${(Math.random() * 50 - 25).toFixed(0)}deg;` +
      `--fs:${(16 + Math.random() * 18).toFixed(0)}px;` +
      `--o:${(.32 + Math.random() * .33).toFixed(2)};` +
      `--d:${(5 + Math.random() * 4).toFixed(1)}s;--dl:${(-Math.random() * 8).toFixed(1)}s`;
    layer.appendChild(s);
  });
}

App.register('extras', {
  init() {
    const layer = document.createElement('div');
    layer.id = 'ex-doodles';
    layer.setAttribute('aria-hidden', 'true');
    document.getElementById('stages').before(layer);
    scatter(layer);
    let w = innerWidth, rz = 0;
    addEventListener('resize', () => {
      clearTimeout(rz);
      rz = setTimeout(() => { if (Math.abs(innerWidth - w) > 40) { w = innerWidth; scatter(layer); } }, 200);
    });
  }
});
