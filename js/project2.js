/* ===== 项目详情扩展:ERP执行(U8模拟) / 项目文件 / 项目复盘 ===== */
(function(){
  const Project2 = {};

  function u8tag(){ return '<span class="u8-tag">来自 U8 · 模拟数据</span>'; }

  /* ---------- ERP 执行 Tab ---------- */
  Project2.tabErp = function(p){
    const e = DB.projectErp(p.id);
    let h = '<div class="row spread wrap"><div class="panel-title">ERP 执行信息</div><div class="row">'+u8tag()+'</div></div>'+
      '<div class="small faint mt8">本区域仅聚合展示 U8 中与本项目有关的信息(读取),采购订单/出库/开票等正式单据均在 U8 操作,不在 PCS 生成。</div>';

    if(!e){
      h += '<div class="empty"><div class="e-ic">⇄</div>尚未从 U8 同步到本项目数据<div class="small faint mt8">CRM 转入后,U8 销售订单审核通过即可同步</div></div>';
      return h;
    }

    h += '<div class="grid mt16" style="grid-template-columns:1fr 1fr">';
    /* 销售订单 */
    h += '<div class="panel panel-pad" style="border:1px solid var(--line);box-shadow:none"><div class="panel-title">销售订单 '+u8tag()+'</div><div class="desc mt12">'+
      '<div class="d"><div class="dl">U8 销售订单号</div><div class="dv"><b>'+e.salesOrder.no+'</b></div></div>'+
      '<div class="d"><div class="dl">订单状态</div><div class="dv">'+UI.badge(e.salesOrder.status)+'</div></div>'+
      '<div class="d"><div class="dl">订单金额</div><div class="dv">'+fmtMoney(e.salesOrder.amount)+'</div></div>'+
      '<div class="d"><div class="dl">审批状态</div><div class="dv">'+e.salesOrder.approveStatus+'</div></div>'+
      '<div class="d"><div class="dl">创建时间</div><div class="dv">'+e.salesOrder.createdAt+'</div></div>'+
      '<div class="d"><div class="dl">最后同步</div><div class="dv">'+e.salesOrder.syncedAt+' '+UI.badge('已同步','green')+'</div></div></div></div>';

    /* 采购与物料 */
    const pr = e.procurement;
    h += '<div class="panel panel-pad" style="border:1px solid var(--line);box-shadow:none"><div class="panel-title">采购与物料(汇总) '+u8tag()+'</div>'+
      '<div class="desc cols4 mt12">'+
      '<div class="d"><div class="dl">采购完成率</div><div class="dv"><b style="color:var(--blue)">'+pr.rate+'%</b></div></div>'+
      '<div class="d"><div class="dl">关键物料</div><div class="dv">'+pr.total+' 项</div></div>'+
      '<div class="d"><div class="dl">已到货</div><div class="dv" style="color:var(--green)">'+pr.arrived+' 项</div></div>'+
      '<div class="d"><div class="dl">延期</div><div class="dv" style="color:'+(pr.delayed?'var(--red)':'inherit')+'">'+pr.delayed+' 项</div></div></div>';
    if(pr.items && pr.items.length){
      h += '<div class="tbl-wrap mt12"><table class="tbl"><thead><tr><th>物料</th><th>供应商</th><th>计划到货</th><th>实际/预计</th><th>状态</th></tr></thead><tbody>';
      pr.items.forEach(it=>{
        h += '<tr data-po="'+it.po+'" title="点击查看U8采购订单"><td><b>'+esc(it.name)+'</b></td><td class="muted">'+esc(it.supplier)+'</td><td class="muted">'+it.plan+'</td><td style="'+(it.status==='延期'?'color:var(--red)':'')+'">'+it.eta+'</td><td>'+UI.badge(it.status)+'</td></tr>';
      });
      h += '</tbody></table></div><div class="small faint mt8">点击行可查看对应 U8 采购订单(原型演示)。</div>';
    }else{
      h += '<div class="small faint mt12">关键物料已全部到货。</div>';
    }
    h += '</div>';

    /* 发货出库 */
    const d = e.delivery;
    h += '<div class="panel panel-pad" style="border:1px solid var(--line);box-shadow:none"><div class="panel-title">发货与出库 '+u8tag()+'</div><div class="desc mt12">'+
      '<div class="d"><div class="dl">出厂检(质量门禁)</div><div class="dv">'+esc(d.qc)+'</div></div>'+
      '<div class="d"><div class="dl">U8 发货单</div><div class="dv">'+UI.badge(d.u8Delivery, d.u8Delivery==='已生成'?'blue':'gray')+'</div></div>'+
      '<div class="d"><div class="dl">销售出库</div><div class="dv">'+UI.badge(d.stockOut, d.stockOut==='已完成'?'green':'gray')+'</div></div>'+
      '<div class="d"><div class="dl">预计发货</div><div class="dv">'+d.planShip+'</div></div>'+
      '<div class="d"><div class="dl">物流信息</div><div class="dv">'+esc(d.logistics)+'</div></div>'+
      '<div class="d"><div class="dl">客户收货</div><div class="dv">'+esc(d.received)+'</div></div></div>'+
      '<div class="small faint mt8">出库单在 U8 中开具,PCS 只读取状态。</div></div>';

    /* 开票回款 */
    const inv = e.invoice;
    const recvPct = Math.round(inv.received/inv.contract*100);
    h += '<div class="panel panel-pad" style="border:1px solid var(--line);box-shadow:none"><div class="panel-title">开票与回款 '+u8tag()+'</div><div class="desc mt12">'+
      '<div class="d"><div class="dl">合同金额</div><div class="dv">'+fmtMoney(inv.contract)+'</div></div>'+
      '<div class="d"><div class="dl">已开票</div><div class="dv">'+fmtMoney(inv.invoiced)+'</div></div>'+
      '<div class="d"><div class="dl">已回款</div><div class="dv" style="color:var(--green)">'+fmtMoney(inv.received)+'</div></div>'+
      '<div class="d"><div class="dl">待回款</div><div class="dv" style="color:var(--orange)">'+fmtMoney(inv.contract-inv.received)+'</div></div></div>'+
      '<div class="mt12">'+UI.progressBar(recvPct,'green')+'<div class="small faint mt8">回款进度 '+recvPct+'% · 正式数据以后从 U8 应收模块读取</div></div></div>';
    h += '</div>';
    return h;
  };

  /* ---------- 项目文件 Tab ---------- */
  const FILE_CATS = ['合同','客户需求','技术方案','设计文件','采购文件','生产文件','质检报告','发货文件','现场文件','验收文件'];
  Project2.tabFiles = function(p){
    const files = DB.projectFiles(p.id);
    let h = '<div class="row spread wrap"><div><div class="panel-title">项目文件</div><div class="small faint mt8">按业务阶段分类,轻量管理,不替代 DMS。</div></div><button class="btn sm primary" id="file-add">+ 上传文件</button></div>';
    FILE_CATS.forEach(cat=>{
      const list = files.filter(f=>f.category===cat);
      if(!list.length) return;
      h += '<div class="mt16"><div class="small" style="font-weight:600;color:var(--muted);margin-bottom:8px">'+cat+'('+list.length+')</div><div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(230px,1fr))">';
      list.forEach(f=>{
        h += '<div class="m-card" style="cursor:default"><div class="row"><span style="font-size:20px">📄</span><div class="grow ellip"><b class="small">'+esc(f.name)+'</b></div></div>'+
          '<div class="mc-foot"><span>'+esc(f.uploader)+' · '+esc(f.version)+'</span><span>'+f.time+'</span></div></div>';
      });
      h += '</div></div>';
    });
    if(!files.length) h += '<div class="empty"><div class="e-ic">📁</div>暂无文件</div>';
    return h;
  };

  /* ---------- 项目复盘 Tab ---------- */
  Project2.tabReview = function(p){
    const rv = DB.projectReview(p.id);
    if(p.status!=='completed' && !rv){
      return '<div class="empty"><div class="e-ic">✎</div>项目执行完成后进入复盘<div class="small faint mt8">当前项目仍在执行中;「验收合格」(执行完成)后可发起复盘。注意:验收合格 ≠ 最终结项,售后期满后才最终结项</div></div>';
    }
    if(!rv){
      return '<div class="empty"><div class="e-ic">✎</div>项目已完成,待复盘<div class="mt12"><button class="btn primary" id="rv-add">发起复盘</button></div></div>';
    }
    let h = '<div class="panel-title">项目复盘 <span class="small faint" style="font-weight:400">'+rv.reviewedBy+' · '+rv.reviewedAt+'</span></div>';
    h += '<div class="desc mt12">'+
      '<div class="d"><div class="dl">项目结果</div><div class="dv">'+esc(rv.result)+'</div></div>'+
      '<div class="d"><div class="dl">计划交付 vs 实际交付</div><div class="dv">'+esc(rv.planVsActual)+'</div></div>'+
      '<div class="d"><div class="dl">目标成本 vs 实际成本</div><div class="dv">'+esc(rv.costVs)+'</div></div>'+
      '<div class="d"><div class="dl">主要质量问题</div><div class="dv">'+esc(rv.quality)+'</div></div>'+
      '<div class="d"><div class="dl">主要风险</div><div class="dv">'+esc(rv.risks)+'</div></div>'+
      '<div class="d"><div class="dl">客户反馈</div><div class="dv">'+esc(rv.customer)+'</div></div>'+
      '<div class="d"><div class="dl">做得好的地方</div><div class="dv">'+esc(rv.good)+'</div></div>'+
      '<div class="d"><div class="dl">需要改进的问题</div><div class="dv">'+esc(rv.improve)+'</div></div>'+
      '<div class="d full"><div class="dl">可复用经验</div><div class="dv" style="background:var(--green-bg);border-radius:8px;padding:10px 12px;color:var(--green)">'+esc(rv.lesson)+'</div></div></div>';
    return h;
  };

  function reviewForm(p){
    UI.modal({
      title:'项目复盘:'+esc(p.name), width:640,
      body:'<div class="form-grid">'+
        '<div class="f-field full"><label>项目结果</label><input id="rv-result" value="按期交付并通过验收" placeholder=""></div>'+
        '<div class="f-field"><label>计划交付 vs 实际交付</label><input id="rv-pa" value="计划 '+p.planDelivery+',实际 '+p.estDelivery+'"></div>'+
        '<div class="f-field"><label>目标成本 vs 实际成本</label><input id="rv-cost" placeholder="如:目标 ¥172万,实际 ¥169.8万"></div>'+
        '<div class="f-field full"><label>主要质量问题</label><input id="rv-q" placeholder=""></div>'+
        '<div class="f-field full"><label>主要风险</label><input id="rv-r" placeholder=""></div>'+
        '<div class="f-field full"><label>客户反馈</label><input id="rv-c" placeholder=""></div>'+
        '<div class="f-field full"><label>做得好的地方</label><textarea id="rv-good"></textarea></div>'+
        '<div class="f-field full"><label>需要改进的问题</label><textarea id="rv-bad"></textarea></div>'+
        '<div class="f-field full"><label>可复用经验(将沉淀到经验库)</label><textarea id="rv-lesson" placeholder="如:以后类似项目发货前必须确认蒸汽、电力、空间、吊装条件"></textarea></div></div>',
      actions:[{label:'取消'},{label:'提交复盘', primary:true, onClick:()=>{
        const v = id=>document.getElementById(id).value.trim();
        DB.insert('reviews', {projectId:p.id, result:v('rv-result'), planVsActual:v('rv-pa'), costVs:v('rv-cost'),
          quality:v('rv-q'), risks:v('rv-r'), customer:v('rv-c'), good:v('rv-good'), improve:v('rv-bad'), lesson:v('rv-lesson'),
          reviewedBy:DB.data.me.name, reviewedAt:DB.data.today});
        if(v('rv-lesson')){
          DB.insert('lessons', {id:uid('ls'), projectId:p.id, problem:'复盘沉淀', impact:'-', solution:'-', lesson:v('rv-lesson')});
        }
        UI.toast('复盘已提交','success');
        App.refresh();
      }}]
    });
  }

  /* ---------- 文件上传(模拟) ---------- */
  function fileForm(p){
    UI.modal({
      title:'上传文件', width:480,
      body:'<div class="form-grid">'+
        '<div class="f-field full"><label><span class="req">*</span> 文件名称</label><input id="ff-name" placeholder="如:出厂检验报告.pdf"></div>'+
        '<div class="f-field"><label>分类</label><select id="ff-cat">'+FILE_CATS.map(c=>'<option>'+c+'</option>').join('')+'</select></div>'+
        '<div class="f-field"><label>版本</label><input id="ff-ver" value="V1.0"></div></div>'+
        '<div class="small faint mt8">原型仅模拟上传动作,不实际上传文件。</div>',
      actions:[{label:'取消'},{label:'上传', primary:true, onClick:()=>{
        const n = document.getElementById('ff-name').value.trim();
        if(!n){ UI.toast('请填写文件名称','warn'); return false; }
        DB.insert('files', {id:uid('f'), projectId:p.id, name:n, category:document.getElementById('ff-cat').value, uploader:DB.data.me.name, version:document.getElementById('ff-ver').value.trim()||'V1.0', time:DB.data.today});
        UI.toast('文件已上传(模拟)','success');
        App.refresh();
      }}]
    });
  }

  /* ---------- Tab 内事件绑定 ---------- */
  Project2.bind = function(p, tab){
    if(tab==='erp'){
      document.querySelectorAll('[data-po]').forEach(tr=>{
        tr.onclick = e=>{
          e.stopPropagation();
          const row = Array.from(tr.children).map(td=>td.textContent.trim());
          UI.drawer({title:'U8 采购订单(模拟读取)', width:460, body:
            '<div class="row" style="margin-bottom:12px">'+u8tag()+'</div>'+
            '<div class="desc cols1">'+
            '<div class="d"><div class="dl">U8 采购订单号</div><div class="dv"><b>'+tr.getAttribute('data-po')+'</b></div></div>'+
            '<div class="d"><div class="dl">物料</div><div class="dv">'+esc(row[0])+'</div></div>'+
            '<div class="d"><div class="dl">供应商</div><div class="dv">'+esc(row[1])+'</div></div>'+
            '<div class="d"><div class="dl">计划到货 / 实际预计</div><div class="dv">'+esc(row[2])+' / '+esc(row[3])+'</div></div>'+
            '<div class="d"><div class="dl">状态</div><div class="dv">'+esc(row[4])+'</div></div></div>'+
            '<div class="small faint mt12">采购订单在 U8 中维护,此处仅读取展示。</div>'});
        };
      });
    }
    if(tab==='files'){
      const b = document.getElementById('file-add');
      if(b) b.onclick = ()=>fileForm(p);
    }
    if(tab==='review'){
      const b = document.getElementById('rv-add');
      if(b) b.onclick = ()=>reviewForm(p);
    }
  };

  window.Project2 = Project2;
})();
