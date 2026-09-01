# UI组件库

<cite>
**本文引用的文件**
- [index.html](file://index.html)
- [js/ui.js](file://js/ui.js)
- [css/app.css](file://css/app.css)
- [js/router.js](file://js/router.js)
- [js/app.js](file://js/app.js)
- [js/crm.js](file://js/crm.js)
- [js/pcs.js](file://js/pcs.js)
</cite>

## 目录
1. [简介](#简介)
2. [项目结构](#项目结构)
3. [核心组件](#核心组件)
4. [架构总览](#架构总览)
5. [详细组件分析](#详细组件分析)
6. [依赖关系分析](#依赖关系分析)
7. [性能与可访问性](#性能与可访问性)
8. [故障排查指南](#故障排查指南)
9. [结论](#结论)
10. [附录：使用示例与集成方式](#附录使用示例与集成方式)

## 简介
本文件为 PCS 项目管理系统的 UI 组件库文档，聚焦于弹窗、抽屉、提示、确认框、动作面板、状态徽标与进度条等常用 UI 能力。文档从视觉外观、交互行为、属性与事件、插槽（内容注入）、响应式适配、无障碍、动画过渡、主题定制、跨浏览器兼容性与性能优化等方面进行全面说明，并提供基于仓库代码的使用路径与集成方式。

## 项目结构
UI 组件由原生 JavaScript 动态创建 DOM，并通过 CSS 变量与类名实现样式与主题控制；应用通过 Hash 路由组织页面，模块在渲染时调用 UI 组件完成交互。

```mermaid
graph TB
A["index.html<br/>页面骨架"] --> B["css/app.css<br/>全局样式与组件样式"]
A --> C["js/ui.js<br/>UI 组件 API"]
A --> D["js/router.js<br/>Hash 路由"]
A --> E["js/app.js<br/>导航与路由注册"]
E --> F["js/crm.js<br/>CRM 页面使用 UI"]
E --> G["js/pcs.js<br/>PCS 页面使用 UI"]
C --> B
F --> C
G --> C
```

图表来源
- [index.html:1-28](file://index.html#L1-L28)
- [css/app.css:1-323](file://css/app.css#L1-L323)
- [js/ui.js:1-123](file://js/ui.js#L1-L123)
- [js/router.js:1-40](file://js/router.js#L1-L40)
- [js/app.js:1-84](file://js/app.js#L1-L84)
- [js/crm.js:170-227](file://js/crm.js#L170-L227)
- [js/pcs.js:1-200](file://js/pcs.js#L1-L200)

章节来源
- [index.html:1-28](file://index.html#L1-L28)
- [js/app.js:1-84](file://js/app.js#L1-L84)
- [js/router.js:1-40](file://js/router.js#L1-L40)

## 核心组件
- 模态框（Modal）：居中遮罩弹窗，支持标题、自定义内容、底部操作按钮、点击遮罩关闭、锁定模式。
- 抽屉（Drawer）：右侧滑出面板，支持宽度配置、遮罩关闭、关闭按钮。
- 轻提示（Toast）：顶部居中消息提示，支持类型化样式与自动消失。
- 确认框（Confirm）：基于 Modal 的二次确认对话框。
- 动作面板（ActionSheet）：移动端底部弹出菜单，支持危险项与取消项。
- 状态徽标（Badge）：统一的状态标签，内置多业务语义到颜色映射。
- 进度条（ProgressBar）：百分比进度展示，支持尺寸与颜色变体。

章节来源
- [js/ui.js:7-36](file://js/ui.js#L7-L36)
- [js/ui.js:38-56](file://js/ui.js#L38-L56)
- [js/ui.js:58-65](file://js/ui.js#L58-L65)
- [js/ui.js:67-76](file://js/ui.js#L67-L76)
- [js/ui.js:78-100](file://js/ui.js#L78-L100)
- [js/ui.js:102-119](file://js/ui.js#L102-L119)

## 架构总览
UI 组件以函数形式暴露至 window.UI，页面模块通过 Router 路由加载后，在渲染回调中调用 UI 组件完成交互。样式集中在 app.css，通过 CSS 变量提供主题能力。

```mermaid
sequenceDiagram
participant U as "用户"
participant R as "Router"
participant A as "App(路由注册)"
participant M as "业务模块(CRM/PCS)"
participant UI as "UI 组件"
U->>R : 触发 hashchange
R-->>A : 匹配路由并执行 handler
A->>M : 调用页面渲染(mount)
M->>UI : modal/drawer/toast/confirm/actionSheet/badge/progressBar
UI-->>U : 显示弹层/提示/徽标/进度条
```

图表来源
- [js/router.js:24-38](file://js/router.js#L24-L38)
- [js/app.js:57-71](file://js/app.js#L57-L71)
- [js/ui.js:121-122](file://js/ui.js#L121-L122)

## 详细组件分析

### 模态框（Modal）
- 视觉外观
  - 全屏半透明遮罩 + 居中卡片，圆角与阴影，头部标题与关闭按钮，可选底部操作区。
  - 动画：遮罩淡入，弹窗轻微缩放进入。
- 行为与交互
  - 支持传入 width、title、body（字符串或节点）、actions（按钮数组）、lock（禁止点击遮罩关闭）、onOpen（打开回调）。
  - 点击遮罩或关闭按钮触发关闭；按钮可返回 false 阻止关闭。
  - 返回 close 方法与 body 引用，便于后续更新内容。
- 属性与事件
  - 属性：width, title, body, actions[], lock, onOpen(body, close)。
  - 事件：按钮 onClick 返回值控制是否关闭。
- 插槽（内容注入）
  - body 支持 HTML 字符串或 DOM 节点，用于复杂表单或富文本。
- 响应式与无障碍
  - 移动端下宽度自适应，最大高度限制，滚动区域独立。
  - 建议为关键按钮添加 aria-label，避免仅用图标。
- 动画与过渡
  - 遮罩 fadeIn，弹窗 popIn。
- 样式自定义与主题
  - 通过 CSS 变量调整色板与圆角；可通过覆盖 .modal/.modal-head/.modal-body/.modal-foot 样式扩展。
- 跨浏览器兼容性
  - 使用标准 DOM API 与 CSS 动画，兼容主流现代浏览器。
- 性能考虑
  - 按需创建与销毁 DOM；避免在 onOpen 中进行重排密集型操作。

```mermaid
flowchart TD
Start(["调用 UI.modal(opt)"]) --> Create["创建遮罩与容器"]
Create --> Build["构建头部/主体/底部"]
Build --> Bind["绑定关闭事件与按钮回调"]
Bind --> Open{"opt.onOpen?"}
Open -- 是 --> CallOpen["执行 onOpen(body, close)"]
Open -- 否 --> Show["插入 DOM 并显示"]
CallOpen --> Show
Show --> Interact{"用户交互"}
Interact --> |点击遮罩| CloseCheck{"opt.lock ?"}
CloseCheck -- 否 --> Close["移除 DOM"]
CloseCheck -- 是 --> Interact
Interact --> |点击关闭按钮| Close
Interact --> |按钮回调| Action{"返回 false ?"}
Action -- 是 --> Interact
Action -- 否 --> Close
```

图表来源
- [js/ui.js:7-36](file://js/ui.js#L7-L36)
- [css/app.css:234-243](file://css/app.css#L234-L243)

章节来源
- [js/ui.js:7-36](file://js/ui.js#L7-L36)
- [css/app.css:234-243](file://css/app.css#L234-L243)

### 抽屉（Drawer）
- 视觉外观
  - 右侧固定面板，带遮罩，头部与可滚动主体。
- 行为与交互
  - 支持 width、title、body、onOpen；点击遮罩或关闭按钮关闭。
- 属性与事件
  - 同 Modal 的 onOpen 与 body 注入。
- 响应式
  - 移动端宽度占满，遮罩与面板层级高于其他内容。
- 动画
  - slideIn 滑入效果。
- 样式与主题
  - 通过 .drawer/.drawer-mask 覆盖；利用 CSS 变量统一配色。
- 兼容性
  - 使用 position fixed 与 flex 布局，兼容现代浏览器。
- 性能
  - 轻量 DOM 操作，避免长列表阻塞主线程。

章节来源
- [js/ui.js:38-56](file://js/ui.js#L38-L56)
- [css/app.css:244-247](file://css/app.css#L244-L247)

### 轻提示（Toast）
- 视觉外观
  - 顶部居中胶囊形消息，支持 success/error/warn/info 四种类型。
- 行为与交互
  - 自动出现与消失，带有淡入与透明度渐变。
- 属性
  - msg（文本），type（success|error|warn|info）。
- 响应式
  - 最大宽度限制，适配安全区域。
- 动画
  - toastIn 入场动画。
- 样式与主题
  - 通过 .toast 及类型类名覆盖；主题色来自 CSS 变量。
- 兼容性
  - 使用 transform 与 opacity 动画，兼容性好。
- 性能
  - 短暂存在，及时移除，避免内存泄漏。

章节来源
- [js/ui.js:58-65](file://js/ui.js#L58-L65)
- [css/app.css:259-263](file://css/app.css#L259-L263)

### 确认框（Confirm）
- 视觉外观
  - 基于 Modal 的窄宽确认对话框，包含标题、正文与“取消/确定”按钮。
- 行为与交互
  - 点击“确定”执行回调；点击“取消”直接关闭。
- 属性
  - title, text, onOk, okLabel。
- 响应式
  - 复用 Modal 的响应式规则。
- 动画
  - 复用 Modal 动画。
- 样式与主题
  - 通过 Modal 样式体系统一。
- 兼容性
  - 同 Modal。
- 性能
  - 轻量封装，无额外开销。

章节来源
- [js/ui.js:67-76](file://js/ui.js#L67-L76)

### 动作面板（ActionSheet）
- 视觉外观
  - 底部弹出菜单，带标题、若干选项与取消项，支持危险项高亮。
- 行为与交互
  - 点击任意选项或取消关闭；支持每项的 onClick。
- 属性
  - title, items[]（label, danger, onClick）。
- 响应式
  - 移动端友好，支持安全区域。
- 动画
  - sheetUp 自底向上滑入。
- 样式与主题
  - 通过 .sheet/.sh-item 覆盖；danger 类名用于危险操作。
- 兼容性
  - 使用固定定位与 flex，兼容现代浏览器。
- 性能
  - 列表项数量适中，避免过多节点。

章节来源
- [js/ui.js:78-100](file://js/ui.js#L78-L100)
- [css/app.css:249-257](file://css/app.css#L249-L257)

### 状态徽标（Badge）
- 视觉外观
  - 胶囊标签，支持多种语义颜色（蓝、绿、橙、红、灰）与轮廓样式。
- 行为与交互
  - 纯展示型，无交互。
- 属性
  - text（文本），cls（可选，覆盖默认映射）。
- 响应式
  - 小字号，适合密集信息展示。
- 样式与主题
  - 通过 .badge 及其颜色类名；主题色来自 CSS 变量。
- 兼容性
  - 纯 CSS 样式，兼容性好。
- 性能
  - 轻量字符串拼接，无 DOM 操作。

章节来源
- [js/ui.js:102-115](file://js/ui.js#L102-L115)
- [css/app.css:73-83](file://css/app.css#L73-L83)

### 进度条（ProgressBar）
- 视觉外观
  - 水平进度条，带百分比文本，支持不同颜色与高度。
- 行为与交互
  - 纯展示型。
- 属性
  - pct（百分比，自动钳制 0-100），cls（颜色类名），h（高度像素）。
- 响应式
  - 宽度自适应，百分比文本右对齐。
- 样式与主题
  - 通过 .prog 及其颜色类名；主题色来自 CSS 变量。
- 兼容性
  - 使用内联样式设置宽度，兼容性好。
- 性能
  - 仅计算与拼接，无重排。

章节来源
- [js/ui.js:117-119](file://js/ui.js#L117-L119)
- [css/app.css:105-110](file://css/app.css#L105-L110)

## 依赖关系分析
- UI 组件依赖
  - 全局根容器：overlay-root、toast-root。
  - 样式：app.css 中的组件类名与 CSS 变量。
  - 工具：esc（转义，确保 XSS 安全）。
- 业务模块依赖
  - CRM/PCS 页面通过 window.UI 调用组件。
  - 路由与导航由 Router/App 管理。

```mermaid
graph LR
UI["UI 组件(js/ui.js)"] --> CSS["样式(css/app.css)"]
UI --> ROOT["DOM 根(#overlay-root,#toast-root)"]
CRM["CRM 模块(js/crm.js)"] --> UI
PCS["PCS 模块(js/pcs.js)"] --> UI
APP["应用框架(js/app.js)"] --> ROUTER["路由(js/router.js)"]
APP --> CRM
APP --> PCS
```

图表来源
- [js/ui.js:121-122](file://js/ui.js#L121-L122)
- [css/app.css:1-323](file://css/app.css#L1-L323)
- [js/crm.js:170-227](file://js/crm.js#L170-L227)
- [js/pcs.js:1-200](file://js/pcs.js#L1-L200)
- [js/app.js:57-71](file://js/app.js#L57-L71)
- [js/router.js:24-38](file://js/router.js#L24-L38)

章节来源
- [js/ui.js:121-122](file://js/ui.js#L121-L122)
- [css/app.css:1-323](file://css/app.css#L1-L323)
- [js/app.js:57-71](file://js/app.js#L57-L71)
- [js/router.js:24-38](file://js/router.js#L24-L38)

## 性能与可访问性
- 性能
  - 组件按需创建与销毁，避免长期持有 DOM。
  - 动画使用 transform/opacity，减少重排。
  - 列表与长内容建议在抽屉中启用滚动，避免阻塞。
  - 避免在 onOpen 中执行昂贵计算，必要时使用 requestAnimationFrame。
- 可访问性
  - 为关键按钮与输入控件提供语义化标签与 aria-* 属性。
  - 键盘交互：Esc 关闭弹窗（可扩展），Tab 顺序合理。
  - 对比度：遵循 WCAG 对比度要求，避免低对比文本。
- 响应式设计
  - 通过媒体查询切换桌面/移动端布局；组件在移动端全宽或底部弹出。
  - 安全区域：使用 env(safe-area-inset-*) 适配刘海屏。
- 主题与样式定制
  - 通过 :root 变量集中管理色彩、圆角、阴影与字体。
  - 覆盖组件类名即可局部定制，保持最小侵入。
- 跨浏览器兼容性
  - 使用标准 ES 语法与 CSS 特性，避免实验性 API。
  - 对不支持的特性提供降级（如 safe-area 回退）。

[本节为通用指导，不直接分析具体文件]

## 故障排查指南
- 弹窗未显示
  - 检查 overlay-root 是否存在；确认 UI 已加载且未被其他脚本覆盖。
  - 查看控制台是否有 JS 错误导致中断。
- 遮罩无法关闭
  - 检查 opt.lock 是否为 true；确认关闭按钮事件未被阻止冒泡。
- Toast 不消失
  - 检查 setTimeout 是否被拦截；确认 toast-root 未被隐藏。
- 样式错乱
  - 确认 app.css 正确引入；检查 CSS 变量是否被覆盖。
  - 移动端布局问题：检查媒体查询断点与 flex/grid 布局。
- 路由跳转无效
  - 确认 Router.on 已注册对应路径；检查 location.hash 格式。
- 数据为空或异常
  - 检查 DB 初始化与数据源；必要时重置演示数据。

章节来源
- [js/ui.js:7-36](file://js/ui.js#L7-L36)
- [js/ui.js:58-65](file://js/ui.js#L58-L65)
- [js/router.js:24-38](file://js/router.js#L24-L38)
- [js/app.js:73-83](file://js/app.js#L73-L83)

## 结论
本 UI 组件库以轻量、可组合的方式提供 PCS 系统所需的核心交互能力。通过统一的样式系统与 CSS 变量，实现了主题一致与快速定制；结合路由与模块化设计，便于在不同业务页面中复用。建议在后续迭代中补充键盘交互与更完善的无障碍支持，并持续优化长列表与动画性能。

[本节为总结，不直接分析具体文件]

## 附录：使用示例与集成方式
- 在页面中引入资源
  - HTML 骨架与脚本加载顺序见入口文件。
- 调用 UI 组件
  - 模态框：参考 CRM 转入 PCS 流程中的模态框使用。
  - 轻提示：参考 CRM 与 PCS 模块中的成功/警告提示。
  - 徽标与进度条：参考 PCS 列表与卡片中的状态与进度展示。
- 路由与导航
  - 通过 Router 注册页面路由，App 负责侧边栏与底部导航渲染。
- 样式定制
  - 修改 :root 变量或覆盖组件类名以实现品牌化。
- 响应式与无障碍
  - 遵循媒体查询策略；为交互元素添加必要标签与提示。

章节来源
- [index.html:1-28](file://index.html#L1-L28)
- [js/crm.js:170-227](file://js/crm.js#L170-L227)
- [js/pcs.js:1-200](file://js/pcs.js#L1-L200)
- [js/app.js:1-84](file://js/app.js#L1-L84)
- [css/app.css:1-323](file://css/app.css#L1-L323)