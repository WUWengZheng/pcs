# UI组件架构

<cite>
**本文引用的文件**
- [index.html](file://index.html)
- [css/app.css](file://css/app.css)
- [js/ui.js](file://js/ui.js)
- [js/router.js](file://js/router.js)
- [js/app.js](file://js/app.js)
- [js/pcs.js](file://js/pcs.js)
- [js/project.js](file://js/project.js)
- [js/crm.js](file://js/crm.js)
- [js/db.js](file://js/db.js)
</cite>

## 目录
1. [引言](#引言)
2. [项目结构](#项目结构)
3. [核心组件](#核心组件)
4. [架构总览](#架构总览)
5. [详细组件分析](#详细组件分析)
6. [依赖关系分析](#依赖关系分析)
7. [性能与可维护性](#性能与可维护性)
8. [故障排查指南](#故障排查指南)
9. [结论](#结论)
10. [附录：使用示例与扩展指南](#附录：使用示例与扩展指南)

## 引言
本文件面向PCS项目管理系统的UI组件架构，聚焦于组件化设计原则、可复用组件库与样式系统。文档详细说明模态框、抽屉、提示框等核心组件的实现原理与API接口；解释CSS变量体系、主题定制与响应式设计策略；并文档化组件状态管理、事件处理与生命周期管理。同时提供组件组合模式、样式隔离与性能优化建议，以及使用示例、自定义扩展指南和集成最佳实践。

## 项目结构
- 入口页面通过HTML挂载全局容器与脚本，统一引入样式与模块脚本。
- 样式集中在单一CSS文件中，采用CSS变量定义主题与布局常量，并通过媒体查询实现响应式适配。
- JS按职责拆分：UI组件、路由、应用框架、业务模块（CRM/PCS/Project）与数据层（DB）。

```mermaid
graph TB
A["index.html<br/>挂载根容器与脚本"] --> B["css/app.css<br/>全局样式与主题变量"]
A --> C["js/router.js<br/>Hash路由"]
A --> D["js/app.js<br/>导航/路由注册/启动"]
D --> E["js/crm.js<br/>CRM页面模块"]
D --> F["js/pcs.js<br/>PCS页面模块"]
D --> G["js/project.js<br/>项目详情与交互"]
D --> H["js/ui.js<br/>UI组件库"]
D --> I["js/db.js<br/>本地数据层"]
```

**图表来源**
- [index.html:1-28](file://index.html#L1-L28)
- [js/app.js:57-82](file://js/app.js#L57-L82)

**章节来源**
- [index.html:1-28](file://index.html#L1-L28)
- [js/app.js:1-84](file://js/app.js#L1-L84)

## 核心组件
- 模态框（Modal）：居中覆盖层，支持标题、内容、操作按钮、关闭行为与打开回调。
- 抽屉（Drawer）：右侧滑出面板，带遮罩与关闭逻辑。
- 提示框（Toast）：顶部居中消息提示，自动消失与类型图标。
- 确认框（Confirm）：基于模态框的二次确认封装。
- 动作面板（ActionSheet）：移动端底部弹出菜单。
- 辅助渲染：徽标（Badge）、进度条（ProgressBar）。

这些组件以函数形式暴露到全局对象UI，供各业务模块直接调用，形成轻量、无依赖的UI能力中心。

**章节来源**
- [js/ui.js:1-123](file://js/ui.js#L1-L123)
- [css/app.css:233-263](file://css/app.css#L233-L263)

## 架构总览
整体采用“页面模块 + 路由 + 组件库 + 数据层”的分层组织：
- 路由层：解析Hash路径与参数，分发到对应页面模块。
- 页面模块：负责组装视图与业务交互，调用UI组件与数据层。
- 组件库：提供跨页面复用的弹窗、通知与通用控件。
- 数据层：集中管理演示数据与CRUD操作，持久化到localStorage。

```mermaid
sequenceDiagram
participant U as "用户"
participant R as "Router"
participant A as "App(路由注册)"
participant M as "页面模块(CRM/PCS/Project)"
participant UI as "UI组件库"
participant DB as "数据层"
U->>R : 修改Hash或点击导航
R->>A : dispatch()
A->>M : 调用页面渲染函数(mount)
M->>UI : modal/drawer/toast/confirm/actionSheet
UI-->>M : 返回实例/触发回调
M->>DB : 读取/更新数据
DB-->>M : 返回结果并持久化
M-->>U : 更新视图
```

**图表来源**
- [js/router.js:1-40](file://js/router.js#L1-L40)
- [js/app.js:57-82](file://js/app.js#L57-L82)
- [js/ui.js:7-100](file://js/ui.js#L7-L100)
- [js/db.js:476-537](file://js/db.js#L476-L537)

## 详细组件分析

### 模态框（Modal）
- 功能要点
  - 创建覆盖层与模态容器，注入标题、内容区与可选操作栏。
  - 支持字符串或DOM节点作为body内容。
  - 操作按钮支持primary/danger样式与onClick回调，返回false可阻止关闭。
  - 点击遮罩或关闭按钮可关闭；支持lock选项禁止遮罩关闭。
  - onOpen回调中可获取body元素与close方法，便于动态初始化。
- API概览
  - window.UI.modal(options)
    - options.title: string
    - options.body: string | DOMNode
    - options.actions: Array<{label, primary?, danger?, onClick?}>
    - options.width: number
    - options.lock: boolean
    - options.onOpen(body, close): function
  - 返回值：{ close, body }

```mermaid
flowchart TD
Start(["调用 UI.modal"]) --> Create["创建 overlay 与 modal DOM"]
Create --> InjectBody["注入 body 内容(字符串/DOM)"]
InjectBody --> BuildActions{"是否提供 actions?"}
BuildActions --> |是| RenderButtons["渲染按钮并绑定事件"]
BuildActions --> |否| SkipActions["跳过"]
RenderButtons --> BindClose["绑定遮罩/关闭按钮事件"]
SkipActions --> BindClose
BindClose --> AppendRoot["追加到 #overlay-root"]
AppendRoot --> OnOpen["执行 onOpen(body, close)"]
OnOpen --> ReturnInst["返回 { close, body }"]
```

**图表来源**
- [js/ui.js:7-36](file://js/ui.js#L7-L36)

**章节来源**
- [js/ui.js:7-36](file://js/ui.js#L7-L36)
- [css/app.css:233-243](file://css/app.css#L233-L243)

### 抽屉（Drawer）
- 功能要点
  - 右侧固定宽度面板，带遮罩与关闭逻辑。
  - 支持自定义宽度与body内容（字符串或DOM）。
  - 点击遮罩或关闭按钮关闭。
  - onOpen回调用于初始化内部表单或内容。
- API概览
  - window.UI.drawer(options)
    - options.title: string
    - options.body: string | DOMNode
    - options.width: number
    - options.onOpen(body, close): function
  - 返回值：{ close, body }

```mermaid
sequenceDiagram
participant Caller as "调用方"
participant Drawer as "UI.drawer"
Caller->>Drawer : 传入 title/body/width/onOpen
Drawer->>Drawer : 创建遮罩与面板DOM
Drawer->>Caller : onOpen(body, close)
Caller-->>Drawer : 在body中填充内容
Drawer-->>Caller : 返回 { close, body }
```

**图表来源**
- [js/ui.js:38-56](file://js/ui.js#L38-L56)

**章节来源**
- [js/ui.js:38-56](file://js/ui.js#L38-L56)
- [css/app.css:244-248](file://css/app.css#L244-L248)

### 提示框（Toast）
- 功能要点
  - 顶部居中消息提示，支持success/error/warn/info类型。
  - 自动隐藏与淡出动画，避免阻塞交互。
- API概览
  - window.UI.toast(message, type?)

**章节来源**
- [js/ui.js:58-65](file://js/ui.js#L58-L65)
- [css/app.css:259-263](file://css/app.css#L259-L263)

### 确认框（Confirm）
- 功能要点
  - 基于模态框封装，提供取消与确定按钮。
  - 确定按钮回调执行后关闭。
- API概览
  - window.UI.confirm(title, text, onOk, okLabel?)

**章节来源**
- [js/ui.js:67-76](file://js/ui.js#L67-L76)

### 动作面板（ActionSheet）
- 功能要点
  - 移动端底部弹出菜单，支持危险项高亮。
  - 点击项或取消关闭。
- API概览
  - window.UI.actionSheet({title, items:[{label, danger?, onClick?}]})

**章节来源**
- [js/ui.js:78-100](file://js/ui.js#L78-L100)
- [css/app.css:249-258](file://css/app.css#L249-L258)

### 辅助渲染：徽标与进度条
- 徽标（Badge）
  - 将文本映射为语义化颜色标签，支持显式类名覆盖。
  - 内置多组状态映射（如进行中/已完成/延期等）。
- 进度条（ProgressBar）
  - 百分比可视化，支持颜色类别与高度控制。

**章节来源**
- [js/ui.js:102-119](file://js/ui.js#L102-L119)
- [css/app.css:73-83](file://css/app.css#L73-L83)
- [css/app.css:105-111](file://css/app.css#L105-L111)

## 依赖关系分析
- 页面模块依赖
  - CRM/PCS/Project模块均依赖UI组件进行交互，依赖DB进行数据读写。
  - App模块负责路由注册与导航渲染，驱动页面切换。
- 组件与样式
  - UI组件通过class名与CSS类绑定样式，样式集中在app.css。
  - 组件通过root容器(#overlay-root, #toast-root)挂载，避免污染主文档流。
- 路由与导航
  - Router监听hash变化并分发到App注册的处理器。
  - App根据当前路径渲染侧边栏与底部导航，并调用具体页面模块。

```mermaid
graph LR
UI["UI组件(js/ui.js)"] --> CSS["样式(css/app.css)"]
CRM["CRM模块(js/crm.js)"] --> UI
PCS["PCS模块(js/pcs.js)"] --> UI
Project["项目详情(js/project.js)"] --> UI
App["应用框架(js/app.js)"] --> Router["路由(js/router.js)"]
App --> CRM
App --> PCS
App --> Project
CRM --> DB["数据层(js/db.js)"]
PCS --> DB
Project --> DB
```

**图表来源**
- [js/app.js:57-82](file://js/app.js#L57-L82)
- [js/router.js:1-40](file://js/router.js#L1-L40)
- [js/ui.js:1-123](file://js/ui.js#L1-L123)
- [js/db.js:476-537](file://js/db.js#L476-L537)

**章节来源**
- [js/app.js:1-84](file://js/app.js#L1-L84)
- [js/router.js:1-40](file://js/router.js#L1-L40)
- [js/ui.js:1-123](file://js/ui.js#L1-L123)
- [js/db.js:1-537](file://js/db.js#L1-L537)

## 性能与可维护性
- 样式系统
  - 使用CSS变量统一管理主题色、圆角、阴影与尺寸，便于主题定制与一致性维护。
  - 单一CSS文件简化构建流程，适合原型与小型项目；大型项目可按需拆分为模块样式。
- 响应式策略
  - 通过媒体查询切换桌面/移动布局，隐藏/显示不同元素（如表格与卡片），保证体验一致。
  - 底部导航在移动端启用，提升易用性。
- 组件性能
  - 弹窗与通知采用最小DOM操作，及时移除已销毁元素，避免内存泄漏。
  - Toast自动清理，减少常驻节点数量。
- 可维护性
  - 组件API清晰、参数约束明确，便于扩展与替换。
  - 业务模块与UI解耦，仅通过UI对象调用，降低耦合度。

[本节为通用指导，不直接分析具体文件]

## 故障排查指南
- 弹窗未显示
  - 检查根容器是否存在（#overlay-root, #toast-root）。
  - 确认样式未被其他规则覆盖（z-index、display）。
- 事件不触发
  - 确认按钮是否正确绑定onclick。
  - 对于动态生成的DOM，确保在onOpen或mount后重新绑定。
- 数据未保存
  - 检查DB.update/insert是否成功调用，并确认save被触发。
  - 查看浏览器本地存储是否被禁用或受限。
- 路由无效
  - 确认Router.on已正确注册，且location.hash格式正确。
  - 检查dispatch是否被调用（窗口resize/hashchange）。

**章节来源**
- [js/ui.js:7-100](file://js/ui.js#L7-L100)
- [js/router.js:1-40](file://js/router.js#L1-L40)
- [js/db.js:476-537](file://js/db.js#L476-L537)

## 结论
本UI组件架构以轻量、解耦为核心目标，通过统一的组件库与样式系统支撑多页面业务模块。模态框、抽屉、提示框等组件提供了稳定的交互能力，配合CSS变量与响应式策略，实现了良好的主题定制与跨设备体验。结合路由与数据层，形成了清晰的层次结构与可扩展的集成方式。

[本节为总结，不直接分析具体文件]

## 附录：使用示例与扩展指南

### 组件使用示例
- 模态框
  - 调用位置参考：项目详情中的计划修改、负责人调整、备注新增等。
  - 参考路径：[js/project.js:313-346](file://js/project.js#L313-L346)
- 抽屉
  - 可用于长表单或详情展示，参考抽屉API与样式。
  - 参考路径：[js/ui.js:38-56](file://js/ui.js#L38-L56)
- 提示框
  - 用于成功/错误/警告反馈，参考路径：[js/ui.js:58-65](file://js/ui.js#L58-L65)
- 确认框
  - 用于删除/关闭等二次确认，参考路径：[js/ui.js:67-76](file://js/ui.js#L67-L76)
- 动作面板
  - 移动端更多操作，参考路径：[js/ui.js:78-100](file://js/ui.js#L78-L100)

**章节来源**
- [js/project.js:313-346](file://js/project.js#L313-L346)
- [js/ui.js:38-100](file://js/ui.js#L38-L100)

### 自定义扩展指南
- 新增组件
  - 在ui.js中新增函数，遵循options模式与返回值约定。
  - 在app.css中添加对应样式类，保持命名规范。
  - 在需要处通过window.UI调用。
- 主题定制
  - 修改:root中的CSS变量即可全局换肤（颜色、圆角、阴影、尺寸）。
  - 参考路径：[css/app.css:2-15](file://css/app.css#L2-L15)
- 响应式扩展
  - 在媒体查询中增加新断点或调整布局策略。
  - 参考路径：[css/app.css:287-323](file://css/app.css#L287-L323)

**章节来源**
- [css/app.css:2-15](file://css/app.css#L2-L15)
- [css/app.css:287-323](file://css/app.css#L287-L323)

### 集成最佳实践
- 组件挂载
  - 所有弹窗与通知统一挂载到指定根容器，避免样式冲突。
  - 参考路径：[index.html:16-17](file://index.html#L16-L17)
- 事件处理
  - 在onOpen或mount后绑定事件，确保DOM就绪。
  - 参考路径：[js/project.js:216-263](file://js/project.js#L216-L263)
- 状态管理
  - 通过DB进行数据读写，确保变更持久化。
  - 参考路径：[js/db.js:476-537](file://js/db.js#L476-L537)
- 路由与导航
  - 使用Router.on注册页面处理器，App统一调度。
  - 参考路径：[js/app.js:57-82](file://js/app.js#L57-L82)

**章节来源**
- [index.html:16-17](file://index.html#L16-L17)
- [js/project.js:216-263](file://js/project.js#L216-L263)
- [js/db.js:476-537](file://js/db.js#L476-L537)
- [js/app.js:57-82](file://js/app.js#L57-L82)