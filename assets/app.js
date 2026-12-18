/* 年度总结初版的逻辑：
   - 只让屏幕里的那个月份播放动画，其余月份暂停
   - 第一次滚到总结页后，解锁右侧的月份导航
   - 各个月份里挂的照片、改过的文字，以及总结页的文字，都保存在浏览器里（IndexedDB）
   - “生成分享版”：把十二个月、照片和文字打包成一个不能再修改的网页文件 */
(function(){
  const DB = 'yearbook2025';
  const chapters = Array.from(document.querySelectorAll('.chapter'));
  const frames = {};                         // 月份编号 -> 对应的 iframe
  chapters.forEach((c) => { if(c.dataset.month) frames[c.dataset.month] = c.querySelector('iframe'); });
  const summary = document.getElementById('summary');
  const rail = document.getElementById('rail');
  const status = document.getElementById('status');
  const sumTitle = document.getElementById('sumTitle'), sumP1 = document.getElementById('sumP1'), sumP2 = document.getElementById('sumP2');
  const IDX = ['main', '0', '1', '2'];
  let db = null;
  const memory = {};                         // 浏览器不支持 IndexedDB 时，退回到只在本次打开期间保存

  /* ---------- 保存 ---------- */
  const openDB = () => new Promise((res) => {
    try{
      const r = indexedDB.open(DB, 1);
      r.onupgradeneeded = () => r.result.createObjectStore('kv');
      r.onsuccess = () => res(r.result);
      r.onerror = () => res(null);
    }catch(e){ res(null); }
  });
  const get = (k) => new Promise((res) => {
    if(!db) return res(memory[k]);
    try{
      const q = db.transaction('kv').objectStore('kv').get(k);
      q.onsuccess = () => res(q.result); q.onerror = () => res(undefined);
    }catch(e){ res(undefined); }
  });
  const set = (k, v) => new Promise((res) => {
    memory[k] = v;
    if(!db) return res();
    try{
      const t = db.transaction('kv', 'readwrite').objectStore('kv').put(v, k);
      t.onsuccess = res; t.onerror = res;
    }catch(e){ res(); }
  });
  const del = (k) => new Promise((res) => {
    delete memory[k];
    if(!db) return res();
    try{
      const t = db.transaction('kv', 'readwrite').objectStore('kv').del(k);
      t.onsuccess = res; t.onerror = res;
    }catch(e){ res(); }
  });
  const textKey = (m, f) => 'text:' + m + '/' + f;
  const photoKey = (m, i) => 'photo:' + m + '/' + i;
  const saveMeta = () => set('meta', meta);

  /* ---------- 月份导航 ---------- */
  let meta = { unlocked: false };
  const visible = {};
  const dots = {};
  const items = chapters.map((c) => ({ el: c, label: c.title, month: c.dataset.month || null }));
  items.forEach((it, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.setAttribute('aria-label', it.month ? it.label : '总结');
    if(!it.month) b.textContent = '终';
    b.addEventListener('click', () => it.el.scrollIntoView({ behavior: 'smooth' }));
    rail.appendChild(b);
    dots[it.month || 'summary'] = b;
  });
  function unlock(){
    if(meta.unlocked) return;
    meta.unlocked = true;
    document.body.classList.add('unlocked');
    saveMeta();
  }
  function setVisible(month, on){
    if(visible[month] === on) return;
    visible[month] = on;
    const f = frames[month];
    if(f && f.contentWindow) f.contentWindow.postMessage({ type: 'yb:visible', on }, '*');
    Object.keys(dots).forEach((k) => dots[k].classList.toggle('on', k === month && on));
  }

  const io = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      const c = en.target;
      if(c.dataset.month) setVisible(c.dataset.month, en.intersectionRatio >= .5);
      else if(en.intersectionRatio >= .6) unlock();
    });
  }, { threshold: [.5, .6] });
  chapters.forEach((c) => io.observe(c));

  addEventListener('scroll', () => { if(scrollY > 40) document.body.classList.add('scrolled'); }, { passive: true });

  /* 月份选择：总结页上的一排按钮，点了直接跳到那个月 */
  const grid = document.getElementById('months');
  items.filter((it) => it.month).forEach((it) => {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = it.label;
    b.addEventListener('click', () => it.el.scrollIntoView({ behavior: 'smooth' }));
    grid.appendChild(b);
  });

  /* ---------- 和各月份页面之间收发消息 ---------- */
  addEventListener('message', async (e) => {
    const d = e.data || {}, win = e.source;
    if(!win) return;
    if(d.type === 'yb:ready'){
      const photos = {}, texts = {};
      for(const idx of IDX){ const p = await get(photoKey(d.month, idx)); if(p) photos[idx] = p; }
      texts.title = await get(textKey(d.month, 'title'));
      texts.meta = await get(textKey(d.month, 'meta'));
      win.postMessage({ type: 'yb:photos', photos }, '*');
      win.postMessage({ type: 'yb:texts', texts }, '*');
      win.postMessage({ type: 'yb:visible', on: !!visible[d.month] }, '*');
    } else if(d.type === 'yb:photo'){
      if(d.data) await set(photoKey(d.month, d.index), d.data); else await del(photoKey(d.month, d.index));
    } else if(d.type === 'yb:text'){
      await set(textKey(d.month, d.field), d.html);
    }
  });

  /* ---------- 总结页的文字 ---------- */
  let timer = 0;
  function watchSummary(el){
    el.addEventListener('input', () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        meta.summary = { title: sumTitle.innerHTML, p1: sumP1.innerHTML, p2: sumP2.innerHTML };
        saveMeta();
      }, 400);
    });
  }
  [sumTitle, sumP1, sumP2].forEach(watchSummary);

  /* ---------- 生成分享版 ---------- */
  let bundle = null;
  function loadBundle(){
    if(bundle) return Promise.resolve(bundle);
    return new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = 'assets/months-bundle.js';
      s.onload = () => {
        if(window.MONTH_BUNDLE && window.BG_DATA && window.SHARE_SHELL){
          bundle = { list: window.MONTH_BUNDLE, bg: window.BG_DATA, shell: window.SHARE_SHELL };
          res(bundle);
        } else rej(new Error('months-bundle.js 的内容不完整'));
      };
      s.onerror = () => rej(new Error('没有找到 assets/months-bundle.js'));
      document.head.appendChild(s);
    });
  }
  async function buildShare(){
    const btn = document.getElementById('buildBtn');
    btn.disabled = true; status.textContent = '正在生成，请稍候……';
    try{
      const b = await loadBundle();
      const monthsOut = b.list.map((m) => ({
        id: m.id, title: m.title,
        html: m.html.split('__BG__').join(b.bg[m.id] || '').replace('<head>', '<head><script>window.YB={locked:true};</script>')
      }));
      const photos = {}, texts = {};
      for(let i = 1; i <= 12; i++){
        for(const idx of IDX){ const p = await get(photoKey(i, idx)); if(p) photos[i + '/' + idx] = p; }
        const t = await get(textKey(i, 'title')), mt = await get(textKey(i, 'meta'));
        if(t || mt) texts[i] = { title: t, meta: mt };
      }
      const data = {
        months: monthsOut, photos, texts,
        summary: { title: sumTitle.innerHTML, p1: sumP1.innerHTML, p2: sumP2.innerHTML }
      };
      const json = JSON.stringify(data).replace(/<\//g, '<\\/');
      const html = b.shell.replace('/*__DATA__*/{}', 'window.SHARE=' + json + ';');
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([html], { type: 'text/html' }));
      a.download = '2025年度总结.html';
      document.body.appendChild(a); a.click(); a.remove();
      status.textContent = '已生成「2025年度总结.html」，在浏览器的下载记录里可以找到。';
    }catch(err){
      status.textContent = '生成失败：' + err.message;
    }
    btn.disabled = false;
  }
  document.getElementById('buildBtn').addEventListener('click', buildShare);

  /* ---------- 启动 ---------- */
  (async () => {
    db = await openDB();
    const saved = await get('meta');
    if(saved) meta = saved;
    if(meta.unlocked) document.body.classList.add('unlocked');
    if(meta.summary){
      if(meta.summary.title) sumTitle.innerHTML = meta.summary.title;
      if(meta.summary.p1) sumP1.innerHTML = meta.summary.p1;
      if(meta.summary.p2) sumP2.innerHTML = meta.summary.p2;
    }
    /* 带着 #summary 打开时，等页面排好后再定位到总结页 */
    if(location.hash === '#summary') setTimeout(() => summary.scrollIntoView(), 300);
  })();
})();
