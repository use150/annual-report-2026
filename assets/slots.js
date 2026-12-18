/* 照片挂载位：只负责显示照片。
   初版里照片由后台挂（assets/admin.js），页面内不再提供上传入口；
   分享版里照片由主页面下发并固定。 */
(function(){
  const NS = 'http://www.w3.org/2000/svg';
  const slots = Array.from(document.querySelectorAll('.slot'));
  const defs = document.querySelector('.scene defs');

  /* 把一张图挂到某个位置上 */
  function place(slot, dataURL){
    const frame = slot.querySelector('.slot-target, .slot-frame');
    if(!frame) return;
    const x = frame.x.baseVal.value, y = frame.y.baseVal.value;
    const w = frame.width.baseVal.value, h = frame.height.baseVal.value;
    const id = 'clip-' + Math.random().toString(36).slice(2, 8);
    const clip = document.createElementNS(NS, 'clipPath');
    clip.setAttribute('id', id);
    const r = document.createElementNS(NS, 'rect');
    r.setAttribute('x', x); r.setAttribute('y', y);
    r.setAttribute('width', w); r.setAttribute('height', h);
    r.setAttribute('rx', frame.getAttribute('rx') || 6);
    clip.appendChild(r);
    defs.appendChild(clip);

    const old = slot.querySelector('.slot-photo');
    if(old) old.remove();
    const img = document.createElementNS(NS, 'image');
    img.setAttribute('class', 'slot-photo');
    img.setAttribute('href', dataURL);
    img.setAttribute('x', x); img.setAttribute('y', y);
    img.setAttribute('width', w); img.setAttribute('height', h);
    img.setAttribute('preserveAspectRatio', 'xMidYMid slice');
    img.setAttribute('clip-path', 'url(#' + id + ')');

    const anchor = slot.querySelector('.slot-art') || frame;
    anchor.after(img);
    slot.classList.add('has-photo');
  }

  function clear(slot){
    const img = slot.querySelector('.slot-photo');
    if(img) img.remove();
    slot.classList.remove('has-photo');
  }

  /* 主页面发来这个月已保存的照片：{ 位置编号: 图片数据 } */
  window.setYBPhotos = (photos) => {
    slots.forEach((slot) => {
      const d = photos[slot.dataset.index];
      if(d) place(slot, d); else clear(slot);
    });
  };
})();
