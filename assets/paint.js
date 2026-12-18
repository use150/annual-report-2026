/* 绘画工具箱：各月份的动画风场景共用。
   用 Canvas 2D 分层作画，提供噪声、柔光、锥形枝条、景深模糊和泛光。 */
window.Paint = (function(){
  const TAU = Math.PI * 2;

  /* 固定种子随机：同一个月份每次画出来都一样 */
  function rng(seed){
    let a = seed | 0;
    return function(){
      a = a + 0x6D2B79F5 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  /* 值噪声与分形叠加：决定云、花团、山脊这些不规则的形状 */
  const perm = new Uint8Array(512);
  (function(){
    const r = rng(1337), p = [];
    for(let i = 0; i < 256; i++) p[i] = i;
    for(let i = 255; i > 0; i--){ const j = (r() * (i + 1)) | 0; const t = p[i]; p[i] = p[j]; p[j] = t; }
    for(let i = 0; i < 512; i++) perm[i] = p[i & 255];
  })();
  function noise(x, y){
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const h = (a, b) => perm[(perm[a & 255] + b) & 255] / 255;
    const a = h(xi, yi), b = h(xi + 1, yi), c = h(xi, yi + 1), d = h(xi + 1, yi + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  function fbm(x, y, oct){
    let s = 0, a = .5, n = 0;
    for(let i = 0; i < oct; i++){
      s += a * noise(x, y); n += a;
      x = x * 2.03 + 17.1; y = y * 2.01 + 9.7; a *= .5;
    }
    return s / n;
  }
  const clamp = (v, lo, hi) => v < lo ? lo : v > hi ? hi : v;

  /* 新建一块离屏画布 */
  function layer(w, h){
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    return [c, c.getContext('2d')];
  }

  /* 柔和的圆形光斑 */
  function glow(size, stops){
    const [c, x] = layer(size, size), m = size / 2, g = x.createRadialGradient(m, m, 0, m, m, m);
    for(const [o, col] of stops) g.addColorStop(o, col);
    x.fillStyle = g; x.fillRect(0, 0, size, size);
    return c;
  }

  /* 泛光：把画面里的亮部提出来，缩小后模糊，再叠加回原画面 */
  const scratch = [null, null];
  function bloom(ctx, w, h, strength){
    const sw = Math.max(1, Math.round(w / 8)), sh = Math.max(1, Math.round(h / 8));
    if(!scratch[0] || scratch[0].width !== sw || scratch[0].height !== sh){
      scratch[0] = layer(sw, sh)[0]; scratch[1] = layer(sw, sh)[0];
    }
    const a = scratch[0].getContext('2d'), b = scratch[1].getContext('2d');
    a.globalCompositeOperation = 'source-over'; a.clearRect(0, 0, sw, sh);
    a.drawImage(ctx.canvas, 0, 0, sw, sh);
    b.globalCompositeOperation = 'source-over'; b.clearRect(0, 0, sw, sh);
    b.drawImage(scratch[0], 0, 0);
    b.globalCompositeOperation = 'multiply'; b.drawImage(scratch[0], 0, 0); b.drawImage(scratch[0], 0, 0);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = strength;
    ctx.filter = 'blur(' + Math.max(4, w / 300) + 'px)';
    ctx.drawImage(scratch[1], 0, 0, w, h);
    ctx.restore();
  }

  /* 与 SVG 的 xMidYMid slice 相同的铺满方式：保证画布和照片层对得上 */
  function slice(vw, vh, W, H){
    const s = Math.max(vw / W, vh / H);
    return { s, x: (vw - W * s) / 2, y: (vh - H * s) / 2 };
  }

  /* 三次贝塞尔曲线上的一点 */
  function bezier(p, t){
    const u = 1 - t, a = u*u*u, b = 3*u*u*t, c = 3*u*t*t, d = t*t*t;
    return [a*p[0][0] + b*p[1][0] + c*p[2][0] + d*p[3][0], a*p[0][1] + b*p[1][1] + c*p[2][1] + d*p[3][1]];
  }

  /* 沿一串点画一根两头粗细不同的枝条 */
  function taper(ctx, pts, w0, w1, fill){
    const n = pts.length, L = [], R = [];
    for(let i = 0; i < n; i++){
      const p = pts[i], q = pts[Math.min(i + 1, n - 1)], o = pts[Math.max(i - 1, 0)];
      let dx = q[0] - o[0], dy = q[1] - o[1];
      const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
      const w = (w0 + (w1 - w0) * i / (n - 1)) / 2;
      L.push([p[0] - dy * w, p[1] + dx * w]); R.push([p[0] + dy * w, p[1] - dx * w]);
    }
    ctx.beginPath(); ctx.moveTo(L[0][0], L[0][1]);
    for(const [x, y] of L) ctx.lineTo(x, y);
    for(let i = n - 1; i >= 0; i--) ctx.lineTo(R[i][0], R[i][1]);
    ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
  }

  return { TAU, rng, noise, fbm, clamp, layer, glow, bloom, slice, bezier, taper };
})();
