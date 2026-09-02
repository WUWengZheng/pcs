/* ===== window.DB:本地数据层(localStorage 持久化,可一键重置为演示数据) ===== */
(function(){
  const DB_KEY = 'crm_pcs_proto_v3';
  const DB_VERSION = 6;
  const TODAY = '2026-08-21';

  function uid(p){ return (p||'id') + '_' + Math.random().toString(36).slice(2,9); }
  function esc(s){ if(s==null) return ''; return String(s).replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
  function fmtMoney(n){
    if(n==null) return '-';
    if(Math.abs(n)>=10000){ const w=n/10000; return '¥'+(Number.isInteger(w)?w:w.toFixed(1))+'万'; }
    return '¥'+Number(n).toLocaleString('zh-CN');
  }
  function dShort(d){ if(!d) return '-'; return (parseInt(d.slice(5,7),10))+'月'+parseInt(d.slice(8,10),10)+'日'; }
  function daysBetween(a,b){ return Math.round((new Date(b)-new Date(a))/86400000); }

  /* ---------- 项目模板 ---------- */
  function seedTemplates(){
    return [
      { id:'tpl-equip', name:'大型装备项目', type:'equipment',
        desc:'工艺/设备设计→采购→生产→装配→过程检→出厂检→发货→安装→调试→验收',
        nodes:[
          {key:'start', name:'项目启动', w:5,  bucket:'项目启动'},
          {key:'gysj',  name:'工艺设计', w:16, bucket:'设计'},
          {key:'sbsj',  name:'设备设计', w:16, bucket:'设计'},
          {key:'cg',    name:'采购',     w:23, bucket:'采购'},
          {key:'sc',    name:'生产',     w:12, bucket:'生产', deps:['cg']},
          {key:'zp',    name:'装配',     w:8,  bucket:'装配', deps:['cg']},
          {key:'gcj',   name:'过程检',   w:5,  bucket:'质检', gate:1, deps:['sc','zp']},
          {key:'ccj',   name:'出厂检',   w:5,  bucket:'质检', gate:1, deps:['gcj']},
          {key:'fh',    name:'发货',     w:2,  bucket:'待发货', deps:['ccj']},
          {key:'az',    name:'现场安装', w:4,  bucket:'现场安装', deps:['fh']},
          {key:'ts',    name:'调试',     w:2,  bucket:'调试', deps:['az']},
          {key:'ys',    name:'验收',     w:2,  bucket:'验收', deps:['ts']}
        ]},
      { id:'tpl-membrane', name:'换膜/改造项目', type:'membrane',
        desc:'项目启动→现场确认→方案确认→备货→发货→现场施工→调试→验收',
        nodes:[
          {key:'start', name:'项目启动', w:8,  bucket:'项目启动'},
          {key:'xcqr',  name:'现场确认', w:16, bucket:'设计'},
          {key:'faqr',  name:'方案确认', w:16, bucket:'设计'},
          {key:'bh',    name:'备货',     w:22, bucket:'采购'},
          {key:'fh',    name:'发货',     w:8,  bucket:'待发货', deps:['bh']},
          {key:'xcsg',  name:'现场施工', w:16, bucket:'现场安装', deps:['fh']},
          {key:'ts',    name:'调试',     w:8,  bucket:'调试', deps:['xcsg']},
          {key:'ys',    name:'验收',     w:6,  bucket:'验收', deps:['ts']}
        ]},
      { id:'tpl-service', name:'售后服务项目', type:'service',
        desc:'问题登记→技术判断→人员安排→现场处理→客户确认→关闭',
        nodes:[
          {key:'dj',  name:'问题登记', w:15, bucket:'项目启动'},
          {key:'pd',  name:'技术判断', w:20, bucket:'设计'},
          {key:'ap',  name:'人员安排', w:15, bucket:'采购'},
          {key:'cl',  name:'现场处理', w:30, bucket:'现场安装', deps:['ap']},
          {key:'qr',  name:'客户确认', w:12, bucket:'验收', deps:['cl']},
          {key:'gb',  name:'关闭',     w:8,  bucket:'验收', deps:['qr']}
        ]}
    ];
  }

  /* ---------- 由模板生成项目节点实例 ---------- */
  const NODE_STATE = {d:'done', a:'active', p:'pending', s:'skipped'};
  function makeNodes(tpl, states){
    return tpl.nodes.map((n,i)=>{
      const st = (states && states[i]) || {};
      return {
        key:n.key, name:n.name, w:n.w, bucket:n.bucket, gate:!!n.gate, deps:n.deps||[],
        status: NODE_STATE[st.s] || 'pending',
        planStart: st.ps||'', planEnd: st.pe||'',
        actualStart: st.as||'', actualEnd: st.ae||'',
        owner: st.owner||'', note: st.note||'', skipReason: st.skipReason||''
      };
    });
  }

  /* ---------- 管理里程碑(老板明确的三类管理节点;独立于 CPM 执行任务,不参与关键路径计算) ---------- */
  /* 状态取值:待开始/进行中/已完成/存在问题/不适用;前置节点来源标记 CRM / 前置业务 */
  const MS_ORDER = ['bizApprove','contractReview','designFreeze','installDone','acceptance','afterSalesEnd'];
  const MS_NAME = {bizApprove:'商务前置审批', contractReview:'合同评审 / 报价', designFreeze:'设计冻结', installDone:'安装 / 调试进度完成', acceptance:'验收合格', afterSalesEnd:'售后期满'};
  const MS_TYPE = {bizApprove:'business', contractReview:'contract', designFreeze:'design', installDone:'execution', acceptance:'acceptance', afterSalesEnd:'afterSales'};
  function makeMilestones(list){
    return MS_ORDER.map((key,i)=>{
      const o = (list && list[i]) || {};
      return {
        key:key, name:o.name || MS_NAME[key],
        milestoneType: MS_TYPE[key],
        sourceSystem: o.src || (MS_TYPE[key]==='business'||MS_TYPE[key]==='contract' ? 'CRM / 前置业务' : 'PCS'),
        status:o.st||'待开始', owner:o.owner||'',
        planDate:o.pd||'', actualDate:o.ad||'', version:o.ver||'', note:o.note||''
      };
    });
  }

  /* ---------- 种子数据 ---------- */
  function seed(){
    const templates = seedTemplates();
    const T_E = templates[0], T_M = templates[1], T_S = templates[2];

    const customers = [
      {id:'cus-lh', code:'KH2026001', name:'联合制药有限公司', industry:'医药制造', level:'A', contact:'陈立群', phone:'138****6621', address:'江苏省泰州市医药高新区', owner:'王芳'},
      {id:'cus-hx', code:'KH2026002', name:'恒新制药股份', industry:'医药制造', level:'A', contact:'赵工', phone:'139****0233', address:'浙江省台州市', owner:'王芳'},
      {id:'cus-yd', code:'KH2026003', name:'远东新材料科技', industry:'新材料', level:'B', contact:'孙经理', phone:'137****8850', address:'山东省淄博市', owner:'陈杰'},
      {id:'cus-hr', code:'KH2026004', name:'华瑞化工集团', industry:'精细化工', level:'B', contact:'刘工', phone:'136****4472', address:'江苏省南通市', owner:'陈杰'},
      {id:'cus-tq', code:'KH2026005', name:'天启生物科技', industry:'生物医药', level:'C', contact:'钱博士', phone:'135****9018', address:'上海市张江高科', owner:'王芳'},
      {id:'cus-lw', code:'KH2026006', name:'蓝湾精细化工厂', industry:'精细化工', level:'C', contact:'吴厂长', phone:'134****2209', address:'广东省湛江市', owner:'陈杰'},
      {id:'cus-jh', code:'KH2026007', name:'金禾实业', industry:'化工', level:'B', contact:'朱部长', phone:'133****7716', address:'安徽省滁州市', owner:'王芳'},
      {id:'cus-rk', code:'KH2026008', name:'瑞康药业', industry:'医药制造', level:'B', contact:'冯工', phone:'132****5584', address:'河北省石家庄市', owner:'陈杰'},
      {id:'cus-my', code:'KH2026009', name:'明阳新材料', industry:'新材料', level:'C', contact:'许经理', phone:'131****3367', address:'江西省九江市', owner:'陈杰'},
      {id:'cus-ky', code:'KH2026010', name:'康源生物工程', industry:'生物工程', level:'A', contact:'宋总工', phone:'130****1145', address:'四川省成都市', owner:'王芳'}
    ];

    const opportunities = [
      {id:'opp-01', no:'SJ2026031', customerId:'cus-ky', name:'康源生物膜分离成套装备商机', amount:4600000, stage:'招投标', owner:'王芳', expectDate:'2026-09-10'},
      {id:'opp-02', no:'SJ2026035', customerId:'cus-tq', name:'天启生物二期脱水装备扩容', amount:1800000, stage:'技术方案', owner:'王芳', expectDate:'2026-10-30'},
      {id:'opp-03', no:'SJ2026038', customerId:'cus-hr', name:'华瑞化工溶剂回收二期', amount:2600000, stage:'需求确认', owner:'陈杰', expectDate:'2026-11-20'}
    ];

    const contracts = [
      {id:'ct-01', no:'HT2026-0312', customerId:'cus-lh', name:'有机溶剂脱水成套装备销售合同', amount:3200000, signDate:'2026-06-18', delivery:'2026-09-20', salesOwner:'王芳', status:'执行中', projectId:'p-lh', oppId:'opp-lh', bidId:'ZB2026-018',
        req:'乙醇/异丙醇混合溶剂脱水,处理量 2t/h,成品含水≤0.5%',
        tech:'渗透汽化膜分离成套装备,两级膜组串联,配套冷凝与真空系统',
        params:'处理量 2t/h;进料含水 10%;成品含水≤0.5%;蒸汽 0.6MPa;占地 12m×6m',
        contact:'陈立群 138****6621', address:'江苏省泰州市医药高新区联合制药新厂区'},
      {id:'ct-02', no:'HT2026-0298', customerId:'cus-hx', name:'膜浓缩系统销售合同', amount:2800000, signDate:'2026-06-02', delivery:'2026-10-15', salesOwner:'王芳', status:'执行中', projectId:'p-hx', oppId:'opp-hx', bidId:'ZB2026-011',
        req:'中药提取液膜浓缩,固含量提升至 30%', tech:'卷式膜浓缩系统+CIP清洗站', params:'处理量 5t/h;运行压力 25bar', contact:'赵工 139****0233', address:'浙江省台州市'},
      {id:'ct-03', no:'HT2026-0340', customerId:'cus-ky', name:'康源生物膜分离成套装备合同', amount:4600000, signDate:'2026-08-15', delivery:'2026-12-30', salesOwner:'王芳', status:'已签约', projectId:null, oppId:'opp-01', bidId:'ZB2026-026',
        req:'发酵液澄清与浓缩,无菌级设计', tech:'陶瓷膜澄清+卷式膜浓缩集成装备', params:'处理量 3t/h;无菌级;CIP/SIP 全覆盖', contact:'宋总工 130****1145', address:'四川省成都市温江区'},
      {id:'ct-04', no:'HT2026-0351', customerId:'cus-tq', name:'中试脱水装备合同(草签)', amount:950000, signDate:'2026-08-19', delivery:'2026-11-30', salesOwner:'王芳', status:'草签', projectId:null, oppId:'opp-02', bidId:'',
        req:'中试规模溶剂脱水', tech:'小型渗透汽化中试装置', params:'处理量 50kg/h', contact:'钱博士 135****9018', address:'上海市张江高科'}
    ];

    /* 节点状态简写:d=done a=active p=pending s=skipped */
    const N = (s,ps,pe,as,ae,owner,extra)=>Object.assign({s:s,ps:ps,pe:pe,as:as,ae:ae,owner:owner},extra||{});

    const projects = [
      /* ==== 主 Demo:联合制药 ==== */
      { id:'p-lh', name:'有机溶剂脱水成套装备项目', customerId:'cus-lh', customerName:'联合制药有限公司', customerCode:'KH2026001',
        contractNo:'HT2026-0312', contractAmount:3200000, type:'equipment', typeName:'大型装备项目', templateId:'tpl-equip',
        salesOwner:'王芳', projectOwner:'张伟', techOwner:'李工', address:'江苏省泰州市医药高新区联合制药新厂区',
        req:'乙醇/异丙醇混合溶剂脱水,处理量 2t/h,成品含水≤0.5%',
        tech:'渗透汽化膜分离成套装备,两级膜组串联,配套冷凝与真空系统',
        params:'处理量 2t/h;进料含水 10%;成品含水≤0.5%;蒸汽 0.6MPa;占地 12m×6m',
        contact:'陈立群 138****6621', crmOppId:'opp-lh', crmBidId:'ZB2026-018', fromCRM:true, demo:true,
        status:'executing', planDelivery:'2026-09-20', estDelivery:'2026-09-24',
        riskLevel:'mid', health:'watch', healthReason:'关键设备延期3天,预计交付延后4天',
        costStatus:'watch', qualityStatus:'过程检待执行', createdAt:'2026-06-20',
        grade:'A', gradeBasis:{amount:'较高', difficulty:'较高'},
        resources:{director:'刘总', pm:'张伟', tech:'李工', biz:'王芳', prod:'待确认', qa:'质检李工'},
        milestones: makeMilestones([
          {st:'已完成', src:'CRM / 前置业务', owner:'销售王芳', pd:'2026-06-10', ad:'2026-06-12'},
          {st:'已完成', src:'CRM / 前置业务', owner:'销售王芳', pd:'2026-06-15', ad:'2026-06-17'},
          {st:'已完成', owner:'李工', pd:'2026-07-24', ad:'2026-07-24', ver:'V3.1', note:'后续采购/制造以冻结版本为依据'},
          {st:'待开始', owner:'安装队周工 / 调试组孙工', pd:'2026-09-26'},
          {st:'待开始', owner:'张伟', pd:'2026-09-30'},
          {st:'待开始', note:'售后期时长与起算规则待确认'}
        ]),
        closure:{install:{status:'待开始',date:'计划 2026-09-26'}, accept:{status:'待开始',date:'计划 2026-09-30'}, afterSales:{status:'待开始',date:'待进入售后期'}, final:false},
        nodes: makeNodes(T_E,[
          N('d','2026-06-22','2026-06-26','2026-06-22','2026-06-26','张伟'),
          N('d','2026-06-27','2026-07-10','2026-06-27','2026-07-09','李工'),
          N('d','2026-07-11','2026-07-25','2026-07-10','2026-07-24','李工'),
          N('d','2026-07-26','2026-08-15','2026-07-26','2026-08-14','采购王工',{note:'膜组件、真空泵已到货;1台计量泵延期3天'}),
          N('a','2026-08-10','2026-08-28','2026-08-11','','生产部王工'),
          N('a','2026-08-18','2026-09-02','2026-08-19','','生产部王工'),
          N('p','2026-09-03','2026-09-05','','','质检李工'),
          N('p','2026-09-06','2026-09-08','','','质检李工'),
          N('p','2026-09-12','2026-09-14','','','物流赵工'),
          N('p','2026-09-15','2026-09-22','','','安装队周工'),
          N('p','2026-09-23','2026-09-26','','','调试组孙工'),
          N('p','2026-09-27','2026-09-30','','','张伟')
        ])},

      { id:'p-hx', name:'膜浓缩系统项目', customerId:'cus-hx', customerName:'恒新制药股份', customerCode:'KH2026002',
        contractNo:'HT2026-0298', contractAmount:2800000, type:'equipment', typeName:'大型装备项目', templateId:'tpl-equip',
        salesOwner:'王芳', projectOwner:'刘洋', techOwner:'周工', address:'浙江省台州市',
        req:'中药提取液膜浓缩', tech:'卷式膜浓缩系统+CIP清洗站', params:'处理量 5t/h;运行压力 25bar',
        contact:'赵工 139****0233', crmOppId:'opp-hx', crmBidId:'ZB2026-011', fromCRM:true, demo:true,
        status:'executing', planDelivery:'2026-10-15', estDelivery:'2026-10-22',
        riskLevel:'high', health:'risk', healthReason:'关键设备预计延期3天,过程检计划压缩',
        costStatus:'normal', qualityStatus:'未开始', createdAt:'2026-06-05',
        grade:'A', gradeBasis:{amount:'较高', difficulty:'较高'},
        resources:{director:'王总', pm:'刘洋', tech:'周工', biz:'王芳', prod:'待确认', qa:'质检李工'},
        milestones: makeMilestones([
          {st:'已完成', src:'CRM / 前置业务', owner:'销售王芳', pd:'2026-05-26', ad:'2026-05-28'},
          {st:'已完成', src:'CRM / 前置业务', owner:'销售王芳', pd:'2026-05-30', ad:'2026-06-01'},
          {st:'已完成', owner:'周工', pd:'2026-07-25', ad:'2026-07-25', ver:'V2.0', note:'后续采购/制造以冻结版本为依据'},
          {st:'待开始', owner:'安装队周工 / 调试组孙工', pd:'2026-10-21'},
          {st:'待开始', owner:'刘洋', pd:'2026-10-22'},
          {st:'待开始', note:'售后期时长与起算规则待确认'}
        ]),
        closure:{install:{status:'待开始',date:'计划 2026-10-21'}, accept:{status:'待开始',date:'计划 2026-10-22'}, afterSales:{status:'待开始',date:'待进入售后期'}, final:false},
        nodes: makeNodes(T_E,[
          N('d','2026-06-06','2026-06-10','2026-06-06','2026-06-10','刘洋'),
          N('d','2026-06-11','2026-06-30','2026-06-11','2026-07-02','周工'),
          N('d','2026-07-01','2026-07-20','2026-07-03','2026-07-25','周工'),
          N('a','2026-07-21','2026-09-05','2026-07-22','','采购王工',{note:'高压泵进口件预计延期3天到货'}),
          N('p','2026-09-06','2026-09-25','','','生产部王工'),
          N('p','2026-09-20','2026-09-30','','','生产部王工'),
          N('p','2026-10-01','2026-10-03','','','质检李工'),
          N('p','2026-10-04','2026-10-06','','','质检李工'),
          N('p','2026-10-08','2026-10-10','','','物流赵工'),
          N('p','2026-10-11','2026-10-18','','','安装队周工'),
          N('p','2026-10-19','2026-10-21','','','调试组孙工'),
          N('p','2026-10-21','2026-10-22','','','刘洋')
        ])},

      { id:'p-yd', name:'溶剂回收改造项目', customerId:'cus-yd', customerName:'远东新材料科技', customerCode:'KH2026003',
        contractNo:'HT2026-0285', contractAmount:1450000, type:'membrane', typeName:'换膜/改造项目', templateId:'tpl-membrane',
        salesOwner:'陈杰', projectOwner:'张伟', techOwner:'李工', address:'山东省淄博市',
        req:'现有产线溶剂回收率提升改造', tech:'更换高通量膜组+管路改造', params:'回收率≥95%',
        contact:'孙经理 137****8850', crmOppId:'opp-yd', crmBidId:'', fromCRM:true, demo:true,
        status:'executing', planDelivery:'2026-09-10', estDelivery:'2026-09-15',
        riskLevel:'mid', health:'watch', healthReason:'客户现场蒸汽条件尚未确认,可能影响进场',
        costStatus:'normal', qualityStatus:'现场待确认', createdAt:'2026-05-28',
        grade:'B', gradeBasis:{amount:'中等', difficulty:'中等'},
        resources:{director:'待确认', pm:'张伟', tech:'李工', biz:'陈杰', prod:'待确认', qa:'质检李工'},
        milestones: makeMilestones([
          {st:'已完成', src:'CRM / 前置业务', owner:'销售陈杰', pd:'2026-05-27', ad:'2026-05-27'},
          {st:'已完成', src:'CRM / 前置业务', owner:'销售陈杰', pd:'2026-05-29', ad:'2026-05-29'},
          {name:'设计冻结(方案确认)', st:'已完成', owner:'李工', pd:'2026-06-20', ad:'2026-06-20', ver:'最终方案'},
          {st:'待开始', owner:'安装队周工 / 调试组孙工', pd:'2026-09-05'},
          {st:'待开始', owner:'张伟', pd:'2026-09-10'},
          {st:'待开始', note:'售后期时长与起算规则待确认'}
        ]),
        closure:{install:{status:'待开始',date:'计划 2026-09-05'}, accept:{status:'待开始',date:'计划 2026-09-10'}, afterSales:{status:'待开始',date:'待进入售后期'}, final:false},
        nodes: makeNodes(T_M,[
          N('d','2026-05-30','2026-06-02','2026-05-30','2026-06-02','张伟'),
          N('d','2026-06-03','2026-06-12','2026-06-03','2026-06-12','李工'),
          N('d','2026-06-13','2026-06-20','2026-06-13','2026-06-20','李工'),
          N('d','2026-06-21','2026-07-25','2026-06-21','2026-07-24','采购王工'),
          N('d','2026-08-01','2026-08-05','2026-08-01','2026-08-05','物流赵工'),
          N('a','2026-08-15','2026-08-30','2026-08-16','','安装队周工',{note:'等待客户确认现场蒸汽/吊装条件'}),
          N('p','2026-09-01','2026-09-05','','','调试组孙工'),
          N('p','2026-09-06','2026-09-10','','','张伟')
        ])},

      { id:'p-hr', name:'渗透汽化膜更换项目', customerId:'cus-hr', customerName:'华瑞化工集团', customerCode:'KH2026004',
        contractNo:'HT2026-0271', contractAmount:680000, type:'membrane', typeName:'换膜/改造项目', templateId:'tpl-membrane',
        salesOwner:'陈杰', projectOwner:'刘洋', techOwner:'周工', address:'江苏省南通市',
        req:'旧膜组更换', tech:'同规格膜组件更换', params:'', contact:'刘工 136****4472',
        crmOppId:'opp-hr', crmBidId:'', fromCRM:true, demo:true,
        status:'executing', planDelivery:'2026-08-28', estDelivery:'2026-08-28',
        riskLevel:'none', health:'normal', healthReason:'', costStatus:'normal', qualityStatus:'正常', createdAt:'2026-06-10',
        grade:'C', gradeBasis:{amount:'较低', difficulty:'较低'},
        resources:{director:'待确认', pm:'刘洋', tech:'周工', biz:'陈杰', prod:'待确认', qa:'质检李工'},
        milestones: makeMilestones([
          {st:'已完成', src:'CRM / 前置业务', owner:'销售陈杰', pd:'2026-06-11', ad:'2026-06-11'},
          {st:'已完成', src:'CRM / 前置业务', owner:'销售陈杰', pd:'2026-06-13', ad:'2026-06-13'},
          {st:'已完成', owner:'周工', pd:'2026-06-25', ad:'2026-06-25', ver:'同规格更换方案'},
          {st:'已完成', owner:'调试组孙工', pd:'2026-08-19', ad:'2026-08-19'},
          {st:'待开始', owner:'刘洋', pd:'2026-08-26'},
          {st:'待开始', note:'售后期时长与起算规则待业务确认'}
        ]),
        closure:{install:{status:'已完成',date:'2026-08-19'}, accept:{status:'待开始',date:'计划 2026-08-26'}, afterSales:{status:'待开始',date:'待进入售后期'}, final:false},
        nodes: makeNodes(T_M,[
          N('d','2026-06-12','2026-06-13','2026-06-12','2026-06-13','刘洋'),
          N('d','2026-06-14','2026-06-18','2026-06-14','2026-06-18','周工'),
          N('d','2026-06-19','2026-06-25','2026-06-19','2026-06-25','周工'),
          N('d','2026-06-26','2026-07-30','2026-06-26','2026-07-30','采购王工'),
          N('d','2026-08-02','2026-08-04','2026-08-02','2026-08-04','物流赵工'),
          N('d','2026-08-10','2026-08-18','2026-08-10','2026-08-18','安装队周工'),
          N('d','2026-08-16','2026-08-19','2026-08-16','2026-08-19','调试组孙工'),
          N('p','2026-08-24','2026-08-26','','','刘洋')
        ])},

      { id:'p-tq', name:'中试溶剂脱水装备项目', customerId:'cus-tq', customerName:'天启生物科技', customerCode:'KH2026005',
        contractNo:'HT2026-0322', contractAmount:1200000, type:'equipment', typeName:'大型装备项目', templateId:'tpl-equip',
        salesOwner:'王芳', projectOwner:'张伟', techOwner:'李工', address:'上海市张江高科',
        req:'中试规模溶剂脱水', tech:'小型渗透汽化中试装置', params:'处理量 50kg/h', contact:'钱博士 135****9018',
        crmOppId:'opp-tq', crmBidId:'', fromCRM:true, demo:true,
        status:'executing', planDelivery:'2026-11-20', estDelivery:'2026-11-20',
        riskLevel:'low', health:'normal', healthReason:'', costStatus:'normal', qualityStatus:'未开始', createdAt:'2026-08-01',
        grade:'B', gradeBasis:{amount:'中等', difficulty:'较高'},
        resources:{director:'待确认', pm:'张伟', tech:'李工', biz:'王芳', prod:'待确认', qa:'质检李工'},
        milestones: makeMilestones([
          {st:'已完成', src:'CRM / 前置业务', owner:'销售王芳', pd:'2026-07-28', ad:'2026-07-28'},
          {st:'已完成', src:'CRM / 前置业务', owner:'销售王芳', pd:'2026-07-31', ad:'2026-07-31'},
          {st:'进行中', owner:'李工', pd:'2026-09-12', note:'工艺设计推进中'},
          {st:'待开始', owner:'安装队周工 / 调试组孙工', pd:'2026-11-19'},
          {st:'待开始', owner:'张伟', pd:'2026-11-20'},
          {st:'待开始', note:'售后期时长与起算规则待确认'}
        ]),
        closure:{install:{status:'待开始',date:'计划 2026-11-19'}, accept:{status:'待开始',date:'计划 2026-11-20'}, afterSales:{status:'待开始',date:'待进入售后期'}, final:false},
        nodes: makeNodes(T_E,[
          N('d','2026-08-03','2026-08-05','2026-08-03','2026-08-05','张伟'),
          N('a','2026-08-06','2026-08-28','2026-08-06','','李工'),
          N('p','2026-08-29','2026-09-12','','','李工'),
          N('p','2026-09-13','2026-10-10','','','采购王工'),
          N('p','2026-10-11','2026-10-28','','','生产部王工'),
          N('p','2026-10-25','2026-11-02','','','生产部王工'),
          N('p','2026-11-03','2026-11-05','','','质检李工'),
          N('p','2026-11-06','2026-11-08','','','质检李工'),
          N('p','2026-11-10','2026-11-12','','','物流赵工'),
          N('p','2026-11-13','2026-11-17','','','安装队周工'),
          N('p','2026-11-18','2026-11-19','','','调试组孙工'),
          N('p','2026-11-20','2026-11-20','','','张伟')
        ])},

      { id:'p-lw', name:'售后换膜服务项目', customerId:'cus-lw', customerName:'蓝湾精细化工厂', customerCode:'KH2026006',
        contractNo:'HT2026-0333', contractAmount:150000, type:'service', typeName:'售后服务项目', templateId:'tpl-service',
        salesOwner:'陈杰', projectOwner:'刘洋', techOwner:'孙工', address:'广东省湛江市',
        req:'产线膜通量下降,需现场处理', tech:'现场清洗+部分膜更换', params:'', contact:'吴厂长 134****2209',
        crmOppId:'', crmBidId:'', fromCRM:true, demo:true,
        status:'executing', planDelivery:'2026-08-26', estDelivery:'2026-08-26',
        riskLevel:'none', health:'normal', healthReason:'', costStatus:'normal', qualityStatus:'正常', createdAt:'2026-08-10',
        grade:'C', gradeBasis:{amount:'较低', difficulty:'较低'},
        resources:{director:'待确认', pm:'刘洋', tech:'孙工', biz:'陈杰', prod:'待确认', qa:'-'},
        milestones: makeMilestones([
          {st:'不适用', src:'CRM / 前置业务', note:'售后服务项目,无需商务前置审批'},
          {st:'不适用', src:'CRM / 前置业务', note:'售后服务工单,无需合同评审/报价'},
          {st:'不适用', note:'按现场处理方案执行,不适用设计冻结'},
          {name:'现场处理完成', st:'进行中', owner:'孙工', pd:'2026-08-24'},
          {name:'客户确认', st:'待开始', owner:'吴厂长', pd:'2026-08-25'},
          {st:'不适用', note:'售后服务项目不纳入售后期跟踪'}
        ]),
        closure:{install:{status:'进行中',date:'预计 2026-08-24'}, accept:{status:'待开始',date:'计划 2026-08-25'}, afterSales:{status:'不适用',date:'-'}, final:false},
        nodes: makeNodes(T_S,[
          N('d','2026-08-11','2026-08-11','2026-08-11','2026-08-11','客服小周'),
          N('d','2026-08-12','2026-08-13','2026-08-12','2026-08-13','孙工'),
          N('d','2026-08-14','2026-08-15','2026-08-14','2026-08-15','刘洋'),
          N('a','2026-08-18','2026-08-24','2026-08-19','','孙工'),
          N('p','2026-08-25','2026-08-25','','','吴厂长'),
          N('p','2026-08-26','2026-08-26','','','刘洋')
        ])},

      /* ==== DEMO:验收合格、售后期进行中(验证"验收完成 ≠ 最终结项") ==== */
      { id:'p-jh', name:'废水处理装备项目', customerId:'cus-jh', customerName:'金禾实业', customerCode:'KH2026007',
        contractNo:'HT2026-0240', contractAmount:2100000, type:'equipment', typeName:'大型装备项目', templateId:'tpl-equip',
        salesOwner:'王芳', projectOwner:'陈晨', techOwner:'周工', address:'安徽省滁州市',
        req:'高盐废水膜处理', tech:'膜蒸馏成套装备', params:'处理量 3t/h', contact:'朱部长 133****7716',
        crmOppId:'opp-jh', crmBidId:'ZB2026-006', fromCRM:true, demo:true,
        status:'completed', planDelivery:'2026-08-30', estDelivery:'2026-08-21',
        riskLevel:'none', health:'normal', healthReason:'验收合格,进入演示售后周期', costStatus:'normal', qualityStatus:'验收合格', createdAt:'2026-04-15',
        grade:'B', gradeBasis:{amount:'较高', difficulty:'中等'},
        resources:{director:'待确认', pm:'陈晨', tech:'周工', biz:'王芳', prod:'待确认', qa:'质检李工'},
        milestones: makeMilestones([
          {st:'已完成', src:'CRM / 前置业务', owner:'销售王芳', pd:'2026-04-14', ad:'2026-04-14'},
          {st:'已完成', src:'CRM / 前置业务', owner:'销售王芳', pd:'2026-04-16', ad:'2026-04-16'},
          {st:'已完成', owner:'周工', pd:'2026-05-27', ad:'2026-05-27', ver:'V2.2', note:'后续采购/制造以冻结版本为依据'},
          {st:'已完成', owner:'调试组孙工', pd:'2026-08-20', ad:'2026-08-20'},
          {st:'已完成', owner:'陈晨', pd:'2026-08-21', ad:'2026-08-21'},
          {st:'进行中', owner:'陈晨', pd:'2026-10-21', note:'演示售后周期(预计 2026-10-21 期满);实际时长与起算规则待业务确认'}
        ]),
        closure:{install:{status:'已完成',date:'2026-08-20'}, accept:{status:'已完成',date:'2026-08-21'}, afterSales:{status:'进行中',date:'演示售后周期 · 预计 2026-10-21 期满'}, final:false},
        nodes: makeNodes(T_E,[
          N('d','2026-04-16','2026-04-20','2026-04-16','2026-04-20','陈晨'),
          N('d','2026-04-21','2026-05-10','2026-04-21','2026-05-09','周工'),
          N('d','2026-05-11','2026-05-28','2026-05-10','2026-05-27','周工'),
          N('d','2026-05-29','2026-06-25','2026-05-29','2026-06-24','采购王工'),
          N('d','2026-06-26','2026-07-18','2026-06-26','2026-07-17','生产部王工'),
          N('d','2026-07-15','2026-07-26','2026-07-15','2026-07-25','生产部王工'),
          N('d','2026-07-27','2026-07-29','2026-07-27','2026-07-29','质检李工'),
          N('d','2026-07-30','2026-08-01','2026-07-30','2026-08-01','质检李工'),
          N('d','2026-08-03','2026-08-05','2026-08-03','2026-08-05','物流赵工'),
          N('d','2026-08-08','2026-08-18','2026-08-08','2026-08-18','安装队周工'),
          N('d','2026-08-19','2026-08-20','2026-08-19','2026-08-20','调试组孙工'),
          N('d','2026-08-21','2026-08-21','2026-08-21','2026-08-21','陈晨')
        ])},

      { id:'p-my', name:'膜组年度更换与改造项目', customerId:'cus-my', customerName:'明阳新材料', customerCode:'KH2026009',
        contractNo:'HT2026-0255', contractAmount:520000, type:'membrane', typeName:'换膜/改造项目', templateId:'tpl-membrane',
        salesOwner:'陈杰', projectOwner:'陈晨', techOwner:'李工', address:'江西省九江市',
        req:'年度换膜+局部改造', tech:'膜组更换', params:'', contact:'许经理 131****3367',
        crmOppId:'opp-my', crmBidId:'', fromCRM:true, demo:true,
        status:'executing', planDelivery:'2026-08-18', estDelivery:'2026-08-27',
        riskLevel:'high', health:'risk', healthReason:'现场施工已延期,客户窗口期压缩',
        costStatus:'watch', qualityStatus:'正常', createdAt:'2026-05-20',
        grade:'C', gradeBasis:{amount:'较低', difficulty:'较低'},
        resources:{director:'待确认', pm:'陈晨', tech:'李工', biz:'陈杰', prod:'待确认', qa:'质检李工'},
        milestones: makeMilestones([
          {st:'已完成', src:'CRM / 前置业务', owner:'销售陈杰', pd:'2026-05-21', ad:'2026-05-21'},
          {st:'已完成', src:'CRM / 前置业务', owner:'销售陈杰', pd:'2026-05-23', ad:'2026-05-23'},
          {st:'已完成', owner:'李工', pd:'2026-06-10', ad:'2026-06-10', ver:'换膜方案'},
          {st:'待开始', owner:'安装队周工 / 调试组孙工', pd:'2026-08-17'},
          {st:'待开始', owner:'陈晨', pd:'2026-08-18'},
          {st:'待开始', note:'售后期时长与起算规则待确认'}
        ]),
        closure:{install:{status:'待开始',date:'计划 2026-08-17'}, accept:{status:'待开始',date:'计划 2026-08-18'}, afterSales:{status:'待开始',date:'待进入售后期'}, final:false},
        nodes: makeNodes(T_M,[
          N('d','2026-05-22','2026-05-24','2026-05-22','2026-05-24','陈晨'),
          N('d','2026-05-25','2026-06-02','2026-05-25','2026-06-02','李工'),
          N('d','2026-06-03','2026-06-10','2026-06-03','2026-06-10','李工'),
          N('d','2026-06-11','2026-07-20','2026-06-11','2026-07-24','采购王工',{note:'膜壳到货延期4天'}),
          N('d','2026-08-01','2026-08-04','2026-08-02','2026-08-06','物流赵工'),
          N('a','2026-08-05','2026-08-15','2026-08-07','','安装队周工',{note:'客户停车窗口压缩,施工延期'}),
          N('p','2026-08-16','2026-08-17','','','调试组孙工'),
          N('p','2026-08-18','2026-08-18','','','陈晨')
        ])},

      /* ==== DEMO:售后期满、最终结项(复盘 Demo) ==== */
      { id:'p-rk', name:'溶剂回收成套装备项目', customerId:'cus-rk', customerName:'瑞康药业', customerCode:'KH2026008',
        contractNo:'HT2025-0188', contractAmount:2600000, type:'equipment', typeName:'大型装备项目', templateId:'tpl-equip',
        salesOwner:'陈杰', projectOwner:'张伟', techOwner:'李工', address:'河北省石家庄市',
        req:'丙酮溶剂回收', tech:'渗透汽化成套装备', params:'处理量 1.5t/h', contact:'冯工 132****5584',
        crmOppId:'opp-rk', crmBidId:'ZB2025-042', fromCRM:true, demo:true,
        status:'completed', planDelivery:'2026-06-10', estDelivery:'2026-06-12',
        riskLevel:'none', health:'normal', healthReason:'', costStatus:'normal', qualityStatus:'已通过', createdAt:'2025-12-20',
        grade:'A', gradeBasis:{amount:'较高', difficulty:'较高'},
        resources:{director:'周总', pm:'张伟', tech:'李工', biz:'陈杰', prod:'待确认', qa:'质检李工'},
        milestones: makeMilestones([
          {st:'已完成', src:'CRM / 前置业务', owner:'销售陈杰', pd:'2025-12-20', ad:'2025-12-20'},
          {st:'已完成', src:'CRM / 前置业务', owner:'销售陈杰', pd:'2025-12-21', ad:'2025-12-21'},
          {st:'已完成', owner:'李工', pd:'2026-02-04', ad:'2026-02-04', ver:'V2.0', note:'后续采购/制造以冻结版本为依据'},
          {st:'已完成', owner:'安装队周工 / 调试组孙工', pd:'2026-06-05', ad:'2026-06-06'},
          {st:'已完成', owner:'张伟', pd:'2026-06-10', ad:'2026-06-12'},
          {st:'已完成', ad:'2026-08-10', note:'演示售后周期(2个月);实际时长与起算规则待业务确认'}
        ]),
        closure:{install:{status:'已完成',date:'2026-06-06'}, accept:{status:'已完成',date:'2026-06-12'}, afterSales:{status:'已完成',date:'2026-08-10'}, final:true},
        nodes: makeNodes(T_E,[
          N('d','2025-12-22','2025-12-26','2025-12-22','2025-12-26','张伟'),
          N('d','2025-12-27','2026-01-15','2025-12-27','2026-01-14','李工'),
          N('d','2026-01-16','2026-02-05','2026-01-15','2026-02-04','李工'),
          N('d','2026-02-06','2026-03-10','2026-02-06','2026-03-09','采购王工'),
          N('d','2026-03-11','2026-04-02','2026-03-11','2026-04-02','生产部王工'),
          N('d','2026-03-28','2026-04-10','2026-03-28','2026-04-10','生产部王工'),
          N('d','2026-04-11','2026-04-13','2026-04-11','2026-04-15','质检李工',{note:'首检支架尺寸偏差,整改后复检通过'}),
          N('d','2026-04-16','2026-04-18','2026-04-16','2026-04-18','质检李工'),
          N('d','2026-04-20','2026-04-22','2026-04-20','2026-04-22','物流赵工'),
          N('d','2026-04-25','2026-05-20','2026-04-25','2026-05-22','安装队周工',{note:'现场蒸汽条件不足,等待2天'}),
          N('d','2026-05-23','2026-06-05','2026-05-25','2026-06-06','调试组孙工'),
          N('d','2026-06-08','2026-06-12','2026-06-08','2026-06-12','张伟')
        ])}
    ];

    /* ---------- 下一步行动(关键任务) ---------- */
    const tasks = [
      {id:uid('t'), projectId:'p-lh', title:'完成设备主体焊接', owner:'生产部王工', due:'2026-08-22', status:'open'},
      {id:uid('t'), projectId:'p-lh', title:'完成过程检', owner:'质检李工', due:'2026-08-24', status:'open'},
      {id:uid('t'), projectId:'p-lh', title:'确认客户现场安装条件', owner:'项目经理张伟', due:'2026-08-26', status:'open'},
      {id:uid('t'), projectId:'p-hx', title:'跟进高压泵到货(预计延期3天)', owner:'采购王工', due:'2026-08-23', status:'open'},
      {id:uid('t'), projectId:'p-yd', title:'客户现场蒸汽/吊装条件确认', owner:'项目经理张伟', due:'2026-08-25', status:'open'},
      {id:uid('t'), projectId:'p-hr', title:'验收资料准备', owner:'刘洋', due:'2026-08-25', status:'open'},
      {id:uid('t'), projectId:'p-my', title:'与客户确认新停车窗口', owner:'陈晨', due:'2026-08-22', status:'open'},
      {id:uid('t'), projectId:'p-jh', title:'制定演示售后期回访计划', owner:'陈晨', due:'2026-09-05', status:'open'}
    ];

    /* ---------- 风险与问题 ---------- */
    const risks = [
      {id:uid('r'), projectId:'p-lh', kind:'risk', title:'关键设备(计量泵)预计延期3天到货', category:'采购', prob:'高', impact:'中', owner:'采购王工', measure:'调整装配顺序,优先装配已到货部件', due:'2026-08-24', status:'处理中'},
      {id:uid('r'), projectId:'p-lh', kind:'risk', title:'不锈钢管材采购价格上涨', category:'成本', prob:'中', impact:'中', owner:'采购王工', measure:'锁定备选供应商比价', due:'2026-08-30', status:'开放'},
      {id:uid('r'), projectId:'p-lh', kind:'risk', title:'客户现场电力条件尚未确认', category:'现场', prob:'中', impact:'中', owner:'项目经理张伟', measure:'发货前完成现场条件确认清单', due:'2026-08-26', status:'开放'},
      {id:uid('r'), projectId:'p-hx', kind:'risk', title:'高压泵(进口件)预计延期3天', category:'采购', prob:'高', impact:'高', owner:'采购王工', measure:'启动备选国产泵方案评审', due:'2026-08-23', status:'处理中'},
      {id:uid('r'), projectId:'p-hx', kind:'risk', title:'技术方案存在变更风险(浓缩倍数调整)', category:'技术', prob:'中', impact:'高', owner:'周工', measure:'与客户书面确认最终工艺参数', due:'2026-08-28', status:'开放'},
      {id:uid('r'), projectId:'p-yd', kind:'risk', title:'客户现场可能无法按期进场', category:'现场', prob:'高', impact:'高', owner:'项目经理张伟', measure:'8月25日前拿到现场确认单', due:'2026-08-25', status:'处理中'},
      {id:uid('r'), projectId:'p-my', kind:'issue', title:'现场施工已延期(停车窗口压缩)', category:'进度', prob:'-', impact:'高', owner:'陈晨', measure:'与客户确认新窗口,增加一组施工人员', due:'2026-08-22', status:'处理中'},
      {id:uid('r'), projectId:'p-hx', kind:'issue', title:'关键物料(高压密封件)已延期到货', category:'采购', prob:'-', impact:'中', owner:'采购王工', measure:'加急空运,费用走项目预备金', due:'2026-08-27', status:'处理中'},
      {id:uid('r'), projectId:'p-my', kind:'issue', title:'改造接口尺寸与旧管线不匹配', category:'技术', prob:'-', impact:'中', owner:'李工', measure:'现场测绘,加配变径接头', due:'2026-08-25', status:'处理中'},
      {id:uid('r'), projectId:'p-rk', kind:'issue', title:'现场蒸汽条件不足导致调试延期2天', category:'现场', prob:'-', impact:'中', owner:'调试组孙工', measure:'客户增开蒸汽管线后恢复', due:'2026-05-27', status:'已关闭'}
    ];

    /* ---------- 质量检查 ---------- */
    const checks = [
      {id:uid('qc'), projectId:'p-lh', node:'过程检', time:'', owner:'质检李工', result:'pending', items:'焊接质量/装配尺寸/电气接线', issueCount:0, conclusion:'', note:'计划 2026-09-03 执行'},
      {id:uid('qc'), projectId:'p-jh', node:'出厂检', time:'2026-08-01', owner:'质检李工', result:'pass', items:'外观/尺寸/耐压/电气/资料', issueCount:0, conclusion:'全部通过,准予出厂', note:''},
      {id:uid('qc'), projectId:'p-rk', node:'过程检', time:'2026-04-13', owner:'质检李工', result:'fail', items:'焊接质量/装配尺寸', issueCount:1, conclusion:'设备支架尺寸偏差,需整改', note:''},
      {id:uid('qc'), projectId:'p-rk', node:'过程检(复检)', time:'2026-04-15', owner:'质检李工', result:'pass', items:'支架尺寸复检', issueCount:0, conclusion:'整改到位,复检通过', note:''},
      {id:uid('qc'), projectId:'p-rk', node:'出厂检', time:'2026-04-18', owner:'质检李工', result:'pass', items:'全项出厂检验', issueCount:0, conclusion:'通过,准予出厂', note:''}
    ];

    /* ---------- 质量问题 ---------- */
    const qualityIssues = [
      {id:uid('qi'), projectId:'p-rk', title:'设备支架尺寸偏差', desc:'支架开孔位置偏差 6mm,与基础预埋不符', stage:'过程检', severity:'重要', owner:'生产部王工', foundAt:'2026-04-13', planSolveAt:'2026-04-15', status:'已解决', fix:'返修扩孔并加强校验', recheck:'2026-04-15 复检通过'},
      {id:uid('qi'), projectId:'p-my', title:'旧管线接口法兰腐蚀', desc:'改造接口法兰腐蚀严重,需更换', stage:'现场施工', severity:'一般', owner:'安装队周工', foundAt:'2026-08-10', planSolveAt:'2026-08-24', status:'处理中', fix:'现场更换法兰,备件已发出', recheck:''}
    ];

    /* ---------- 成本 ---------- */
    const costs = [
      { projectId:'p-lh', contractAmount:3200000, targetCost:2100000, actualCost:1380000, estFinalCost:2250000, source:'原型演示数据',
        categories:[
          {name:'材料', budget:620000, actual:486000},{name:'设备', budget:580000, actual:402000},
          {name:'采购', budget:380000, actual:268000},{name:'人工', budget:260000, actual:118000},
          {name:'外协', budget:120000, actual:52000},{name:'运输', budget:60000, actual:18000},
          {name:'现场施工', budget:60000, actual:12000},{name:'其他', budget:20000, actual:4000}
        ],
        anomalies:[
          {title:'阀门采购成本高于预算12%', reason:'不锈钢阀门市场价上涨', impact:'预计增加 ¥2.6万', owner:'采购王工', suggestion:'启动备选供应商比价,锁定价格'},
          {title:'现场安装预计增加 2人×3天', reason:'客户现场基础预埋偏差需处理', impact:'预计增加 ¥1.2万', owner:'安装队周工', suggestion:'与客户确认基础整改界面,争取业主承担'},
          {title:'运输方案调整预计增加 ¥1.8万', reason:'超宽部件需办理超限运输证', impact:'预计增加 ¥1.8万', owner:'物流赵工', suggestion:'评估分体运输+现场拼装方案'}
        ]},
      { projectId:'p-hx', contractAmount:2800000, targetCost:1850000, actualCost:720000, estFinalCost:1880000, source:'原型演示数据',
        categories:[
          {name:'材料', budget:540000, actual:238000},{name:'设备', budget:620000, actual:268000},
          {name:'采购', budget:300000, actual:122000},{name:'人工', budget:200000, actual:52000},
          {name:'外协', budget:80000, actual:20000},{name:'运输', budget:50000, actual:8000},
          {name:'现场施工', budget:40000, actual:6000},{name:'其他', budget:20000, actual:6000}
        ],
        anomalies:[
          {title:'高压泵加急空运费用', reason:'进口件延期,改空运', impact:'预计增加 ¥0.9万', owner:'采购王工', suggestion:'与供应商协商分担加急费用'}
        ]},
      { projectId:'p-my', contractAmount:520000, targetCost:360000, actualCost:298000, estFinalCost:402000, source:'原型演示数据',
        categories:[
          {name:'材料', budget:180000, actual:162000},{name:'人工', budget:80000, actual:72000},
          {name:'外协', budget:40000, actual:36000},{name:'运输', budget:30000, actual:20000},{name:'其他', budget:30000, actual:8000}
        ],
        anomalies:[
          {title:'现场施工延期导致人工增加', reason:'停车窗口压缩,需增加一组人员赶工', impact:'预计增加 ¥2.2万', owner:'陈晨', suggestion:'与客户协商延长窗口或分担赶工费'}
        ]},
      { projectId:'p-rk', contractAmount:2600000, targetCost:1720000, actualCost:1698000, estFinalCost:1698000, source:'原型演示数据',
        categories:[
          {name:'材料', budget:500000, actual:492000},{name:'设备', budget:480000, actual:470000},
          {name:'采购', budget:320000, actual:318000},{name:'人工', budget:220000, actual:226000},
          {name:'外协', budget:90000, actual:88000},{name:'运输', budget:50000, actual:52000},
          {name:'现场施工', budget:40000, actual:36000},{name:'其他', budget:20000, actual:16000}
        ],
        anomalies:[]}
    ];

    /* ---------- ERP(U8 模拟) ---------- */
    const erp = [
      { projectId:'p-lh',
        salesOrder:{no:'SO2026080012', status:'已审核', amount:3200000, approveStatus:'审批通过', createdAt:'2026-06-20', syncedAt:'2026-08-21 08:30'},
        procurement:{rate:78, total:18, arrived:14, delayed:2,
          items:[
            {name:'渗透汽化膜组件', supplier:'九天膜技术', plan:'2026-08-05', eta:'2026-08-05', status:'已到货', po:'PO2026070056'},
            {name:'真空泵组', supplier:'莱宝真空', plan:'2026-08-08', eta:'2026-08-08', status:'已到货', po:'PO2026070061'},
            {name:'计量泵', supplier:'米顿罗', plan:'2026-08-20', eta:'2026-08-23', status:'延期', po:'PO2026070072'},
            {name:'不锈钢阀门一批', supplier:'伯特利阀门', plan:'2026-08-12', eta:'2026-08-12', status:'已到货', po:'PO2026070075'},
            {name:'PLC控制柜', supplier:'西门子集成商', plan:'2026-08-18', eta:'2026-08-18', status:'已到货', po:'PO2026070080'},
            {name:'冷凝器', supplier:'巨元瀚洋', plan:'2026-08-22', eta:'2026-08-25', status:'延期', po:'PO2026070083'}
          ]},
        delivery:{qc:'已通过(过程检待执行)', u8Delivery:'未生成', stockOut:'未开始', planShip:'2026-09-18', logistics:'-', received:'-'},
        invoice:{contract:3200000, invoiced:2200000, received:1600000}},
      { projectId:'p-hx',
        salesOrder:{no:'SO2026060045', status:'已审核', amount:2800000, approveStatus:'审批通过', createdAt:'2026-06-05', syncedAt:'2026-08-21 08:30'},
        procurement:{rate:64, total:15, arrived:9, delayed:2,
          items:[
            {name:'卷式膜元件', supplier:'九天膜技术', plan:'2026-08-15', eta:'2026-08-15', status:'已到货', po:'PO2026070102'},
            {name:'高压泵', supplier:'格兰富(进口)', plan:'2026-08-20', eta:'2026-08-23', status:'延期', po:'PO2026070108'},
            {name:'高压密封件', supplier:'约翰克兰', plan:'2026-08-18', eta:'2026-08-24', status:'延期', po:'PO2026070111'}
          ]},
        delivery:{qc:'未开始', u8Delivery:'未生成', stockOut:'未开始', planShip:'2026-10-10', logistics:'-', received:'-'},
        invoice:{contract:2800000, invoiced:840000, received:840000}},
      { projectId:'p-jh',
        salesOrder:{no:'SO2026040018', status:'已审核', amount:2100000, approveStatus:'审批通过', createdAt:'2026-04-16', syncedAt:'2026-08-21 08:30'},
        procurement:{rate:100, total:12, arrived:12, delayed:0, items:[
          {name:'膜蒸馏组件', supplier:'九天膜技术', plan:'2026-06-10', eta:'2026-06-10', status:'已到货', po:'PO2026050021'}
        ]},
        delivery:{qc:'已通过', u8Delivery:'已生成', stockOut:'已完成', planShip:'2026-08-05', logistics:'皖A·D8821 2026-08-05 发出', received:'客户已签收 2026-08-07'},
        invoice:{contract:2100000, invoiced:1890000, received:1470000}},
      { projectId:'p-rk',
        salesOrder:{no:'SO2025120076', status:'已审核', amount:2600000, approveStatus:'审批通过', createdAt:'2025-12-22', syncedAt:'2026-06-30 18:00'},
        procurement:{rate:100, total:16, arrived:16, delayed:0, items:[]},
        delivery:{qc:'已通过', u8Delivery:'已生成', stockOut:'已完成', planShip:'2026-04-22', logistics:'已送达', received:'客户已签收 2026-04-24'},
        invoice:{contract:2600000, invoiced:2600000, received:2340000}}
    ];

    /* ---------- 项目文件 ---------- */
    const files = [
      {id:uid('f'), projectId:'p-lh', name:'HT2026-0312 销售合同扫描件.pdf', category:'合同', uploader:'王芳', version:'V1.0', time:'2026-06-20'},
      {id:uid('f'), projectId:'p-lh', name:'联合制药脱水需求确认书.docx', category:'客户需求', uploader:'王芳', version:'V2.0', time:'2026-06-12'},
      {id:uid('f'), projectId:'p-lh', name:'渗透汽化成套技术方案.pdf', category:'技术方案', uploader:'李工', version:'V3.1', time:'2026-06-28'},
      {id:uid('f'), projectId:'p-lh', name:'工艺流程图(PID).dwg', category:'设计文件', uploader:'李工', version:'V2.0', time:'2026-07-09'},
      {id:uid('f'), projectId:'p-lh', name:'设备总装图.dwg', category:'设计文件', uploader:'李工', version:'V1.2', time:'2026-07-24'},
      {id:uid('f'), projectId:'p-lh', name:'膜组件采购技术协议.pdf', category:'采购文件', uploader:'采购王工', version:'V1.0', time:'2026-07-30'},
      {id:uid('f'), projectId:'p-lh', name:'焊接工艺卡.pdf', category:'生产文件', uploader:'生产部王工', version:'V1.0', time:'2026-08-12'},
      {id:uid('f'), projectId:'p-jh', name:'出厂检验报告.pdf', category:'质检报告', uploader:'质检李工', version:'V1.0', time:'2026-08-01'},
      {id:uid('f'), projectId:'p-jh', name:'发货清单.pdf', category:'发货文件', uploader:'物流赵工', version:'V1.0', time:'2026-08-05'},
      {id:uid('f'), projectId:'p-rk', name:'验收报告.pdf', category:'验收文件', uploader:'张伟', version:'V1.0', time:'2026-06-12'},
      {id:uid('f'), projectId:'p-rk', name:'现场安装记录.docx', category:'现场文件', uploader:'安装队周工', version:'V1.0', time:'2026-05-22'}
    ];

    /* ---------- 一线反馈 ---------- */
    const feedbacks = [
      {id:uid('fb'), projectId:'p-yd', user:'张伟', time:'2026-08-16', content:'换膜项目不需要"设备设计"节点,建议模板默认去掉。', status:'已采纳'},
      {id:uid('fb'), projectId:'p-lw', user:'刘洋', time:'2026-08-14', content:'售后项目"现场确认"和"问题确认"可以合并为一个节点。', status:'待评估'},
      {id:uid('fb'), projectId:'p-my', user:'陈晨', time:'2026-08-11', content:'改造项目建议增加"客户停车窗口确认"节点,避免施工队空等。', status:'待评估'}
    ];

    /* ---------- 项目复盘 ---------- */
    const reviews = [
      { projectId:'p-rk', result:'按期交付并通过验收(延期2天)', planVsActual:'计划 2026-06-10,实际 2026-06-12,延期2天',
        costVs:'目标成本 ¥172万,实际 ¥169.8万,节约 ¥2.2万',
        quality:'过程检发现支架尺寸偏差,48小时内整改复检通过;出厂检一次通过',
        risks:'现场蒸汽条件不足导致调试等待2天',
        customer:'客户对装备运行稳定性满意,溶剂回收率达标',
        good:'设计与采购并行推进,整体周期压缩5天;质量问题闭环速度快',
        improve:'发货前现场条件确认不到位,导致现场等待',
        lesson:'类似项目发货前必须确认蒸汽、电力、空间、吊装条件', reviewedBy:'张伟', reviewedAt:'2026-06-20'}
    ];

    const lessons = [
      {id:uid('ls'), projectId:'p-rk', problem:'客户现场蒸汽条件不足', impact:'调试延期2天', solution:'提前增加现场条件确认清单', lesson:'以后类似项目在发货前必须确认蒸汽、电力、空间、吊装条件。'}
    ];

    return {
      version:DB_VERSION, today:TODAY,
      me:{name:'张伟', role:'项目负责人'},
      customers:customers, opportunities:opportunities, contracts:contracts,
      templates:templates, projects:projects, tasks:tasks, risks:risks,
      checks:checks, qualityIssues:qualityIssues, costs:costs, erp:erp,
      files:files, feedbacks:feedbacks, reviews:reviews, lessons:lessons,
      noticesRead:[]
    };
  }

  /* ---------- DB 接口 ---------- */
  const DB = {
    data:null,
    load(){
      try{
        const raw = localStorage.getItem(DB_KEY);
        if(raw){
          const data = JSON.parse(raw);
          if(data && data.version === DB_VERSION){ this.data = data; return; }
        }
      }catch(e){}
      this.data = seed();
      this.save();
    },
    save(){ try{ localStorage.setItem(DB_KEY, JSON.stringify(this.data)); }catch(e){} },
    reset(){ this.data = seed(); this.save(); },
    /* 集合操作 */
    all(coll){ return this.data[coll] || []; },
    get(coll, id){ return (this.data[coll]||[]).find(x=>x.id===id); },
    insert(coll, obj){ this.data[coll].push(obj); this.save(); return obj; },
    update(coll, id, patch){
      const it = this.get(coll, id);
      if(it){ Object.assign(it, patch); this.save(); }
      return it;
    },
    /* 项目辅助 */
    projectCost(pid){ return this.data.costs.find(c=>c.projectId===pid); },
    projectErp(pid){ return this.data.erp.find(e=>e.projectId===pid); },
    projectReview(pid){ return this.data.reviews.find(r=>r.projectId===pid); },
    projectTasks(pid){ return this.data.tasks.filter(t=>t.projectId===pid); },
    projectRisks(pid){ return this.data.risks.filter(r=>r.projectId===pid); },
    projectFiles(pid){ return this.data.files.filter(f=>f.projectId===pid); },
    projectChecks(pid){ return this.data.checks.filter(c=>c.projectId===pid); },
    projectQIssues(pid){ return this.data.qualityIssues.filter(q=>q.projectId===pid); },
    nodeOf(p, key){ return p.nodes.find(n=>n.key===key); },
    stageName(p){
      const act = p.nodes.filter(n=>n.status==='active').map(n=>n.name);
      if(act.length) return act.join('/');
      const next = p.nodes.find(n=>n.status==='pending'||n.status==='blocked'||n.status==='delayed');
      if(p.status==='completed') return this.lifecycle(p);
      return next? next.name : '待启动';
    },
    bucketOf(p){
      const act = p.nodes.find(n=>n.status==='active');
      const n = act || p.nodes.find(x=>x.status==='pending'||x.status==='delayed'||x.status==='blocked');
      if(p.status==='completed') return '验收';
      return n? n.bucket : '项目启动';
    },
    progress(p){
      const tot = p.nodes.reduce((s,n)=>s+(n.status==='skipped'?0:n.w),0) || 100;
      let done = 0;
      p.nodes.forEach(n=>{ if(n.status==='done') done+=n.w; else if(n.status==='skipped'){} else if(n.status==='active') done+=n.w*0.4; });
      return Math.min(99, Math.round(done/tot*100)) === 99 && p.status==='completed' ? 100 : Math.min(100, Math.round(done/tot*100));
    },
    /* ---------- 三层状态派生:A执行状态 / B验收状态 / C售后·结项状态 ---------- */
    /* 项目级不显示笼统"已完成";最终结项 = 安装调试完成 + 验收合格 + 售后期满(或不适用售后) */
    closureFinal(p){
      const cl = p.closure || {};
      if(cl.final) return true;
      const ok = s=>s && s.status==='已完成';
      const na = s=>s && s.status==='不适用';
      return ok(cl.install) && ok(cl.accept) && (ok(cl.afterSales) || na(cl.afterSales));
    },
    execStatus(p){
      const cl = p.closure || {};
      if(cl.install && cl.install.status==='已完成') return '安装/调试完成';
      if(cl.install && cl.install.status==='进行中') return '安装调试中';
      const act = p.nodes.filter(n=>n.status==='active').map(n=>n.name);
      return act.length ? '执行中 · '+act.join('/') : '执行中';
    },
    acceptStatus(p){
      const cl = p.closure || {};
      if(cl.accept && cl.accept.status==='已完成') return '验收合格';
      return '待验收';
    },
    afterSalesStatus(p){
      const cl = p.closure || {};
      if(cl.afterSales && cl.afterSales.status==='不适用') return '不适用';
      if(this.closureFinal(p)) return '售后期满 · 已结项';
      if(cl.afterSales && cl.afterSales.status==='进行中') return '售后期';
      return '未进入售后';
    },
    lifecycle(p){
      const cl = p.closure || {};
      if(this.closureFinal(p)) return '已结项';
      if(cl.accept && cl.accept.status==='已完成') return '售后期';
      if(cl.install && cl.install.status==='已完成') return '待验收';
      return '执行中';
    },
    currentMilestone(p){
      const ms = p.milestones || [];
      return ms.find(m=>m.status==='进行中'||m.status==='存在问题') || ms.find(m=>m.status==='待开始') || null;
    },
    gradeTagText(p){ return p.grade ? p.grade+'级项目' : ''; }
  };

  window.DB = DB;
  window.MS_ORDER = MS_ORDER;
  window.MS_NAME = MS_NAME;
  window.MS_TYPE = MS_TYPE;
  window.uid = uid;
  window.esc = esc;
  window.fmtMoney = fmtMoney;
  window.dShort = dShort;
  window.daysBetween = daysBetween;
  DB.load();
})();
