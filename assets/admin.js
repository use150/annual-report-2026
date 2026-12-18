/* 后台：入口在总结页右下角一小块区域，点一下要求输入密码（baobao）。
   进去以后可以：改封面上的名字、逐月挂照片、生成分享版。
   密码只用来挡住随手点进来的访客，它写在网页里，不能当真正的安全机制用。 */
(function(){
  const PASS = 'baobao';
  const DB = 'yearbook2025';
  const IDX = ['main', '0', '1', '2'];
  const MONTH_NAMES = ['一月', '二月', '三月', '四月', '五月', '六月', '七月', '八月', '九月', '十月', '十一月', '十二月'];
  const panels = document.getElementById('adminPanels');
  const status = document.getElementById('adminStatus');
  const frameOf = {};
  document.querySelectorAll('iframe[data-month]').forEach((f) => { frameOf[f.dataset.month] = f; });
  const memory = {};

  /* ---------- 存取 ---------- */
  let db = null;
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
      const t = db.transaction('kv', 'readwrite').objectStore('kv').delete(k);
      t.onsuccess = res; t.onerror = res;
    }catch(e){ res(); }
  });

  /* 把选中的图缩小到最长边 1400 像素再转成 JPG，避免存进去太大 */
  function shrink(file, done){
    const img = new Image();
    img.onload = () => {
      const s = Math.min(1, 1400 / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(img.src);
      done(c.toDataURL('image/jpeg', .88));
    };
    img.onerror = () => done(null);
    img.src = URL.createObjectURL(file);
  }

  /* ---------- 入口：总结页右下角的一小块，先要密码 ---------- */
  const dock = document.getElementById('adminDock');
  dock.addEventListener('click', async () => {
    if(dock.classList.contains('in')) return close();
    const code = prompt('请输入密码');
    if(code === null) return;
    if(code.trim() !== PASS){ status.textContent = '密码不对'; return; }
    await open();
  });
  async function open(){
    dock.classList.add('in');
    dock.textContent = '';
    panels.hidden = false;
    await refresh();
  }
  function close(){
    dock.classList.remove('in');
    panels.hidden = true;
    status.textContent = '';
    renderDock();
  }
  function renderDock(){
    dock.innerHTML = '<span class="dock__dot"></span>';
    dock.title = '设置';
    dock.setAttribute('aria-label', '设置');
  }

  /* ---------- 逐月的照片 ---------- */
  async function refresh(){
    const name = await get('cover:name');
    document.getElementById('nameInput').value = name || '小g';
    const sel = document.getElementById('monthPick');
    const at = sel.value || '1';
    sel.innerHTML = MONTH_NAMES.map((n, i) => '<option value="' + (i + 1) + '">' + n + '</option>').join('');
    sel.value = at;
    renderMonth();
  }
  async function renderMonth(){
    const m = document.getElementById('monthPick').value;
    const box = document.getElementById('photoRows');
    box.innerHTML = '';
    for(const idx of IDX){
      const data = await get('photo:' + m + '/' + idx);
      const row = document.createElement('div');
      row.className = 'prow';
      row.innerHTML = '<span class="prow__label">' + (idx === 'main' ? '大照片' : '小照片 ' + (Number(idx) + 1)) + '</span>'
        + '<span class="prow__thumb">' + (data ? '<img alt="" src="' + data + '">' : '<i>还没有照片</i>') + '</span>'
        + '<button class="btn2" type="button" data-act="pick">选图</button>'
        + '<button class="btn2" type="button" data-act="clear">移除</button>';
      const pick = row.querySelector('[data-act="pick"]');
      const input = document.createElement('input');
      input.type = 'file'; input.accept = 'image/*'; input.hidden = true;
      row.appendChild(input);
      pick.addEventListener('click', () => { input.value = ''; input.click(); });
      input.addEventListener('change', () => {
        const file = input.files[0];
        if(!file) return;
        shrink(file, async (url) => {
          if(!url) return;
          await set('photo:' + m + '/' + idx, url);
          const f = frameOf[m];
          if(f && f.contentWindow) f.contentWindow.postMessage({ type: 'yb:photos', photos: await photosOf(m) }, '*');
          renderMonth();
          status.textContent = '已更新';
        });
      });
      row.querySelector('[data-act="clear"]').addEventListener('click', async () => {
        await del('photo:' + m + '/' + idx);
        const f = frameOf[m];
        if(f && f.contentWindow) f.contentWindow.postMessage({ type: 'yb:photos', photos: await photosOf(m) }, '*');
        renderMonth();
        status.textContent = '已移除';
      });
      box.appendChild(row);
    }
  }
  async function photosOf(m){
    const out = {};
    for(const idx of IDX){ const d = await get('photo:' + m + '/' + idx); if(d) out[idx] = d; }
    return out;
  }
  document.getElementById('monthPick').addEventListener('change', renderMonth);

  /* ---------- 封面上的名字 ---------- */
  const nameInput = document.getElementById('nameInput');
  nameInput.addEventListener('input', () => {
    document.getElementById('coverName').textContent = nameInput.value.trim() || '小g';
  });
  nameInput.addEventListener('change', async () => {
    const v = nameInput.value.trim() || '小g';
    document.getElementById('coverName').textContent = v;
    await set('cover:name', v);
    const f = document.getElementById('coverFrame');
    if(f && f.contentWindow) f.contentWindow.postMessage({ type: 'yb:name', name: v }, '*');
    status.textContent = '名字已更新';
  });

  /* ---------- 生成分享版 ---------- */
  let bundle = null;
  function loadBundle(){
    if(bundle) return Promise.resolve(bundle);
    return new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = 'assets/months-bundle.js';
      s.onload = () => {
        if(window.COVER_SHELL && window.MONTH_BUNDLE && window.BG_DATA && window.SHARE_SHELL){
          bundle = { cover: window.COVER_SHELL, list: window.MONTH_BUNDLE, bg: window.BG_DATA, shell: window.SHARE_SHELL, audio: window.AUDIO_DATA || '' };
          res(bundle);
        } else rej(new Error('months-bundle.js 的内容不完整，请先运行 _tools/build_app.py'));
      };
      s.onerror = () => rej(new Error('没有找到 assets/months-bundle.js，请先运行 _tools/build_app.py'));
      document.head.appendChild(s);
    });
  }
  const inject = (html, name) => html.split('__BG__').join('__BGDATA__')
    .replace('<head>', '<head><script>window.YB={locked:true};window.COVER_NAME=' + JSON.stringify(name) + ';</script>')
    .replace('__BGDATA__', '');
  async function buildShare(){
    const btn = document.getElementById('buildBtn');
    btn.disabled = true; status.textContent = '正在生成，请稍候……';
    try{
      const b = await loadBundle();
      const name = (await get('cover:name')) || document.getElementById('coverName').textContent || '小g';
      const cover = b.cover.replace('<head>', '<head><script>window.YB={locked:true};window.COVER_NAME=' + JSON.stringify(name) + ';</script>');
      const monthsOut = b.list.map((m) => ({
        id: m.id, title: m.title,
        html: m.html.split('__BG__').join(b.bg[m.id] || '').replace('<head>', '<head><script>window.YB={locked:true};</script>')
      }));
      const photos = {}, texts = {};
      for(let i = 1; i <= 12; i++){
        for(const idx of IDX){ const p = await get('photo:' + i + '/' + idx); if(p) photos[i + '/' + idx] = p; }
        const t = await get('text:' + i + '/title'), mt = await get('text:' + i + '/meta');
        if(t || mt) texts[i] = { title: t, meta: mt };
      }
      const data = {
        cover, name, months: monthsOut, photos, texts,
        audio: b.audio || '',
        summary: { title: document.getElementById('sumTitle').innerHTML, p1: document.getElementById('sumP1').innerHTML, p2: document.getElementById('sumP2').innerHTML }
      };
      const json = JSON.stringify(data).replace(/<\//g, '<\\/');
      const html = b.shell.replace('/*__DATA__*/{}', 'window.SHARE=' + json + ';');
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([html], { type: 'text/html' }));
      a.download = (name || '2026') + '的年度生涯报告.html';
      document.body.appendChild(a); a.click(); a.remove();
      status.textContent = '已生成，在浏览器的下载记录里可以找到。';
    }catch(err){
      status.textContent = '生成失败：' + err.message;
    }
    btn.disabled = false;
  }
  document.getElementById('buildBtn').addEventListener('click', buildShare);

  /* ---------- 启动：恢复名字和“已看完”状态 ---------- */
  (async () => {
    db = await openDB();
    const name = (await get('cover:name')) || '小g';
    document.getElementById('coverName').textContent = name;
    const cf = document.getElementById('coverFrame');
    if(cf && cf.contentWindow) cf.contentWindow.postMessage({ type: 'yb:name', name }, '*');
    renderDock();
    const saved = await get('meta');
    if(saved && saved.unlocked) document.body.classList.add('unlocked');
    if(saved && saved.summary){
      if(saved.summary.title) document.getElementById('sumTitle').innerHTML = saved.summary.title;
      if(saved.summary.p1) document.getElementById('sumP1').innerHTML = saved.summary.p1;
      if(saved.summary.p2) document.getElementById('sumP2').innerHTML = saved.summary.p2;
    }
    /* 月份页面准备好后，把存过的照片和文字发给它 */
    addEventListener('message', async (e) => {
      const d = e.data || {}, win = e.source;
      if(!win) return;
      if(d.type === 'yb:ready' && d.month){
        const photos = await photosOf(d.month);
        const texts = { title: await get('text:' + d.month + '/title'), meta: await get('text:' + d.month + '/meta') };
        win.postMessage({ type: 'yb:photos', photos }, '*');
        win.postMessage({ type: 'yb:texts', texts }, '*');
      } else if(d.type === 'yb:photo'){
        /* 初版里月份页面自己不能上传，这条留给将来用 */
        if(d.data) await set('photo:' + d.month + '/' + d.index, d.data); else await del('photo:' + d.month + '/' + d.index);
      } else if(d.type === 'yb:text'){
        await set('text:' + d.month + '/' + d.field, d.html);
      } else if(d.type === 'yb:coverReady'){
        win.postMessage({ type: 'yb:name', name: document.getElementById('coverName').textContent || '小g' }, '*');
      }
    });
  })();
})();