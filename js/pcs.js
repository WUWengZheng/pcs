/* ===== PCS 模块:总览 / 项目列表 / 我的项目 / 项目执行 / 风险问题 / 质量管理 / 复盘 ===== */
(function(){
  const PCS = {};
  const BUCKETS = ['项目启动','设计','采购','生产','装配','质检','待发货','现场安装','调试','验收'];
  const TODAY = ()=>DB.data.today;

  function subnav(active){
    const items = [
      ['#/pcs','执行中心'],['#/pcs/overview','项目总览'],['#/pcs/my','我的项目'],['#/pcs/exec','项目执行'],
      ['#/pcs/risks','风险问题'],['#/pcs/quality','质量管理'],['#/pcs/reviews','项目复盘'],['#/pcs/grades','分级规则']
    ];
    return '<div class="tabs show-m" style="margin-bottom:12px;background:#fff;border-radius:10px;border:1px solid var(--line)">'+
      items.map(i=>'<button class="'+(('#'+active)===i[0]?'active':'')+'" onclick="location.hash=\''+i[0]+'\'">'+i[1]+'</button>').join('')+'</div>';
  }

  function riskBadge(level){
    return level==='high'? UI.badge('高风险','red') : level==='mid'? UI.badge('中风险','orange') : level==='low'? UI.badge('低风险','gray') : UI.badge('无','gray');
  }
  function healthBadge(hh){
    return hh==='risk'? UI.badge('风险','red') : hh==='watch'? UI.badge('关注','orange') : UI.badge('正常','green');
  }
  function costBadge(s){ return s==='watch'? UI.badge('关注','orange') : s==='risk'? UI.badge('风险','red') : UI.badge('正常','green'); }

  /* 是否延期:预计交付晚于计划交付 */
  function isDelayed(p){ return p.estDelivery > p.planDelivery; }
  function isSoon(p){
    const d = daysBetween(TODAY(), p.planDelivery);
    return p.status==='executing' && d>=0 && d<=21;
  }
  function monthDeliverAmount(){
    return DB.all('projects').filter(p=>p.status==='executing' && p.planDelivery.slice(0,7)==='2026-08' || (p.status==='executing' && p.planDelivery.slice(0,7)==='2026-09' && daysBetween(TODAY(), p.planDelivery)<=30))
      .reduce((s,p)=>s+p.contractAmount,0);
  }

  /* ---------- 项目总览 ---------- */
  PCS.overview = function(mount){
    const projects = DB.all('projects');
    const running = projects.filter(p=>p.status==='executing');
    const delayed = running.filter(isDelayed);
    const risky = running.filter(p=>p.riskLevel==='high'||p.riskLevel==='mid');
    const soon = running.filter(isSoon);

    const kpis = [
      {l:'在执行项目', v:running.length, cls:'blue'},
      {l:'即将交付', v:soon.length},
      {l:'延期项目', v:delayed.length, cls:'danger'},
      {l:'存在风险', v:risky.length, cls:'warn'},
      {l:'本月计划交付', v:fmtMoney(monthDeliverAmount())}
    ];

    /* 阶段分布 */
    const dist = {};
    BUCKETS.forEach(b=>dist[b]=0);
    running.forEach(p=>{ const b = DB.bucketOf(p); if(dist[b]==null) dist[b]=0; dist[b]++; });

    /* 项目分级分布(演示分级,具体规则待管理制度确认) */
    const gradeDist = {};
    projects.forEach(p=>{ if(p.grade){ gradeDist[p.grade] = gradeDist[p.grade]||{n:0,amt:0}; gradeDist[p.grade].n++; gradeDist[p.grade].amt+=p.contractAmount; } });

    /* 经营提醒 */
    const delayRiskCnt = risky.length;
    const matDelay = DB.all('erp').filter(e=>e.procurement.delayed>0 && DB.get('projects',e.projectId) && DB.get('projects',e.projectId).status==='executing')
      .reduce((s,e)=>s+e.procurement.delayed,0);
    const qcFail = DB.all('checks').filter(c=>c.result==='fail').length + DB.all('checks').filter(c=>c.result==='pending').length;
    const costOver = DB.all('costs').filter(c=>c.estFinalCost>c.targetCost).length;
    const siteUnconfirm = DB.all('risks').filter(r=>r.category==='现场' && r.status!=='已关闭').length;
    const notices = [
      {t:'<span class="n-num" style="color:var(--red)">'+delayRiskCnt+'</span> 个项目存在延期风险', c:'red', go:'#/pcs/projects?f=risk'},
      {t:'<span class="n-num" style="color:var(--orange)">'+matDelay+'</span> 项关键物料预计延期到货', c:'', go:'#/pcs/exec'},
      {t:'<span class="n-num" style="color:var(--orange)">'+qcFail+'</span> 个项目过程检未通过/待执行', c:'', go:'#/pcs/quality'},
      {t:'<span class="n-num" style="color:var(--orange)">'+costOver+'</span> 个项目成本使用率超过计划', c:'', go:'#/pcs/projects?f=cost'},
      {t:'<span class="n-num" style="color:var(--blue)">'+siteUnconfirm+'</span> 个项目客户现场条件尚未确认', c:'blue', go:'#/pcs/risks?cat=现场'}
    ];

    /* 今日重点 */
    const focus = [];
    DB.all('tasks').filter(t=>t.status==='open').forEach(t=>{
      const p = DB.get('projects', t.projectId);
      if(p) focus.push({p:p, m:t.title, o:t.owner, d:t.due, go:'#/pcs/project/'+p.id});
    });
    DB.all('checks').filter(c=>c.result==='pending').forEach(c=>{
      const p = DB.get('projects', c.projectId);
      if(p) focus.push({p:p, m:c.node+'待确认', o:c.owner, d:'2026-08-24', go:'#/pcs/project/'+p.id+'?tab=quality'});
    });
    focus.sort((a,b)=>a.d<b.d?-1:1);
    const focusTop = focus.slice(0,6);

    let h = '<div class="page-head"><h1>PCS 项目执行中心</h1><div class="sub">项目进度、成本、质量与风险全过程管理 · 原型演示数据</div></div>';
    h += subnav('/pcs/overview');
    h += '<div class="kpi-grid">'+kpis.map(k=>'<div class="kpi '+(k.cls||'')+'"><div class="k-label">'+k.l+'</div><div class="k-val">'+k.v+'</div></div>').join('')+'</div>';

    h += '<div class="panel panel-pad mt16"><div class="panel-title">项目经营提醒</div><div class="notice-bar mt12">'+
      notices.map(n=>'<div class="notice '+(n.c||'')+'" onclick="location.hash=\''+n.go+'\'">'+n.t+'</div>').join('')+'</div></div>';

    h += '<div class="grid mt16" style="grid-template-columns:1.5fr 1fr">';
    /* 状态分布 */
    h += '<div class="panel panel-pad"><div class="panel-title">项目状态分布<span class="more" onclick="location.hash=\'#/pcs/projects\'">全部项目 →</span></div><div class="stage-grid mt12">'+
      BUCKETS.map(b=>'<div class="stage-cell" onclick="location.hash=\'#/pcs/projects?stage='+encodeURIComponent(b)+'\'"><div class="sc-n" style="color:'+(dist[b]?'var(--blue)':'var(--faint)')+'">'+dist[b]+'</div><div class="sc-l">'+b+'</div></div>').join('')+
      '</div><div class="small faint mt12">不同项目模板可使用不同阶段,点击阶段查看对应项目。</div></div>';

    /* 今日重点 */
    h += '<div class="panel panel-pad"><div class="panel-title">今日重点</div><div class="item-list mt8">';
    if(!focusTop.length) h += '<div class="empty">今日暂无待办事项</div>';
    focusTop.forEach(f=>{
      h += '<div class="item" onclick="location.hash=\''+f.go+'\'"><div class="it-main"><div class="it-title">'+esc(f.p.customerName)+'</div><div class="it-sub">'+esc(f.m)+'</div></div><div class="it-right">'+esc(f.o)+'<br>截止 '+dShort(f.d)+'</div></div>';
    });
    h += '</div></div></div>';

    /* 项目分级分布 + 重点项目(体现分级目的:高等级项目优先获得管理注意力) */
    h += '<div class="grid mt16" style="grid-template-columns:1fr 1.6fr">';
    h += '<div class="panel panel-pad"><div class="panel-title">项目分级分布 <span class="demo-tag">演示分级 · 规则待确认</span></div><div class="grade-dist mt12">'+
      ['A','B','C'].map(g=>{
        const d = gradeDist[g]||{n:0,amt:0};
        return '<div class="grade-dist-row" onclick="location.hash=\'#/pcs/projects?grade='+g+'\'"><span class="grade-tag '+g+'">'+g+'级项目</span><span class="grow small muted">'+d.n+' 个 · '+fmtMoney(d.amt)+'</span><span class="small faint">›</span></div>';
      }).join('')+
      '</div><div class="small faint mt12">项目等级 → 管理强度 → 资源配置。<a href="#/pcs/grades">分级规则 →</a></div></div>';
    
    const keyScore = x=>(x.grade==='A'?0:x.grade==='B'?1:2)*10 + (x.health!=='normal'?0:4) + (isDelayed(x)?0:2);
    const keyProjects = running.slice().sort((a,b)=>keyScore(a)-keyScore(b)).slice(0,4);
    h += '<div class="panel panel-pad"><div class="panel-title">重点项目(A级 + 存在风险优先)<span class="more" onclick="location.hash=\'#/pcs/projects\'">全部项目 →</span></div><div class="item-list mt8">';
    keyProjects.forEach(p=>{
      const pg = DB.progress(p);
      h += '<div class="item" onclick="location.hash=\'#/pcs/project/'+p.id+'\'"><div class="it-main"><div class="it-title" style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">'+Project.gradeTag(p)+'<span>'+esc(p.customerName)+' · '+esc(p.name)+'</span></div>'+
        '<div class="it-sub">'+esc(DB.stageName(p))+' · 进度 '+pg+'%'+(isDelayed(p)?' · <span style="color:var(--red)">预计延期 '+daysBetween(p.planDelivery,p.estDelivery)+' 天</span>':'')+(p.healthReason?' · '+esc(p.healthReason):'')+'</div></div>'+
        '<div class="it-right">'+healthBadge(p.health)+'</div></div>';
    });
    if(!keyProjects.length) h += '<div class="empty" style="padding:20px">暂无执行中项目</div>';
    h += '</div></div></div>';
    
    /* 重点项目卡片 */
    h += '<div class="panel panel-pad mt16"><div class="panel-title">需要关注的项目 <span class="more" onclick="location.hash=\'#/pcs/projects?f=risk\'">查看全部 →</span></div><div class="card-list mt12">';
    const watch = running.slice().sort((a,b)=>keyScore(a)-keyScore(b)).slice(0,4);
    watch.forEach(p=>{
      const pg = DB.progress(p);
      h += '<div class="m-card" onclick="location.hash=\'#/pcs/project/'+p.id+'\'">'+
        '<div class="row spread"><div class="grow"><div class="mc-title">'+esc(p.customerName)+' · '+esc(p.name)+'</div><div class="mc-sub">'+esc(p.typeName)+' · 当前阶段:'+esc(DB.stageName(p))+'</div></div>'+healthBadge(p.health)+'</div>'+
        '<div class="mc-row"><div class="grow">'+UI.progressBar(pg)+'</div>'+riskBadge(p.riskLevel)+'</div>'+
        '<div class="mc-foot"><span>计划交付 '+p.planDelivery+'</span><span class="'+(isDelayed(p)?'':'')+'" style="'+(isDelayed(p)?'color:var(--red)':'')+'">'+(isDelayed(p)?'预计 '+p.estDelivery+'(延期)':'预计 '+p.estDelivery)+'</span></div>'+
        (p.healthReason?'<div class="small mt8" style="color:var(--orange)">原因:'+esc(p.healthReason)+'</div>':'')+
      '</div>';
    });
    h += '</div></div>';
    mount(h);
  };

  /* ---------- 项目列表 ---------- */
  PCS.projects = function(mount, q){
    q = q || {};
    const f = q.f || 'all';
    const projects = DB.all('projects');
    const running = projects.filter(p=>p.status==='executing');

    const filters = [
      ['all','全部项目'],['mine','我负责的'],['run','执行中'],['risk','存在风险'],['delay','延期'],['soon','即将交付'],['done','已完成']
    ];

    let list = projects.slice();
    if(f==='mine') list = list.filter(p=>p.projectOwner===DB.data.me.name);
    else if(f==='run') list = running;
    else if(f==='risk') list = running.filter(p=>p.riskLevel==='high'||p.riskLevel==='mid');
    else if(f==='delay') list = running.filter(isDelayed);
    else if(f==='soon') list = running.filter(isSoon);
    else if(f==='done') list = list.filter(p=>p.status==='completed');
    if(q.stage) list = list.filter(p=>DB.bucketOf(p)===q.stage);
    if(q.type) list = list.filter(p=>p.type===q.type);
    if(q.grade) list = list.filter(p=>p.grade===q.grade);
    if(q.owner) list = list.filter(p=>p.projectOwner===q.owner);
    if(q.cust) list = list.filter(p=>p.customerName.indexOf(q.cust)>=0);

    const owners = [...new Set(projects.map(p=>p.projectOwner))];

    let h = '<div class="page-head"><h1>项目列表</h1><div class="sub">共 '+list.length+' 个项目 · 项目等级为演示分级,具体规则待管理制度确认</div></div>' + subnav('/pcs/projects');

    h += '<div class="seg" style="margin-bottom:12px">'+filters.map(x=>'<button class="'+(f===x[0]?'active':'')+'" onclick="location.hash=\'#/pcs/projects?f='+x[0]+'\'">'+x[1]+'</button>').join('')+'</div>';

    h += '<div class="filter-bar">'+
      '<select id="f-grade"><option value="">项目等级</option><option value="A">A级</option><option value="B">B级</option><option value="C">C级</option></select>'+
      '<select id="f-type"><option value="">项目类型</option><option value="equipment">大型装备</option><option value="membrane">换膜/改造</option><option value="service">售后服务</option></select>'+
      '<select id="f-owner"><option value="">项目负责人</option>'+owners.map(o=>'<option>'+o+'</option>').join('')+'</select>'+
      '<select id="f-stage"><option value="">当前阶段</option>'+BUCKETS.map(b=>'<option>'+b+'</option>').join('')+'</select>'+
      '<input id="f-cust" placeholder="客户名称" style="width:130px">'+
      '<button class="btn sm" id="f-reset">重置</button>'+
      (q.stage? '<span class="badge blue">阶段:'+esc(q.stage)+'</span>':'')+
      (q.grade? '<span class="badge blue">等级:'+esc(q.grade)+'级</span>':'')+
    '</div>';

    /* 桌面表格 */
    h += '<div class="panel d-only"><div class="tbl-wrap"><table class="tbl"><thead><tr>'+
      '<th>项目名称</th><th>等级</th><th>负责人</th><th>当前阶段</th><th>总体进度</th><th>预计交付</th><th>风险</th><th>结项状态</th></tr></thead><tbody>';
    list.forEach(p=>{
      const pg = DB.progress(p);
      h += '<tr onclick="location.hash=\'#/pcs/project/'+p.id+'\'">'+
        '<td><b>'+esc(p.name)+'</b><div class="small muted">'+esc(p.customerName)+' · '+fmtMoney(p.contractAmount)+'</div></td>'+
        '<td>'+Project.gradeTag(p)+'</td><td>'+esc(p.projectOwner)+'</td>'+
        '<td>'+esc(DB.stageName(p))+'</td>'+
        '<td style="min-width:110px">'+UI.progressBar(pg, isDelayed(p)?'red':'')+'</td>'+
        '<td style="'+(isDelayed(p)?'color:var(--red);font-weight:600':'color:var(--muted)')+'">'+p.estDelivery+'</td>'+
        '<td>'+riskBadge(p.riskLevel)+'</td><td>'+UI.badge(DB.lifecycle(p))+'</td></tr>';
    });
    if(!list.length) h += '<tr><td colspan="8"><div class="empty">暂无符合条件的项目</div></td></tr>';
    h += '</tbody></table></div></div>';

    /* 移动卡片 */
    h += '<div class="m-only"><div class="card-list">';
    list.forEach(p=>{
      const pg = DB.progress(p);
      h += '<div class="m-card" onclick="location.hash=\'#/pcs/project/'+p.id+'\'">'+
        '<div class="mc-title">'+esc(p.customerName)+'</div><div class="mc-sub">'+esc(p.name)+'</div>'+
        '<div class="mc-row">'+Project.gradeTag(p)+'<span class="badge blue">'+esc(DB.stageName(p))+'</span>'+UI.badge(DB.lifecycle(p))+'</div>'+
        '<div class="mc-row">'+UI.progressBar(pg, isDelayed(p)?'red':'')+'</div>'+
        '<div class="mc-foot"><span>计划交付 '+dShort(p.planDelivery)+'</span>'+(p.health!=='normal'?'<span style="color:var(--orange)">'+esc(p.healthReason||'')+'</span>':'<span>'+fmtMoney(p.contractAmount)+'</span>')+'</div></div>';
    });
    if(!list.length) h += '<div class="empty">暂无符合条件的项目</div>';
    h += '</div></div>';
    mount(h);

    /* 筛选事件 */
    const apply = ()=>{
      const g = document.getElementById('f-grade').value, t = document.getElementById('f-type').value, o = document.getElementById('f-owner').value,
            s = document.getElementById('f-stage').value, c = document.getElementById('f-cust').value.trim();
      let qs = '#/pcs/projects?f='+f;
      if(g) qs+='&grade='+g;
      if(t) qs+='&type='+t; if(o) qs+='&owner='+encodeURIComponent(o);
      if(s) qs+='&stage='+encodeURIComponent(s); if(c) qs+='&cust='+encodeURIComponent(c);
      location.hash = qs;
    };
    ['f-grade','f-type','f-owner','f-stage'].forEach(id=>{ const el=document.getElementById(id); if(el) el.onchange=apply; });
    const ci = document.getElementById('f-cust'); if(ci) ci.onchange = apply;
    if(q.grade) document.getElementById('f-grade').value = q.grade;
    if(q.type) document.getElementById('f-type').value = q.type;
    if(q.owner) document.getElementById('f-owner').value = q.owner;
    if(q.stage) document.getElementById('f-stage').value = q.stage;
    if(q.cust) document.getElementById('f-cust').value = q.cust;
    document.getElementById('f-reset').onclick = ()=>location.hash='#/pcs/projects';
  };

  /* ---------- 我的项目 ---------- */
  PCS.myProjects = function(mount){
    location.hash = '#/pcs/projects?f=mine';
  };

  /* ---------- 项目执行(简化甘特) ---------- */
  PCS.execution = function(mount){
    const running = DB.all('projects').filter(p=>p.status==='executing');
    let h = '<div class="page-head"><h1>项目执行</h1><div class="sub">各项目关键阶段的计划 vs 实际进度 · 原型演示数据</div></div>' + subnav('/pcs/exec');

    running.forEach(p=>{
      h += '<div class="panel panel-pad mt12" style="cursor:pointer" onclick="location.hash=\'#/pcs/project/'+p.id+'?tab=plan\'">';
      h += '<div class="row spread wrap"><div><b>'+esc(p.customerName)+' · '+esc(p.name)+'</b> <span class="small muted">负责人 '+esc(p.projectOwner)+'</span></div><div class="row">'+healthBadge(p.health)+riskBadge(p.riskLevel)+'</div></div>';
      h += '<div class="mt12">'+miniGantt(p)+'</div>';
      if(isDelayed(p)){
        h += '<div class="small mt8" style="color:var(--red)">预计延期 '+daysBetween(p.planDelivery,p.estDelivery)+' 天'+(p.healthReason?' · 原因:'+esc(p.healthReason):'')+'</div>';
      }
      h += '</div>';
    });
    if(!running.length) h += '<div class="panel mt12"><div class="empty">暂无执行中项目</div></div>';
    mount(h);
  };

  /* 简化甘特:关键阶段 计划(灰) vs 实际(蓝/绿/红) */
  function miniGantt(p){
    const nodes = p.nodes.filter(n=>n.status!=='skipped');
    const dates = [];
    nodes.forEach(n=>{ if(n.planStart) dates.push(n.planStart); if(n.planEnd) dates.push(n.planEnd); });
    if(!dates.length) return '<div class="small faint">尚未编制计划时间</div>';
    const min = dates.reduce((a,b)=>a<b?a:b), max = dates.reduce((a,b)=>a>b?a:b);
    const span = Math.max(1, daysBetween(min, max));
    const pos = d=>Math.max(0, Math.min(100, daysBetween(min,d)/span*100));
    let rows = '';
    nodes.forEach(n=>{
      if(!n.planStart || !n.planEnd) return;
      const l = pos(n.planStart), w = Math.max(1.5, pos(n.planEnd)-l);
      let aBar = '';
      if(n.status==='done' && n.actualStart && n.actualEnd){
        aBar = '<div class="gantt-bar actual done" style="left:'+pos(n.actualStart)+'%;width:'+Math.max(1.5,pos(n.actualEnd)-pos(n.actualStart))+'%"></div>';
      }else if(n.status==='active' && n.actualStart){
        const endPos = Math.max(pos(n.actualStart)+2, pos(TODAY()));
        aBar = '<div class="gantt-bar actual'+(isLate(n)?' delayed':'')+'" style="left:'+pos(n.actualStart)+'%;width:'+(endPos-pos(n.actualStart))+'%"></div>';
      }
      rows += '<div class="gantt-row"><div class="gantt-label">'+esc(n.name)+'</div><div class="gantt-track">'+
        '<div class="gantt-bar" style="left:'+l+'%;width:'+w+'%"></div>'+aBar+
        '<div class="gantt-today" style="left:'+pos(TODAY())+'%"></div></div></div>';
    });
    return '<div class="gantt"><div class="gantt-inner">'+rows+
      '<div class="gantt-legend"><span><i style="background:#c4cfdf"></i>计划</span><span><i style="background:var(--green)"></i>实际(已完成)</span><span><i style="background:var(--blue)"></i>实际(进行中)</span><span><i style="background:var(--red)"></i>延期 / 今日线</span></div>'+
      '</div></div>';
  }
  function isLate(n){ return n.status==='active' && n.planEnd && n.planEnd < TODAY(); }
  PCS.miniGantt = miniGantt;
  PCS.isLate = isLate;

  /* ---------- 风险问题 ---------- */
  PCS.risks = function(mount, q){
    q = q || {};
    const f = q.f || 'all';
    let list = DB.all('risks').slice();
    if(f==='risk') list = list.filter(r=>r.kind==='risk' && r.status!=='已关闭');
    else if(f==='issue') list = list.filter(r=>r.kind==='issue' && r.status!=='已关闭');
    else if(f==='open') list = list.filter(r=>r.status==='开放');
    else if(f==='doing') list = list.filter(r=>r.status==='处理中');
    else if(f==='closed') list = list.filter(r=>r.status==='已关闭');
    if(q.cat) list = list.filter(r=>r.category===q.cat);
    if(q.grade) list = list.filter(r=>{ const p=DB.get('projects',r.projectId); return p && p.grade===q.grade; });
    list = list.filter(r=>DB.get('projects', r.projectId));

    let h = '<div class="page-head row spread wrap"><div><h1>风险问题</h1><div class="sub">风险=可能发生,问题=已经发生 · 原型演示数据</div></div><button class="btn primary" id="r-add">+ 新增风险/问题</button></div>' + subnav('/pcs/risks');

    h += '<div class="row spread wrap" style="margin-bottom:12px"><div class="seg">'+
      [['all','全部'],['risk','风险'],['issue','问题'],['open','开放'],['doing','处理中'],['closed','已关闭']].map(x=>'<button class="'+(f===x[0]?'active':'')+'" onclick="location.hash=\'#/pcs/risks?f='+x[0]+'\'">'+x[1]+'</button>').join('')+'</div>'+
      '<div class="row" style="gap:6px"><select id="f-rg" style="padding:6px 10px;border:1px solid var(--line);border-radius:8px;background:#fff"><option value="">项目等级</option>'+
      ['A','B','C'].map(g=>'<option value="'+g+'"'+(q.grade===g?' selected':'')+'>'+g+'级项目</option>').join('')+'</select>'+
      (q.grade?'<button class="btn sm" id="f-rg-clear">清除</button>':'')+
      '<span class="small faint">风险升级机制待确认</span></div></div>';

    h += '<div class="panel d-only"><div class="tbl-wrap"><table class="tbl"><thead><tr><th>类型</th><th>标题</th><th>项目</th><th>项目等级</th><th>类别</th><th>概率</th><th>影响</th><th>负责人</th><th>应对措施</th><th>截止</th><th>状态</th><th></th></tr></thead><tbody>';
    list.forEach(r=>{
      const p = DB.get('projects', r.projectId);
      h += '<tr><td>'+(r.kind==='risk'?UI.badge('风险','orange'):UI.badge('问题','red'))+'</td>'+
        '<td><b>'+esc(r.title)+'</b></td><td class="muted small">'+esc(p.customerName)+'</td><td>'+Project.gradeTag(p)+'</td><td>'+esc(r.category)+'</td>'+
        '<td>'+UI.badge(r.prob)+'</td><td>'+UI.badge(r.impact)+'</td><td>'+esc(r.owner)+'</td><td class="muted small" style="max-width:200px">'+esc(r.measure)+'</td>'+
        '<td class="muted">'+r.due+'</td><td>'+UI.badge(r.status)+'</td>'+
        '<td>'+(r.status!=='已关闭'?'<button class="btn sm" data-close="'+r.id+'">关闭</button>':'')+'</td></tr>';
    });
    if(!list.length) h += '<tr><td colspan="12"><div class="empty">暂无记录</div></td></tr>';
    h += '</tbody></table></div></div>';

    h += '<div class="m-only"><div class="card-list">';
    list.forEach(r=>{
      const p = DB.get('projects', r.projectId);
      h += '<div class="m-card" onclick="location.hash=\'#/pcs/project/'+p.id+'?tab=risk\'">'+
        '<div class="row spread"><b>'+esc(r.title)+'</b>'+(r.kind==='risk'?UI.badge('风险','orange'):UI.badge('问题','red'))+'</div>'+
        '<div class="mc-sub">'+esc(p.customerName)+' · '+esc(p.name)+'</div>'+
        '<div class="mc-row">'+Project.gradeTag(p)+UI.badge(r.category,'outline')+UI.badge(r.status)+'<span class="small muted">负责人 '+esc(r.owner)+' · 截止 '+r.due+'</span></div>'+
        (r.status!=='已关闭'?'<div class="mc-foot"><span class="small">应对:'+esc(r.measure)+'</span><button class="btn sm" data-close="'+r.id+'">关闭</button></div>':'')+
      '</div>';
    });
    if(!list.length) h += '<div class="empty">暂无记录</div>';
    h += '</div></div>';
    mount(h);

    document.querySelectorAll('[data-close]').forEach(b=>{
      b.onclick = e=>{
        e.stopPropagation();
        UI.confirm('关闭风险/问题','确认关闭该事项?关闭前请确认应对措施已落实。',()=>{
          DB.update('risks', b.getAttribute('data-close'), {status:'已关闭'});
          UI.toast('已关闭','success');
        },'确认关闭');
      };
    });
    const rg = document.getElementById('f-rg');
    if(rg) rg.onchange = ()=>{
      let qs = '#/pcs/risks?f='+f;
      if(rg.value) qs+='&grade='+rg.value;
      if(q.cat) qs+='&cat='+encodeURIComponent(q.cat);
      location.hash = qs;
    };
    const rgc = document.getElementById('f-rg-clear');
    if(rgc) rgc.onclick = ()=>{
      let qs = '#/pcs/risks?f='+f;
      if(q.cat) qs+='&cat='+encodeURIComponent(q.cat);
      location.hash = qs;
    };
    document.getElementById('r-add').onclick = ()=>Project.riskForm(null, null);
  };

  /* ---------- 质量管理 ---------- */
  PCS.quality = function(mount){
    const checks = DB.all('checks').slice().reverse();
    const issues = DB.all('qualityIssues').slice().reverse();

    let h = '<div class="page-head"><h1>质量管理</h1><div class="sub">过程质量 / 出厂质量 / 现场质量,关键质量节点设置质量门禁 · 原型演示数据</div></div>' + subnav('/pcs/quality');

    h += '<div class="panel panel-pad"><div class="panel-title">质量检查记录</div><div class="tbl-wrap mt12 d-only"><table class="tbl"><thead><tr><th>项目</th><th>检查节点</th><th>检查时间</th><th>负责人</th><th>检查项目</th><th>问题数</th><th>结论</th><th>结果</th></tr></thead><tbody>';
    checks.forEach(c=>{
      const p = DB.get('projects', c.projectId);
      if(!p) return;
      h += '<tr onclick="location.hash=\'#/pcs/project/'+p.id+'?tab=quality\'"><td class="muted">'+esc(p.customerName)+'</td><td><b>'+esc(c.node)+'</b></td><td class="muted">'+(c.time||'待执行')+'</td><td>'+esc(c.owner)+'</td><td class="muted small">'+esc(c.items)+'</td><td>'+(c.issueCount||0)+'</td><td class="muted small">'+esc(c.conclusion||'-')+'</td><td>'+UI.badge(c.result==='pending'?'待检查':c.result==='pass'?'通过':c.result==='fail'?'不通过':'有条件通过')+'</td></tr>';
    });
    h += '</tbody></table></div><div class="m-only card-list mt12">';
    checks.forEach(c=>{
      const p = DB.get('projects', c.projectId);
      if(!p) return;
      h += '<div class="m-card" onclick="location.hash=\'#/pcs/project/'+p.id+'?tab=quality\'"><div class="row spread"><b>'+esc(c.node)+'</b>'+UI.badge(c.result==='pending'?'待检查':c.result==='pass'?'通过':c.result==='fail'?'不通过':'有条件通过')+'</div><div class="mc-sub">'+esc(p.customerName)+' · '+(c.time||'待执行')+' · '+esc(c.owner)+'</div><div class="mc-sub">'+esc(c.items)+'</div></div>';
    });
    h += '</div></div>';

    h += '<div class="panel panel-pad mt16"><div class="panel-title">质量问题</div><div class="tbl-wrap mt12 d-only"><table class="tbl"><thead><tr><th>问题标题</th><th>项目</th><th>发现阶段</th><th>严重程度</th><th>责任人</th><th>发现时间</th><th>整改措施</th><th>复检结果</th><th>状态</th></tr></thead><tbody>';
    issues.forEach(q2=>{
      const p = DB.get('projects', q2.projectId);
      if(!p) return;
      h += '<tr onclick="location.hash=\'#/pcs/project/'+p.id+'?tab=quality\'"><td><b>'+esc(q2.title)+'</b></td><td class="muted">'+esc(p.customerName)+'</td><td>'+esc(q2.stage)+'</td><td>'+UI.badge(q2.severity)+'</td><td>'+esc(q2.owner)+'</td><td class="muted">'+q2.foundAt+'</td><td class="muted small">'+esc(q2.fix||'-')+'</td><td class="muted small">'+esc(q2.recheck||'-')+'</td><td>'+UI.badge(q2.status)+'</td></tr>';
    });
    h += '</tbody></table></div><div class="m-only card-list mt12">';
    issues.forEach(q2=>{
      const p = DB.get('projects', q2.projectId);
      if(!p) return;
      h += '<div class="m-card" onclick="location.hash=\'#/pcs/project/'+p.id+'?tab=quality\'"><div class="row spread"><b>'+esc(q2.title)+'</b>'+UI.badge(q2.severity)+'</div><div class="mc-sub">'+esc(p.customerName)+' · '+esc(q2.stage)+' · '+esc(q2.owner)+'</div><div class="mc-row">'+UI.badge(q2.status)+'</div></div>';
    });
    h += '</div></div>';
    mount(h);
  };

  /* ---------- 项目复盘 ---------- */
  PCS.reviews = function(mount){
    const done = DB.all('projects').filter(p=>p.status==='completed');
    const reviewing = done.filter(p=>DB.projectReview(p.id));
    const lessons = DB.all('lessons');

    let h = '<div class="page-head"><h1>项目复盘</h1><div class="sub">项目结果、成本质量回顾与经验沉淀 · 原型演示数据</div></div>' + subnav('/pcs/reviews');

    h += '<div class="panel panel-pad"><div class="panel-title">已完成项目</div><div class="item-list mt8">';
    done.forEach(p=>{
      const rv = DB.projectReview(p.id);
      h += '<div class="item" onclick="location.hash=\'#/pcs/project/'+p.id+'?tab=review\'"><div class="it-main"><div class="it-title">'+esc(p.customerName)+' · '+esc(p.name)+'</div><div class="it-sub">计划 '+p.planDelivery+' → 实际 '+p.estDelivery+' · 合同 '+fmtMoney(p.contractAmount)+'</div></div><div class="it-right">'+(rv? UI.badge('已复盘','green') : UI.badge('待复盘','orange'))+'</div></div>';
    });
    if(!done.length) h += '<div class="empty">暂无已完成项目</div>';
    h += '</div></div>';

    if(reviewing.length){
      const rv = DB.projectReview(reviewing[0].id);
      const p = reviewing[0];
      h += '<div class="panel panel-pad mt16"><div class="panel-title">复盘摘要:'+esc(p.customerName)+' · '+esc(p.name)+'</div><div class="desc mt12">'+
        '<div class="d"><div class="dl">项目结果</div><div class="dv">'+esc(rv.result)+'</div></div>'+
        '<div class="d"><div class="dl">计划 vs 实际交付</div><div class="dv">'+esc(rv.planVsActual)+'</div></div>'+
        '<div class="d"><div class="dl">目标成本 vs 实际成本</div><div class="dv">'+esc(rv.costVs)+'</div></div>'+
        '<div class="d"><div class="dl">主要质量问题</div><div class="dv">'+esc(rv.quality)+'</div></div>'+
        '<div class="d"><div class="dl">主要风险</div><div class="dv">'+esc(rv.risks)+'</div></div>'+
        '<div class="d"><div class="dl">客户反馈</div><div class="dv">'+esc(rv.customer)+'</div></div>'+
        '<div class="d"><div class="dl">做得好的地方</div><div class="dv">'+esc(rv.good)+'</div></div>'+
        '<div class="d"><div class="dl">需要改进的问题</div><div class="dv">'+esc(rv.improve)+'</div></div>'+
        '</div></div>';
    }

    h += '<div class="panel panel-pad mt16"><div class="panel-title">经验沉淀(项目经验库)</div><div class="card-list mt12">';
    lessons.forEach(l=>{
      const p = DB.get('projects', l.projectId);
      h += '<div class="m-card" style="cursor:default"><div class="row spread"><b>'+esc(l.problem)+'</b><span class="badge outline">来自 '+(p?esc(p.customerName):'')+'</span></div>'+
        '<div class="mc-sub">影响:'+esc(l.impact)+' · 当时做法:'+esc(l.solution)+'</div>'+
        '<div class="small mt8" style="background:var(--green-bg);color:var(--green);padding:7px 10px;border-radius:7px">经验:'+esc(l.lesson)+'</div></div>';
    });
    h += '</div><div class="small faint mt8">项目复盘中的典型问题可沉淀为经验,第一版仅做简单展示。</div></div>';
    mount(h);
  };

  /* ---------- 项目分级规则(原型预留;具体规则待公司管理制度确认) ---------- */
  PCS.grades = function(mount){
    const projects = DB.all('projects');
    const byGrade = g=>projects.filter(p=>p.grade===g);

    let h = '<div class="page-head"><h1>项目分级规则</h1><div class="sub">系统设置 · 项目模板 · 分级配置入口 · 当前为演示配置,最终以公司项目分级管理制度为准</div></div>' + subnav('/pcs/grades');

    h += '<div class="panel panel-pad"><div class="panel-title">分级目的 <span class="badge green">CONFIRMED</span></div>'+
      '<div class="small mt8" style="line-height:1.8;color:var(--muted)">项目金额有大小、技术难易程度不一样,在管理制度里要对项目进行分级管理,<b style="color:var(--text)">合理调配公司资源</b>。<br>项目等级 → 决定管理强度 → 影响资源配置;高等级项目优先获得管理注意力。</div></div>';

    h += '<div class="grid mt16" style="grid-template-columns:1fr 1fr">';
    h += '<div class="panel panel-pad"><div class="panel-title">分级维度</div><div class="desc cols1 mt12" style="gap:8px">'+
      '<div class="d" style="display:flex;justify-content:space-between"><div class="dv">✓ 项目金额</div><div class="dl" style="color:var(--green)">已明确</div></div>'+
      '<div class="d" style="display:flex;justify-content:space-between"><div class="dv">✓ 技术难易程度</div><div class="dl" style="color:var(--green)">已明确</div></div>'+
      '<div class="d" style="display:flex;justify-content:space-between"><div class="dv">其他维度(如战略重要性)</div><div class="dl" style="color:var(--orange)">待确认</div></div>'+
      '</div><div class="small faint mt12">不预设金额阈值,不使用评分公式;具体判断方法待管理制度确认。</div></div>';

    h += '<div class="panel panel-pad"><div class="panel-title">项目等级 <span class="demo-tag">演示分级 · 具体规则待管理制度确认</span></div>'+
      '<div class="card-list mt12">'+
      ['A','B','C'].map(g=>{
        const list = byGrade(g);
        return '<div class="m-card" style="cursor:default"><div class="row spread"><span class="row" style="gap:8px"><span class="grade-tag '+g+'">'+g+'级项目</span><b class="small">'+list.length+' 个</b></span><button class="btn sm" onclick="location.hash=\'#/pcs/projects?grade='+g+'\'">查看项目</button></div>'+
        '<div class="mc-sub">'+(list.length? list.map(p=>esc(p.customerName)).join('、') : '暂无项目')+'</div></div>';
      }).join('')+
      '</div><div class="small faint mt8">A/B/C 是否最终采用、每级配置哪些资源与审批,均待确认。</div></div>';
    h += '</div>';

    h += '<div class="panel panel-pad mt16"><div class="panel-title">待确认事项 <span class="badge orange">WAIT FOR VALIDATION</span></div>'+
      '<div class="small mt8" style="line-height:2;color:var(--muted)">'+
      ['项目到底分几级;A/B/C 是否最终采用','具体金额阈值','技术难度判断方法','是否存在其他分级维度','不同等级对应什么管理资源','不同等级需要什么领导参与','不同等级审批权限','商务前置审批具体流程','合同评审具体流程','报价审批权限','设计冻结具体标准与负责人','冻结后变更机制','三类里程碑是否适用于所有项目','售后期具体时长与起算规则','售后期满需要什么确认','最终结项是否还需要审批','项目等级与风险升级之间的关系']
        .map(x=>'· '+x).join('<br>')+
      '</div><div class="small faint mt8">以上内容均未经业务确认,原型不预先写死任何规则。</div></div>';
    mount(h);
  };

  window.PCS = PCS;
})();
