---
kind: frontend_style
name: 基于 CSS 变量与原子类的高保真原型样式系统
category: frontend_style
scope:
    - '**'
source_files:
    - css/app.css
    - index.html
---

## 1. 采用的体系与方法
- 纯原生 CSS（无预处理器、无框架），通过 `css/app.css` 单文件集中管理全部样式，由 `index.html` 直接引入。
- 使用 CSS Custom Properties（`:root` 中定义）作为设计令牌（design tokens），统一控制颜色、圆角、阴影、字号、侧边栏宽度等视觉变量。
- 采用 BEM 风格命名 + 语义化类名（如 `.panel`、`.btn`、`.badge`、`.kpi`、`.modal`、`.gantt` 等），配合少量原子/工具类（`.mt8`、`.muted`、`.row`、`.grid`、`.desc.cols3` 等）组合布局。
- 响应式策略：以 `960px` 为断点，桌面端显示左侧固定导航 `#sidenav`，移动端隐藏并切换到底部 `#bottomnav`；同时提供 `.d-only` / `.m-only`、`.hide-m` / `.show-m` 等显隐工具类实现双端差异化展示。

## 2. 关键文件
- `css/app.css`：唯一样式源，包含全局 token、布局骨架、组件样式、动画 keyframes、媒体查询。
- `index.html`：入口页面，挂载 `#shell`（侧边栏 + 主内容区）、`#overlay-root`（弹窗容器）、`#toast-root`（消息提示容器），并按依赖顺序加载 JS 模块。

## 3. 架构与约定
- **设计令牌层**：在 `:root` 中集中声明 `--bg`、`--panel`、`--text`、`--blue`、`--green`、`--orange`、`--red`、`--gray` 等色彩变量，以及 `--radius`、`--shadow`、`--side-w`、`--font` 等布局/排版变量。所有组件样式均通过 `var(--*)` 引用，避免硬编码值。
- **布局骨架**：`#shell` 使用 flex 布局，`#sidenav` 固定定位（`position:fixed`）占 `216px`，`#content` 自适应剩余空间，`#main` 限制最大宽度 `1560px` 并内边距统一。
- **组件样式分层**：
  - 通用基础：`.panel`、`.panel-pad`、`.grid`、`.row`、`.desc`、`.form-grid`、`.f-field`。
  - 业务组件：`.kpi`/`.kpi-grid`、`.badge`/`.dot`、`.prog`/`.prog-row`、`.notice-bar`/`.notice`、`.item`/`.item-list`、`.tabs`、`.proj-head`、`.stat-cards`、`.timeline`/`.tl-node`、`.gantt`、`.stage-grid`。
  - 交互控件：`.btn`（含 `.primary`、`.danger`、`.ghost`、`.sm`、`.block` 变体）、`.seg`（分段控制器）、`.radio-card`。
  - 浮层与反馈：`.overlay` + `.modal`、`.drawer-mask` + `.drawer`、`.sheet-mask` + `.sheet`、`#toast-root` + `.toast`（success/error/warn 变体）。
- **动画与过渡**：通过 `@keyframes fadeIn`、`popIn`、`slideIn`、`sheetUp`、`toastIn` 提供统一的入场动效；按钮和卡片使用 `transition: all .15s` 保持微交互一致性。
- **移动端适配**：`@media (max-width:960px)` 下隐藏侧边栏、启用底部导航、调整网格列数（KPI 从 5 列→2 列、阶段分布从 5→4 列等）、模态改为全屏底部弹出；`env(safe-area-inset-bottom/top)` 适配刘海屏。

## 4. 约定与约束
- **颜色与状态语义**：蓝色表示主操作/信息，绿色表示成功/完成，橙色表示警告/进行中，红色表示危险/延迟，灰色表示中性或禁用；组件通过同名修饰类（如 `.badge.green`、`.kpi.warn`、`.toast.error`）复用同一套语义色板。
- **圆角与阴影**：统一使用 `--radius`(10px) 与 `--radius-s`(8px)，卡片/面板使用 `--shadow`，浮层使用更重的 `--shadow-m`，保证层级区分。
- **字体栈**：`--font` 指定优先使用系统字体（PingFang SC / Helvetica Neue / Microsoft YaHei），并通过 `-webkit-font-smoothing: antialiased` 优化渲染。
- **栅格与间距**：通过 `.grid`、`.form-grid`、`.desc.cols*` 等类快速搭建两列/三列/四列布局；间距通过 `.mt8/.mt12/.mt16/.mt20` 等原子类保持一致节奏。
- **可访问性基础**：表单字段聚焦时边框变为 `--blue`，按钮默认带 `cursor:pointer`，Toast 使用固定顶部居中且 `pointer-events:none` 避免遮挡交互。
- **扩展约定**：新增业务组件应遵循“基础类 + 语义修饰类”模式（如 `.btn.primary`、`.badge.red`），并在 `app.css` 中通过 `var(--*)` 引用设计令牌，不直接写死颜色值。