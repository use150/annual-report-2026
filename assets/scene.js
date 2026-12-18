/* 通用月份场景。页面里先定义 window.SCENE_CONFIG，再引入本脚本。
   作用：铺背景图、按类型画粒子、生成照片位、压暗画面、运行每一帧。
   一月（窗外下雪）和四月（星光环绕）有专门的页面，不走这里。 */
(function(){
  const cfg = window.SCENE_CONFIG;
  if(!cfg) return;
  const W = 1600, H = 900, P = window.Paint, TAU = P.TAU, rnd = P.rng(cfg.seed || 1);
  const svg = document.querySelector('.scene'), view = document.querySelector('.paint'), vx = view.getContext('2d');
  const [bg, b] = P.layer(W, H), [veil, v] = P.layer(W, H), [graded, gx] = P.layer(W, H);
  const outdoor = !!cfg.outdoor, type = cfg.particle || (outdoor ? 'petal' : 'dust');

  /* ---------- 照片位：一张大照片 + 三张小照片 ---------- */
  const art = cfg.art || {}, m = cfg.main;
  const sway = (tilt, delay) => outdoor ? ` class="sway" style="--tilt:${tilt}deg;animation-delay:${delay}s"` : '';
  let html = '';
  if(cfg.rope){
    const r = cfg.rope;
    html += `<path d="M${r.x1} ${r.y1}Q${(r.x1 + r.x2) / 2} ${(r.y1 + r.y2) / 2 + r.sag} ${r.x2} ${r.y2}" fill="none" stroke="#5a3e30" stroke-width="1.6" opacity=".85"/>`
      + `<circle cx="${r.x1}" cy="${r.y1}" r="4" fill="#3a2a22"/><circle cx="${r.x2}" cy="${r.y2}" r="4" fill="#3a2a22"/>`;
  }
  html += `<g class="slot" data-index="main" transform="translate(${m.x} ${m.y})"><g${sway(m.tilt || 7, -.6)}><g filter="url(#paperShadow)">`
    + `<rect class="paper" x="-240" y="-180" width="480" height="360" rx="6"/>`
    + `<rect class="slot-target" x="-220" y="-160" width="440" height="290" fill="${art.sky || '#f3ecdf'}"/>`
    + `<g class="slot-art"><circle cx="-140" cy="-90" r="28" fill="#fff6d8" opacity=".95"/>`
    + `<path d="M-220 -30L-120 -100L-30 -50L80 -125L170 -60L220 -85V130H-220Z" fill="${art.hills || '#d8c9b0'}" opacity=".75"/>`
    + `<path d="M-220 80Q-100 55 20 75T220 65V130H-220Z" fill="${art.ground || '#f0dcc0'}" opacity=".8"/></g>`
    + `<text y="162" text-anchor="middle" font-size="22" fill="#5d5248" font-family="KaiTi, STKaiti, serif">${cfg.photoLabel}</text>`;
  if(outdoor) html += `<path d="M-240 180L-186 180L-240 130Z" fill="#2a3a4a" opacity=".14"/><path d="M-240 180L-190 180L-240 134Z" fill="url(#curl)"/>`;
  html += `</g></g></g>`;
  (cfg.small || []).forEach((s, i) => {
    html += `<g class="slot" data-index="${i}" transform="translate(${s.x} ${s.y})${outdoor ? '' : ` rotate(${s.rot || 0})`}">`
      + (outdoor ? `<g class="sway" style="--tilt:${s.tilt || 9}deg;animation-delay:-${(i * 1.1 + .3).toFixed(1)}s" filter="url(#cardShadow)">` : '')
      + `<rect class="slot-frame" x="-100" y="8" width="200" height="150" rx="6"/>`
      + `<path class="slot-plus" d="M0 76V60M-8 68H8" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>`
      + `<text class="slot-label" y="104" text-anchor="middle" font-size="14" fill="currentColor">挂一张照片</text>`;
    if(outdoor) html += `<path d="M-100 158L-64 158L-100 126Z" fill="url(#curl)"/></g>`;
    else if(cfg.rope) html += `<use class="pin" href="#pin"/>`;
    html += `</g>`;
  });
  svg.insertAdjacentHTML('beforeend', html);

  /* ---------- 粒子的形状 ---------- */
  function sprite(w, h, draw){
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d')); return c;
  }
  const glowDot = (rgb) => P.glow(64, [[0, `rgba(${rgb},.95)`], [.4, `rgba(${rgb},.4)`], [1, `rgba(${rgb},0)`]]);
  const star4 = (core, rgb) => sprite(64, 64, (x) => {
    const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, `rgba(${rgb},.5)`); g.addColorStop(.4, `rgba(${rgb},.1)`); g.addColorStop(1, `rgba(${rgb},0)`);
    x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    x.fillStyle = core;
    x.beginPath(); x.moveTo(32, 5); x.lineTo(36.5, 32); x.lineTo(32, 59); x.lineTo(27.5, 32); x.closePath(); x.fill();
    x.beginPath(); x.moveTo(5, 32); x.lineTo(32, 27.5); x.lineTo(59, 32); x.lineTo(32, 36.5); x.closePath(); x.fill();
  });
  const petalSprite = (c0, c1, c2) => sprite(48, 48, (x) => {
    x.translate(24, 24);
    const g = x.createLinearGradient(0, -22, 0, 22);
    g.addColorStop(0, c0); g.addColorStop(.55, c1); g.addColorStop(1, c2);
    x.fillStyle = g; x.beginPath();
    x.moveTo(0, 21); x.bezierCurveTo(-22, 10, -21, -14, -3.4, -21.6);
    x.lineTo(0, -16); x.lineTo(3.4, -21.6);
    x.bezierCurveTo(21, -14, 22, 10, 0, 21); x.fill();
  });
  const leafSprite = (c0, c1) => sprite(44, 44, (x) => {
    x.translate(22, 26);
    const g = x.createLinearGradient(0, -20, 0, 14);
    g.addColorStop(0, c0); g.addColorStop(1, c1);
    x.fillStyle = g; x.beginPath();
    x.moveTo(0, 4); x.bezierCurveTo(-22, -2, -20, -22, -2, -20);
    x.lineTo(0, -15); x.lineTo(2, -20); x.bezierCurveTo(20, -22, 22, -2, 0, 4); x.fill();
    x.strokeStyle = c1; x.lineWidth = 1.2; x.beginPath(); x.moveTo(0, 4); x.lineTo(0, 16); x.stroke();
  });
  const SPR = {
    petal: [petalSprite('#fff0f5', '#ffb5ce', '#ff9cc2'), petalSprite('#fff8dc', '#ffe08a', '#f5c44a')],
    leaf: [leafSprite('#fff0a8', '#f0b429'), leafSprite('#ffd08a', '#e07a1f')],
    snow: [glowDot('255,255,255')],
    dust: cfg.dustTint === 'cool' ? [glowDot('220,240,255'), glowDot('255,255,255')] : [glowDot('255,226,170'), glowDot('255,246,220')],
    star: [star4('#ffffff', '255,255,255'), star4('#ffe6b0', '255,210,130')],
    fire: [glowDot('255,214,140'), glowDot('255,150,120'), glowDot('255,250,230')]
  };

  /* ---------- 粒子的初始分布 ---------- */
  const parts = [];
  const add = (n, f) => { for(let i = 0; i < n; i++) parts.push(f(i)); };
  if(type === 'petal') add(cfg.count || 150, () => ({ k: cfg.petalTint === 'gold' ? 1 : (rnd() < .7 ? 0 : 1), x: rnd() * 1720 - 60, y: rnd() * 1000 - 80, s: 6 + rnd() * 9, v: 40 + rnd() * 50, sw: 24 + rnd() * 46, ph: rnd() * TAU, f: .25 + rnd() * .45, r: rnd() * 360, rs: (rnd() - .5) * 90, q: rnd() * TAU }));
  if(type === 'leaf') add(cfg.count || 110, () => ({ k: rnd() < .6 ? 0 : 1, x: rnd() * 1720 - 60, y: rnd() * 1000 - 80, s: 7 + rnd() * 9, v: 50 + rnd() * 60, sw: 30 + rnd() * 50, ph: rnd() * TAU, f: .25 + rnd() * .45, r: rnd() * 360, rs: (rnd() - .5) * 140, q: rnd() * TAU }));
  if(type === 'snow') add(cfg.count || 240, () => ({ k: 0, x: rnd() * 1700 - 50, y: rnd() * 960, s: 1.5 + rnd() * 3.5, v: 26 + rnd() * 50, sw: 8 + rnd() * 22, ph: rnd() * TAU, f: .3 + rnd() * .5, o: .5 + rnd() * .5 }));
  if(type === 'rain') add(cfg.count || 240, () => ({ x: rnd() * 1800 - 100, y: rnd() * 960, len: 14 + rnd() * 22, v: 900 + rnd() * 500, o: .2 + rnd() * .3 }));
  if(type === 'dust') add(cfg.count || 110, () => ({ k: rnd() < .6 ? 0 : 1, x: rnd() * 1700 - 50, y: rnd() * 960, s: 2.5 + rnd() * 6, rise: 3 + rnd() * 9, sw: 10 + rnd() * 26, ph: rnd() * TAU, f: .15 + rnd() * .3, o: .22 + rnd() * .5 }));
  if(type === 'star') add(cfg.count || 150, () => ({ k: rnd() < .7 ? 0 : 1, x: rnd() * 1700 - 50, y: rnd() * 940 - 20, s: 2.5 + rnd() * 5, sw: 6 + rnd() * 18, ph: rnd() * TAU, f: .3 + rnd() * .8, o: .35 + rnd() * .6 }));

  /* 烟花：每隔一会儿在夜空里炸开一朵 */
  const bursts = [];
  let nextBurst = 1.2;
  function burst(now){
    const cx = 300 + rnd() * 1000, cy = 120 + rnd() * 260, n = 120 + (rnd() * 60 | 0);
    for(let i = 0; i < n; i++){
      const a = i / n * TAU + rnd() * .1, sp = 120 + rnd() * 220;
      bursts.push({ x: cx, y: cy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0, max: 1.4 + rnd() * 1.2, s: 1.8 + rnd() * 2.6, k: (rnd() * 3) | 0, cx, cy });
    }
    nextBurst = now * .001 + 1.1 + rnd() * 1.4;
  }

  /* ---------- 压暗：让白色文字看得清 ---------- */
  (function shade(){
    const g = v.createRadialGradient(W / 2, H * .46, H * .32, W / 2, H * .46, W * .74);
    g.addColorStop(0, 'rgba(10,8,26,0)'); g.addColorStop(1, `rgba(10,8,26,${cfg.vignette || .4})`);
    v.fillStyle = g; v.fillRect(0, 0, W, H);
    const gb = v.createLinearGradient(0, 500, 0, H), bottom = cfg.veilBottom || .56;
    gb.addColorStop(0, 'rgba(10,8,26,0)'); gb.addColorStop(.55, `rgba(10,8,26,${bottom * .36})`); gb.addColorStop(1, `rgba(10,8,26,${bottom})`);
    v.fillStyle = gb; v.fillRect(0, 500, W, H - 500);
    if(cfg.captionTop){
      const tr = v.createRadialGradient(W, 0, 0, W, 0, 640);
      tr.addColorStop(0, 'rgba(6,4,16,.62)'); tr.addColorStop(1, 'rgba(6,4,16,0)');
      v.fillStyle = tr; v.fillRect(0, 0, W, H);
    }
  })();

  let fit = { s: 1, x: 0, y: 0 };
  function resize(){
    const dpr = Math.min(2, devicePixelRatio || 1);
    view.width = Math.round(innerWidth * dpr); view.height = Math.round(innerHeight * dpr);
    fit = P.slice(view.width, view.height, W, H);
  }
  addEventListener('resize', resize); resize();
  const toX = (x) => fit.x + x * fit.s, toY = (y) => fit.y + y * fit.s;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  /* 被嵌进主页面、且不在屏幕里时不画；回到屏幕里再继续 */
  let last = performance.now(), queued = false;
  const awake = () => !(window.YB && window.YB.paused);
  function schedule(){
    if(queued || !awake()) return;
    queued = true;
    requestAnimationFrame((t) => { queued = false; frame(t); });
  }
  if(window.YB) window.YB.onVisibility((on) => { if(on){ last = performance.now(); schedule(); } });

  function drawParts(dt, now){
    for(const p of parts){
      const ph = now * .001 * p.f + p.ph;
      let sz, a = p.o ?? .9;
      if(type === 'rain'){
        p.y += p.v * dt; p.x += p.v * .1 * dt;
        if(p.y > 980){ p.y = -40; p.x = Math.random() * 1800 - 100; }
        vx.globalAlpha = p.o; vx.strokeStyle = 'rgba(225,238,255,1)'; vx.lineWidth = 1.3 * fit.s;
        vx.beginPath(); vx.moveTo(toX(p.x), toY(p.y)); vx.lineTo(toX(p.x - p.len * .1), toY(p.y - p.len)); vx.stroke();
        continue;
      }
      if(type === 'snow'){ p.y += p.v * dt; if(p.y > 960) p.y = -20; }
      else if(type === 'dust'){ p.y -= p.rise * dt; if(p.y < -20){ p.y = 930; p.x = Math.random() * 1700 - 50; } }
      else if(type === 'star'){ a = p.o * (.35 + .65 * Math.abs(Math.sin(now * .001 * p.f + p.ph))); }
      else {
        p.y += p.v * dt; p.r += p.rs * dt;
        if(p.y > 980){ p.y = -60; p.x = Math.random() * 1720 - 60; }
      }
      const X = p.x + Math.sin(ph) * (p.sw || 0);
      sz = (p.s || 3) * fit.s;
      vx.save();
      if(type === 'petal' || type === 'leaf'){
        vx.translate(toX(X), toY(p.y)); vx.rotate(p.r * Math.PI / 180);
        vx.scale(.5 + .5 * Math.abs(Math.sin(now * .0012 * p.f + p.q)), 1);
        vx.globalAlpha = .92;
        vx.drawImage(SPR[type][p.k], -sz, -sz, sz * 2, sz * 2);
      } else {
        vx.globalAlpha = a;
        vx.drawImage(SPR[type][p.k || 0], toX(X) - sz, toY(p.y) - sz, sz * 2, sz * 2);
      }
      vx.restore();
    }
  }

  function frame(now){
    if(!awake()) return;
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    vx.setTransform(1, 0, 0, 1, 0, 0); vx.globalAlpha = 1; vx.filter = 'none'; vx.globalCompositeOperation = 'source-over';
    vx.drawImage(graded, fit.x, fit.y, W * fit.s, H * fit.s);
    vx.globalCompositeOperation = 'lighter';
    drawParts(dt, now);
    if(type === 'firework'){
      if(now * .001 > nextBurst) burst(now);
      for(let i = bursts.length - 1; i >= 0; i--){
        const q = bursts[i];
        q.life += dt; if(q.life >= q.max){ bursts.splice(i, 1); continue; }
        q.vx *= .985; q.vy = q.vy * .985 + 70 * dt; q.x += q.vx * dt; q.y += q.vy * dt;
        const k = 1 - q.life / q.max, sz = q.s * fit.s;
        vx.globalAlpha = .9 * k;
        vx.drawImage(SPR.fire[q.k], toX(q.x) - sz, toY(q.y) - sz, sz * 2, sz * 2);
      }
    }
    vx.globalAlpha = 1; vx.globalCompositeOperation = 'source-over';
    P.bloom(vx, view.width, view.height, cfg.bloom || .06);
    vx.drawImage(veil, fit.x, fit.y, W * fit.s, H * fit.s);
    if(!still) schedule();
  }

  /* ---------- 背景：优先使用生成的背景图；图不存在时用渐变代替 ---------- */
  const bgImg = new Image();
  const start = () => schedule();
  bgImg.onload = () => {
    const s = Math.max(W / bgImg.width, H / bgImg.height);
    b.imageSmoothingQuality = 'high';
    b.drawImage(bgImg, (W - bgImg.width * s) / 2, (H - bgImg.height * s) / 2, bgImg.width * s, bgImg.height * s);
    gx.drawImage(bg, 0, 0); start();
  };
  bgImg.onerror = () => {
    const g = b.createLinearGradient(0, 0, 0, H), c = cfg.fallback || ['#557fb0', '#d9e8f0'];
    g.addColorStop(0, c[0]); g.addColorStop(1, c[1]);
    b.fillStyle = g; b.fillRect(0, 0, W, H);
    gx.drawImage(bg, 0, 0); start();
  };
  bgImg.src = cfg.bg;
})();
