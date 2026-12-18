/* 月份页面被嵌进年度总结主页面时，负责和主页面通信：
   - 主页面通知这个月是否在屏幕里，不在时暂停动画
   - 接收主页面保存的照片和文字
   - 把新挂的照片、改过的文字告诉主页面
   单独打开月份页面时，这个脚本不做任何事。 */
(function(){
  window.YB = window.YB || {};
  const listeners = [];
  window.YB.onVisibility = (fn) => listeners.push(fn);
  window.YB.locked = window.YB.locked === true;

  /* 每个月的文案可以改；封面上的名字由后台控制 */
  function editable(on){
    document.querySelectorAll('.caption__title, .caption__meta').forEach((el) => {
      if(on){
        el.contentEditable = 'true';
        el.classList.add('yb-edit');
        el.addEventListener('input', () => {
          if(parent === window) return;
          parent.postMessage({ type: 'yb:text', month: document.body.dataset.month, field: el.classList.contains('caption__title') ? 'title' : 'meta', html: el.innerHTML }, '*');
        });
      } else {
        el.contentEditable = 'false';
        el.classList.remove('yb-edit');
      }
    });
  }
  editable(!window.YB.locked);

  addEventListener('message', (e) => {
    const d = e.data || {};
    if(d.type === 'yb:visible'){
      window.YB.paused = !d.on;
      listeners.forEach((f) => f(!!d.on));
    }
    if(d.type === 'yb:photos' && window.setYBPhotos) window.setYBPhotos(d.photos || {});
    if(d.type === 'yb:texts' && d.texts){
      const t = document.querySelector('.caption__title'), m = document.querySelector('.caption__meta');
      if(t && d.texts.title) t.innerHTML = d.texts.title;
      if(m && d.texts.meta) m.innerHTML = d.texts.meta;
    }
  });

  /* 页面加载完成后告诉主页面“我准备好了”，主页面会把保存过的照片和文字发过来 */
  addEventListener('load', () => {
    if(parent !== window) parent.postMessage({ type: 'yb:ready', month: document.body.dataset.month }, '*');
  });
})();
