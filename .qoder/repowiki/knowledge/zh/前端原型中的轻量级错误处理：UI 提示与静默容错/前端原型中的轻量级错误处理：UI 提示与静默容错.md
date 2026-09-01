---
kind: error_handling
name: 前端原型中的轻量级错误处理：UI 提示与静默容错
category: error_handling
scope:
    - '**'
source_files:
    - js/ui.js
    - js/db.js
    - js/router.js
    - js/app.js
    - js/project.js
    - js/crm.js
---

## 1. 整体方案
本仓库是一个基于原生 HTML/CSS/JS 的高保真单页原型，**没有引入任何错误处理框架或统一的异常类型系统**。错误处理以“用户可见的 UI 提示 + 对底层存储异常的静默吞掉”为主，属于轻量、面向演示场景的处理方式。

- **无全局 try/catch 包装器**：路由分发 `Router.dispatch`（`js/router.js`）在匹配失败时直接回退到 `#/dashboard`，不会抛出或记录错误。
- **无自定义 Error 类 / 错误码**：业务逻辑中不返回错误对象，而是通过调用 `UI.toast(msg, type)` 向用户反馈。
- **无 throw/reject 异步错误流**：数据层使用同步的 `localStorage` 读写，并通过 `try/catch` 包裹以避免浏览器限制导致页面崩溃。

## 2. 关键文件与职责
| 文件 | 错误处理相关职责 |
|---|---|
| `js/ui.js` | 提供 `UI.toast(msg, type)` 统一的用户提示能力，支持 `success` / `error` / `warn` / 默认信息四种视觉样式；`UI.confirm`、`UI.modal`、`UI.actionSheet` 用于需要用户确认的错误分支。 |
| `js/db.js` | 唯一显式捕获异常的位置：`save()` 和读取持久化数据时用 `try/catch(e){}` 包裹 `localStorage` 操作，遇到配额不足等异常时静默忽略，保证原型可继续运行。 |
| `js/router.js` | 路由未命中时降级为 `location.hash = '#/dashboard'`，作为“未知路径”的错误恢复策略。 |
| `js/app.js` | 注册各路由处理器，本身不处理错误，依赖子模块自行调用 `UI.toast` 反馈。 |
| `js/project.js`、`js/crm.js`、`js/pcs.js` | 业务校验失败（如必填字段为空、前置节点未完成、跳过节点无原因、强制质量节点不可跳过等）均通过 `UI.toast('...', 'warn'|'error')` 提示用户并中止当前操作。 |

## 3. 架构与约定
- **错误即 UI 消息**：所有用户可感知的“错误”都通过 `UI.toast` 呈现，type 参数决定图标与颜色（`success` ✓、`error` ✕、`warn` !、默认 ℹ）。这是整个原型唯一的“错误展示通道”。
- **业务校验内联于事件回调**：表单/按钮点击回调中直接做非空、状态机约束检查，失败则 `return false` 或 `return` 并调用 `UI.toast` 提示，不向上抛出异常。
- **数据层异常被吞掉**：`db.js` 中对 `localStorage.getItem` 和 `setItem` 的调用全部用 `try/catch` 包裹，目的是让原型在无痕模式或 localStorage 禁用环境下仍可运行，错误仅被静默忽略。
- **路由兜底**：`router.js` 的 `dispatch` 遍历完所有路由仍未匹配时，将 hash 重置为 `#/dashboard`，相当于“404 → 首页”的降级。

## 4. 约定与约束（从代码行为观察到的模式）
- 所有面向用户的错误/警告/成功反馈必须走 `UI.toast`，禁止直接使用 `alert` 或裸 `console.error`。
- 业务规则违反（如项目节点顺序、必填项、强制质量节点不可跳过）一律以 `UI.toast(..., 'warn'|'error')` 提示并中断后续逻辑，不抛异常。
- 底层 I/O（localStorage）异常不得泄露到上层，必须在 `db.js` 中被 `try/catch` 吞掉。
- 路由未命中时不报错，而是自动跳转到首页，避免空白页。
- 不存在跨模块的错误传播机制（无 Promise reject、无错误对象、无全局错误监听），因此该原型不具备生产级错误上报与追踪能力。

## 5. 结论
该仓库采用**极简的前端错误处理策略**：以 `UI.toast` 作为唯一的用户侧错误反馈入口，配合路由兜底和 localStorage 的静默容错，满足高保真演示场景的需求；但并未建立错误类型体系、全局异常捕获或错误上报机制，不适合直接迁移到生产环境。