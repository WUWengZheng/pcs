---
kind: configuration_system
name: 基于 localStorage 的演示数据配置系统
category: configuration_system
scope:
    - '**'
source_files:
    - js/db.js
    - index.html
    - js/app.js
    - js/crm.js
    - js/pcs.js
    - js/project.js
---

## 1. 采用的方案

本项目是一个纯前端单页原型，**没有后端、没有构建工具、没有环境变量或配置文件**。运行时“配置”完全由浏览器 `localStorage` 承担，通过一个自包含的 `window.DB` 模块在页面加载时初始化并持久化。

- 存储键：`crm_pcs_proto_v3`（`js/db.js` 中的常量 `DB_KEY`），版本号随数据结构升级而递增。
- 默认值：当 `localStorage` 中不存在该键或解析失败时，调用 `seed()` 生成完整的演示数据（客户、商机、合同、项目模板、项目实例、任务、风险、质量检查、成本、ERP/U8 模拟、文件、反馈、复盘、经验教训等集合）。
- 重置能力：提供 `DB.reset()` 将内存与 `localStorage` 恢复为种子数据；UI 侧边栏底部提供一键重置入口。

## 2. 关键文件

| 文件 | 职责 |
|---|---|
| `js/db.js` | 唯一的数据/配置层。定义种子数据、`seedTemplates()`、`seed()`、`DB` 对象（load/save/reset/all/get/insert/update 及项目辅助方法），挂载到 `window.DB` |
| `index.html` | 按固定顺序引入脚本：`db.js → ui.js → router.js → crm.js → pcs.js → project.js → project2.js → app.js`，保证 `DB` 在其他模块前就绪 |
| `js/app.js` | 应用启动入口，监听 `hashchange`/`resize`，调用 `Router.dispatch()`，并提供 `App.refresh` 供外部刷新 |
| `js/crm.js` / `js/pcs.js` / `js/project.js` | 业务模块，全部通过 `DB.all(...)` / `DB.get(...)` / `DB.insert(...)` / `DB.update(...)` 读取和写入配置/数据 |

## 3. 架构与约定

- **全局单例模式**：`DB` 以 IIFE 形式封装，内部状态 `this.data` 仅通过暴露的方法访问，避免直接修改 `localStorage`。
- **版本化持久化**：种子数据返回对象包含 `version: 3` 与 `today: '2026-08-21'`，用于未来结构迁移时的兼容判断（当前未使用 version 字段做迁移逻辑，但已预留）。
- **集合式数据模型**：所有实体（customers、opportunities、contracts、projects、tasks、risks、checks、qualityIssues、costs、erp、files、feedbacks、reviews、lessons、noticesRead）都作为数组存储在 `data` 根级，通过 `all(collectionName)` 统一访问。
- **ID 生成**：`uid(prefix)` 用 `Math.random().toString(36).slice(2,9)` 生成短 ID，对每个集合独立命名空间（如 `t_...`、`r_...`、`qc_...`、`qi_...`、`f_...`、`ls_...`、`fb_...`）。
- **硬编码演示日期**：`TODAY = '2026-08-21'` 作为“今天”参与进度计算（`daysBetween`、节点计划开始时间等），使演示始终处于同一时间点。
- **无外部依赖**：不引入任何配置库、环境变量注入器或 `.env` 文件；所有“可配置项”（导航菜单、路由表、子菜单）集中在 `app.js` 顶部的 `NAV`、`PCS_SUB` 常量中，便于快速调整原型展示范围。

## 4. 约定与约束

- **数据源单一**：所有业务模块只通过 `window.DB` 访问数据，禁止直接读写 `localStorage`（除 `db.js` 内部实现外）。
- **演示数据不可变 API**：`seed()` 是种子数据的唯一来源；用户编辑通过 `DB.update`/`DB.insert` 覆盖，但恢复初始状态必须走 `DB.reset()`。
- **本地存储失败容错**：`load()` 与 `save()` 均包裹 `try/catch`，防止 `localStorage` 被禁用或配额耗尽导致崩溃。
- **路由即配置**：页面导航与路由映射以 JS 常量数组声明（`NAV`、`PCS_SUB`），新增页面需同时更新路由注册与侧边栏渲染逻辑。
- **无环境区分**：不存在 dev/prod 配置切换；整个仓库就是生产态的原型，所有“配置”都是演示数据本身。

综上，该项目的“配置系统”本质上是一个**基于 `localStorage` 的演示数据持久化层**，配合集中式的常量配置（导航、路由、模板），满足高保真原型无需后端的交互演示需求。