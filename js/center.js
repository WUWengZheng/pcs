/* ===== PCS 项目执行中心(单项目视角,移植自 CRM 原型并统一到 window.DB) ===== */
(function(){
  const Center = {};
  const TODAY = ()=>DB.data.today;
  const ICON = {settings:'⚙', plus:'＋', target:'◎', 'trend-up':'↗', briefcase:'◈', shield:'✓', 'chev-down':'▾', 'chev-right':'›', check:'✓', alert:'⚠', history:'↺', 'circle-check':'●'};
  const icon = (n)=>'<span class="ct-ic">'+(ICON[n]||'')+'</span>';

  const tplOf = (p)=>DB.get('templates', p.templateId) || DB.all('templates')[0];
  const stateText = (s)=>({done:'已完成', active:'进行中', pending:'未开始', skipped:'已跳过'}[s]||s);
  const stateCls = (s)=>s==='done'?'green':s==='active'?'blue':'gray';
  const isNodeLate = (n)=>n.status!=='done' && n.status!=='skipped' && n.planEnd && n.planEnd < TODAY();

  function switchOptions(p){
    return DB.all('projects').filter(x=>x.status==='executing')
      .map(x=>'<option value="'+x.id+'"'+(x.id===p.id?' selected':'')+'>'+esc(x.contractNo)+' · '+esc(x.customerName)+'</option>').join('');
  }

  function header(p){
    return '<div class="pcs-header"><div>'+
      '<div class="pcs-eyebrow"><span>'+esc(p.contractNo||'')+'</span><span>·</span><span>CRM 签约项目已关联</span></div>'+
      '<div class="pcs-title-row"><h1>'+esc(p.name)+'</h1>'+UI.badge(DB.lifecycle(p))+
      (p.grade?Project.gradeTag(p)+'<span class="grade-demo-tag">演示分级</span>':'')+'</div>'+
      '<div class="pcs-meta">客户:<a href="#/customer/'+p.customerId+'">'+esc(p.customerName)+'</a><span>项目经理:'+esc(p.projectOwner)+'</span><span>交付目标:'+p.planDelivery+'</span><span>最终结项:'+UI.badge(DB.closureFinal(p)?'已结项':'未结项', DB.closureFinal(p)?'green':'gray')+'</span></div>'+
      '</div><div class="pcs-actions">'+
      '<select id="ct-project-select">'+switchOptions(p)+'</select>'+
      '<button class="btn" id="ct-template">'+icon('settings')+' 调整模板</button>'+
      '<button class="btn primary" id="ct-add-risk">'+icon('plus')+' 登记风险</button>'+
      '</div></div>';
  }

  function controlStrip(p){
    const pg = DB.progress(p);
    const c = DB.projectCost(p.id);
    const costRate = c && c.targetCost ? Math.round(c.actualCost/c.targetCost*100) : 0;
    const doneGates = p.nodes.filter(n=>n.gate && n.status==='done').length;
    const qWait = DB.projectChecks(p.id).filter(x=>x.result==='pending').length;
    return '<div class="pcs-control-strip">'+
      '<div class="pcs-control progress"><div class="pcs-control-icon">'+icon('trend-up')+'</div><div><div class="pcs-control-label">进度管控</div><div class="pcs-control-value">'+pg+'% <span>计划交付 '+p.planDelivery+'</span></div></div><div class="pcs-meter"><i style="width:'+pg+'%"></i></div></div>'+
      '<div class="pcs-control cost"><div class="pcs-control-icon">'+icon('briefcase')+'</div><div><div class="pcs-control-label">成本管控</div><div class="pcs-control-value">'+(c?fmtMoney(c.actualCost):'-')+' <span>/ 目标 '+(c?fmtMoney(c.targetCost):'-')+'</span></div></div><div class="pcs-control-note'+(costRate>80?' warn':'')+'">'+(c?'已使用 '+costRate+'%':'暂无成本数据')+'</div></div>'+
      '<div class="pcs-control quality"><div class="pcs-control-icon">'+icon('shield')+'</div><div><div class="pcs-control-label">质量管控</div><div class="pcs-control-value">'+doneGates+' 个质量控制节点完成 <span>过程检/出厂检为重点控制候选</span></div></div><div class="pcs-control-note'+(qWait?' warn':'')+'">'+(qWait?qWait+' 项检查待执行':'检查正常')+'</div></div>'+
    '</div>';
  }

  /* ---------- 关键管理里程碑 + 结项进度(管理层视角,与执行任务分离) ---------- */
  function manageBand(p){
    const cur = DB.currentMilestone(p);
    let h = '<div class="panel panel-pad" style="margin-bottom:16px">'+
      '<div class="panel-row" style="padding:0 0 4px"><div class="panel-title">关键管理里程碑</div>'+
      '<span class="small faint">'+(cur?'当前:'+esc(cur.name)+' · '+esc(cur.status):'')+' <a href="#/pcs/project/'+p.id+'?tab=plan">计划详情 →</a></span></div>'+
      '<div class="small faint mt8">商务前置审批、合同评审/报价来源:CRM / 前置业务;管理节点不参与 CPM 关键路径计算。</div>'+
      '<div class="mt12">'+Project.msRail(p)+'</div>'+
      '<div class="row spread wrap mt16" style="border-top:1px dashed var(--line);padding-top:12px"><div class="panel-title" style="font-size:13px">结项进度(安装调试 → 验收合格 → 售后期满)</div>'+
      '<span class="small '+(DB.closureFinal(p)?'':'muted')+'" style="font-weight:600">最终结项:'+(DB.closureFinal(p)?'已结项':'未结项')+'</span></div>'+
      '<div class="mt8">'+Project.closureSteps(p)+'</div>'+
    '</div>';
    return h;
  }

  /* ---------- 当前节点横幅 ---------- */
  function nowBanner(p){
    const cur = p.nodes.find(n=>n.status==='active');
    if(!cur) return '';
    const pend = p.nodes.filter(n=>n.status==='pending').length;
    const gates = p.nodes.filter(n=>n.gate && n.status!=='done').length;
    return '<div class="pcs-now"><div class="pcs-now-main">'+
      '<span class="pcs-now-icon">'+icon('target')+'</span><span class="pcs-now-label">当前节点</span>'+
      '<span class="pcs-now-name">'+esc(cur.name)+'</span><span class="pcs-now-sep"></span>'+
      '<span class="pcs-now-meta">责任人 <b>'+esc(cur.owner||'待分配')+'</b> · 计划 <b>'+(cur.planEnd||'待排期')+'</b> 完成'+(isNodeLate(cur)?' · <span style="color:var(--orange)">已过计划日期</span>':'')+'</span>'+
      '</div><div class="pcs-now-side">'+
      '<span class="pcs-now-meta">后续节点 '+pend+' 个 · 质量控制节点 <b class="ct-red">'+gates+'</b> 个待完成</span>'+
      '<button class="btn sm" data-jump="nodes">'+icon('chev-down')+' 定位节点</button>'+
      '</div></div>';
  }

  /* ---------- 下一步行动 ---------- */
  function nextActions(p){
    const cur = p.nodes.find(n=>n.status==='active');
    const openRisks = DB.projectRisks(p.id).filter(r=>r.status!=='已关闭');
    const qWait = DB.projectChecks(p.id).find(x=>x.result==='pending');
    const task = DB.projectTasks(p.id).find(t=>t.status==='open');
    const items = [];
    if(cur) items.push({color:'blue', title:'推进当前节点「'+cur.name+'」', meta:'责任人 '+(cur.owner||'待分配')+' · 计划 '+(cur.planEnd||'待排期')+' 完成', src:'当前节点', jump:'nodes'});
    openRisks.slice(0,2).forEach(r=>items.push({color:(r.prob==='高'||r.impact==='高')?'red':'orange', title:r.title, meta:r.measure+'(责任人 '+r.owner+')', src:'风险闭环', jump:'risks'}));
    if(qWait) items.push({color:'orange', title:qWait.node+'待执行', meta:(qWait.note||'检查项:'+qWait.items)+' · '+(qWait.owner||''), src:'质量控制', jump:'quality'});
    if(task) items.push({color:'blue', title:task.title, meta:'责任人 '+task.owner+' · 截止 '+task.due, src:'关键任务', jump:''});
    if(!items.length) items.push({color:'green', title:'暂无待推进事项', meta:'项目执行正常,关注交付目标与成本趋势', src:'正常', jump:''});

    let h = '<div class="panel"><div class="panel-row">'+
      '<div class="panel-title">下一步行动</div><div class="small faint">按优先级排序 · 由当前节点与风险自动生成</div></div><div class="pcs-next-list">';
    items.forEach((it,i)=>{
      h += '<div class="pcs-next-item'+(it.jump?' clickable':'')+'"'+(it.jump?' data-jump="'+it.jump+'"':'')+'>'+
        '<span class="pcs-next-index">'+(i+1)+'</span>'+
        '<span class="pcs-next-icon '+it.color+'">'+icon(it.color==='green'?'circle-check':it.color==='blue'?'target':'alert')+'</span>'+
        '<div class="pcs-next-main"><div class="pcs-next-title">'+esc(it.title)+'</div><div class="pcs-next-meta">'+esc(it.meta)+'</div></div>'+
        '<span class="badge '+(it.src==='当前节点'?'blue':it.src==='风险闭环'?'orange':it.src==='正常'?'green':'outline')+'">'+it.src+'</span>'+
        (it.jump?'<span class="pcs-next-arrow">'+icon('chev-right')+'</span>':'')+
      '</div>';
    });
    return h+'</div></div>';
  }

  /* ---------- 执行节点时间线 ---------- */
  function nodes(p){
    const curIdx = p.nodes.findIndex(n=>n.status==='active');
    let h = '<div class="panel pcs-node-card" id="ct-nodes"><div class="panel-row">'+
      '<div class="panel-title">执行节点时间线</div>'+UI.badge(tplOf(p).name,'blue')+'</div><div class="pcs-node-list">';
    p.nodes.forEach((n,i)=>{
      const late = isNodeLate(n);
      h += '<div class="pcs-node '+n.status+(i===curIdx?' is-current':'')+'">'+
        '<div class="pcs-node-index">'+(n.status==='done'?icon('check'):n.status==='skipped'?'—':(i+1))+'</div>'+
        '<div class="pcs-node-main"><div class="pcs-node-name">'+esc(n.name)+(n.gate?'<span class="badge orange">关键质量控制节点</span>':'<span class="badge outline">可选</span>')+'</div>'+
        '<div class="pcs-node-sub">负责人:'+(esc(n.owner)||'待分配')+' · 计划 '+(n.planEnd||'待排期')+(n.actualEnd?' · 实际完成 '+n.actualEnd:'')+(late?' · <span style="color:var(--orange)">已过计划日期</span>':'')+(n.note?' · '+esc(n.note):'')+'</div></div>'+
        '<div class="pcs-node-date'+(late?' warn':'')+'">'+(n.planEnd||'待排期')+'</div>'+
        '<span class="badge '+stateCls(n.status)+'">'+stateText(n.status)+'</span>'+
        (n.status==='active'?'<button class="btn sm primary" data-complete="'+i+'">完成节点</button>':'')+
        (n.status==='pending'?'<button class="btn sm" data-skip="'+i+'">跳过</button>':'')+
      '</div>';
    });
    return h+'</div><div class="pcs-node-foot">完成节点前会校验前置依赖;过程检、出厂检为关键质量控制节点,完成时登记检查结果。'+UI.info('关键质量控制节点的适用范围、是否强制、未通过能否发货及例外审批机制待业务确认;当前原型仅做提示与状态表达。')+'</div></div>';
  }

  /* ---------- 风险与问题闭环 ---------- */
  function risks(p){
    const list = DB.projectRisks(p.id);
    let h = '<div class="panel" id="ct-risks"><div class="panel-row"><div class="panel-title">风险与问题闭环</div>'+
      '<button class="btn sm" id="ct-risk-add">'+icon('plus')+' 登记问题</button></div>';
    if(!list.length) h += '<div class="empty" style="padding:18px">暂无风险或问题记录</div>';
    else{
      h += '<div class="pcs-risk-list">';
      list.forEach(r=>{
        const hi = r.prob==='高'||r.impact==='高';
        h += '<div class="pcs-risk">'+
          '<div class="pcs-risk-level '+(hi?'high':'medium')+'">'+(r.kind==='risk'?'险':'题')+'</div>'+
          '<div class="pcs-risk-main"><div>'+esc(r.title)+'</div><small>责任人:'+esc(r.owner)+' · 措施:'+esc(r.measure)+(r.due?' · 截止 '+r.due:'')+'</small></div>'+
          UI.badge(r.status)+(r.status!=='已关闭'?'<button class="btn sm" data-close-risk="'+r.id+'">关闭</button>':'')+
        '</div>';
      });
      h += '</div>';
    }
    return h+'</div>';
  }

  /* ---------- 关键质量控制节点 ---------- */
  function quality(p){
    const gates = p.nodes.filter(n=>n.gate);
    const checks = DB.projectChecks(p.id);
    const issues = DB.projectQIssues(p.id).filter(q=>q.status!=='已解决');
    const stateOf = (g)=>{
      const c = checks.find(x=>x.node===g.name);
      if(g.status==='done') return ['已通过','green'];
      if(c && c.result==='fail') return ['不通过','red'];
      return ['待执行','orange'];
    };
    let h = '<div class="panel" id="ct-quality"><div class="panel-row"><div class="panel-title">关键质量控制节点</div></div><div class="pcs-quality-list">';
    gates.forEach(g=>{
      const st = stateOf(g);
      const c = checks.find(x=>x.node===g.name);
      h += '<div class="pcs-quality"><div class="pcs-quality-value">'+(g.status==='done'?'✓':'!')+'</div>'+
        '<div><div style="font-weight:600">'+esc(g.name)+' <span class="badge '+st[1]+'">'+st[0]+'</span> <span class="badge orange">关键质量控制节点</span></div>'+
        '<small>'+(c?esc(c.items):'重点质量控制候选节点,适用规则待业务确认')+(c&&c.owner?' · 责任人:'+esc(c.owner):'')+'</small></div></div>';
    });
    if(!gates.length) h += '<div class="empty" style="padding:14px">当前模板无关键质量控制节点</div>';
    h += '</div>';
    if(issues.length){
      h += '<div class="pcs-knowledge">'+icon('alert')+' <span><b>质量问题跟进:</b>'+esc(issues[0].title)+' · '+esc(issues[0].stage)+'发现,责任人 '+esc(issues[0].owner)+'</span></div>';
    }else{
      h += '<div class="pcs-knowledge">'+icon('history')+' <span><b>经验库待沉淀:</b>质量问题闭环后,复盘结论将自动归档至项目经验库。</span></div>';
    }
    return h+'</div>';
  }

  /* ---------- 一线反馈 ---------- */
  function feedback(){
    const list = DB.all('feedbacks').slice(0,3);
    let h = '<div class="panel"><div class="panel-row"><div class="panel-title">一线反馈</div><div class="small faint">评审前验证</div></div>';
    if(!list.length) h += '<div class="empty" style="padding:18px">暂无一线反馈</div>';
    else{
      list.forEach(f=>{
        const pr = DB.get('projects', f.projectId);
        h += '<div class="pcs-feedback-item"><div><div style="font-weight:600">'+esc(f.user)+' · '+(pr?esc(pr.customerName):'')+'</div><small>'+esc(f.content)+'</small></div>'+
          UI.badge(f.status)+(f.status!=='已采纳'?'<button class="btn sm" data-adopt="'+f.id+'">采纳</button>':'')+'</div>';
      });
    }
    return h+'</div>';
  }

  /* ---------- 调整模板 ---------- */
  function templateModal(p){
    UI.modal({
      title:'调整项目模板', width:640,
      body:'<div class="small muted" style="margin-bottom:14px;line-height:1.7">模板用于建立可执行的基线,不等于强制所有项目走同一条路径;关键质量控制节点会随模板一并生成,是否强制适用待业务确认。应用新模板会重置节点计划。</div>'+
        '<div class="template-options">'+DB.all('templates').map(t=>
          '<label class="template-option"><input type="radio" name="ct-tpl" value="'+t.id+'"'+(t.id===p.templateId?' checked':'')+'>'+
          '<span><b>'+esc(t.name)+'</b><small>'+esc(t.desc)+'</small><em>节点:'+t.nodes.map(n=>n.name).join(' · ')+'</em></span></label>').join('')+'</div>',
      actions:[{label:'取消'},{label:'应用模板', primary:true, onClick:()=>{
        const sel = document.querySelector('input[name="ct-tpl"]:checked');
        const t = sel && DB.get('templates', sel.value);
        if(!t) return false;
        p.templateId = t.id; p.typeName = t.name; p.type = t.type;
        p.nodes = t.nodes.map((n,i)=>({key:n.key, name:n.name, w:n.w, bucket:n.bucket, gate:!!n.gate, deps:n.deps||[],
          status:i===0?'active':'pending', planStart:'', planEnd:'', actualStart:'', actualEnd:'', owner:'', note:'', skipReason:''}));
        DB.save();
        UI.toast('已应用「'+t.name+'」模板,可继续按实际项目调整节点','success');
        App.refresh();
      }}]
    });
  }

  function bind(p){
    const sel = document.getElementById('ct-project-select');
    if(sel) sel.onchange = ()=>{ location.hash = '#/pcs?p='+sel.value; };
    const tb = document.getElementById('ct-template');
    if(tb) tb.onclick = ()=>templateModal(p);
    const addRisk = ()=>Project.riskForm(p.id);
    ['ct-add-risk','ct-risk-add'].forEach(id=>{ const b = document.getElementById(id); if(b) b.onclick = addRisk; });

    /* 完成节点:统一调用 Project.completeNode(与项目计划/详情共用同一校验:前置依赖、质量登记、验收语义) */
    document.querySelectorAll('[data-complete]').forEach(b=>{
      b.onclick = ()=>{
        const n = p.nodes[+b.getAttribute('data-complete')];
        Project.completeNode(p, n, {after: App.refresh});
      };
    });
    /* 跳过节点:统一调用 Project.skipNode(gate 也允许跳过,弹窗内警示并要求登记原因) */
    document.querySelectorAll('[data-skip]').forEach(b=>{
      b.onclick = ()=>{
        const n = p.nodes[+b.getAttribute('data-skip')];
        Project.skipNode(p, n, {after: App.refresh});
      };
    });
    document.querySelectorAll('[data-close-risk]').forEach(b=>{
      b.onclick = ()=>{
        UI.confirm('关闭风险/问题','确认关闭该事项?关闭前请确认应对措施已落实。',()=>{
          DB.update('risks', b.getAttribute('data-close-risk'), {status:'已关闭'});
          UI.toast('问题已闭环,请在项目复盘中补充复盘结论','success');
          App.refresh();
        },'确认关闭');
      };
    });
    document.querySelectorAll('[data-adopt]').forEach(b=>{
      b.onclick = ()=>{
        DB.update('feedbacks', b.getAttribute('data-adopt'), {status:'已采纳'});
        UI.toast('一线反馈已纳入原型优化清单','success');
        App.refresh();
      };
    });

    /* 管理里程碑点击 → 详情弹窗 */
    document.querySelectorAll('[data-ms]').forEach(el=>{
      el.onclick = ()=>Project.msModal(p, el.getAttribute('data-ms'));
    });

    /* 下一步行动 / 当前节点 → 定位到对应卡片 */
    document.querySelectorAll('[data-jump]').forEach(el=>{
      el.onclick = ()=>{
        const map = {nodes:'ct-nodes', risks:'ct-risks', quality:'ct-quality'};
        const target = document.getElementById(map[el.getAttribute('data-jump')] || 'ct-nodes');
        if(!target) return;
        target.scrollIntoView({behavior:'smooth', block:'start'});
        target.style.transition = 'box-shadow .6s, border-color .6s';
        target.style.boxShadow = '0 0 0 3px rgba(37,99,235,.25)';
        target.style.borderColor = 'var(--blue)';
        setTimeout(()=>{ target.style.boxShadow=''; target.style.borderColor=''; }, 1400);
      };
    });
  }

  Center.render = function(mount, q){
    q = q || {};
    let p = (q.p && DB.get('projects', q.p)) || DB.all('projects').find(x=>x.status==='executing');
    if(!p){ mount('<div class="empty">暂无执行中项目</div>'); return; }
    const h = header(p)+nowBanner(p)+controlStrip(p)+manageBand(p)+
      '<div class="pcs-grid"><div class="pcs-main">'+nextActions(p)+nodes(p)+risks(p)+'</div>'+
      '<div class="pcs-side">'+quality(p)+feedback()+'</div></div>';
    mount(h);
    bind(p);
  };

  window.Center = Center;
})();
