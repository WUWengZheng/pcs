# PCS项目执行管理模块

<cite>
**本文引用的文件**
- [index.html](file://index.html)
- [js/app.js](file://js/app.js)
- [js/router.js](file://js/router.js)
- [js/ui.js](file://js/ui.js)
- [js/db.js](file://js/db.js)
- [js/pcs.js](file://js/pcs.js)
- [js/project.js](file://js/project.js)
- [js/project2.js](file://js/project2.js)
- [js/center.js](file://js/center.js)
- [css/app.css](file://css/app.css)
</cite>

## 更新摘要
**变更内容**
- 新增执行中心作为PCS模块的主入口路由 `/pcs`
- 项目总览页面迁移至 `/pcs/overview`
- 新增单项目视角的执行中心功能模块
- 增强样式系统以支持执行中心的卡片式布局和控制面板
- 重构导航结构，支持子菜单和移动端适配

## 目录
1. [简介](#简介)
2. [项目结构](#项目结构)
3. [核心组件](#核心组件)
4. [架构总览](#架构总览)
5. [详细组件分析](#详细组件分析)
6. [依赖关系分析](#依赖关系分析)
7. [性能与优化建议](#性能与优化建议)
8. [故障排查指南](#故障排查指南)
9. [结论](#结论)
10. [附录：模板与扩展机制](#附录模板与扩展机制)

## 简介
本模块为PCS（Project Control System）项目执行管理的前端原型，围绕"项目总览、项目列表、执行跟踪、风险管理、质量管理、项目复盘"等核心能力，提供从项目生命周期到节点进度、质量门禁、风险问题闭环、成本与ERP信息聚合的完整演示。系统采用原生HTML+CSS+JS实现，通过Hash路由驱动页面渲染，数据层基于localStorage持久化，并提供一键重置演示数据的能力。

**最新更新**：新增执行中心功能，提供单项目视角的统一管理界面，支持项目切换、模板调整、下一步行动推荐等功能。

## 项目结构
- 入口页面 index.html 引入样式与脚本，按顺序加载数据层、UI组件、路由、业务模块与启动逻辑
- 路由与导航由 app.js 统一注册，将不同路由映射到具体视图函数
- 数据与模板在 db.js 中集中定义，包含项目模板、种子数据、集合操作与项目辅助方法
- 业务视图集中在 pcs.js（总览/列表/执行/风险/质量/复盘）、project.js（项目详情与节点操作）、project2.js（ERP/文件/复盘扩展）
- **新增** center.js 提供执行中心功能，支持单项目视角的统一管理
- UI 组件 ui.js 提供 modal/drawer/toast/actionSheet/badge/progressBar 等通用交互能力
- 样式 css/app.css 提供响应式布局、卡片、表格、甘特图、时间轴等视觉规范，并新增执行中心专用样式

```mermaid
graph TB
A["index.html"] --> B["js/app.js<br/>导航与路由注册"]
A --> C["js/router.js<br/>Hash路由解析"]
A --> D["js/ui.js<br/>弹窗/提示/徽标/进度条"]
A --> E["js/db.js<br/>数据层与模板/种子数据"]
B --> F["js/pcs.js<br/>总览/列表/执行/风险/质量/复盘"]
B --> G["js/project.js<br/>项目详情/节点操作/质量门禁"]
B --> H["js/project2.js<br/>ERP/文件/复盘扩展"]
B --> I["js/center.js<br/>执行中心(新增)"]
D --> J["css/app.css<br/>全局样式与响应式"]
I --> J
```

**图表来源**
- [index.html:1-29](file://index.html#L1-L29)
- [js/app.js:1-86](file://js/app.js#L1-L86)
- [js/router.js:1-40](file://js/router.js#L1-L40)
- [js/ui.js:1-123](file://js/ui.js#L1-L123)
- [js/db.js:1-537](file://js/db.js#L1-L537)
- [js/pcs.js:1-399](file://js/pcs.js#L1-L399)
- [js/project.js:1-629](file://js/project.js#L1-L629)
- [js/project2.js:1-190](file://js/project2.js#L1-L190)
- [js/center.js:1-266](file://js/center.js#L1-L266)
- [css/app.css:1-470](file://css/app.css#L1-L470)

**章节来源**
- [index.html:1-29](file://index.html#L1-L29)
- [js/app.js:1-86](file://js/app.js#L1-L86)

## 核心组件
- 数据层 DB：提供本地存储读写、集合CRUD、项目辅助计算（进度、阶段名称、桶分类），并内置项目模板与种子数据
- 路由与导航 Router/App：解析Hash路由，维护侧边栏与底部导航，分发到各业务模块
- 视图模块 PCS：项目总览、项目列表、我的项目、项目执行、风险问题、质量管理、项目复盘
- **新增** 执行中心 Center：单项目视角的统一管理界面，支持项目切换、模板调整、下一步行动推荐、质量控制等
- 项目详情 Project：项目摘要头、Tabs（概览/计划/成本/质量/风险/ERP/文件/复盘）、节点操作（完成/跳过/修改计划/调整负责人/备注）、质量门禁登记与整改复检
- 扩展模块 Project2：ERP执行信息展示（U8模拟）、项目文件管理（轻量分类）、项目复盘表单与经验沉淀
- UI 组件：modal/drawer/toast/actionSheet/confirm、badge状态徽标、progressBar进度条

**章节来源**
- [js/db.js:16-72](file://js/db.js#L16-L72)
- [js/db.js:476-527](file://js/db.js#L476-L527)
- [js/router.js:1-40](file://js/router.js#L1-L40)
- [js/app.js:3-86](file://js/app.js#L3-L86)
- [js/pcs.js:1-399](file://js/pcs.js#L1-L399)
- [js/center.js:1-266](file://js/center.js#L1-L266)
- [js/project.js:1-629](file://js/project.js#L1-L629)
- [js/project2.js:1-190](file://js/project2.js#L1-L190)
- [js/ui.js:1-123](file://js/ui.js#L1-L123)

## 架构总览
系统采用"视图-路由-数据"三层分离：
- 视图层：app.js 负责导航与挂载；pcs.js 与 project.js/project2.js/center.js 负责页面内容与交互
- 路由层：router.js 解析路径与查询参数，app.js 注册路由处理器
- 数据层：db.js 封装 localStorage 存取、模板生成、项目辅助计算

```mermaid
sequenceDiagram
participant U as "用户"
participant R as "Router"
participant A as "App(路由注册)"
participant V as "视图模块(PCS/Project/Center)"
participant D as "DB(数据层)"
U->>R : 点击链接/改变Hash
R->>A : dispatch()
A->>V : 调用对应视图函数(mount)
V->>D : 读取/更新项目、任务、风险、质量等
D-->>V : 返回数据
V-->>U : 渲染页面/弹出确认/提示
```

**图表来源**
- [js/router.js:9-38](file://js/router.js#L9-L38)
- [js/app.js:58-82](file://js/app.js#L58-L82)
- [js/db.js:476-527](file://js/db.js#L476-L527)

## 详细组件分析

### 执行中心（新增功能）
**更新** 新增执行中心作为PCS模块的主入口，提供单项目视角的统一管理界面

- **项目切换**：支持在执行中心内快速切换不同的执行中项目
- **模板调整**：可动态调整项目模板，自动重置节点计划
- **控制条**：显示进度管控、成本管控、质量管控三个关键指标
- **当前节点横幅**：突出显示当前进行中的节点及后续待办事项
- **下一步行动**：智能推荐优先级最高的待处理事项
- **执行节点时间线**：可视化展示项目节点状态和进度
- **风险与问题闭环**：统一管理风险和问题的发现、处理、关闭流程
- **质量门禁**：强制质量控制节点的执行状态监控
- **一线反馈**：收集和处理来自一线的改进建议

```mermaid
flowchart TD
Start(["进入执行中心"]) --> Load["加载执行中项目"]
Load --> Header["渲染项目头部信息"]
Header --> Control["显示控制条(进度/成本/质量)"]
Control --> Banner["显示当前节点横幅"]
Banner --> NextActions["生成下一步行动推荐"]
NextActions --> Nodes["渲染执行节点时间线"]
Nodes --> Risks["显示风险与问题列表"]
Risks --> Quality["显示质量门禁状态"]
Quality --> Feedback["显示一线反馈"]
Feedback --> End(["结束"])
```

**图表来源**
- [js/center.js:253-262](file://js/center.js#L253-L262)

**章节来源**
- [js/center.js:1-266](file://js/center.js#L1-L266)

### 项目总览（Dashboard）
**更新** 项目总览现已迁移至 `/pcs/overview` 路由

- KPI指标：在执行项目数、即将交付、延期项目、存在风险、本月计划交付金额
- 经营提醒：聚合延期风险、关键物料延期、过程检未通过/待执行、成本超支、现场条件未确认等
- 阶段分布：统计各阶段项目数量，支持跳转筛选
- 今日重点：汇总待办任务与待检查项，按截止日期排序

```mermaid
flowchart TD
Start(["进入项目总览 /pcs/overview"]) --> Load["加载执行中项目"]
Load --> KPI["计算KPI与提醒"]
KPI --> StageDist["统计阶段分布"]
StageDist --> Focus["聚合今日重点(任务/检查)"]
Focus --> Render["渲染看板/卡片/提醒"]
Render --> End(["结束"])
```

**图表来源**
- [js/pcs.js:35-119](file://js/pcs.js#L35-L119)

**章节来源**
- [js/pcs.js:35-119](file://js/pcs.js#L35-L119)

### 项目列表与筛选
- 支持按"全部/我负责的/执行中/存在风险/延期/即将交付/已完成"快速筛选
- 高级筛选：项目类型、项目负责人、当前阶段、客户名称模糊搜索
- 桌面表格与移动端卡片双视图，点击行进入项目详情

```mermaid
flowchart TD
S(["打开项目列表 /pcs/projects"]) --> Filters["应用筛选条件"]
Filters --> List["过滤项目集合"]
List --> View{"设备/移动"}
View --> |桌面| Table["渲染表格"]
View --> |移动| Cards["渲染卡片"]
Table --> Click["点击行跳转详情"]
Cards --> Click
Click --> End(["结束"])
```

**图表来源**
- [js/pcs.js:121-205](file://js/pcs.js#L121-L205)

**章节来源**
- [js/pcs.js:121-205](file://js/pcs.js#L121-L205)

### 项目执行（简化甘特）
- 展示各项目关键阶段的计划与实际对比，标注延期与今日线
- 点击项目卡片进入"执行计划"Tab进行节点操作

```mermaid
flowchart TD
Enter(["进入执行页 /pcs/exec"]) --> Projects["获取执行中项目"]
Projects --> Gantt["渲染迷你甘特(计划vs实际)"]
Gantt --> Delayed{"是否延期?"}
Delayed --> |是| Warn["显示预计延期天数与原因"]
Delayed --> |否| Next["继续"]
Warn --> Next
Next --> Click["点击项目进入详情"]
Click --> End(["结束"])
```

**图表来源**
- [js/pcs.js:212-259](file://js/pcs.js#L212-L259)

**章节来源**
- [js/pcs.js:212-259](file://js/pcs.js#L212-L259)

### 项目详情与节点进度跟踪
- 顶部摘要：项目名称、阶段、进度、合同金额、计划/预计交付、风险状态
- Tabs：概览/执行计划/成本/质量/风险问题/ERP执行/项目文件/项目复盘
- 节点操作：
  - 完成节点：校验前置节点；若为强制质量节点则触发质量门禁登记；完成后自动激活下一节点；验收节点完成时项目标记为已完成
  - 跳过节点：仅非强制质量节点可跳过，需填写原因
  - 修改计划/调整负责人/新增备注：通过模态框编辑并保存
- 进度计算：根据节点权重与状态计算总体进度，区分进行中按40%折算

```mermaid
flowchart TD
Open(["打开项目详情"]) --> TabPlan["切换到执行计划"]
TabPlan --> NodeOps["节点操作按钮绑定"]
NodeOps --> Complete{"点击完成节点?"}
Complete --> |是| PreCheck["校验前置节点"]
PreCheck --> Gate{"是否强制质量节点?"}
Gate --> |是| QC["打开质量门禁登记"]
Gate --> |否| Confirm["确认完成"]
Confirm --> Update["更新节点状态/时间/激活下一节点"]
QC --> SubmitQC["提交检查结果"]
SubmitQC --> Update
Update --> Refresh["刷新详情页"]
Refresh --> End(["结束"])
```

**图表来源**
- [js/project.js:12-33](file://js/project.js#L12-L33)
- [js/project.js:268-295](file://js/project.js#L268-L295)
- [js/project.js:297-346](file://js/project.js#L297-L346)
- [js/db.js:521-526](file://js/db.js#L521-L526)

**章节来源**
- [js/project.js:12-33](file://js/project.js#L12-L33)
- [js/project.js:268-346](file://js/project.js#L268-L346)
- [js/db.js:521-526](file://js/db.js#L521-L526)

### 质量管理（质量门禁与问题闭环）
- 质量检查记录：过程检/出厂检/现场检，支持"待检查/通过/不通过/有条件通过"
- 质量问题：发现→整改→复检→解决的全流程；不通过自动生成质量问题并回退节点至active以便整改后放行
- 表单验证：必填字段校验（如检查节点、整改措施），失败时提示并阻止提交

```mermaid
sequenceDiagram
participant U as "用户"
participant P as "Project(质量Tab)"
participant D as "DB"
U->>P : 登记质量检查
P->>D : 插入/更新检查记录
alt 结果=不通过
P->>D : 创建质量问题(待处理)
P->>D : 回退节点至active
P-->>U : 提示需整改后复检
else 结果=通过/有条件通过
P->>D : 更新节点为done/推进下一节点
P-->>U : 提示门禁已放行
end
```

**图表来源**
- [js/project.js:348-414](file://js/project.js#L348-L414)
- [js/project.js:416-463](file://js/project.js#L416-L463)
- [js/project.js:465-498](file://js/project.js#L465-L498)

**章节来源**
- [js/project.js:348-463](file://js/project.js#L348-L463)
- [js/project.js:465-498](file://js/project.js#L465-L498)

### 风险与问题管理
- 风险（可能发生）与问题（已经发生）统一管理，支持概率/影响评估、应对措施、截止期、状态流转
- 列表页支持按类型/状态/类别筛选，支持关闭事项（确认后更新状态）
- 新增风险/问题表单：标题必填，自动关联项目，默认负责人为当前用户

```mermaid
flowchart TD
RStart(["打开风险问题页 /pcs/risks"]) --> Filter["选择筛选条件"]
Filter --> List["渲染风险/问题列表"]
List --> Add{"新增风险/问题?"}
Add --> |是| Form["填写表单(标题/类别/概率/影响/措施/截止)"]
Form --> Save["保存到DB并刷新"]
List --> Close{"关闭事项?"}
Close --> |是| Confirm["确认关闭"]
Confirm --> Update["更新状态为已关闭"]
Save --> End(["结束"])
Update --> End
```

**图表来源**
- [js/pcs.js:262-316](file://js/pcs.js#L262-L316)
- [js/project.js:521-551](file://js/project.js#L521-L551)

**章节来源**
- [js/pcs.js:262-316](file://js/pcs.js#L262-L316)
- [js/project.js:521-551](file://js/project.js#L521-L551)

### ERP执行（U8模拟）
- 只读聚合销售订单、采购与物料、发货出库、开票回款等信息，标注数据来源为U8
- 采购明细行可点击查看对应U8采购订单（模拟抽屉展示）
- 回款进度以进度条可视化

```mermaid
flowchart TD
ERPOpen(["进入ERP执行Tab"]) --> Load["读取项目ERP数据"]
Load --> ShowSO["展示销售订单信息"]
ShowSO --> Procurement["展示采购与物料汇总/明细"]
Procurement --> Delivery["展示发货与出库状态"]
Delivery --> Invoice["展示开票与回款进度"]
Invoice --> End(["结束"])
```

**图表来源**
- [js/project2.js:7-69](file://js/project2.js#L7-L69)
- [js/project2.js:160-176](file://js/project2.js#L160-L176)

**章节来源**
- [js/project2.js:7-69](file://js/project2.js#L7-L69)
- [js/project2.js:160-176](file://js/project2.js#L160-L176)

### 项目文件管理
- 按业务阶段分类（合同/客户需求/技术方案/设计文件/采购文件/生产文件/质检报告/发货文件/现场文件/验收文件）
- 支持上传文件（模拟），记录上传者、版本、时间

**章节来源**
- [js/project2.js:71-88](file://js/project2.js#L71-L88)
- [js/project2.js:140-157](file://js/project2.js#L140-L157)

### 项目复盘与经验沉淀
- 项目完成后进入复盘，支持填写结果、交付对比、成本对比、质量/风险回顾、客户反馈、改进点与经验
- 复盘内容可沉淀为经验库条目，便于后续复用

**章节来源**
- [js/project2.js:90-138](file://js/project2.js#L90-L138)
- [js/pcs.js:355-395](file://js/pcs.js#L355-L395)

## 依赖关系分析
- 视图依赖：app.js 注册路由并调用 pcs.js/project.js/project2.js/center.js 的视图函数
- 数据依赖：所有视图通过 window.DB 访问数据集合与辅助方法
- UI依赖：视图使用 window.UI 提供的弹窗、提示、徽标、进度条等
- 样式依赖：所有界面元素遵循 css/app.css 的类名与响应式规则

```mermaid
graph LR
App["app.js"] --> Router["router.js"]
App --> PCS["pcs.js"]
App --> Proj["project.js"]
App --> Proj2["project2.js"]
App --> Center["center.js(新增)"]
PCS --> DB["db.js"]
Proj --> DB
Proj2 --> DB
Center --> DB
PCS --> UI["ui.js"]
Proj --> UI
Proj2 --> UI
Center --> UI
All["所有视图"] --> CSS["css/app.css"]
```

**图表来源**
- [js/app.js:58-82](file://js/app.js#L58-L82)
- [js/router.js:1-40](file://js/router.js#L1-L40)
- [js/db.js:476-527](file://js/db.js#L476-L527)
- [js/ui.js:1-123](file://js/ui.js#L1-L123)

**章节来源**
- [js/app.js:58-82](file://js/app.js#L58-L82)
- [js/router.js:1-40](file://js/router.js#L1-L40)
- [js/db.js:476-527](file://js/db.js#L476-L527)
- [js/ui.js:1-123](file://js/ui.js#L1-L123)

## 性能与优化建议
- 数据缓存与懒加载：当前为单页原型，数据量较小；未来可扩展分页与按需加载
- DOM操作优化：批量更新节点时使用DocumentFragment或虚拟DOM思路减少重绘
- 事件委托：对动态生成的列表项使用事件委托降低内存占用
- 计算复杂度：进度与阶段统计在大数据集下可考虑索引或预计算缓存
- 本地存储限制：localStorage容量有限，注意清理冗余数据或迁移至IndexedDB

[本节为通用指导，不直接分析具体文件]

## 故障排查指南
- 路由无法跳转：检查 location.hash 是否正确，确认 Router.on 已注册对应路径
- **新增** 执行中心空白：检查是否有执行中项目，若无则显示空状态提示
- 数据为空：确认 DB.load 已执行且 localStorage 中存在有效数据；必要时使用"重置演示数据"恢复初始值
- 节点操作无效：检查前置节点是否完成、是否为强制质量节点；查看 toast 提示信息定位问题
- 质量门禁异常：确认检查节点名称一致，结果选择不正确会导致质量问题生成或节点推进失败
- 样式错乱：确认 css/app.css 正常加载，类名拼写无误，响应式断点是否符合预期

**章节来源**
- [js/router.js:9-38](file://js/router.js#L9-L38)
- [js/center.js:253-256](file://js/center.js#L253-L256)
- [js/db.js:476-488](file://js/db.js#L476-L488)
- [js/project.js:268-346](file://js/project.js#L268-L346)
- [js/project.js:348-414](file://js/project.js#L348-L414)
- [css/app.css:287-323](file://css/app.css#L287-L323)

## 结论
PCS项目执行管理模块以清晰的分层与模块化设计，实现了从项目总览到执行跟踪、风险问题闭环、质量门禁与复盘的完整流程。**新增的执行中心功能**提供了单项目视角的统一管理界面，增强了项目的可操作性和用户体验。通过模板驱动的节点体系与严格的前置校验，保障了项目执行的规范性与可控性。结合ERP与成本信息的聚合展示，为项目管理提供了全面的决策依据。

[本节为总结性内容，不直接分析具体文件]

## 附录：模板与扩展机制
- 项目模板：内置大型装备项目、换膜/改造项目、售后服务项目三类模板，定义阶段节点、权重、依赖与是否强制质量节点
- 模板实例化：根据模板生成项目节点实例，支持覆盖初始状态、计划与实际时间、负责人与备注
- **新增** 模板调整：执行中心支持运行时调整项目模板，自动重置节点计划
- 自定义扩展：
  - 新增模板：在模板数组中添加新模板定义，并在项目创建时引用
  - 新增阶段/桶：扩展BUCKETS数组与阶段分布统计逻辑
  - 新增字段：在节点或项目对象中增加字段，并在相关视图与计算逻辑中适配
  - 集成外部系统：在ERP/成本/文件等模块中对接真实接口，替换模拟数据

**章节来源**
- [js/db.js:16-72](file://js/db.js#L16-L72)
- [js/db.js:74-474](file://js/db.js#L74-L474)
- [js/pcs.js:4-5](file://js/pcs.js#L4-L5)
- [js/center.js:171-191](file://js/center.js#L171-L191)