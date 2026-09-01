# CRM客户关系管理模块

<cite>
**本文引用的文件**
- [index.html](file://index.html)
- [app.js](file://js/app.js)
- [router.js](file://js/router.js)
- [ui.js](file://js/ui.js)
- [db.js](file://js/db.js)
- [crm.js](file://js/crm.js)
- [pcs.js](file://js/pcs.js)
- [project.js](file://js/project.js)
</cite>

## 目录
1. [简介](#简介)
2. [项目结构](#项目结构)
3. [核心组件](#核心组件)
4. [架构总览](#架构总览)
5. [详细组件分析](#详细组件分析)
6. [依赖关系分析](#依赖关系分析)
7. [性能与可用性](#性能与可用性)
8. [故障排查指南](#故障排查指南)
9. [结论](#结论)
10. [附录：API调用示例与最佳实践](#附录api调用示例与最佳实践)

## 简介
本模块为CRM（客户关系管理）与PCS（项目执行中心）一体化原型，覆盖工作台、客户管理、销售管理（商机与合同）、合同详情及“CRM到PCS”自动转换等核心能力。数据通过本地存储持久化，提供演示数据与交互流程，便于快速验证业务闭环。

## 项目结构
- 入口页面：index.html 引入样式与脚本，挂载侧边栏、主内容区与底部导航。
- 路由与框架：router.js 实现Hash路由；app.js 注册路由并渲染导航与页面。
- UI组件：ui.js 提供弹窗、抽屉、提示、确认、进度条等通用UI能力。
- 数据层：db.js 维护本地数据集合（客户、商机、合同、模板、项目、任务、风险、质量、成本、ERP、文件、复盘、经验等），并提供CRUD与辅助方法。
- 业务模块：
  - crm.js：工作台、客户列表与详情、销售（商机/合同）、合同详情与转入PCS。
  - pcs.js：项目总览、项目列表、我的项目、执行视图、风险问题、质量管理、复盘。
  - project.js：项目详情页（概览、计划、成本、质量、风险、ERP、文件、复盘）与节点操作。

```mermaid
graph TB
A["index.html"] --> B["app.js<br/>路由注册/导航渲染"]
B --> C["router.js<br/>Hash路由分发"]
B --> D["crm.js<br/>工作台/客户/销售/合同"]
B --> E["pcs.js<br/>项目总览/列表/执行/风险/质量/复盘"]
B --> F["project.js<br/>项目详情/节点操作"]
D --> G["db.js<br/>本地数据层"]
E --> G
F --> G
D --> H["ui.js<br/>弹窗/提示/徽标/进度"]
E --> H
F --> H
```

**图表来源**
- [index.html:1-28](file://index.html#L1-L28)
- [app.js:1-84](file://js/app.js#L1-L84)
- [router.js:1-40](file://js/router.js#L1-L40)
- [crm.js:1-268](file://js/crm.js#L1-L268)
- [pcs.js:1-399](file://js/pcs.js#L1-L399)
- [project.js:1-629](file://js/project.js#L1-L629)
- [db.js:1-537](file://js/db.js#L1-L537)
- [ui.js:1-123](file://js/ui.js#L1-L123)

**章节来源**
- [index.html:1-28](file://index.html#L1-L28)
- [app.js:1-84](file://js/app.js#L1-L84)

## 核心组件
- 数据层 DB：封装 localStorage 的读写、种子数据初始化、集合查询与项目辅助计算（阶段名称、进度、桶分类等）。
- 路由 Router：解析 hash 路径与查询参数，匹配路由并调用对应处理器。
- UI 组件：统一弹窗、抽屉、Toast、确认框、状态徽标、进度条等。
- CRM 模块：工作台KPI、客户档案、销售漏斗、商机与合同列表、合同详情与转入PCS。
- PCS 模块：项目总览、项目列表筛选、执行甘特、风险问题、质量管理、复盘与经验沉淀。
- Project 模块：项目详情多Tab、节点时间轴与操作（完成/跳过/修改计划/调整负责人/备注）、质量门禁、质量问题整改与复检。

**章节来源**
- [db.js:1-537](file://js/db.js#L1-L537)
- [router.js:1-40](file://js/router.js#L1-L40)
- [ui.js:1-123](file://js/ui.js#L1-L123)
- [crm.js:1-268](file://js/crm.js#L1-L268)
- [pcs.js:1-399](file://js/pcs.js#L1-L399)
- [project.js:1-629](file://js/project.js#L1-L629)

## 架构总览
系统采用前端单页应用模式：
- 路由层根据 Hash 变化触发页面渲染。
- 业务模块读取/写入 DB 数据，并通过 UI 组件进行交互。
- 数据持久化在浏览器 localStorage，支持一键重置演示数据。

```mermaid
sequenceDiagram
participant U as "用户"
participant R as "Router"
participant A as "App(路由注册)"
participant M as "CRM/PCS/Project"
participant D as "DB"
participant UI as "UI组件"
U->>R : 点击导航/链接
R->>A : dispatch()
A->>M : 调用对应页面函数(mount)
M->>D : 读取/写入数据
M->>UI : 弹出/提示/徽标/进度
UI-->>U : 反馈交互结果
```

**图表来源**
- [router.js:1-40](file://js/router.js#L1-L40)
- [app.js:57-83](file://js/app.js#L57-L83)
- [crm.js:8-54](file://js/crm.js#L8-L54)
- [pcs.js:36-119](file://js/pcs.js#L36-L119)
- [project.js:12-33](file://js/project.js#L12-L33)
- [db.js:477-537](file://js/db.js#L477-L537)
- [ui.js:7-36](file://js/ui.js#L7-L36)

## 详细组件分析

### 工作台
- 功能要点：展示在管客户数、跟进中商机数、已签合同数、在执行项目数、合同总金额；经营提醒；今日重点；简化销售漏斗。
- 数据流：从 DB 读取 customers/opportunities/contracts/projects，计算运行中项目与金额汇总，渲染KPI与列表。
- 交互：点击提醒或条目跳转至对应路由（如合同、销售、PCS复盘等）。

**章节来源**
- [crm.js:8-54](file://js/crm.js#L8-L54)
- [db.js:75-473](file://js/db.js#L75-L473)

### 客户管理
- 列表：展示客户名称、编号、行业、等级、关键联系人、负责人；点击进入详情。
- 详情：基本信息、业务概览（商机/合同/PCS项目数量），以及关联的合同与项目卡片。
- 数据流：DB.all('customers') 与按 customerId 过滤的 contracts/projects/opportunities。

**章节来源**
- [crm.js:57-103](file://js/crm.js#L57-L103)
- [db.js:477-537](file://js/db.js#L477-L537)

### 销售管理（商机与合同）
- 商机列表：编号、名称、客户、预计金额、阶段、负责人、预计成交日期。
- 合同列表：编号、名称、客户、金额、签约日期、交期、状态、是否已转入PCS。
- 数据流：DB.all('opportunities'/'contracts')，结合 custName 映射客户名。

**章节来源**
- [crm.js:106-128](file://js/crm.js#L106-L128)
- [db.js:75-473](file://js/db.js#L75-L473)

### 合同详情与“CRM→PCS”转换
- 合同详情：展示合同信息、需求与方案沉淀、CRM关联（商机/招投标）。
- 转入PCS：选择项目模板，自动生成项目与节点，回填合同与客户信息，更新合同状态并跳转至项目详情。

```mermaid
sequenceDiagram
participant U as "用户"
participant C as "CRM.contractDetail"
participant T as "transferToPCS"
participant D as "DB"
participant UI as "UI"
U->>C : 打开合同详情
C->>D : 获取合同/客户
C->>UI : 渲染详情+按钮
U->>C : 点击“转入PCS”
C->>T : 打开模板选择弹窗
T->>D : 读取模板列表
U->>T : 选择模板/填写负责人
T->>D : 插入新项目(含节点)、更新合同状态
T->>UI : 提示成功
T-->>U : 跳转至项目详情
```

**图表来源**
- [crm.js:131-228](file://js/crm.js#L131-L228)
- [db.js:17-72](file://js/db.js#L17-L72)
- [db.js:477-537](file://js/db.js#L477-L537)
- [ui.js:7-36](file://js/ui.js#L7-L36)

**章节来源**
- [crm.js:131-228](file://js/crm.js#L131-L228)
- [db.js:17-72](file://js/db.js#L17-L72)

### PCS项目执行与项目管理
- 项目总览：KPI（执行中、即将交付、延期、存在风险、本月交付额）、阶段分布、经营提醒、重点项目卡片。
- 项目列表：多条件筛选（类型、负责人、当前阶段、客户名称），桌面表格与移动端卡片双视图。
- 执行视图：各项目的迷你甘特图（计划 vs 实际），显示延期天数与健康原因。
- 风险问题：新增/关闭风险与问题，按状态与类别筛选。
- 质量管理：检查记录与质量问题列表，支持登记检查、整改与复检。
- 复盘：已完成项目与复盘摘要、经验沉淀。

```mermaid
flowchart TD
Start(["进入项目总览"]) --> KPI["计算KPI与阶段分布"]
KPI --> Notices["生成经营提醒"]
Notices --> Focus["聚合今日重点(任务/质检待办)"]
Focus --> Cards["渲染重点项目卡片"]
Cards --> End(["完成渲染"])
```

**图表来源**
- [pcs.js:36-119](file://js/pcs.js#L36-L119)

**章节来源**
- [pcs.js:36-399](file://js/pcs.js#L36-L399)

### 项目详情与节点操作
- 概览：总体进度、当前阶段、计划/预计交付、健康度、时间轴、下一步行动、Top风险、质量状态。
- 执行计划：甘特图与节点明细，支持完成/跳过/修改计划/调整负责人/备注。
- 质量门禁：强制节点需登记检查，不通过则生成质量问题并阻塞后续。
- 风险问题：新增风险/问题，支持关闭。
- 成本/ERP/文件/复盘：展示成本构成、异常提示、ERP同步信息、项目文件、复盘与经验。

```mermaid
classDiagram
class Project {
+detail(id, tab)
+riskForm(projectId, kind)
+feedbackForm(projectId)
-tabOverview(p)
-tabPlan(p)
-tabQuality(p)
-tabRisk(p)
-completeNode(p, n)
-skipNode(p, n)
-planNode(p, n)
-ownerNode(p, n)
-noteNode(p, n)
-checkForm(p, gateNode)
-fixIssue(p, qid)
-recheckIssue(p, qid)
}
```

**图表来源**
- [project.js:1-629](file://js/project.js#L1-L629)

**章节来源**
- [project.js:1-629](file://js/project.js#L1-L629)

## 依赖关系分析
- 模块耦合：
  - app.js 依赖 router.js 与 ui.js，负责导航与路由分发。
  - crm.js、pcs.js、project.js 均依赖 db.js 与 ui.js。
  - project.js 还依赖 pcs.js 提供的 miniGantt 与 isLate。
- 数据依赖：
  - CRM 与 PCS 共享同一份 DB 数据，确保合同与项目双向可追溯。
  - PCS 的项目由 CRM 合同转入时创建，保持 fromCRM 标记与关联字段。
- 外部依赖：
  - 无后端依赖，全部使用 localStorage 持久化。
  - 样式依赖 css/app.css。

```mermaid
graph LR
CRM["crm.js"] --> DB["db.js"]
PCS["pcs.js"] --> DB
PROJ["project.js"] --> DB
PROJ --> PCS
APP["app.js"] --> ROUTER["router.js"]
APP --> CRM
APP --> PCS
APP --> PROJ
CRM --> UI["ui.js"]
PCS --> UI
PROJ --> UI
```

**图表来源**
- [app.js:57-83](file://js/app.js#L57-L83)
- [crm.js:1-268](file://js/crm.js#L1-L268)
- [pcs.js:1-399](file://js/pcs.js#L1-L399)
- [project.js:1-629](file://js/project.js#L1-L629)
- [db.js:1-537](file://js/db.js#L1-L537)
- [ui.js:1-123](file://js/ui.js#L1-L123)

**章节来源**
- [app.js:57-83](file://js/app.js#L57-L83)
- [crm.js:1-268](file://js/crm.js#L1-L268)
- [pcs.js:1-399](file://js/pcs.js#L1-L399)
- [project.js:1-629](file://js/project.js#L1-L629)
- [db.js:1-537](file://js/db.js#L1-L537)
- [ui.js:1-123](file://js/ui.js#L1-L123)

## 性能与可用性
- 数据量级：演示数据规模适中，localStorage 读写开销小，适合原型与轻量场景。
- 渲染优化：列表与卡片按需渲染，避免重绘；路由切换仅替换 main 区域。
- 交互体验：统一UI组件保证一致性与可访问性；Toast与Confirm提升操作反馈。
- 可扩展性：模板化项目节点便于扩展新业务类型；DB接口抽象利于替换为真实后端。

[本节为通用指导，无需具体文件引用]

## 故障排查指南
- 无法加载数据：
  - 检查 localStorage 是否被禁用或存储空间不足；可通过“重置演示数据”恢复初始数据。
  - 参考：DB.load/save/reset 逻辑。
- 路由无效：
  - 检查 location.hash 格式是否正确；确认路由已注册。
  - 参考：router.js 的 parse/dispatch 与 app.js 的路由注册。
- 转入PCS失败：
  - 确认合同状态为“已签约”且模板存在；检查模板节点与依赖关系。
  - 参考：crm.js 的 transferToPCS 与 DB.insert/update。
- 节点操作受限：
  - 前置节点未完成时不可完成当前节点；强制质量节点不可跳过。
  - 参考：project.js 的 completeNode/skipNode/checkForm。

**章节来源**
- [db.js:477-537](file://js/db.js#L477-L537)
- [router.js:1-40](file://js/router.js#L1-L40)
- [crm.js:167-228](file://js/crm.js#L167-L228)
- [project.js:268-346](file://js/project.js#L268-L346)

## 结论
本模块以简洁的前端架构实现了CRM到PCS的完整业务闭环：从客户与商机管理，到合同签订与自动转项目，再到项目执行、质量门禁、风险问题与复盘经验沉淀。通过模板化项目节点与统一的DB接口，具备良好的可维护性与扩展性，适合作为高保真原型与业务验证平台。

[本节为总结，无需具体文件引用]

## 附录：API调用示例与最佳实践

### 常用DB接口
- 读取集合：DB.all('customers' | 'opportunities' | 'contracts' | 'projects' | 'templates' | 'risks' | 'checks' | 'tasks' | 'files' | 'reviews' | 'lessons' | 'feedbacks')
- 获取单项：DB.get('contracts', id) / DB.get('projects', id)
- 插入记录：DB.insert('projects', obj) / DB.insert('risks', obj) / DB.insert('checks', obj)
- 更新记录：DB.update('contracts', id, patch) / DB.update('projects', id, patch)
- 项目辅助：
  - DB.stageName(project)：当前阶段名称
  - DB.bucketOf(project)：当前阶段桶
  - DB.progress(project)：整体进度百分比
  - DB.nodeOf(project, key)：节点对象
  - DB.projectTasks(pid) / DB.projectRisks(pid) / DB.projectChecks(pid) / DB.projectFiles(pid) / DB.projectReview(pid)

**章节来源**
- [db.js:477-537](file://js/db.js#L477-L537)

### CRM→PCS转换调用流程
- 入口：CRM.contractDetail → 点击“转入PCS” → transferToPCS
- 步骤：
  1) 读取模板列表并展示选择界面
  2) 用户选择模板与项目负责人
  3) 基于模板生成项目节点实例（含依赖、权重、门限）
  4) 插入新项目并回填合同与客户信息
  5) 更新合同状态为“执行中”，设置 projectId
  6) 提示成功并跳转至项目详情

**章节来源**
- [crm.js:131-228](file://js/crm.js#L131-L228)
- [db.js:17-72](file://js/db.js#L17-L72)

### 项目节点操作API
- 完成节点：completeNode(project, node)
  - 校验前置节点
  - 若为质量门禁，触发 checkForm
  - 否则直接完成并激活下一节点
- 跳过节点：skipNode(project, node)
  - 强制质量节点不可跳过
  - 需要填写跳过原因
- 修改计划：planNode(project, node)
- 调整负责人：ownerNode(project, node)
- 新增备注：noteNode(project, node)
- 质量门禁：checkForm(project, gateNode)
  - 登记检查记录
  - 不通过则生成质量问题并阻塞后续
  - 通过则放行并推进节点

**章节来源**
- [project.js:268-463](file://js/project.js#L268-L463)

### 常见使用场景与最佳实践
- 场景一：从商机到合同再到项目
  - 在销售模块创建商机与合同，合同状态为“已签约”后转入PCS，自动生成项目与节点。
- 场景二：项目执行与质量门禁
  - 在项目执行计划中完成节点；遇到强制质量节点需登记检查，不通过则整改与复检。
- 场景三：风险问题闭环
  - 新增风险/问题，明确概率与影响、应对措施与截止期；处理完成后关闭。
- 场景四：复盘与经验沉淀
  - 项目完成后进行复盘，提炼经验并沉淀至经验库，供后续项目参考。

[本节为通用指导，无需具体文件引用]