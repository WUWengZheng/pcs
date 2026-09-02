/* ===== 项目详情:摘要头 + Tabs(概览/执行计划/成本/质量/风险问题) + 节点操作 ===== */
(function(){
  const Project = {};
  const TODAY = ()=>DB.data.today;
  const NODE_STATUS = {pending:'未开始', active:'进行中', done:'已完成', delayed:'延期', blocked:'阻塞', skipped:'已跳过'};

  function healthBadge(hh){ return hh==='risk'? UI.badge('风险','red') : hh==='watch'? UI.badge('关注','orange') : UI.badge('正常','green'); }
  function riskBadge(level){ return level==='high'? UI.badge('高风险','red') : level==='mid'? UI.badge('中风险','orange') : level==='low'? UI.badge('低风险','gray') : UI.badge('无','gray'); }
  Project.riskBadge = riskBadge; Project.healthBadge = healthBadge;

  /* ---------- 项目分级 / 管理里程碑 / 三阶段结项(本轮新增;规则以公司管理制度最终确认为准) ---------- */
  const MS_BADGE = {'已完成':'green','进行中':'blue','待开始':'gray','存在问题':'red','不适用':'gray'};
  const MS_STATE_CLS = {'已完成':'done','进行中':'active','存在问题':'issue','不适用':'na','待开始':'todo'};
  const MS_TYPE_NAME = {business:'商务', contract:'合同', design:'设计', execution:'执行', acceptance:'验收', afterSales:'售后'};

  function gradeTag(p){
    if(!p.grade) return '';
    return '<span class="grade-tag '+p.grade+'">'+p.grade+'级项目</span>';
  }

  /* 管理里程碑 Rail:管理层关键节点,与 CPM 执行任务分离 */
  function msRail(p){
    const ms = p.milestones || [];
    let h = '<div class="ms-rail">';
    ms.forEach(m=>{
      h += '<div class="ms-item '+(MS_STATE_CLS[m.status]||'todo')+'" data-ms="'+m.key+'">'+
        '<div class="ms-name">'+esc(m.name)+'</div>'+
        '<div class="ms-st">'+(m.status==='已完成' && m.actualDate ? dShort(m.actualDate)+' 完成' : m.status)+'</div>'+
        (m.sourceSystem==='CRM / 前置业务' ? '<span class="ms-src">来源:CRM / 前置业务</span>' : '')+
        '</div>';
    });
    return h+'</div>';
  }

  /* 管理里程碑列表(计划页,点击查看详情) */
  function msList(p){
    const ms = p.milestones || [];
    let h = '<div class="ms-list">';
    ms.forEach(m=>{
      const ic = m.status==='已完成'?'✓':m.status==='进行中'?'●':m.status==='存在问题'?'!':m.status==='不适用'?'—':'○';
      h += '<div class="ms-row '+(MS_STATE_CLS[m.status]||'todo')+'" data-ms="'+m.key+'">'+
        '<div class="ms-dot">'+ic+'</div>'+
        '<div class="ms-row-main"><div class="ms-row-title">'+esc(m.name)+
          '<span class="badge outline">'+(MS_TYPE_NAME[m.milestoneType]||'管理')+'</span>'+
          (m.sourceSystem==='CRM / 前置业务'?'<span class="badge outline">来源:CRM / 前置业务</span>':'')+'</div>'+
        '<div class="ms-row-meta">'+(m.owner?'负责人 '+esc(m.owner)+' · ':'')+'计划 '+(m.planDate||'待排期')+(m.actualDate?' · 实际 '+m.actualDate:'')+(m.version?' · 版本 '+esc(m.version):'')+'</div></div>'+
        UI.badge(m.status, MS_BADGE[m.status])+'</div>';
    });
    return h+'</div>';
  }

  /* 三阶段结项:安装调试完成 → 验收合格 → 售后期满;仅售后期满 = 最终结项 */
  function closureSteps(p){
    const cl = p.closure || {};
    const steps = [
      {no:'①', name:'安装 / 调试进度完成', st:(cl.install||{}).status||'未开始', date:(cl.install||{}).date||''},
      {no:'②', name:'验收合格', st:(cl.accept||{}).status||'未开始', date:(cl.accept||{}).date||''},
      {no:'③', name:'售后期满', st:(cl.afterSales||{}).status||'未开始', date:(cl.afterSales||{}).date||''}
    ];
    let firstOpen = steps.findIndex(s=>s.st!=='已完成' && s.st!=='不适用');
    if(firstOpen<0) firstOpen = 99;
    let h = '<div class="cl-steps">';
    steps.forEach((s,i)=>{
      const cls = s.st==='已完成'?'done':s.st==='不适用'?'na':i===firstOpen?'cur':'';
      h += (i?'<div class="cl-arrow">→</div>':'')+
        '<div class="cl-step '+cls+'"><div class="cl-no">'+s.no+'</div><div class="cl-name">'+s.name+'</div>'+
        '<div class="cl-st">'+(s.st==='已完成'?'✓ ':'')+s.st+(s.date?' · '+esc(s.date):'')+'</div></div>';
    });
    h += '</div>';
    const finalTxt = DB.closureFinal(p) ? '已完成' : '未完成';
    h += '<div class="row spread mt12" style="padding:9px 12px;border-radius:8px;background:'+(DB.closureFinal(p)?'var(--green-bg)':'var(--gray-bg)')+'">'+
      '<span class="small" style="font-weight:600">最终结项</span>'+
      '<span class="small" style="font-weight:700;color:'+(DB.closureFinal(p)?'var(--green)':'var(--muted)')+'">'+finalTxt+(DB.closureFinal(p)?'':' · 售后期满后才最终结项')+'</span></div>';
    return h;
  }

  /* 执行/验收/售后·结项 三层状态(由 closure 派生,项目级不用笼统"已完成") */
  function closureStatusRows(p){
    return '<div class="desc cols1 mt8" style="gap:6px">'+
      '<div class="d" style="display:flex;justify-content:space-between"><div class="dl">执行状态</div><div class="dv">'+UI.badge(DB.execStatus(p))+'</div></div>'+
      '<div class="d" style="display:flex;justify-content:space-between"><div class="dl">验收状态</div><div class="dv">'+UI.badge(DB.acceptStatus(p))+'</div></div>'+
      '<div class="d" style="display:flex;justify-content:space-between"><div class="dl">售后 / 结项状态</div><div class="dv">'+UI.badge(DB.afterSalesStatus(p))+'</div></div>'+
      '<div class="d" style="display:flex;justify-content:space-between"><div class="dl">最终结项</div><div class="dv">'+UI.badge(DB.closureFinal(p)?'已结项':'未结项', DB.closureFinal(p)?'green':'gray')+'</div></div>'+
    '</div>';
  }

  /* 资源配置:等级 → 管理强度 → 资源配置(具体规则待分级制度确认) */
  function resPanel(p){
    const r = p.resources || {};
    let h = '<div class="panel-title">资源配置'+(p.grade?'<span class="row" style="gap:6px">'+gradeTag(p)+'<span class="grade-demo-tag">演示分级</span></span>':'')+'</div>';
    h += '<div class="small faint mt8">分级依据:项目金额 + 技术难易程度'+(p.gradeBasis?'(金额:'+p.gradeBasis.amount+' · 技术难度:'+p.gradeBasis.difficulty+')':'')+'</div>';
    h += '<div class="small faint mt8">下表为<b>示例资源配置</b>,仅用于原型演示;项目等级与负责人的对应关系不代表公司固定制度。</div>';
    h += '<div class="desc cols1 mt8" style="gap:6px">'+
      '<div class="d" style="display:flex;justify-content:space-between"><div class="dl">项目总监</div><div class="dv">'+esc(r.director||'待确认')+'</div></div>'+
      '<div class="d" style="display:flex;justify-content:space-between"><div class="dl">项目经理</div><div class="dv">'+esc(r.pm||p.projectOwner)+'</div></div>'+
      '<div class="d" style="display:flex;justify-content:space-between"><div class="dl">技术负责人</div><div class="dv">'+esc(r.tech||p.techOwner)+'</div></div>'+
      '<div class="d" style="display:flex;justify-content:space-between"><div class="dl">商务负责人</div><div class="dv">'+esc(r.biz||p.salesOwner)+'</div></div>'+
      '<div class="d" style="display:flex;justify-content:space-between"><div class="dl">生产协同</div><div class="dv">'+esc(r.prod||'待确认')+'</div></div>'+
      '<div class="d" style="display:flex;justify-content:space-between"><div class="dl">质量负责人</div><div class="dv">'+esc(r.qa||'待确认')+'</div></div>'+
    '</div>';
    h += '<div class="small faint mt8">管理要求:按项目等级配置管理资源。具体资源配置规则待项目分级制度确认。</div>';
    return h;
  }

  /* 里程碑详情弹窗 */
  function msModal(p, key){
    const m = (p.milestones||[]).find(x=>x.key===key);
    if(!m) return;
    const isBiz = m.milestoneType==='business' || m.milestoneType==='contract';
    const canEdit = m.status!=='已完成' && m.status!=='不适用' && p.status==='executing';
    UI.modal({
      title:'管理里程碑:'+m.name, width:520,
      body:'<div class="desc mt8">'+
        '<div class="d"><div class="dl">状态</div><div class="dv">'+UI.badge(m.status, MS_BADGE[m.status])+'</div></div>'+
        '<div class="d"><div class="dl">类型</div><div class="dv">'+UI.badge(MS_TYPE_NAME[m.milestoneType]||'管理','outline')+'</div></div>'+
        '<div class="d"><div class="dl">数据来源</div><div class="dv">'+esc(m.sourceSystem)+'</div></div>'+
        '<div class="d"><div class="dl">负责人</div><div class="dv">'+(esc(m.owner)||'待确认')+'</div></div>'+
        '<div class="d"><div class="dl">计划日期</div><div class="dv">'+(m.planDate||'待排期')+'</div></div>'+
        '<div class="d"><div class="dl">实际日期</div><div class="dv">'+(m.actualDate||'-')+'</div></div>'+
        (m.version?'<div class="d"><div class="dl">版本</div><div class="dv">'+esc(m.version)+'</div></div>':'')+
        '<div class="d full"><div class="dl">备注</div><div class="dv">'+(esc(m.note)||'-')+'</div></div>'+
      '</div>'+
      '<div class="small mt12" style="background:var(--line2);border-radius:8px;padding:9px 12px;color:var(--muted)">'+
      (isBiz ? '该节点位于合同签订前,业务在 CRM 完成,此处仅展示状态。具体审批规则待确认。' :
       m.milestoneType==='design' ? '设计冻结:设计方案达到冻结状态,后续采购/制造以冻结版本为依据。冻结标准、审批与变更机制待确认。' :
       m.milestoneType==='afterSales' ? '售后期满后才进入最终结项。售后期时长、起算规则与期满确认方式待确认。' :
       '管理里程碑与 CPM 执行任务分离,不强制参与关键路径计算。具体规则待确认。')+'</div>',
      actions: canEdit ?
        [{label:'取消'},{label:'标记已完成', primary:true, onClick:()=>{
          m.status='已完成'; m.actualDate=TODAY();
          if(p.closure){
            if(m.key==='installDone'){ p.closure.install={status:'已完成',date:TODAY()}; }
            if(m.key==='acceptance'){ p.closure.accept={status:'已完成',date:TODAY()}; }
            if(m.key==='afterSalesEnd'){ p.closure.afterSales={status:'已完成',date:TODAY()}; p.closure.final=true; }
          }
          DB.save();
          UI.toast(m.key==='afterSalesEnd' ? '售后期满,项目已最终结项' : '里程碑「'+m.name+'」已完成','success');
          App.refresh();
        }}] : [{label:'关闭'}]
    });
  }

  Project.gradeTag = gradeTag; Project.msRail = msRail; Project.msList = msList;
  Project.closureSteps = closureSteps; Project.closureStatusRows = closureStatusRows;
  Project.resPanel = resPanel; Project.msModal = msModal;

  /* ---------- 详情入口 ---------- */
  Project.detail = function(mount, id, q){
    const p = DB.get('projects', id);
    if(!p){ mount('<div class="empty"><div class="e-ic">▣</div>项目不存在</div>'); return; }
    const tab = (q && q.tab) || 'overview';

    let h = projHead(p, tab);
    h += '<div class="tabs" id="p-tabs" style="background:#fff;border:1px solid var(--line);border-radius:10px 10px 0 0;margin-top:14px;padding:0 8px">';
    [['overview','项目概览'],['plan','执行计划'],['schedule','详细排程'],['cost','成本'],['quality','质量'],['risk','风险问题'],['erp','ERP执行'],['files','项目文件'],['review','项目复盘']].forEach(t=>{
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
      '<div class="ph-tags">'+gradeTag(p)+
      (p.grade?'<span class="grade-demo-tag">演示分级 · 具体规则待管理制度确认</span>':'')+
      UI.badge(p.typeName)+UI.badge('当前阶段:'+DB.stageName(p))+
      UI.badge(DB.lifecycle(p))+
      (p.demo?'<span class="demo-tag">原型演示数据</span>':'')+'</div>'+
      (p.grade?'<div class="small" style="color:#93a3bf;margin-top:6px">分级依据:项目金额 + 技术难度 · 管理要求:按项目等级配置管理资源</div>':'')+
      '</div>'+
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
      case 'schedule': return tabSchedule(p);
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
    const delayDays = delayed ? daysBetween(p.planDelivery, p.estDelivery) : 0;
    /* 三维健康度均由现有 Demo 数据派生,不发明新业务规则 */
    const progState = delayDays>0 ? ['有风险','red'] : p.health==='risk' ? ['有风险','red'] : p.health==='watch' ? ['关注','orange'] : ['正常','green'];
    const progSub = delayDays>0 ? '预计延期 '+delayDays+' 天' : (p.healthReason||'按计划推进');
    const cost = DB.projectCost(p.id);
    let costState=['正常','green'], costSub='预算范围内';
    if(cost){ const dev=cost.estFinalCost-cost.targetCost; if(dev>0){ costState=(dev/cost.targetCost>0.08)?['风险','red']:['关注','orange']; costSub='预计超目标 '+fmtMoney(dev); } else { costSub='预计节约 '+fmtMoney(-dev); } }
    else { costState=['-','gray']; costSub='暂无成本数据'; }
    const openQ = DB.projectQIssues(p.id).filter(x=>x.status!=='已解决').length;
    const failChecks = DB.projectChecks(p.id).filter(x=>x.result==='fail').length;
    let qState=['正常','green'], qSub='无待处理问题';
    if(openQ||failChecks){ qState=['待关注','orange']; qSub=(openQ?openQ+' 项整改':'')+(openQ&&failChecks?' · ':'')+(failChecks?failChecks+' 项检查未通过':''); }
    const topRisk = DB.projectRisks(p.id).filter(r=>r.status!=='已关闭')
      .sort((a,b)=>{ const w=r=>(r.prob==='高'||r.impact==='高')?2:(r.prob==='中'||r.impact==='中')?1:0; return w(b)-w(a); })[0];
    let h = '';
    /* 第一部分:项目健康度(进度/成本/质量) + 交付判断 + 首要风险 */
    h += '<div class="panel-title" style="margin-bottom:2px">项目健康度<span class="small faint" style="font-weight:400;margin-left:8px">来自当前演示数据派生'+UI.info('健康度为原型展示逻辑,非公司正式评分规则;进度/成本/质量阀值待业务确认。')+'</span></div>';
    h += '<div class="stat-cards mt8">'+
      '<div class="stat-card"><div class="sl">进度</div><div class="sv" style="font-size:15px">'+UI.badge(progState[0],progState[1])+'</div><div class="sf" style="color:'+(progState[1]==='green'?'var(--muted)':'var(--'+progState[1]+')')+'">'+esc(progSub)+'</div></div>'+
      '<div class="stat-card"><div class="sl">成本</div><div class="sv" style="font-size:15px">'+UI.badge(costState[0],costState[1])+'</div><div class="sf" style="color:'+(costState[1]==='green'?'var(--muted)':'var(--'+costState[1]+')')+'">'+esc(costSub)+'</div></div>'+
      '<div class="stat-card"><div class="sl">质量</div><div class="sv" style="font-size:15px">'+UI.badge(qState[0],qState[1])+'</div><div class="sf" style="color:'+(qState[1]==='green'?'var(--muted)':'var(--'+qState[1]+')')+'">'+esc(qSub)+'</div></div>'+
      '<div class="stat-card"><div class="sl">交付判断</div><div class="sv" style="font-size:14px">'+dShort(p.planDelivery)+' → '+dShort(p.estDelivery)+'</div><div class="sf" style="color:'+(delayed?'var(--red)':'var(--green)')+';font-weight:600">'+(delayed?'+'+delayDays+'天 延期':'按计划')+'</div></div>'+
      '<div class="stat-card"><div class="sl">首要风险</div><div class="sv" style="font-size:13px;line-height:1.4">'+(topRisk?esc(topRisk.title.length>14?topRisk.title.slice(0,14)+'…':topRisk.title):'无开放风险')+'</div><div class="sf muted">'+(topRisk?esc(topRisk.category)+' · '+esc(topRisk.owner):'各项正常')+'</div></div>'+
    '</div>';

    /* 关键管理里程碑 + 结项进度(左列) */
    h += '<div class="grid mt16" style="grid-template-columns:1.5fr 1fr">';
    h += '<div>';
    h += '<div class="panel panel-pad" style="border:1px solid var(--line);box-shadow:none"><div class="panel-title">当前关键管理里程碑 <button class="btn sm" id="ov-plan">执行计划 →</button></div>'+
      '<div class="small faint mt8">管理层关键节点,与 CPM 执行任务分离;前置节点(商务前置审批/合同评审·报价)来源:CRM / 前置业务。</div>'+
      '<div class="mt12">'+msRail(p)+'</div></div>';
    
    h += '<div class="panel panel-pad mt16" style="border:1px solid var(--line);box-shadow:none"><div class="panel-title">结项进度'+(DB.closureFinal(p)?UI.badge('已结项','green'):'')+'</div>'+
      '<div class="small faint mt8">结项分三个阶段;安装/调试完成、验收合格均不等于最终结项,售后期满才最终结项。</div>'+
      '<div class="mt12">'+closureSteps(p)+'</div>'+closureStatusRows(p)+'</div>';
    
    h += '<div class="panel panel-pad mt16" style="border:1px solid var(--line);box-shadow:none"><div class="panel-title">项目执行时间轴 <button class="btn sm" id="ov-plan2">执行计划 →</button></div><div class="timeline mt12">';
    p.nodes.forEach(n=>{ h += nodeRow(p, n, true); });
    h += '</div></div></div>';
    
    h += '<div>';
    /* 资源配置 */
    h += '<div class="panel panel-pad" style="border:1px solid var(--line);box-shadow:none">'+resPanel(p)+'</div>';
    
    /* 下一步行动 */
    h += '<div class="panel panel-pad mt16" style="border:1px solid var(--line);box-shadow:none"><div class="panel-title">下一步行动 <button class="btn sm" id="task-add">+ 任务</button></div><div class="item-list mt8">';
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
      '<div class="row spread" style="padding:6px 0"><span class="small">待执行质量控制节点</span>'+(pendChecks.length? UI.badge(pendChecks.map(c=>c.node).join('、'),'orange') : UI.badge('无','green'))+'</div>'+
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
      (n.gate?'<span class="tl-gate">关键质量控制节点</span>'+UI.info('该节点为当前重点质量控制候选节点,具体适用项目、强制规则及例外机制待业务确认。'):'')+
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
      h += '<button class="btn sm" data-act="skip" data-k="'+n.key+'">跳过节点</button>';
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
    h += '<div class="panel-title">管理里程碑(关键管理节点)<span class="demo-tag">不参与 CPM 关键路径计算</span></div>';
    h += '<div class="small faint mt8">商务前置审批、合同评审/报价位于合同签订前,业务在 CRM 完成,此处仅展示状态(来源:CRM / 前置业务);售后期满后才最终结项。点击节点查看详情。</div>';
    h += '<div class="mt12">'+msList(p)+'</div>';
    h += '<div class="panel-title mt20" style="margin-top:22px">关键阶段甘特(计划 vs 实际)</div>';
    h += '<div class="mt8">'+PCS.miniGantt(p)+'</div>';
    h += '<div class="panel-title mt20" style="margin-top:22px">节点明细(可执行操作)</div>';
    h += '<div class="small faint mt8">节点支持完成/跳过/调整;完成前会校验前置依赖;过程检、出厂检为关键质量控制节点,完成时登记检查结果'+UI.info('关键质量控制节点的适用范围、是否强制、未通过能否发货及例外审批机制均待业务确认;当前原型仅做提示与状态表达,不做硬性阻断。')+'</div>';
    h += '<div class="row spread wrap mt8"><span class="small faint">需要查看 Baseline / Forecast / 关键路径 / Total Float / 依赖关系 / What-if?</span><button class="btn sm" id="plan-to-sched">进入详细排程(CPM 专业分析)→</button></div>';
    h += '<div class="timeline mt12">';
    p.nodes.forEach(n=>{ h += nodeRow(p, n, false); });
    h += '</div>';
    return h;
  }

  function bindTabActions(p, tab){
    /* 管理里程碑点击(概览 Rail / 计划页列表) */
    document.querySelectorAll('[data-ms]').forEach(el=>{
      el.onclick = ()=>msModal(p, el.getAttribute('data-ms'));
    });
    ['ov-plan','ov-plan2'].forEach(id=>{
      const b = document.getElementById(id);
      if(b) b.onclick = ()=>{ location.hash = '#/pcs/project/'+p.id+'?tab=plan'; };
    });
    const pts = document.getElementById('plan-to-sched');
    if(pts) pts.onclick = ()=>{ location.hash = '#/pcs/project/'+p.id+'?tab=schedule'; };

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
    if(tab==='schedule') bindSchedule(p);
  }

  /* ---------- 节点操作实现 ---------- */
  function refreshDetail(p, tab){ location.hash = '#/pcs/project/'+p.id+'?tab='+(tab||'overview'); App.refresh(); }

  /* ---------- 统一完成节点业务动作(执行中心/项目计划/项目详情共用同一校验) ---------- */
  /* opt.after: 完成后的刷新回调,默认 App.refresh;opt.silent: 不弹 toast */
  function latestCheck(p, nodeName){
    const list = DB.projectChecks(p.id).filter(c=>c.node===nodeName);
    return list.length ? list[list.length-1] : null;
  }

  /* 实际落库的完成动作(验收/关闭节点 → 验收合格→售后阶段,绝不产生最终结项) */
  function applyComplete(p, n, opt){
    n.status='done';
    if(!n.actualStart) n.actualStart = TODAY();
    n.actualEnd = TODAY();
    const idx = p.nodes.indexOf(n);
    const next = p.nodes.slice(idx+1).find(x=>x.status==='pending');
    if(next && !p.nodes.some(x=>x.status==='active')) next.status='active';
    /* 验收合格 → 进入售后阶段;验收 ≠ 最终结项,售后期满才最终结项 */
    let accepted = false;
    if(n.key==='ys' || n.key==='gb'){
      accepted = true;
      p.status='completed'; p.estDelivery = TODAY();
      if(p.closure){
        if(p.closure.install && p.closure.install.status!=='已完成'){ p.closure.install.status='已完成'; p.closure.install.date=TODAY(); }
        if(p.closure.accept && p.closure.accept.status!=='已完成'){ p.closure.accept.status='已完成'; p.closure.accept.date=TODAY(); }
        /* 验收合格仅进入售后阶段,不置 final;售后期满才最终结项 */
        if(p.closure.afterSales && p.closure.afterSales.status==='待开始'){ p.closure.afterSales.status='进行中'; p.closure.afterSales.date='进入售后期(演示售后周期)'; }
      }
      (p.milestones||[]).forEach(m=>{
        if((m.key==='installDone'||m.key==='acceptance') && m.status!=='已完成' && m.status!=='不适用'){ m.status='已完成'; m.actualDate=TODAY(); }
      });
    }
    DB.save();
    if(!opt.silent) UI.toast(accepted ? '「'+n.name+'」已完成:验收合格 → 进入售后阶段。验收合格 ≠ 最终结项,售后期满后才最终结项' : '节点「'+n.name+'」已完成,进度已更新','success');
    (opt.after || App.refresh)();
  }

  function completeNode(p, n, opt){
    opt = opt || {};
    if(!n){ UI.toast('节点不存在','error'); return; }
    if(n.status==='done'){ UI.toast('「'+n.name+'」已完成','info'); return; }
    if(n.status==='skipped'){ UI.toast('「'+n.name+'」已跳过,如需恢复请先取消跳过','warn'); return; }
    /* 前置依赖校验:普通依赖未满足 → 硬提示(进度依赖为已确认逻辑) */
    const unmet = (n.deps||[]).map(k=>DB.nodeOf(p,k)).filter(d=>d && d.status!=='done' && d.status!=='skipped');
    if(unmet.length){
      /* 区分:未满足前置中,"关键质量控制节点且最近检查不通过" → WAIT 规则,只软提示不硬阻断 */
      const failedGates = unmet.filter(d=>{ const c=latestCheck(p,d.name); return d.gate && c && c.result==='fail'; });
      const names = unmet.map(d=>d.name).join('、');
      if(failedGates.length && failedGates.length===unmet.length){
        UI.confirm('质量控制节点未通过',
          '前置的「'+failedGates.map(g=>g.name).join('、')+'」登记为不通过,尚未整改复检。质量门禁是否强制阻断后续环节待业务确认,当前原型不做硬性阻断,可选择继续或返回整改。',
          ()=>applyComplete(p, n, opt), '仍要继续');
        return;
      }
      UI.toast('前置节点未完成:'+names+',不能完成当前节点','error');
      return;
    }
    /* 关键质量控制节点:完成 = 登记检查结果(是否强制阻断为 WAIT,不在此硬编码) */
    if(n.gate){ checkForm(p, n, opt); return; }
    UI.confirm('完成节点','确认完成「'+n.name+'」?',()=>applyComplete(p, n, opt));
  }

  function skipNode(p, n, opt){
    opt = opt || {};
    if(!n){ UI.toast('节点不存在','error'); return; }
    if(n.status==='done' || n.status==='skipped'){ UI.toast('「'+n.name+'」当前状态不可跳过','warn'); return; }
    const gateTip = n.gate ? '<div class="small mt8" style="background:var(--orange-bg);border-radius:8px;padding:8px 11px;color:#8a5a12">「'+esc(n.name)+'」为关键质量控制节点。是否允许跳过、由谁审批例外待业务确认;当前原型允许登记跳过原因后跳过。</div>' : '';
    UI.modal({
      title:'跳过节点:'+n.name, width:460,
      body:gateTip+'<div class="f-field" style="margin-top:10px"><label><span class="req">*</span> 跳过原因</label><textarea id="skip-reason" placeholder="例如:本项目为成熟标准方案,无需单独进行现场小试"></textarea></div>',
      actions:[{label:'取消'},{label:'确认跳过', primary:true, onClick:()=>{
        const r = document.getElementById('skip-reason').value.trim();
        if(!r){ UI.toast('跳过节点必须填写原因','warn'); return false; }
        n.status='skipped'; n.skipReason=r;
        DB.save();
        UI.toast('节点已跳过','success');
        (opt.after || App.refresh)();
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

  /* ---------- 质量检查登记(关键质量控制节点) ---------- */
  function checkForm(p, gateNode, opt){
    opt = opt || {};
    UI.modal({
      title:'登记质量检查'+(gateNode?' · '+gateNode.name:''), width:560,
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
          UI.toast('检查通过,已登记结果','success');
        }
        (opt.after || App.refresh)();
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
    let h = '<div class="row spread wrap"><div><div class="panel-title">质量检查记录</div><div class="small faint mt8">过程质量 / 出厂质量 / 现场质量;过程检、出厂检为关键质量控制节点'+UI.info('关键质量控制节点的适用项目、是否强制、未通过能否进入发货及例外审批机制待业务确认;质量问题仍按 问题→整改→复检→关闭 闭环管理。')+'</div></div>'+
      '<button class="btn sm primary" id="qc-add">+ 登记检查</button></div>';
    h += '<div class="tbl-wrap mt12 d-only"><table class="tbl"><thead><tr><th>检查节点</th><th>时间</th><th>负责人</th><th>检查项目</th><th>问题数</th><th>结论</th><th>结果</th></tr></thead><tbody>';
    checks.forEach(c=>{
      h += '<tr style="cursor:default"><td><b>'+esc(c.node)+'</b>'+(c.node.indexOf('过程检')>=0||c.node.indexOf('出厂检')>=0?' <span class="tl-gate">关键质量控制节点</span>':'')+'</td><td class="muted">'+(c.time||'待执行')+'</td><td>'+esc(c.owner)+'</td><td class="muted small">'+esc(c.items)+'</td><td>'+(c.issueCount||0)+'</td><td class="muted small">'+esc(c.conclusion||'-')+'</td><td>'+UI.badge(c.result==='pending'?'待检查':c.result==='pass'?'通过':c.result==='fail'?'不通过':'有条件通过')+'</td></tr>';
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

  /* ================= 详细排程:CPM 专业分析(纯函数从现有节点派生,只读,不新增持久化数据结构) ================= */
  /* Baseline = 节点 planStart/planEnd;Forecast = 由实际进度与依赖前推;deps = FS 前置;管理里程碑不参与 CPM */
  function addDays(ds, n){ if(!ds) return ''; const d=new Date(ds+'T00:00:00'); d.setDate(d.getDate()+n); return d.toISOString().slice(0,10); }
  function nodeDur(n){ if(n.planStart&&n.planEnd){ const d=daysBetween(n.planStart,n.planEnd); return d>0?d:1; } return Math.max(1,Math.round((n.w||5)/2)); }

  function computeCPM(p, override){
    override = override || {};
    const nodes = p.nodes.filter(n=>n.status!=='skipped');
    if(!nodes.length) return null;
    const idx={}; nodes.forEach((n,i)=>idx[n.key]=i);
    const N=nodes.length;
    const dur=nodes.map((n,i)=> override[i]!=null ? Math.max(0,override[i]) : nodeDur(n));
    const preds=nodes.map(n=>(n.deps||[]).filter(k=>idx[k]!=null).map(k=>idx[k]));
    const succs=[]; for(let i=0;i<N;i++) succs.push([]);
    preds.forEach((ps,i)=>ps.forEach(j=>succs[j].push(i)));
    /* Baseline 锚点:最早计划开始 */
    let projStart=nodes.map(n=>n.planStart).filter(Boolean).sort()[0] || TODAY();
    /* 前向(Baseline):以偏移天数计算 ES/EF */
    const ES=new Array(N).fill(0), EF=new Array(N).fill(0), done=new Array(N).fill(false);
    function fwd(i){ if(done[i]) return EF[i]; done[i]=true; let es=0; preds[i].forEach(j=>{ es=Math.max(es,fwd(j)); }); ES[i]=es; EF[i]=es+dur[i]; return EF[i]; }
    for(let i=0;i<N;i++) fwd(i);
    let projFinish=0; EF.forEach(x=>projFinish=Math.max(projFinish,x));
    /* 后向:LS/LF/TF */
    const LF=new Array(N).fill(projFinish), LS=new Array(N).fill(projFinish), rdone=new Array(N).fill(false);
    function bwd(i){ if(rdone[i]) return LS[i]; rdone[i]=true; let lf=projFinish; const s=succs[i]; if(s.length){ lf=Math.min.apply(null,s.map(j=>bwd(j))); } LF[i]=lf; LS[i]=lf-dur[i]; return LS[i]; }
    for(let i=0;i<N;i++) bwd(i);
    const TF=ES.map((x,i)=>LS[i]-x);
    const critical=TF.map(t=>t<=0);
    /* Forecast 前向:done 用实际日期,active/pending 按 Baseline 工期从最早可开始日推导 */
    const fES=new Array(N).fill(0), fEF=new Array(N).fill(0), fdone=new Array(N).fill(false);
    function ffwd(i){ if(fdone[i]) return fEF[i]; fdone[i]=true; const n=nodes[i]; let es=0; preds[i].forEach(j=>{ es=Math.max(es,ffwd(j)); });
      if(n.status==='done'&&n.actualStart&&n.actualEnd){ fES[i]=Math.max(es,daysBetween(projStart,n.actualStart)); fEF[i]=Math.max(fES[i],daysBetween(projStart,n.actualEnd)); }
      else { if(n.status==='active'&&n.actualStart) es=Math.max(es,daysBetween(projStart,n.actualStart)); fES[i]=es; fEF[i]=es+dur[i]; }
      return fEF[i]; }
    for(let i=0;i<N;i++) ffwd(i);
    let forecastFinish=0; fEF.forEach(x=>forecastFinish=Math.max(forecastFinish,x));
    const rows=nodes.map((n,i)=>({
      key:n.key, name:n.name, owner:n.owner||'-', status:n.status, gate:!!n.gate, dur:dur[i],
      deps:preds[i].map(j=>nodes[j].name),
      planStart:n.planStart, planEnd:n.planEnd,
      bES:addDays(projStart,ES[i]), bEF:addDays(projStart,EF[i]), bLS:addDays(projStart,LS[i]), bLF:addDays(projStart,LF[i]), TF:TF[i], critical:critical[i],
      fES:addDays(projStart,fES[i]), fEF:addDays(projStart,fEF[i]),
      dev: (n.planEnd? daysBetween(n.planEnd, addDays(projStart,fEF[i])) : fEF[i]-EF[i])
    }));
    /* 根因:关键路径上最早出现预测偏差的任务 */
    let root=null;
    rows.forEach(r=>{ if(r.critical && r.dev>0 && (!root || daysBetween(r.bES,root.bES)>0)) root=r; });
    if(!root){ const slip=rows.filter(r=>r.dev>0).sort((a,b)=>a.dev-b.dev)[0]; root=slip||null; }
    /* 影响链:根因的下游关键任务 */
    let impact=[];
    if(root){ const ri=rows.findIndex(r=>r.key===root.key); const seen={}; const stack=[ri];
      while(stack.length){ const i=stack.pop(); succs[i].forEach(j=>{ if(!seen[j]){ seen[j]=1; if(rows[j].critical) impact.push(rows[j].name); stack.push(j); } }); } }
    return { nodes, rows, projStart, projFinish, forecastFinish, baselineFinishDate:addDays(projStart,projFinish), forecastFinishDate:addDays(projStart,forecastFinish),
      projectDev: forecastFinish-projFinish, criticalCount: critical.filter(Boolean).length, root, impact,
      criticalPath: rows.filter(r=>r.critical).map(r=>r.name) };
  }

  function schedSummary(cpm){
    const dev=cpm.projectDev;
    return '<div class="stat-cards mt8">'+
      '<div class="stat-card"><div class="sl">Baseline 完成</div><div class="sv" style="font-size:15px">'+cpm.baselineFinishDate+'</div><div class="sf muted">计划基线</div></div>'+
      '<div class="stat-card"><div class="sl">Forecast 完成</div><div class="sv" style="font-size:15px;color:'+(dev>0?'var(--red)':'var(--green)')+'">'+cpm.forecastFinishDate+'</div><div class="sf muted">按当前进度推算</div></div>'+
      '<div class="stat-card"><div class="sl">预计偏差</div><div class="sv" style="font-size:15px;color:'+(dev>0?'var(--red)':'var(--green)')+'">'+(dev>0?'+'+dev+'天':dev===0?'0天':dev+'天')+'</div><div class="sf" style="color:'+(dev>0?'var(--red)':'var(--muted)')+'">'+(dev>0?'晚于基线':dev===0?'与基线一致':'早于基线')+'</div></div>'+
      '<div class="stat-card"><div class="sl">关键路径任务</div><div class="sv" style="font-size:15px;color:var(--red)">'+cpm.criticalCount+'</div><div class="sf muted">Total Float ≤ 0</div></div>'+
    '</div>';
  }

  function schedMgrTable(cpm){
    let h='<div class="tbl-wrap mt12"><table class="tbl"><thead><tr><th>任务</th><th>原计划完成</th><th>当前预计完成</th><th>预计偏差</th><th>进度余量</th><th>责任人 / 行动</th></tr></thead><tbody>';
    cpm.rows.forEach(r=>{
      const devTxt=r.dev>0?'<span style="color:var(--red);font-weight:600">+'+r.dev+'天</span>':r.dev<0?'<span style="color:var(--green)">'+r.dev+'天</span>':'<span class="muted">按计划</span>';
      const act=r.critical?(r.dev>0?'关键路径 · 需追回':'关键路径'):'非关键路径';
      h+='<tr style="cursor:default"><td><b>'+esc(r.name)+'</b>'+(r.gate?' <span class="tl-gate">质量控制</span>':'')+'</td>'+
        '<td class="muted">'+(r.planEnd||'-')+'</td><td>'+(r.fEF||'-')+'</td><td>'+devTxt+'</td>'+
        '<td>'+(r.TF<=0?'<span class="badge red">0(关键)</span>':'<span class="badge gray">'+r.TF+'天</span>')+'</td>'+
        '<td class="small">'+esc(r.owner)+' · '+act+'</td></tr>';
    });
    return h+'</tbody></table></div>';
  }

  function schedProTable(cpm){
    let h='<div class="tbl-wrap mt12"><table class="tbl"><thead><tr><th>任务</th><th>工期</th><th>前置(FS)</th><th>ES</th><th>EF</th><th>LS</th><th>LF</th><th>Total Float</th><th>关键路径</th><th>Forecast EF</th></tr></thead><tbody>';
    cpm.rows.forEach(r=>{
      h+='<tr style="cursor:default"'+(r.critical?' class="cpm-crit"':'')+'><td><b>'+esc(r.name)+'</b></td><td>'+r.dur+'天</td>'+
        '<td class="small muted">'+(r.deps.length?esc(r.deps.join(', ')):'-')+'</td>'+
        '<td class="small">'+r.bES+'</td><td class="small">'+r.bEF+'</td><td class="small">'+r.bLS+'</td><td class="small">'+r.bLF+'</td>'+
        '<td>'+(r.TF<=0?'<span class="badge red">0</span>':'<span class="badge gray">'+r.TF+'</span>')+'</td>'+
        '<td>'+(r.critical?'<span class="badge red">是</span>':'<span class="badge gray">否</span>')+'</td>'+
        '<td class="small" style="color:'+(r.dev>0?'var(--red)':'var(--muted)')+'">'+r.fEF+(r.dev>0?' (+'+r.dev+')':'')+'</td></tr>';
    });
    return h+'</tbody></table></div>';
  }

  function schedRootPanel(p, cpm){
    let h='<div class="grid mt16" style="grid-template-columns:1fr 1fr">';
    h+='<div class="panel panel-pad" style="border:1px solid var(--line);box-shadow:none"><div class="panel-title">根因任务</div>';
    if(cpm.root){ const risks=DB.projectRisks(p.id).filter(r=>r.status!=='已关闭');
      h+='<div class="mt8"><b style="color:var(--red)">'+esc(cpm.root.name)+'</b> <span class="small muted">预计偏差 +'+cpm.root.dev+'天 · 责任人 '+esc(cpm.root.owner)+'</span></div>';
      h+='<div class="small faint mt8">位于关键路径且最早出现偏差,是后续任务延期的传导源头。</div>';
      if(risks.length) h+='<div class="mt8 small">关联开放风险:'+risks.slice(0,2).map(r=>esc(r.title)).join(';')+'</div>';
    } else h+='<div class="empty" style="padding:16px">当前无关键路径偏差,进度与基线一致</div>';
    h+='</div>';
    h+='<div class="panel panel-pad" style="border:1px solid var(--line);box-shadow:none"><div class="panel-title">影响链(下游关键任务)</div>';
    if(cpm.impact.length) h+='<div class="mt8 small">'+cpm.impact.map(x=>'<span class="badge red" style="margin:2px">'+esc(x)+'</span>').join('<span class="muted">→</span>')+'</div><div class="small faint mt8">根因任务若继续延误,将沿关键路径传导至以上任务。</div>';
    else h+='<div class="empty" style="padding:16px">暂无下游关键任务受影响</div>';
    h+='</div></div>';
    h+='<div class="small faint mt8">关键路径:'+cpm.criticalPath.map(esc).join(' → ')+'</div>';
    return h;
  }

  function whatIfModal(p, cpm){
    const opts=cpm.rows.map((r,i)=>'<option value="'+i+'">'+esc(r.name)+'(余量 '+r.TF+'天)</option>').join('');
    UI.modal({
      title:'What-if 追回分析(仅内存试算,不修改正式计划)', width:520,
      body:'<div class="small muted" style="margin-bottom:10px">选择一项任务并输入拟压缩的天数,系统按当前依赖网络在内存中重算 Forecast,判断最终交期能否恢复至基线。试算结果不会保存。</div>'+
        '<div class="form-grid"><div class="f-field full"><label>任务</label><select id="wi-task">'+opts+'</select></div>'+
        '<div class="f-field full"><label>拟压缩工期(天)</label><input type="number" id="wi-days" value="2" min="0" max="60"></div></div>'+
        '<div id="wi-out" class="mt12"></div>',
      actions:[{label:'关闭'},{label:'重算', primary:true, onClick:()=>{
        const i=+document.getElementById('wi-task').value;
        const cut=Math.max(0,parseInt(document.getElementById('wi-days').value,10)||0);
        const override={}; cpm.rows.forEach((r,ri)=>{ override[ri]=r.dur; }); override[i]=Math.max(0,cpm.rows[i].dur-cut);
        const sim=computeCPM(p, override);
        const dev=sim.projectDev;
        document.getElementById('wi-out').innerHTML='<div class="panel-pad" style="background:'+(dev>0?'var(--red-bg)':'var(--green-bg)')+';border-radius:8px">'+
          '<div class="small">试算后 Forecast 完成:<b>'+sim.forecastFinishDate+'</b></div>'+
          '<div class="small">相对 Baseline('+sim.baselineFinishDate+'):'+(dev>0?'<b style="color:var(--red)">仍延期 '+dev+'天</b>':'<b style="color:var(--green)">可恢复至基线</b>')+'</div>'+
          '<div class="small faint mt8">仅内存试算,未修改正式计划。</div></div>';
        return false;
      }}]
    });
  }

  function tabSchedule(p){
    const cpm=computeCPM(p);
    if(!cpm) return '<div class="empty"><div class="e-ic">▦</div>暂无可排程的执行任务</div>';
    let h='';
    h+='<div class="row spread wrap"><div><div class="panel-title">详细排程 · CPM 专业分析</div>'+
      '<div class="small faint mt8">面向专业项目经理;由现有节点的计划/实际日期与依赖关系纯派生,只读,不构成第二套计划系统。管理里程碑不参与关键路径计算。'+UI.info('Baseline=节点计划基线;Forecast=按当前实际进度与依赖前推;What-if 仅内存试算不修改正式计划。依赖类型为完成-开始(FS),暂不支持 lag 与多种依赖类型。')+'</div></div></div>';
    h+=schedSummary(cpm);
    h+='<div class="row spread wrap mt16"><div class="row" style="gap:6px">'+
      '<button class="btn sm primary" data-sched-view="mgr">管理视图</button>'+
      '<button class="btn sm" data-sched-view="pro">专业视图(ES/EF/LS/LF)</button></div>'+
      '<button class="btn sm" id="sched-whatif">What-if 追回分析</button></div>';
    h+='<div id="sched-mgr">'+schedMgrTable(cpm)+'</div>';
    h+='<div id="sched-pro" style="display:none">'+schedProTable(cpm)+'</div>';
    h+=schedRootPanel(p, cpm);
    return h;
  }

  function bindSchedule(p){
    const cpm=computeCPM(p);
    document.querySelectorAll('[data-sched-view]').forEach(b=>{
      b.onclick=()=>{
        const v=b.getAttribute('data-sched-view');
        document.getElementById('sched-mgr').style.display = v==='mgr'?'':'none';
        document.getElementById('sched-pro').style.display = v==='pro'?'':'none';
        document.querySelectorAll('[data-sched-view]').forEach(x=>x.classList.toggle('primary', x===b));
      };
    });
    const wi=document.getElementById('sched-whatif');
    if(wi) wi.onclick=()=>whatIfModal(p, cpm);
  }

  Project.taskForm = taskForm;
  Project.feedbackForm = feedbackForm;
  /* 统一完成/跳过节点业务动作:所有入口(执行中心/项目计划/项目详情)调用同一校验 */
  Project.completeNode = completeNode;
  Project.skipNode = skipNode;
  Project.checkForm = checkForm;
  window.Project = Project;
})();
