/* ===== CRM 模块:工作台 / 客户 / 销售(商机·合同·转PCS) / 我的 ===== */
(function(){
  const CRM = {};

  function custName(id){ const c = DB.get('customers', id); return c? c.name : '-'; }

  /* ---------- 工作台 ---------- */
  CRM.dashboard = function(mount){
    const opps = DB.all('opportunities');
    const contracts = DB.all('contracts');
    const projects = DB.all('projects');
    const running = projects.filter(p=>p.status==='executing');
    const monthAmount = contracts.reduce((s,c)=>s+c.amount,0);

    const kpi = [
      {l:'在管客户', v:DB.all('customers').length},
      {l:'跟进中商机', v:opps.length},
      {l:'已签合同', v:contracts.length},
      {l:'在执行项目', v:running.length, cls:'blue'},
      {l:'合同总金额', v:fmtMoney(monthAmount)}
    ];

    const notices = [
      {t:'<b>康源生物</b> 合同已签约,待转入PCS执行', c:'blue', go:'#/contract/ct-03'},
      {t:'<b>2</b> 个商机本周需要跟进', go:'#/sales'},
      {t:'<b>联合制药</b> 项目存在延期风险(已在PCS)', c:'red', go:'#/pcs/project/p-lh'},
      {t:'<b>瑞康药业</b> 项目已完成,建议安排客户回访', go:'#/pcs/reviews'}
    ];

    const todayFocus = [
      {p:'康源生物工程', m:'已签约合同待转入PCS', o:'王芳', d:'8月21日', go:'#/contract/ct-03'},
      {p:'恒新制药股份', m:'商机:浓缩倍数参数待客户书面确认', o:'王芳', d:'8月23日', go:'#/sales'},
      {p:'天启生物科技', m:'二期扩容商机方案报价', o:'王芳', d:'8月25日', go:'#/sales'},
      {p:'瑞康药业', m:'项目复盘后客户回访', o:'陈杰', d:'8月28日', go:'#/pcs/reviews'}
    ];

    let h = '<div class="page-head"><h1>工作台</h1><div class="sub">CRM 客户关系与销售管理 · 演示数据</div></div>';
    h += '<div class="kpi-grid">' + kpi.map(k=>'<div class="kpi '+(k.cls||'')+'"><div class="k-label">'+k.l+'</div><div class="k-val">'+k.v+'</div></div>').join('') + '</div>';

    h += '<div class="mt16"><div class="panel panel-pad"><div class="panel-title">经营提醒</div><div class="notice-bar mt12">'+
      notices.map(n=>'<div class="notice '+(n.c||'')+'" onclick="location.hash=\''+n.go+'\'">'+n.t+'</div>').join('')+
      '</div></div></div>';

    h += '<div class="grid mt16" style="grid-template-columns:1.2fr 1fr">';
    h += '<div class="panel panel-pad"><div class="panel-title">今日重点<span class="more" onclick="location.hash=\'#/sales\'">全部 →</span></div><div class="item-list mt8">'+
      todayFocus.map(t=>'<div class="item" onclick="location.hash=\''+t.go+'\'"><div class="it-main"><div class="it-title">'+esc(t.p)+'</div><div class="it-sub">'+esc(t.m)+'</div></div><div class="it-right">'+esc(t.o)+'<br>'+esc(t.d)+'</div></div>').join('')+
      '</div></div>';
    h += '<div class="panel panel-pad"><div class="panel-title">销售漏斗(简化)</div><div class="mt12">'+
      [['需求确认',1,'#c4cfdf'],['技术方案',1,'#93b4f5'],['招投标',1,'#5b8def'],['中标/签约',4,'#2563eb'],['转入PCS执行',3,'#16a34a']].map(s=>
        '<div style="margin-bottom:10px"><div class="row spread"><span class="small">'+s[0]+'</span><span class="small muted">'+s[1]+' 个</span></div><div class="prog" style="height:8px;margin-top:4px"><i style="width:'+(s[1]*22+6)+'%;background:'+s[2]+'"></i></div></div>').join('')+
      '<div class="small faint mt8">签约项目可一键转入 PCS 项目执行(见 销售 → 合同)</div></div></div>';
    h += '</div>';
    mount(h);
  };

  /* ---------- 客户 ---------- */
  CRM.customers = function(mount){
    const list = DB.all('customers');
    let h = '<div class="page-head"><h1>客户</h1><div class="sub">客户档案由 U8 同步正式数据,CRM 维护跟进过程 · 演示数据</div></div>';
    h += '<div class="panel"><div class="tbl-wrap"><table class="tbl"><thead><tr><th>客户名称</th><th>客户编号</th><th>行业</th><th>等级</th><th>关键联系人</th><th>负责人</th></tr></thead><tbody>';
    list.forEach(c=>{
      h += '<tr onclick="location.hash=\'#/customer/'+c.id+'\'"><td><b>'+esc(c.name)+'</b></td><td class="muted">'+c.code+'</td><td>'+c.industry+'</td><td>'+UI.badge(c.level, c.level==='A'?'blue':'gray')+'</td><td>'+esc(c.contact)+'</td><td class="muted">'+esc(c.owner)+'</td></tr>';
    });
    h += '</tbody></table></div></div>';
    mount(h);
  };

  CRM.customerDetail = function(mount, id){
    const c = DB.get('customers', id);
    if(!c){ mount('<div class="empty">客户不存在</div>'); return; }
    const projects = DB.all('projects').filter(p=>p.customerId===id);
    const contracts = DB.all('contracts').filter(x=>x.customerId===id);
    const opps = DB.all('opportunities').filter(x=>x.customerId===id);

    let h = '<div class="page-head"><a href="#/customers" class="small">← 返回客户列表</a><h1 class="mt8">'+esc(c.name)+'</h1><div class="sub">客户编号 '+c.code+' · '+c.industry+' · '+esc(c.address)+'</div></div>';
    h += '<div class="grid" style="grid-template-columns:1fr 1fr">';
    h += '<div class="panel panel-pad"><div class="panel-title">基本信息</div><div class="desc mt12">'+
      '<div class="d"><div class="dl">关键联系人</div><div class="dv">'+esc(c.contact)+'</div></div>'+
      '<div class="d"><div class="dl">联系电话</div><div class="dv">'+esc(c.phone)+'</div></div>'+
      '<div class="d"><div class="dl">客户等级</div><div class="dv">'+c.level+' 级</div></div>'+
      '<div class="d"><div class="dl">销售负责人</div><div class="dv">'+esc(c.owner)+'</div></div></div></div>';
    h += '<div class="panel panel-pad"><div class="panel-title">业务概览</div><div class="desc cols3 mt12">'+
      '<div class="d"><div class="dl">商机</div><div class="dv"><b>'+opps.length+'</b> 个</div></div>'+
      '<div class="d"><div class="dl">合同</div><div class="dv"><b>'+contracts.length+'</b> 份</div></div>'+
      '<div class="d"><div class="dl">PCS项目</div><div class="dv"><b>'+projects.length+'</b> 个</div></div></div></div>';
    h += '</div>';

    if(contracts.length){
      h += '<div class="panel panel-pad mt16"><div class="panel-title">合同</div><div class="item-list">';
      contracts.forEach(ct=>{
        h += '<div class="item" onclick="location.hash=\'#/contract/'+ct.id+'\'"><div class="it-main"><div class="it-title">'+esc(ct.name)+'</div><div class="it-sub">'+ct.no+' · '+fmtMoney(ct.amount)+'</div></div><div class="it-right">'+UI.badge(ct.status)+'</div></div>';
      });
      h += '</div></div>';
    }
    if(projects.length){
      h += '<div class="panel panel-pad mt16"><div class="panel-title">PCS 执行项目</div><div class="item-list">';
      projects.forEach(p=>{
        h += '<div class="item" onclick="location.hash=\'#/pcs/project/'+p.id+'\'"><div class="it-main"><div class="it-title">'+esc(p.name)+'</div><div class="it-sub">'+esc(p.typeName)+' · '+esc(DB.stageName(p))+'</div></div><div class="it-right">'+DB.progress(p)+'%</div></div>';
      });
      h += '</div></div>';
    }
    mount(h);
  };

  /* ---------- 销售:商机 + 合同 ---------- */
  CRM.sales = function(mount, q){
    const tab = (q && q.tab) || 'opp';
    let h = '<div class="page-head"><h1>销售</h1><div class="sub">需求 → 方案 → 商机 → 招投标 → 中标 → 合同 → 转入PCS · 演示数据</div></div>';
    h += '<div class="tabs mb16" style="margin-bottom:14px"><button class="'+(tab==='opp'?'active':'')+'" onclick="location.hash=\'#/sales?tab=opp\'">商机</button><button class="'+(tab==='contract'?'active':'')+'" onclick="location.hash=\'#/sales?tab=contract\'">合同(可转PCS)</button></div>';

    if(tab==='opp'){
      const list = DB.all('opportunities');
      h += '<div class="panel"><div class="tbl-wrap"><table class="tbl"><thead><tr><th>商机编号</th><th>商机名称</th><th>客户</th><th>预计金额</th><th>阶段</th><th>负责人</th><th>预计成交</th></tr></thead><tbody>';
      list.forEach(o=>{
        h += '<tr onclick="UI.toast(\'原型:商机详情演示\')"><td class="muted">'+o.no+'</td><td><b>'+esc(o.name)+'</b></td><td>'+esc(custName(o.customerId))+'</td><td>'+fmtMoney(o.amount)+'</td><td>'+UI.badge(o.stage, o.stage==='招投标'?'orange':'blue')+'</td><td class="muted">'+o.owner+'</td><td class="muted">'+o.expectDate+'</td></tr>';
      });
      h += '</tbody></table></div></div>';
    }else{
      const list = DB.all('contracts');
      h += '<div class="panel"><div class="tbl-wrap"><table class="tbl"><thead><tr><th>合同编号</th><th>合同名称</th><th>客户</th><th>金额</th><th>签约日期</th><th>交期</th><th>状态</th><th>PCS</th></tr></thead><tbody>';
      list.forEach(c=>{
        const pcs = c.projectId ? '<span class="badge green">已转入</span>' : (c.status==='已签约' ? '<span class="badge orange">待转入</span>' : '<span class="badge gray">—</span>');
        h += '<tr onclick="location.hash=\'#/contract/'+c.id+'\'"><td class="muted">'+c.no+'</td><td><b>'+esc(c.name)+'</b></td><td>'+esc(custName(c.customerId))+'</td><td>'+fmtMoney(c.amount)+'</td><td class="muted">'+c.signDate+'</td><td class="muted">'+c.delivery+'</td><td>'+UI.badge(c.status)+'</td><td>'+pcs+'</td></tr>';
      });
      h += '</tbody></table></div></div><div class="small faint mt8">正式合同、订单、发票以 U8 为准,CRM 仅维护签约过程。</div>';
    }
    mount(h);
  };

  /* ---------- 合同详情 + 转入PCS ---------- */
  CRM.contractDetail = function(mount, id){
    const c = DB.get('contracts', id);
    if(!c){ mount('<div class="empty">合同不存在</div>'); return; }
    const cust = DB.get('customers', c.customerId);

    let h = '<div class="page-head"><a href="#/sales?tab=contract" class="small">← 返回合同列表</a><div class="row spread wrap mt8"><h1>'+esc(c.name)+'</h1><div class="row">';
    if(c.projectId){
      h += '<button class="btn primary" onclick="location.hash=\'#/pcs/project/'+c.projectId+'\'">查看 PCS 项目 →</button>';
    }else if(c.status==='已签约'){
      h += '<button class="btn primary" id="btnToPCS">转入 PCS 项目执行</button>';
    }else{
      h += UI.badge('待正式签约后方可转入PCS','gray');
    }
    h += '</div></div><div class="sub">'+c.no+' · '+esc(cust?cust.name:'')+' · 签约 '+c.signDate+'</div></div>';

    h += '<div class="grid" style="grid-template-columns:1fr 1fr">';
    h += '<div class="panel panel-pad"><div class="panel-title">合同信息</div><div class="desc mt12">'+
      '<div class="d"><div class="dl">合同金额</div><div class="dv"><b>'+fmtMoney(c.amount)+'</b></div></div>'+
      '<div class="d"><div class="dl">合同交期</div><div class="dv">'+c.delivery+'</div></div>'+
      '<div class="d"><div class="dl">销售负责人</div><div class="dv">'+esc(c.salesOwner)+'</div></div>'+
      '<div class="d"><div class="dl">状态</div><div class="dv">'+UI.badge(c.status)+'</div></div>'+
      '<div class="d"><div class="dl">项目地址</div><div class="dv">'+esc(c.address)+'</div></div>'+
      '<div class="d"><div class="dl">关键联系人</div><div class="dv">'+esc(c.contact)+'</div></div></div></div>';
    h += '<div class="panel panel-pad"><div class="panel-title">需求与方案(CRM 沉淀)</div><div class="desc cols1 mt12">'+
      '<div class="d"><div class="dl">最终客户需求</div><div class="dv">'+esc(c.req)+'</div></div>'+
      '<div class="d"><div class="dl">最终技术方案</div><div class="dv">'+esc(c.tech)+'</div></div>'+
      '<div class="d"><div class="dl">主要技术参数</div><div class="dv">'+esc(c.params)+'</div></div>'+
      '<div class="d"><div class="dl">CRM 关联</div><div class="dv">商机 '+(c.oppId||'-')+' · 招投标 '+(c.bidId||'-')+'</div></div></div></div>';
    h += '</div>';
    mount(h);

    const btn = document.getElementById('btnToPCS');
    if(btn) btn.onclick = ()=>transferToPCS(c);
  };

  /* CRM → PCS 转换(选择项目模板,数据自动带入) */
  function transferToPCS(c){
    const cust = DB.get('customers', c.customerId);
    const tpls = DB.all('templates');
    let sel = 'tpl-equip';
    const m = UI.modal({
      title:'转入 PCS 项目执行', width:620,
      body:
        '<div class="small muted" style="margin-bottom:10px">以下信息将自动从 CRM 带入,项目人员无需重复录入:</div>'+
        '<div class="desc" style="margin-bottom:14px">'+
          '<div class="d"><div class="dl">客户名称</div><div class="dv">'+esc(cust?cust.name:'')+'('+esc(cust?cust.code:'')+')</div></div>'+
          '<div class="d"><div class="dl">合同</div><div class="dv">'+c.no+' · '+fmtMoney(c.amount)+'</div></div>'+
          '<div class="d"><div class="dl">合同交期</div><div class="dv">'+c.delivery+'</div></div>'+
          '<div class="d"><div class="dl">销售负责人</div><div class="dv">'+esc(c.salesOwner)+'</div></div>'+
          '<div class="d"><div class="dl">最终客户需求</div><div class="dv">'+esc(c.req)+'</div></div>'+
          '<div class="d"><div class="dl">最终技术方案</div><div class="dv">'+esc(c.tech)+'</div></div>'+
          '<div class="d"><div class="dl">CRM 商机 / 招投标</div><div class="dv">'+(c.oppId||'-')+' / '+(c.bidId||'-')+'</div></div>'+
          '<div class="d"><div class="dl">项目地址 / 联系人</div><div class="dv">'+esc(c.address)+' · '+esc(c.contact)+'</div></div>'+
        '</div>'+
        '<div class="f-field"><label>项目负责人</label><input id="tp-owner" value="'+esc(DB.data.me.name)+'"></div>'+
        '<div class="f-field" style="margin-top:10px"><label><span class="req">*</span> 选择项目模板(决定执行节点)</label><div class="radio-cards" id="tp-tpls" style="margin-top:6px">'+
          tpls.map((t,i)=>'<div class="radio-card'+(i===0?' sel':'')+'" data-t="'+t.id+'"><div class="rc-t">'+t.name+'</div><div class="rc-d">'+t.desc+'</div></div>').join('')+
        '</div></div>',
      actions:[
        {label:'取消'},
        {label:'确认转入 PCS', primary:true, onClick:()=>{
          const owner = document.getElementById('tp-owner').value.trim() || DB.data.me.name;
          const tpl = DB.get('templates', sel);
          const pid = 'p_'+Math.random().toString(36).slice(2,8);
          const nodes = tpl.nodes.map((n,i)=>({
            key:n.key, name:n.name, w:n.w, bucket:n.bucket, gate:!!n.gate, deps:n.deps||[],
            status: i===0?'active':'pending',
            planStart:'', planEnd:'', actualStart: i===0? DB.data.today : '', actualEnd:'',
            owner: i===0? owner : '', note:'', skipReason:''
          }));
          DB.insert('projects', {
            id:pid, name:c.name.replace('销售合同','')+'项目', customerId:c.customerId, customerName:cust?cust.name:'', customerCode:cust?cust.code:'',
            contractNo:c.no, contractAmount:c.amount, type:tpl.type, typeName:tpl.name, templateId:tpl.id,
            salesOwner:c.salesOwner, projectOwner:owner, techOwner:'待指派', address:c.address,
            req:c.req, tech:c.tech, params:c.params, contact:c.contact,
            crmOppId:c.oppId, crmBidId:c.bidId, fromCRM:true, demo:true,
            status:'executing', planDelivery:c.delivery, estDelivery:c.delivery,
            riskLevel:'none', health:'normal', healthReason:'', costStatus:'normal', qualityStatus:'未开始',
            createdAt:DB.data.today, nodes:nodes
          });
          DB.update('contracts', c.id, {status:'执行中', projectId:pid});
          UI.toast('已转入 PCS,项目已创建','success');
          location.hash = '#/pcs/project/'+pid;
        }}
      ],
      onOpen:(body)=>{
        body.querySelectorAll('#tp-tpls .radio-card').forEach(el=>{
          el.onclick = ()=>{
            body.querySelectorAll('#tp-tpls .radio-card').forEach(x=>x.classList.remove('sel'));
            el.classList.add('sel');
            sel = el.getAttribute('data-t');
          };
        });
      }
    });
    return m;
  }
  CRM.transferToPCS = transferToPCS;

  /* ---------- 我的(含一线反馈) ---------- */
  CRM.mine = function(mount){
    const me = DB.data.me;
    const fbs = DB.all('feedbacks');
    let h = '<div class="page-head"><h1>我的</h1><div class="sub">'+esc(me.name)+' · '+esc(me.role)+' · 演示数据</div></div>';
    h += '<div class="grid" style="grid-template-columns:1fr 1.4fr">';
    h += '<div class="panel panel-pad"><div class="panel-title">快捷入口</div><div class="item-list mt8">'+
      '<div class="item" onclick="location.hash=\'#/pcs/my\'"><div class="it-main"><div class="it-title">我的项目</div><div class="it-sub">我负责的 PCS 项目</div></div></div>'+
      '<div class="item" onclick="location.hash=\'#/pcs/risks\'"><div class="it-main"><div class="it-title">我的风险与问题</div><div class="it-sub">待我处理的风险事项</div></div></div>'+
      '<div class="item" onclick="location.hash=\'#/pcs/reviews\'"><div class="it-main"><div class="it-title">项目复盘与经验</div><div class="it-sub">复盘记录与经验库</div></div></div>'+
      '<div class="item" onclick="DB.reset();UI.toast(\'已恢复演示初始数据\',\'success\');setTimeout(()=>location.reload(),400)"><div class="it-main"><div class="it-title" style="color:var(--orange)">↺ 重置演示数据</div><div class="it-sub">恢复全部模拟初始数据</div></div></div>'+
      '</div></div>';
    h += '<div class="panel panel-pad"><div class="panel-title">一线反馈 <button class="btn sm primary" id="fbAdd">提交反馈</button></div>'+
      '<div class="small faint mt8">流程不合理、节点冗余、现场特殊情况、系统建议都可以反馈。</div><div class="item-list mt8">';
    fbs.forEach(f=>{
      const p = DB.get('projects', f.projectId);
      h += '<div class="item" style="cursor:default"><div class="it-main"><div class="it-title">'+esc(f.content)+'</div><div class="it-sub">'+esc(p?p.name:'')+' · '+esc(f.user)+' · '+f.time+'</div></div><div class="it-right">'+UI.badge(f.status)+'</div></div>';
    });
    h += '</div></div></div>';
    mount(h);
    document.getElementById('fbAdd').onclick = ()=>{
      const projects = DB.all('projects');
      UI.modal({
        title:'提交一线反馈', width:520,
        body:'<div class="form-grid"><div class="f-field full"><label>关联项目</label><select id="fb-p">'+projects.map(p=>'<option value="'+p.id+'">'+esc(p.customerName)+' · '+esc(p.name)+'</option>').join('')+'</select></div>'+
          '<div class="f-field full"><label><span class="req">*</span> 反馈内容</label><textarea id="fb-c" placeholder="例如:换膜项目不需要设备设计节点"></textarea></div></div>',
        actions:[{label:'取消'},{label:'提交', primary:true, onClick:()=>{
          const c = document.getElementById('fb-c').value.trim();
          if(!c){ UI.toast('请填写反馈内容','warn'); return false; }
          DB.insert('feedbacks', {id:uid('fb'), projectId:document.getElementById('fb-p').value, user:me.name, time:DB.data.today, content:c, status:'待评估'});
          UI.toast('反馈已提交','success');
        }}]
      });
    };
  };

  window.CRM = CRM;
})();
