/* ===== 应用框架:导航 + 路由注册 + 启动 ===== */
(function(){
  const NAV = [
    { path:'/dashboard', label:'工作台', icon:'⌂' },
    { path:'/customers', label:'客户',   icon:'☏' },
    { path:'/sales',     label:'销售',   icon:'◈' },
    { path:'/pcs',       label:'项目',   icon:'▣' },
    { path:'/mine',      label:'我的',   icon:'☺' }
  ];
  const PCS_SUB = [
    { path:'/pcs',          label:'执行中心' },
    { path:'/pcs/overview', label:'项目总览' },
    { path:'/pcs/my',       label:'我的项目' },
    { path:'/pcs/exec',     label:'项目执行' },
    { path:'/pcs/risks',    label:'风险问题' },
    { path:'/pcs/quality',  label:'质量管理' },
    { path:'/pcs/reviews',  label:'项目复盘' },
    { path:'/pcs/grades',   label:'分级规则' }
  ];

  function sectionOf(path){
    if(path.indexOf('/pcs')===0) return '/pcs';
    if(path.indexOf('/customer')===0) return '/customers';
    if(path.indexOf('/sales')===0 || path.indexOf('/contract')===0 || path.indexOf('/opp')===0) return '/sales';
    if(path.indexOf('/mine')===0) return '/mine';
    return '/dashboard';
  }

  function renderSide(){
    const cur = sectionOf(location.hash.slice(1).split('?')[0]);
    let h = '<div class="side-logo"><div class="t1">PCS</div><div class="t2">高保真交互原型 · 演示数据</div></div><div class="side-menu">';
    NAV.forEach(n=>{
      h += '<a class="side-item'+(cur===n.path?' active':'')+'" href="#'+n.path+'"><span class="ic">'+n.icon+'</span>'+n.label+'</a>';
      if(n.path==='/pcs' && cur==='/pcs'){
        h += '<div class="side-sub">';
        PCS_SUB.forEach(s=>{
          const p = location.hash.slice(1).split('?')[0];
          const act = (p===s.path) || (s.path==='/pcs/overview' && p==='/pcs/projects');
          h += '<a class="'+(act?'active':'')+'" href="#'+s.path+'">'+s.label+'</a>';
        });
        h += '</div>';
      }
    });
    h += '</div><div class="side-foot">技术架构:HTML+CSS+原生JS<br>Hash路由 · window.DB · UI组件<br><a href="javascript:DB.reset();UI.toast(\'已恢复演示初始数据\',\'success\');setTimeout(()=>location.reload(),400)" style="color:#8fa0b8">↺ 重置演示数据</a></div>';
    document.getElementById('sidenav').innerHTML = h;
  }

  function renderBottom(){
    const cur = sectionOf(location.hash.slice(1).split('?')[0]);
    let h = '';
    NAV.forEach(n=>{
      h += '<div class="bn-item'+(cur===n.path?' active':'')+'" onclick="location.hash=\'#'+n.path+'\'"><span class="ic">'+n.icon+'</span>'+n.label+'</div>';
    });
    document.getElementById('bottomnav').innerHTML = h;
  }

  function mount(html){ document.getElementById('main').innerHTML = html; }

  /* ---- 路由注册 ---- */
  Router.on('/dashboard', ()=>{ renderSide(); renderBottom(); CRM.dashboard(mount); });
  Router.on('/customers', ()=>{ renderSide(); renderBottom(); CRM.customers(mount); });
  Router.on('/customer/:id', (p)=>{ renderSide(); renderBottom(); CRM.customerDetail(mount, p.id); });
  Router.on('/sales', (p,q)=>{ renderSide(); renderBottom(); CRM.sales(mount, q); });
  Router.on('/contract/:id', (p)=>{ renderSide(); renderBottom(); CRM.contractDetail(mount, p.id); });
  Router.on('/pcs', (p,q)=>{ renderSide(); renderBottom(); Center.render(mount, q); });
  Router.on('/pcs/overview', ()=>{ renderSide(); renderBottom(); PCS.overview(mount); });
  Router.on('/pcs/projects', (p,q)=>{ renderSide(); renderBottom(); PCS.projects(mount, q); });
  Router.on('/pcs/my', ()=>{ renderSide(); renderBottom(); PCS.myProjects(mount); });
  Router.on('/pcs/exec', ()=>{ renderSide(); renderBottom(); PCS.execution(mount); });
  Router.on('/pcs/risks', (p,q)=>{ renderSide(); renderBottom(); PCS.risks(mount, q); });
  Router.on('/pcs/quality', (p,q)=>{ renderSide(); renderBottom(); PCS.quality(mount, q); });
  Router.on('/pcs/reviews', ()=>{ renderSide(); renderBottom(); PCS.reviews(mount); });
  Router.on('/pcs/grades', ()=>{ renderSide(); renderBottom(); PCS.grades(mount); });
  Router.on('/pcs/project/:id', (p,q)=>{ renderSide(); renderBottom(); Project.detail(mount, p.id, q); });
  Router.on('/mine', ()=>{ renderSide(); renderBottom(); CRM.mine(mount); });

  let lastMobile = window.innerWidth < 960;
  window.addEventListener('resize', ()=>{
    const m = window.innerWidth < 960;
    if(m !== lastMobile){ lastMobile = m; Router.dispatch(); }
  });
  window.addEventListener('hashchange', Router.dispatch);

  window.App = { mount, refresh: Router.dispatch, isMobile: ()=>window.innerWidth < 960 };
  if(!location.hash) location.hash = '#/dashboard';
  Router.dispatch();
})();
