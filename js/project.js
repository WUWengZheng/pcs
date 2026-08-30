/* ===== 项目详情:摘要头 + Tabs(概览/执行计划/成本/质量/风险问题) + 节点操作 ===== */
(function(){
  const Project = {};
  const TODAY = ()=>DB.data.today;
  const NODE_STATUS = {pending:'未开始', active:'进行中', done:'已完成', delayed:'延期', blocked:'阻塞', skipped:'已跳过'};

  function healthBadge(hh){ return hh==='risk'? UI.badge('风险','red') : hh==='watch'? UI.badge('关注','orange') : UI.badge('正常','green'); }
  function riskBadge(level){ return level==='high'? UI.badge('高风险','red') : level==='mid'? UI.badge('中风险','orange') : level==='low'? UI.badge('低风险','gray') : UI.badge('无','gray'); }
  Project.riskBadge = riskBadge; Project.healthBadge = healthBadge;

  /* ---------- 详情入口 ---------- */
  Project.detail = function(mount, id, q){
    const p = DB.get('projects', id);
    if(!p){ mount('<div class="empty"><div class="e-ic">▣</div>项目不存在</div>'); return; }
    const tab = (q && q.tab) || 'overview';

    let h = projHead(p, tab);
    h += '<div class="tabs" id="p-tabs" style="background:#fff;border:1px solid var(--line);border-radius:10px 10px 0 0;margin-top:14px;padding:0 8px">';
    [['overview','项目概览'],['plan','执行计划'],['cost','成本'],['quality','质量'],['risk','风险问题'],['erp','ERP执行'],['files','项目文件'],['review','项目复盘']].forEach(t=>{
      h += '<button class="'+(tab===t[0]?'active':'')+'" data-tab="'+t[0]+'">'+t[1]+'</button>';
    });
    h += '</div>';
    h += '<div class="panel" style="border-top:none;border-radius:0 0 10px 10px;padding:16px 18px" id="p-tab-body">';
    h += tabBody(p, tab);
    h += '</div>';
    mount(h);

    document.querySelectorAll('#p-tabs button').forEach(b=>{
      b.onclick = ()=>{ location.hash = '#/pcs/project/'+p.id+'?tab='+b.getAttribute('data-tab'); };
    });
    bindHeadActions(p);
    bindTabActions(p, tab);
  };

  /* ---------- 顶部项目摘要 ---------- */
  function projHead(p, tab){
    const pg = DB.progress(p);
    const isMobile = App.isMobile();
    let h = '<a href="#/pcs/projects" class="small">← 返回项目列表</a>';
    h += '<div class="proj-head mt8"><div class="ph-top"><div class="grow">'+
      '<h1>'+esc(p.customerName)+' · '+esc(p.name)+'</h1>'+
      '<div class="ph-tags">'+UI.badge(p.typeName)+UI.badge('当前阶段:'+DB.stageName(p))+
      (p.demo?'<span class="demo-tag">原型演示数据</span>':'')+
      (p.status==='completed'?UI.badge('已完成'):'')+'</div></div>'+
      '<div class="ph-actions">';
    if(isMobile){
      h += '<button class="btn primary" id="ph-update">更新进度</button><button class="btn" id="ph-more">更多</button>';
    }else{
      h += '<button class="btn primary" id="ph-update">更新进度</button>'+
           '<button class="btn" id="ph-issue">新增问题</button>'+
           '<button class="btn" id="ph-task">新增任务</button>'+
           '<button class="btn" id="ph-more">更多 ▾</button>';
    }
    h += '</div></div>';
    h += '<div class="ph-meta">'+
      '<div class="m"><div class="ml">项目负责人</div><div class="mv">'+esc(p.projectOwner)+'</div></div>'+
      '<div class="m hide-m"><div class="ml">销售负责人</div><div class="mv">'+esc(p.salesOwner)+'</div></div>'+
      '<div class="m hide-m"><div class="ml">技术负责人</div><div class="mv">'+esc(p.techOwner)+'</div></div>'+
      '<div class="m"><div class="ml">总体进度</div><div class="mv">'+pg+'%</div></div>'+
      '<div class="m"><div class="ml">合同金额</div><div class="mv">'+fmtMoney(p.contractAmount)+'</div></div>'+
      '<div class="m"><div class="ml">计划交付</div><div class="mv">'+p.planDelivery+'</div></div>'+
      '<div class="m"><div class="ml">预计交付</div><div class="mv '+(p.estDelivery>p.planDelivery?'warn':'')+'">'+p.estDelivery+'</div></div>'+
      '<div class="m"><div class="ml">风险状态</div><div class="mv">'+riskBadge(p.riskLevel)+'</div></div>'+
      '<div class="m hide-m"><div class="ml">合同编号</div><div class="mv" style="font-weight:400;font-size:12px">'+p.contractNo+'</div></div>'+
    '</div></div>';
    return h;
  }

  function bindHeadActions(p){
    const upd = document.getElementById('ph-update');
    if(upd) upd.onclick = ()=>{
      const next = p.nodes.find(n=>n.status==='active'||n.status==='pending'||n.status==='delayed'||n.status==='blocked');
      location.hash = '#/pcs/project/'+p.id+'?tab=plan';
      if(next) UI.toast('请在时间轴中操作当前节点:'+next.name);
    };
    const issue = document.getElementById('ph-issue');
    if(issue) issue.onclick = ()=>Project.riskForm(p.id, 'issue');
    const task = document.getElementById('ph-task');
    if(task) task.onclick = ()=>taskForm(p.id);
    const more = document.getElementById('ph-more');
    if(more) more.onclick = ()=>{
      const items = [];
      if(App.isMobile()){
        items.push({label:'新增问题', onClick:()=>Project.riskForm(p.id,'issue')});
        items.push({label:'新增风险', onClick:()=>Project.riskForm(p.id,'risk')});
        items.push({label:'新增任务', onClick:()=>taskForm(p.id)});
      }
      items.push({label:'上传文件', onClick:()=>{ location.hash='#/pcs/project/'+p.id+'?tab=files'; setTimeout(()=>{ const b=document.getElementById('file-add'); if(b) b.click(); },60); }});
      items.push({label:'提交一线反馈', onClick:()=>feedbackForm(p.id)});
      items.push({label:'查看 CRM 合同', onClick:()=>{
        const c = DB.all('contracts').find(x=>x.projectId===p.id);
        if(c) location.hash='#/contract/'+c.id; else UI.toast('未找到关联合同','warn');
      }});
      UI.actionSheet({title:'更多操作', items:items});
    };
  }

  /* ---------- Tab 内容 ---------- */
  function tabBody(p, tab){
    switch(tab){
      case 'plan': return tabPlan(p);
      case 'cost': return tabCost(p);
      case 'quality': return tabQuality(p);
      case 'risk': return tabRisk(p);
      case 'erp': return Project2.tabErp(p);
      case 'files': return Project2.tabFiles(p);
      case 'review': return Project2.tabReview(p);
      default: return tabOverview(p);
    }
  }

  /* ---------- 概览 ---------- */
  function tabOverview(p){
    const pg = DB.progress(p);
    const delayed = p.estDelivery > p.planDelivery;
    let h = '';
    /* 第一部分:项目总体状态 */
    h += '<div class="stat-cards">'+
      '<div class="stat-card"><div class="sl">总体进度</div><div class="sv" style="color:var(--blue)">'+pg+'%</div><div class="sf muted">当前阶段:'+esc(DB.stageName(p))+'</div></div>'+
      '<div class="stat-card"><div class="sl">当前阶段</div><div class="sv" style="font-size:15px">'+esc(DB.stageName(p))+'</div><div class="sf muted">模板:'+esc(p.typeName)+'</div></div>'+
      '<div class="stat-card"><div class="sl">计划交付</div><div class="sv" style="font-size:15px">'+p.planDelivery+'</div><div class="sf muted">合同交期</div></div>'+
      '<div class="stat-card"><div class="sl">预计交付</div><div class="sv" style="font-size:15px;color:'+(delayed?'var(--red)':'var(--green)')+'">'+p.estDelivery+'</div><div class="sf" style="color:'+(delayed?'var(--red)':'var(--muted)')+'">'+(delayed?'预计延期 '+daysBetween(p.planDelivery,p.estDelivery)+' 天':'按合同交期')+'</div></div>'+
      '<div class="stat-card"><div class="sl">项目健康度</div><div class="sv" style="font-size:15px">'+healthBadge(p.health)+'</div><div class="sf" style="color:var(--orange)">'+esc(p.healthReason||'各项指标正常')+'</div></div>'+
    '</div>';

    /* 时间轴 + 右侧栏 */
    h += '<div class="grid mt16" style="grid-template-columns:1.5fr 1fr">';
    h += '<div><div class="panel panel-pad" style="border:1px solid var(--line);box-shadow:none"><div class="panel-title">项目执行时间轴<span class="more" onclick="location.hash=\'#/pcs/project/'+p.id+'?tab=plan\'">执行计划 →</span></div><div class="timeline mt12">';
    p.nodes.forEach(n=>{ h += nodeRow(p, n, true); });
    h += '</div></div></div>';

    h += '<div>';
    /* 下一步行动 */
    h += '<div class="panel panel-pad" style="border:1px solid var(--line);box-shadow:none"><div class="panel-title">下一步行动 <button class="btn sm" id="task-add">+ 任务</button></div><div class="item-list mt8">';
    const tasks = DB.projectTasks(p.id).filter(t=>t.status==='open');
    if(!tasks.length) h += '<div class="empty" style="padding:20px">暂无待办关键任务</div>';
    tasks.forEach(t=>{
      const overdue = t.due < TODAY();
      h += '<div class="item" style="cursor:pointer" data-task-done="'+t.id+'"><div class="it-main"><div class="it-title">'+esc(t.title)+'</div><div class="it-sub">'+esc(t.owner)+'</div></div><div class="it-right"><span style="color:'+(overdue?'var(--red)':'var(--muted)')+'">'+(overdue?'已逾期 ':'')+dShort(t.due)+'</span></div></div>';
    });
    h += '</div><div class="small faint mt8">点击任务可标记完成。PCS 只保留项目关键任务。</div></div>';

    /* Top3 风险 */
    const risks = DB.projectRisks(p.id).filter(r=>r.status!=='已关闭').slice(0,3);
    h += '<div class="panel panel-pad mt16" style="border:1px solid var(--line);box-shadow:none"><div class="panel-title">Top 风险<span class="more" onclick="location.hash=\'#/pcs/project/'+p.id+'?tab=risk\'">查看全部 →</span></div><div class="item-list mt8">';
    if(!risks.length) h += '<div class="empty" style="padding:20px">暂无开放风险</div>';
    risks.forEach(r=>{
      const lv = r.prob==='高'||r.impact==='高' ? 'high' : r.prob==='低'&&r.impact==='低' ? 'low' : 'mid';
      h += '<div class="item" onclick="location.hash=\'#/pcs/project/'+p.id+'?tab=risk\'"><div class="it-main"><div class="it-title">'+esc(r.title)+'</div><div class="it-sub">'+esc(r.category)+' · '+esc(r.owner)+'</div></div><div class="it-right">'+(lv==='high'?UI.badge('高风险','red'):lv==='mid'?UI.badge('中风险','orange'):UI.badge('低风险','gray'))+'</div></div>';
    });
    h += '</div></div>';

    /* 质量状态 */
    const pendChecks = DB.projectChecks(p.id).filter(c=>c.result==='pending');
    const openIssues = DB.projectQIssues(p.id).filter(x=>x.status!=='已解决');
    h += '<div class="panel panel-pad mt16" style="border:1px solid var(--line);box-shadow:none"><div class="panel-title">质量状态<span class="more" onclick="location.hash=\'#/pcs/project/'+p.id+'?tab=quality\'">质量 →</span></div><div class="mt8">'+
      '<div class="row spread" style="padding:6px 0"><span class="small">待执行质量门禁</span>'+(pendChecks.length? UI.badge(pendChecks.map(c=>c.node).join('、'),'orange') : UI.badge('无','green'))+'</div>'+
      '<div class="row spread" style="padding:6px 0"><span class="small">未解决质量问题</span>'+(openIssues.length? UI.badge(openIssues.length+' 项','red') : UI.badge('无','green'))+'</div>'+
    '</div></div>';
    h += '</div></div>';
    return h;
  }

  /* ---------- 节点行(时间轴) ---------- */
  function nodeRow(p, n, compact){
    const deps = (n.deps||[]).map(k=>{ const d=DB.nodeOf(p,k); return d?d.name:k; });
    const depNames = deps.length? deps.join(' + ') : '';
    const canOperate = p.status==='executing';
    let h = '<div class="tl-node '+n.status+'">';
    h += '<div class="tl-ic">'+(n.status==='done'?'✓':n.status==='skipped'?'—':'')+'</div>';
    h += '<div class="tl-body"><div class="tl-head"><span class="tl-name">'+esc(n.name)+'</span>'+
      UI.badge(NODE_STATUS[n.status]||n.status)+
      (n.gate?'<span class="tl-gate">强制质量节点</span>':'')+
      (depNames?'<span class="small faint">前置:'+esc(depNames)+'</span>':'')+'</div>';
    h += '<div class="tl-meta">'+
      '<span>计划 <b>'+(n.planStart||'-')+' ~ '+(n.planEnd||'-')+'</b></span>'+
      (n.actualStart? '<span>实际 <b>'+n.actualStart+(n.actualEnd? ' ~ '+n.actualEnd : ' 起')+'</b></span>':'')+
      (n.owner? '<span>负责人 <b>'+esc(n.owner)+'</b></span>':'')+'</div>';
    if(n.skipReason) h += '<div class="tl-skip">跳过原因:'+esc(n.skipReason)+'</div>';
    if(n.note) h += '<div class="small mt8" style="color:var(--muted);background:var(--line2);border-radius:6px;padding:5px 9px">备注:'+esc(n.note)+'</div>';

    if(canOperate && !compact && n.status!=='done' && n.status!=='skipped'){
      h += '<div class="tl-actions">';
      h += '<button class="btn sm primary" data-act="done" data-k="'+n.key+'">完成节点</button>';
      if(!n.gate) h += '<button class="btn sm" data-act="skip" data-k="'+n.key+'">跳过节点</button>';
      else h += '<button class="btn sm" disabled title="强制质量节点不可跳过">不可跳过</button>';
      h += '<button class="btn sm" data-act="plan" data-k="'+n.key+'">修改计划</button>';
      h += '<button class="btn sm" data-act="owner" data-k="'+n.key+'">调整负责人</button>';
      h += '<button class="btn sm" data-act="note" data-k="'+n.key+'">新增备注</button>';
      h += '</div>';
    }
    if(compact && n.gate && n.status!=='done' && n.status!=='skipped'){ /* 概览仅提示 */ }
    h += '</div></div>';
    return h;
  }

  /* ---------- 执行计划(甘特 + 节点操作) ---------- */
  function tabPlan(p){
    let h = '';
    const delayed = p.estDelivery > p.planDelivery;
    if(delayed){
      h += '<div class="panel-pad mb12" style="background:var(--red-bg);border:1px solid #f3c8c8;border-radius:9px;margin-bottom:14px">'+
        '<b style="color:var(--red)">预计延期 '+daysBetween(p.planDelivery,p.estDelivery)+' 天</b>'+
        '<span class="small" style="color:#8c3a3a;margin-left:10px">原因:'+esc(p.healthReason||'关键设备采购延期')+'</span></div>';
    }
    h += '<div class="panel-title">关键阶段甘特(计划 vs 实际)</div>';
    h += '<div class="mt8">'+PCS.miniGantt(p)+'</div>';
    h += '<div class="panel-title mt20" style="margin-top:22px">节点明细(可执行操作)</div>';
    h += '<div class="small faint mt8">普通节点支持完成/跳过/调整;强制质量节点不可跳过;前置节点未完成时,当前节点不可完成。</div>';
    h += '<div class="timeline mt12">';
    p.nodes.forEach(n=>{ h += nodeRow(p, n, false); });
    h += '</div>';
    return h;
  }

  function bindTabActions(p, tab){
    /* 任务 */
    const ta = document.getElementById('task-add');
    if(ta) ta.onclick = ()=>taskForm(p.id);
    document.querySelectorAll('[data-task-done]').forEach(el=>{
      el.onclick = ()=>{
        DB.update('tasks', el.getAttribute('data-task-done'), {status:'done'});
        UI.toast('任务已完成','success');
      };
    });

    /* 节点操作 */
    document.querySelectorAll('.tl-actions [data-act]').forEach(b=>{
      b.onclick = ()=>{
        const key = b.getAttribute('data-k');
        const act = b.getAttribute('data-act');
        const n = DB.nodeOf(p, key);
        if(act==='done') completeNode(p, n);
        else if(act==='skip') skipNode(p, n);
        else if(act==='plan') planNode(p, n);
        else if(act==='owner') ownerNode(p, n);
        else if(act==='note') noteNode(p, n);
      };
    });

    /* 质量 Tab */
    const qc = document.getElementById('qc-add');
    if(qc) qc.onclick = ()=>checkForm(p, null);
    document.querySelectorAll('[data-qi-fix]').forEach(b=>{
      b.onclick = ()=>fixIssue(p, b.getAttribute('data-qi-fix'));
    });
    document.querySelectorAll('[data-qi-recheck]').forEach(b=>{
      b.onclick = ()=>recheckIssue(p, b.getAttribute('data-qi-recheck'));
    });

    /* 风险 Tab */
    const ra = document.getElementById('risk-add');
    if(ra) ra.onclick = ()=>Project.riskForm(p.id, 'risk');
    const ia = document.getElementById('issue-add');
    if(ia) ia.onclick = ()=>Project.riskForm(p.id, 'issue');
    document.querySelectorAll('[data-risk-close]').forEach(b=>{
      b.onclick = ()=>{
        UI.confirm('关闭','确认关闭该事项?',()=>{ DB.update('risks', b.getAttribute('data-risk-close'), {status:'已关闭'}); UI.toast('已关闭','success'); },'确认关闭');
      };
    });

    Project2.bind(p, tab);
  }

  /* ---------- 节点操作实现 ---------- */
  function refreshDetail(p, tab){ location.hash = '#/pcs/project/'+p.id+'?tab='+(tab||'overview'); App.refresh(); }

  function completeNode(p, n){
    /* 前置校验 */
    const unmet = (n.deps||[]).filter(k=>{ const d=DB.nodeOf(p,k); return d && d.status!=='done' && d.status!=='skipped'; });
    if(unmet.length){
      const names = unmet.map(k=>DB.nodeOf(p,k).name).join('、');
      UI.toast('前置节点未完成:'+names+',不能完成当前节点','error');
      return;
    }
    /* 质量门禁:完成 = 登记检查 */
    if(n.gate){
      checkForm(p, n);
      return;
    }
    UI.confirm('完成节点','确认完成「'+n.name+'」?',()=>{
      n.status='done';
      if(!n.actualStart) n.actualStart = TODAY();
      n.actualEnd = TODAY();
      /* 自动激活下一节点 */
      const idx = p.nodes.indexOf(n);
      const next = p.nodes.slice(idx+1).find(x=>x.status==='pending');
      if(next && !p.nodes.some(x=>x.status==='active')) next.status='active';
      /* 完成验收 → 项目完成 */
      if(n.key==='ys' || n.key==='gb'){ p.status='completed'; p.estDelivery = TODAY(); }
      DB.save();
      UI.toast('节点「'+n.name+'」已完成,进度已更新','success');
      refreshDetail(p,'plan');
    });
  }

  function skipNode(p, n){
    if(n.gate){ UI.toast('「'+n.name+'」为强制质量节点,不可跳过','error'); return; }
    UI.modal({
      title:'跳过节点:'+n.name, width:460,
      body:'<div class="f-field"><label><span class="req">*</span> 跳过原因</label><textarea id="skip-reason" placeholder="例如:本项目为成熟标准方案,无需单独进行现场小试"></textarea></div>',
      actions:[{label:'取消'},{label:'确认跳过', primary:true, onClick:()=>{
        const r = document.getElementById('skip-reason').value.trim();
        if(!r){ UI.toast('跳过节点必须填写原因','warn'); return false; }
        n.status='skipped'; n.skipReason=r;
        DB.save();
        UI.toast('节点已跳过','success');
        refreshDetail(p,'plan');
      }}]
    });
  }

  function planNode(p, n){
    UI.modal({
      title:'修改计划时间:'+n.name, width:460,
      body:'<div class="form-grid"><div class="f-field"><label>计划开始</label><input type="date" id="pn-s" value="'+n.planStart+'"></div>'+
        '<div class="f-field"><label>计划完成</label><input type="date" id="pn-e" value="'+n.planEnd+'"></div></div>',
      actions:[{label:'取消'},{label:'保存', primary:true, onClick:()=>{
        n.planStart = document.getElementById('pn-s').value || n.planStart;
        n.planEnd = document.getElementById('pn-e').value || n.planEnd;
        DB.save(); UI.toast('计划时间已更新','success'); refreshDetail(p,'plan');
      }}]
    });
  }

  function ownerNode(p, n){
    UI.modal({
      title:'调整负责人:'+n.name, width:420,
      body:'<div class="f-field"><label>负责人</label><input id="no-v" value="'+esc(n.owner)+'"></div>',
      actions:[{label:'取消'},{label:'保存', primary:true, onClick:()=>{
        const v = document.getElementById('no-v').value.trim();
        if(!v){ UI.toast('请填写负责人','warn'); return false; }
        n.owner = v; DB.save(); UI.toast('负责人已调整','success'); refreshDetail(p,'plan');
      }}]
    });
  }

  function noteNode(p, n){
    UI.modal({
      title:'新增备注:'+n.name, width:460,
      body:'<div class="f-field"><label>备注</label><textarea id="nn-v">'+esc(n.note||'')+'</textarea></div>',
      actions:[{label:'取消'},{label:'保存', primary:true, onClick:()=>{
        n.note = document.getElementById('nn-v').value.trim(); DB.save(); UI.toast('备注已保存','success'); refreshDetail(p,'plan');
      }}]
    });
  }

  /* ---------- 质量检查登记(质量门禁) ---------- */
  function checkForm(p, gateNode){
    UI.modal({
      title:'登记质量检查'+(gateNode?' · '+gateNode.name+'(质量门禁)':''), width:560,
      body:'<div class="form-grid">'+
        '<div class="f-field"><label>检查节点</label><input id="qf-node" value="'+(gateNode?esc(gateNode.name):'')+'" '+(gateNode?'readonly':'')+' placeholder="如:过程检 / 出厂检 / 现场质量"></div>'+
        '<div class="f-field"><label>检查负责人</label><input id="qf-owner" value="质检李工"></div>'+
        '<div class="f-field full"><label>检查项目</label><input id="qf-items" placeholder="如:焊接质量/装配尺寸/电气接线" value="焊接质量/装配尺寸/电气接线"></div>'+
        '<div class="f-field full"><label><span class="req">*</span> 检查结果</label><div class="radio-cards" id="qf-result" style="grid-template-columns:repeat(3,1fr)">'+
          '<div class="radio-card sel" data-r="pass"><div class="rc-t" style="color:var(--green)">通过</div></div>'+
          '<div class="radio-card" data-r="conditional"><div class="rc-t" style="color:var(--blue)">有条件通过</div></div>'+
          '<div class="radio-card" data-r="fail"><div class="rc-t" style="color:var(--red)">不通过</div></div></div></div>'+
        '<div class="f-field full" id="qf-issue-wrap" style="display:none"><label>发现问题描述(将自动生成质量问题)</label><textarea id="qf-issue" placeholder="如:设备支架尺寸偏差 6mm"></textarea></div>'+
        '<div class="f-field full"><label>结论</label><input id="qf-concl" placeholder="检查结论"></div></div>',
      actions:[{label:'取消'},{label:'提交检查结果', primary:true, onClick:()=>{
        const nodeName = document.getElementById('qf-node').value.trim();
        if(!nodeName){ UI.toast('请填写检查节点','warn'); return false; }
        const result = window.__qfResult || 'pass';
        const items = document.getElementById('qf-items').value.trim();
        const concl = document.getElementById('qf-concl').value.trim();
        const issueDesc = document.getElementById('qf-issue').value.trim();
        if(result==='fail' && !issueDesc){ UI.toast('检查不通过时必须填写问题描述','warn'); return false; }

        /* 替换/新增检查记录 */
        const pend = DB.projectChecks(p.id).find(c=>c.result==='pending' && (gateNode? c.node===gateNode.name : c.node===nodeName));
        if(pend){
          DB.update('checks', pend.id, {result:result, time:TODAY(), items:items, issueCount: result==='fail'?1:0, conclusion: concl || (result==='pass'?'通过':result==='fail'?'不通过,需整改':'有条件通过')});
        }else{
          DB.insert('checks', {id:uid('qc'), projectId:p.id, node:nodeName, time:TODAY(), owner:document.getElementById('qf-owner').value.trim(), result:result, items:items, issueCount: result==='fail'?1:0, conclusion:concl || (result==='pass'?'通过':result==='fail'?'不通过,需整改':'有条件通过'), note:''});
        }

        if(result==='fail'){
          DB.insert('qualityIssues', {id:uid('qi'), projectId:p.id, title:issueDesc.slice(0,20), desc:issueDesc, stage:nodeName, severity:'重要', owner:document.getElementById('qf-owner').value.trim(), foundAt:TODAY(), planSolveAt:'', status:'待处理', fix:'', recheck:''});
          p.qualityStatus = nodeName+'未通过';
          if(gateNode) gateNode.status='active';
          DB.save();
          UI.toast('检查不通过,已生成质量问题,需整改后复检','warn');
        }else{
          if(gateNode){
            gateNode.status='done';
            if(!gateNode.actualStart) gateNode.actualStart=TODAY();
            gateNode.actualEnd=TODAY();
            const idx = p.nodes.indexOf(gateNode);
            const next = p.nodes.slice(idx+1).find(x=>x.status==='pending');
            if(next && !p.nodes.some(x=>x.status==='active')) next.status='active';
            p.qualityStatus = nodeName+'已通过';
          }else{
            p.qualityStatus = nodeName+'已通过';
          }
          DB.save();
          UI.toast('检查通过,质量门禁已放行','success');
        }
        App.refresh();
      }}],
      onOpen:(body)=>{
        window.__qfResult = 'pass';
        body.querySelectorAll('#qf-result .radio-card').forEach(el=>{
          el.onclick = ()=>{
            body.querySelectorAll('#qf-result .radio-card').forEach(x=>x.classList.remove('sel'));
            el.classList.add('sel');
            window.__qfResult = el.getAttribute('data-r');
            document.getElementById('qf-issue-wrap').style.display = window.__qfResult==='fail' ? '' : 'none';
          };
        });
      }
    });
  }

  /* ---------- 质量问题整改 / 复检 ---------- */
  function fixIssue(p, qid){
    const qi = DB.get('qualityIssues', qid);
    UI.modal({
      title:'质量问题整改:'+esc(qi.title), width:520,
      body:'<div class="small muted" style="margin-bottom:10px">'+esc(qi.desc)+'</div>'+
        '<div class="form-grid"><div class="f-field"><label>责任人</label><input id="qi-owner" value="'+esc(qi.owner)+'"></div>'+
        '<div class="f-field"><label>计划解决时间</label><input type="date" id="qi-plan" value="'+TODAY()+'"></div>'+
        '<div class="f-field full"><label><span class="req">*</span> 整改措施</label><textarea id="qi-fix" placeholder="如:返修扩孔并加强校验">'+esc(qi.fix||'')+'</textarea></div></div>',
      actions:[{label:'取消'},{label:'提交整改', primary:true, onClick:()=>{
        const fix = document.getElementById('qi-fix').value.trim();
        if(!fix){ UI.toast('请填写整改措施','warn'); return false; }
        DB.update('qualityIssues', qid, {fix:fix, owner:document.getElementById('qi-owner').value.trim(), planSolveAt:document.getElementById('qi-plan').value, status:'待复检'});
        UI.toast('整改已提交,待复检','success');
        App.refresh();
      }}]
    });
  }

  function recheckIssue(p, qid){
    const qi = DB.get('qualityIssues', qid);
    UI.modal({
      title:'质量问题复检:'+esc(qi.title), width:460,
      body:'<div class="small muted" style="margin-bottom:10px">整改措施:'+esc(qi.fix||'-')+'</div>'+
        '<div class="f-field"><label><span class="req">*</span> 复检结果</label><div class="radio-cards" id="rc-r" style="grid-template-columns:1fr 1fr">'+
        '<div class="radio-card sel" data-r="pass"><div class="rc-t" style="color:var(--green)">复检通过</div></div>'+
        '<div class="radio-card" data-r="fail"><div class="rc-t" style="color:var(--red)">仍需整改</div></div></div></div>',
      actions:[{label:'取消'},{label:'提交复检', primary:true, onClick:()=>{
        const r = window.__rcR || 'pass';
        if(r==='pass'){
          DB.update('qualityIssues', qid, {status:'已解决', recheck:TODAY()+' 复检通过'});
          DB.insert('checks', {id:uid('qc'), projectId:p.id, node:qi.stage+'(复检)', time:TODAY(), owner:'质检李工', result:'pass', items:qi.title+' 复检', issueCount:0, conclusion:'整改到位,复检通过', note:''});
          p.qualityStatus = qi.stage+'复检通过';
          UI.toast('复检通过,质量问题已解决','success');
        }else{
          DB.update('qualityIssues', qid, {status:'处理中'});
          UI.toast('仍需整改,问题退回处理中','warn');
        }
        DB.save(); App.refresh();
      }}],
      onOpen:(body)=>{
        window.__rcR='pass';
        body.querySelectorAll('#rc-r .radio-card').forEach(el=>{
          el.onclick=()=>{ body.querySelectorAll('#rc-r .radio-card').forEach(x=>x.classList.remove('sel')); el.classList.add('sel'); window.__rcR=el.getAttribute('data-r'); };
        });
      }
    });
  }

  /* ---------- 质量 Tab ---------- */
  function tabQuality(p){
    const checks = DB.projectChecks(p.id).slice().reverse();
    const issues = DB.projectQIssues(p.id).slice().reverse();
    let h = '<div class="row spread wrap"><div><div class="panel-title">质量检查记录</div><div class="small faint mt8">过程质量 / 出厂质量 / 现场质量;过程检、出厂检为强制质量门禁,未通过不能进入发货。</div></div>'+
      '<button class="btn sm primary" id="qc-add">+ 登记检查</button></div>';
    h += '<div class="tbl-wrap mt12 d-only"><table class="tbl"><thead><tr><th>检查节点</th><th>时间</th><th>负责人</th><th>检查项目</th><th>问题数</th><th>结论</th><th>结果</th></tr></thead><tbody>';
    checks.forEach(c=>{
      h += '<tr style="cursor:default"><td><b>'+esc(c.node)+'</b>'+(c.node.indexOf('过程检')>=0||c.node.indexOf('出厂检')>=0?' <span class="tl-gate">门禁</span>':'')+'</td><td class="muted">'+(c.time||'待执行')+'</td><td>'+esc(c.owner)+'</td><td class="muted small">'+esc(c.items)+'</td><td>'+(c.issueCount||0)+'</td><td class="muted small">'+esc(c.conclusion||'-')+'</td><td>'+UI.badge(c.result==='pending'?'待检查':c.result==='pass'?'通过':c.result==='fail'?'不通过':'有条件通过')+'</td></tr>';
    });
    if(!checks.length) h += '<tr><td colspan="7"><div class="empty">暂无检查记录</div></td></tr>';
    h += '</tbody></table></div><div class="m-only card-list mt12">';
    checks.forEach(c=>{
      h += '<div class="m-card" style="cursor:default"><div class="row spread"><b>'+esc(c.node)+'</b>'+UI.badge(c.result==='pending'?'待检查':c.result==='pass'?'通过':c.result==='fail'?'不通过':'有条件通过')+'</div><div class="mc-sub">'+(c.time||'待执行')+' · '+esc(c.owner)+' · '+esc(c.items)+'</div><div class="mc-sub">'+esc(c.conclusion||'-')+'</div></div>';
    });
    h += '</div>';

    h += '<div class="panel-title" style="margin-top:24px">质量问题</div>';
    h += '<div class="tbl-wrap mt12 d-only"><table class="tbl"><thead><tr><th>问题</th><th>发现阶段</th><th>严重程度</th><th>责任人</th><th>发现时间</th><th>整改措施</th><th>复检结果</th><th>状态</th><th></th></tr></thead><tbody>';
    issues.forEach(q2=>{
      h += '<tr style="cursor:default"><td><b>'+esc(q2.title)+'</b><div class="small faint">'+esc(q2.desc)+'</div></td><td>'+esc(q2.stage)+'</td><td>'+UI.badge(q2.severity)+'</td><td>'+esc(q2.owner)+'</td><td class="muted">'+q2.foundAt+'</td><td class="muted small">'+esc(q2.fix||'-')+'</td><td class="muted small">'+esc(q2.recheck||'-')+'</td><td>'+UI.badge(q2.status)+'</td>'+
      '<td>'+(q2.status==='待处理'||q2.status==='处理中'? '<button class="btn sm" data-qi-fix="'+q2.id+'">整改</button>':'')+(q2.status==='待复检'? '<button class="btn sm primary" data-qi-recheck="'+q2.id+'">复检</button>':'')+'</td></tr>';
    });
    if(!issues.length) h += '<tr><td colspan="9"><div class="empty">暂无质量问题</div></td></tr>';
    h += '</tbody></table></div><div class="m-only card-list mt12">';
    issues.forEach(q2=>{
      h += '<div class="m-card" style="cursor:default"><div class="row spread"><b>'+esc(q2.title)+'</b>'+UI.badge(q2.status)+'</div><div class="mc-sub">'+esc(q2.desc)+'</div><div class="mc-row">'+UI.badge(q2.severity)+'<span class="small muted">'+esc(q2.owner)+' · '+q2.foundAt+'</span></div>'+
      (q2.status==='待处理'||q2.status==='处理中'? '<div class="mc-foot"><span class="small">整改:'+esc(q2.fix||'待提交')+'</span><button class="btn sm" data-qi-fix="'+q2.id+'">整改</button></div>':'')+
      (q2.status==='待复检'? '<div class="mc-foot"><span class="small">整改:'+esc(q2.fix)+'</span><button class="btn sm primary" data-qi-recheck="'+q2.id+'">复检</button></div>':'')+
      (q2.status==='已解决'? '<div class="mc-foot"><span class="small">'+esc(q2.recheck)+'</span></div>':'')+'</div>';
    });
    h += '</div>';
    return h;
  }

  /* ---------- 风险问题 Tab ---------- */
  function tabRisk(p){
    const risks = DB.projectRisks(p.id);
    let h = '<div class="row spread wrap"><div><div class="panel-title">风险与问题</div><div class="small faint mt8">风险=可能发生;问题=已经发生。</div></div><div class="row"><button class="btn sm primary" id="risk-add">+ 新增风险</button><button class="btn sm" id="issue-add">+ 新增问题</button></div></div>';
    h += '<div class="tbl-wrap mt12 d-only"><table class="tbl"><thead><tr><th>类型</th><th>标题</th><th>类别</th><th>概率</th><th>影响</th><th>负责人</th><th>应对措施</th><th>截止</th><th>状态</th><th></th></tr></thead><tbody>';
    risks.forEach(r=>{
      h += '<tr style="cursor:default"><td>'+(r.kind==='risk'?UI.badge('风险','orange'):UI.badge('问题','red'))+'</td><td><b>'+esc(r.title)+'</b></td><td>'+esc(r.category)+'</td><td>'+UI.badge(r.prob)+'</td><td>'+UI.badge(r.impact)+'</td><td>'+esc(r.owner)+'</td><td class="muted small" style="max-width:220px">'+esc(r.measure)+'</td><td class="muted">'+r.due+'</td><td>'+UI.badge(r.status)+'</td>'+
      '<td>'+(r.status!=='已关闭'?'<button class="btn sm" data-risk-close="'+r.id+'">关闭</button>':'')+'</td></tr>';
    });
    if(!risks.length) h += '<tr><td colspan="10"><div class="empty">暂无风险与问题</div></td></tr>';
    h += '</tbody></table></div><div class="m-only card-list mt12">';
    risks.forEach(r=>{
      h += '<div class="m-card" style="cursor:default"><div class="row spread"><b>'+esc(r.title)+'</b>'+(r.kind==='risk'?UI.badge('风险','orange'):UI.badge('问题','red'))+'</div>'+
      '<div class="mc-sub">'+esc(r.category)+' · 概率 '+esc(r.prob)+' · 影响 '+esc(r.impact)+' · '+esc(r.owner)+'</div>'+
      '<div class="mc-sub">应对:'+esc(r.measure)+'</div>'+
      '<div class="mc-foot"><span>截止 '+r.due+'</span><span class="row">'+UI.badge(r.status)+(r.status!=='已关闭'?'<button class="btn sm" data-risk-close="'+r.id+'">关闭</button>':'')+'</span></div></div>';
    });
    h += '</div>';
    return h;
  }

  /* ---------- 风险/问题表单 ---------- */
  Project.riskForm = function(projectId, kind){
    const projects = DB.all('projects').filter(x=>x.status==='executing');
    UI.modal({
      title:'新增'+(kind==='issue'?'问题':'风险/问题'), width:560,
      body:'<div class="form-grid">'+
        '<div class="f-field"><label>类型</label><select id="rf-kind"><option value="risk">风险(可能发生)</option><option value="issue">问题(已经发生)</option></select></div>'+
        '<div class="f-field"><label>所属项目</label><select id="rf-p">'+projects.map(x=>'<option value="'+x.id+'"'+(x.id===projectId?' selected':'')+'>'+esc(x.customerName)+' · '+esc(x.name)+'</option>').join('')+'</select></div>'+
        '<div class="f-field full"><label><span class="req">*</span> 标题</label><input id="rf-title" placeholder="如:关键设备可能延期到货"></div>'+
        '<div class="f-field"><label>类别</label><select id="rf-cat">'+['进度','成本','质量','技术','采购','客户','现场','其他'].map(c=>'<option>'+c+'</option>').join('')+'</select></div>'+
        '<div class="f-field"><label>发生概率</label><select id="rf-prob"><option>高</option><option selected>中</option><option>低</option></select></div>'+
        '<div class="f-field"><label>影响程度</label><select id="rf-imp"><option>高</option><option selected>中</option><option>低</option></select></div>'+
        '<div class="f-field"><label>负责人</label><input id="rf-owner" value="'+esc(DB.data.me.name)+'"></div>'+
        '<div class="f-field"><label>截止时间</label><input type="date" id="rf-due" value="'+TODAY()+'"></div>'+
        '<div class="f-field full"><label>应对措施</label><textarea id="rf-measure" placeholder="如:调整装配顺序,优先装配已到货部件"></textarea></div></div>',
      actions:[{label:'取消'},{label:'提交', primary:true, onClick:()=>{
        const title = document.getElementById('rf-title').value.trim();
        if(!title){ UI.toast('请填写标题','warn'); return false; }
        const pid = document.getElementById('rf-p').value;
        DB.insert('risks', {id:uid('r'), projectId:pid, kind:document.getElementById('rf-kind').value, title:title,
          category:document.getElementById('rf-cat').value, prob:document.getElementById('rf-prob').value, impact:document.getElementById('rf-imp').value,
          owner:document.getElementById('rf-owner').value.trim(), measure:document.getElementById('rf-measure').value.trim(),
          due:document.getElementById('rf-due').value, status:'开放'});
        const p = DB.get('projects', pid);
        if(p && p.riskLevel==='none'){ p.riskLevel='mid'; p.health = p.health==='normal'?'watch':p.health; DB.save(); }
        UI.toast('已提交','success');
        App.refresh();
      }}],
      onOpen:()=>{ if(kind) document.getElementById('rf-kind').value = kind; }
    });
  };

  /* ---------- 任务表单 ---------- */
  function taskForm(projectId){
    UI.modal({
      title:'新增关键任务', width:480,
      body:'<div class="form-grid"><div class="f-field full"><label><span class="req">*</span> 事项</label><input id="tf-title" placeholder="如:完成过程检"></div>'+
        '<div class="f-field"><label>负责人</label><input id="tf-owner" value="'+esc(DB.data.me.name)+'"></div>'+
        '<div class="f-field"><label>截止时间</label><input type="date" id="tf-due" value="'+TODAY()+'"></div></div>',
      actions:[{label:'取消'},{label:'保存', primary:true, onClick:()=>{
        const t = document.getElementById('tf-title').value.trim();
        if(!t){ UI.toast('请填写事项','warn'); return false; }
        DB.insert('tasks', {id:uid('t'), projectId:projectId, title:t, owner:document.getElementById('tf-owner').value.trim(), due:document.getElementById('tf-due').value, status:'open'});
        UI.toast('任务已创建','success'); App.refresh();
      }}]
    });
  }

  /* ---------- 成本 Tab ---------- */
  function tabCost(p){
    const c = DB.projectCost(p.id);
    if(!c){
      return '<div class="empty"><div class="e-ic">¥</div>暂无成本数据<div class="small faint mt8">正式成本数据后续从 U8 / 财务系统读取,当前为原型演示数据</div></div>';
    }
    const usage = Math.round(c.actualCost/c.targetCost*100);
    const dev = c.estFinalCost - c.targetCost;
    const status = dev>0 ? (dev/c.targetCost>0.08?'风险':'关注') : '正常';
    const palette = ['#2563eb','#16a34a','#d97706','#7c3aed','#0891b2','#db2777','#65a30d','#9ca3af'];
    let h = '<div class="row spread wrap"><div class="panel-title">成本状态</div><span class="demo-tag">原型演示数据,正式数据将从 U8 读取</span></div>';
    h += '<div class="stat-cards mt12">'+
      '<div class="stat-card"><div class="sl">合同金额</div><div class="sv">'+fmtMoney(c.contractAmount)+'</div></div>'+
      '<div class="stat-card"><div class="sl">目标成本</div><div class="sv">'+fmtMoney(c.targetCost)+'</div></div>'+
      '<div class="stat-card"><div class="sl">已发生</div><div class="sv" style="color:var(--blue)">'+fmtMoney(c.actualCost)+'</div><div class="sf muted">使用率 '+usage+'%</div></div>'+
      '<div class="stat-card"><div class="sl">预计完工成本</div><div class="sv">'+fmtMoney(c.estFinalCost)+'</div><div class="sf" style="color:'+(dev>0?'var(--red)':'var(--green)')+'">'+(dev>0?'预计超目标 '+fmtMoney(dev):'预计节约 '+fmtMoney(-dev))+'</div></div>'+
      '<div class="stat-card"><div class="sl">成本状态</div><div class="sv" style="font-size:15px">'+UI.badge(status)+'</div><div class="sf muted">偏差可解释,非AI评分</div></div></div>';

    h += '<div class="grid mt16" style="grid-template-columns:1fr 1fr">';
    /* 分类构成 */
    const tot = c.categories.reduce((s,x)=>s+x.actual,0)||1;
    h += '<div class="panel panel-pad" style="border:1px solid var(--line);box-shadow:none"><div class="panel-title">成本构成(已发生)</div>'+
      '<div class="cost-line mt12">'+c.categories.map((x,i)=>'<i style="width:'+Math.max(0.5,x.actual/tot*100)+'%;background:'+palette[i%palette.length]+'"></i>').join('')+'</div>'+
      '<div class="legend-row">'+c.categories.map((x,i)=>'<span><i style="background:'+palette[i%palette.length]+'"></i>'+x.name+' '+fmtMoney(x.actual)+'</span>').join('')+'</div>'+
      '<div class="tbl-wrap mt12"><table class="tbl"><thead><tr><th>分类</th><th>预算</th><th>已发生</th><th>使用率</th></tr></thead><tbody>'+
      c.categories.map(x=>'<tr style="cursor:default"><td>'+x.name+'</td><td>'+fmtMoney(x.budget)+'</td><td>'+fmtMoney(x.actual)+'</td><td>'+Math.round(x.actual/x.budget*100)+'%</td></tr>').join('')+
      '</tbody></table></div></div>';

    /* 异常提示 */
    h += '<div class="panel panel-pad" style="border:1px solid var(--line);box-shadow:none"><div class="panel-title">成本异常提示</div><div class="card-list mt12">';
    if(!c.anomalies.length) h += '<div class="empty" style="padding:20px">暂无成本异常</div>';
    c.anomalies.forEach(a=>{
      h += '<div class="m-card" style="cursor:default;border-left:3px solid var(--orange)"><b>'+esc(a.title)+'</b>'+
        '<div class="mc-sub">原因:'+esc(a.reason)+'</div>'+
        '<div class="mc-sub" style="color:var(--orange)">影响:'+esc(a.impact)+'</div>'+
        '<div class="mc-sub">建议:'+esc(a.suggestion)+'</div>'+
        '<div class="mc-foot"><span>责任人:'+esc(a.owner)+'</span></div></div>';
    });
    h += '</div></div></div>';
    return h;
  }

  /* ---------- 一线反馈表单 ---------- */
  function feedbackForm(projectId){
    UI.modal({
      title:'提交一线反馈', width:520,
      body:'<div class="f-field"><label><span class="req">*</span> 反馈内容(流程不合理 / 节点无需执行 / 需要增加节点 / 表单字段多余 / 现场特殊情况 / 系统建议)</label><textarea id="ffb-c" placeholder="例如:换膜项目不需要设备设计节点"></textarea></div>',
      actions:[{label:'取消'},{label:'提交', primary:true, onClick:()=>{
        const c = document.getElementById('ffb-c').value.trim();
        if(!c){ UI.toast('请填写反馈内容','warn'); return false; }
        DB.insert('feedbacks', {id:uid('fb'), projectId:projectId, user:DB.data.me.name, time:TODAY(), content:c, status:'待评估'});
        UI.toast('反馈已提交,感谢一线声音','success');
      }}]
    });
  }

  Project.taskForm = taskForm;
  Project.feedbackForm = feedbackForm;
  window.Project = Project;
})();
