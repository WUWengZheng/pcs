/* ===== UI 组件:modal / drawer / toast / actionSheet / confirm ===== */
(function(){
  const root = ()=>document.getElementById('overlay-root');

  function closeEl(el){ if(el && el.parentNode) el.parentNode.removeChild(el); }

  function modal(opt){
    const ov = document.createElement('div');
    ov.className = 'overlay';
    const w = opt.width || 560;
    ov.innerHTML =
      '<div class="modal" role="dialog" aria-modal="true" style="width:'+w+'px">'+
        '<div class="modal-head"><div class="mt">'+esc(opt.title||'')+'</div>'+
        '<button class="modal-x" data-x aria-label="关闭">✕</button></div>'+
        '<div class="modal-body"></div>'+
        (opt.actions? '<div class="modal-foot"></div>':'')+
      '</div>';
    const body = ov.querySelector('.modal-body');
    if(typeof opt.body === 'string') body.innerHTML = opt.body; else if(opt.body) body.appendChild(opt.body);
    const foot = ov.querySelector('.modal-foot');
    const close = ()=>closeEl(ov);
    if(foot && opt.actions){
      opt.actions.forEach(a=>{
        const b = document.createElement('button');
        b.className = 'btn'+(a.primary?' primary':'')+(a.danger?' danger':'');
        b.textContent = a.label;
        b.onclick = ()=>{ if(a.onClick){ const r = a.onClick(); if(r===false) return; } close(); };
        foot.appendChild(b);
      });
    }
    ov.addEventListener('mousedown', e=>{ if(e.target===ov && !opt.lock) close(); });
    ov.querySelector('[data-x]').onclick = close;
    root().appendChild(ov);
    try{ ov.querySelector('[data-x]').focus(); }catch(e){}
    if(opt.onOpen) opt.onOpen(body, close);
    return { close, body };
  }

  function drawer(opt){
    const mask = document.createElement('div');
    mask.className = 'drawer-mask';
    const dr = document.createElement('div');
    dr.className = 'drawer';
    dr.setAttribute('role','dialog');
    dr.setAttribute('aria-modal','true');
    if(opt.width) dr.style.width = opt.width+'px';
    dr.innerHTML =
      '<div class="modal-head"><div class="mt">'+esc(opt.title||'')+'</div>'+
      '<button class="modal-x" data-x aria-label="关闭">✕</button></div>'+
      '<div class="drawer-body"></div>';
    const body = dr.querySelector('.drawer-body');
    if(typeof opt.body === 'string') body.innerHTML = opt.body; else if(opt.body) body.appendChild(opt.body);
    const close = ()=>{ closeEl(mask); closeEl(dr); };
    mask.onclick = close;
    dr.querySelector('[data-x]').onclick = close;
    root().appendChild(mask); root().appendChild(dr);
    if(opt.onOpen) opt.onOpen(body, close);
    return { close, body };
  }

  function toast(msg, type){
    const t = document.createElement('div');
    t.className = 'toast'+(type?' '+type:'');
    const ic = type==='success'?'✓':type==='error'?'✕':type==='warn'?'!':'ℹ';
    t.innerHTML = '<b style="font-size:12px">'+ic+'</b><span>'+esc(msg)+'</span>';
    document.getElementById('toast-root').appendChild(t);
    setTimeout(()=>{ t.style.opacity='0'; t.style.transition='opacity .25s'; setTimeout(()=>closeEl(t),260); }, 2600);
  }

  function confirmBox(title, text, onOk, okLabel){
    modal({
      title:title, width:420,
      body:'<div style="font-size:13.5px;color:var(--text)">'+esc(text)+'</div>',
      actions:[
        {label:'取消'},
        {label:okLabel||'确定', primary:true, onClick:onOk}
      ]
    });
  }

  function actionSheet(opt){
    const mask = document.createElement('div');
    mask.className='sheet-mask';
    const sh = document.createElement('div');
    sh.className='sheet';
    let h = '<div class="sh-t">'+esc(opt.title||'操作')+'</div>';
    sh.innerHTML = h;
    const close = ()=>{ closeEl(mask); closeEl(sh); };
    opt.items.forEach(it=>{
      const d = document.createElement('div');
      d.className='sh-item'+(it.danger?' danger':'');
      d.textContent = it.label;
      d.onclick = ()=>{ close(); if(it.onClick) it.onClick(); };
      sh.appendChild(d);
    });
    const c = document.createElement('div');
    c.className='sh-item sh-cancel'; c.textContent='取消';
    c.onclick = close;
    sh.appendChild(c);
    mask.onclick = close;
    root().appendChild(mask); root().appendChild(sh);
    return { close };
  }

  /* 统一原型说明图标:代替满屏"待确认"文案,hover/focus 展示 Tooltip */
  function info(tip){
    return '<span class="info-ic" tabindex="0" role="note" aria-label="原型说明" data-tip="'+esc(tip)+'">ⓘ</span>';
  }

  /* 状态徽标统一映射 */
  const BADGE = {
    '未开始':'gray','进行中':'blue','已完成':'green','延期':'red','阻塞':'orange','已跳过':'gray',
    '开放':'orange','处理中':'blue','已关闭':'gray',
    '待检查':'orange','通过':'green','有条件通过':'blue','不通过':'red',
    '待处理':'orange','待复检':'blue','已解决':'green',
    '一般':'gray','重要':'orange','严重':'red',
    '正常':'green','关注':'orange','风险':'red',
    '待评估':'orange','已采纳':'green','暂不采纳':'gray',
    '待开始':'gray','已同步':'green','已审核':'green','已生成':'blue','待完成':'orange','未开始 ':'gray',
    '已到货':'green','待到货':'blue','延期到货':'red','执行中':'blue','已签约':'green','草签':'gray',
    '待验收':'orange','已验收':'green','售后期':'blue','已结项':'green','不适用':'gray','存在问题':'red',
    '验收合格':'green','执行完成':'green','未进入售后':'gray','售后期满':'green',
    '安装调试中':'blue','安装调试完成':'green','安装/调试完成':'green','未开始':'gray',
    '高':'red','中':'orange','低':'gray','open':'orange','done':'green'
  };
  function badge(text, cls){ return '<span class="badge '+(cls||BADGE[text]||'gray')+'">'+esc(text)+'</span>'; }

  function progressBar(pct, cls, h){
    return '<div class="prog-row"><div class="prog grow '+(cls||'')+'"'+(h?(' style="height:'+h+'px"'):'')+'><i style="width:'+Math.min(100,Math.max(0,pct))+'%"></i></div><span class="pct">'+pct+'%</span></div>';
  }

  window.UI = { modal, drawer, toast, confirm:confirmBox, actionSheet, badge, progressBar, info };
})();
