# Scratch Card

一个基于 Vue 3 + TypeScript + Vite 的刮刮乐演示项目，支持按路由 ID 加载不同奖券配置，包含刮开进度判定、中奖/未中奖视觉展示和响应式布局。

## 技术栈

- Vue 3
- TypeScript
- Vite
- Pinia
- Vue Router
- Naive UI
- Tailwind CSS 4

## 功能特性

- 根据路由参数 `/:id` 动态加载奖券配置
- 通过 `canvas` 实现刮层效果（支持触摸与鼠标）
- 按透明像素比例计算刮开进度并触发完成判定
- 支持配置化主题色、封层文字与网格尺寸
- 支持中奖和未中奖两种演示态
- 适配桌面与移动端显示

## 目录结构

```text
.
├─ public/
│  └─ config.json          # 刮刮乐配置数据
├─ src/
│  ├─ components/
│  │  └─ ScratchLayer.vue  # 刮层组件（Canvas）
│  ├─ pages/
│  │  └─ ScratchCardPage.vue
│  ├─ router/
│  │  └─ index.ts
│  ├─ stores/
│  │  └─ configStore.ts
│  └─ types/
│     └─ scratch.ts
└─ vite.config.ts
```

## 快速开始

```bash
npm install
npm run dev
```

默认开发地址：`http://localhost:5173/scratch/`

## 可用脚本

```bash
npm run dev      # 启动开发服务器
npm run build    # 类型检查并构建生产包
npm run preview  # 本地预览生产构建
```

## 路由与访问

- `/` 会重定向到 `/1`
- `/:id` 展示对应 ID 的奖券
- 未匹配路由会重定向到 `/1`

示例：

- `/scratch/1`
- `/scratch/2`

## 配置说明

项目从 `public/config.json` 读取配置，格式为 `id -> 配置对象` 的 JSON 映射。

单个配置字段：

- `title`: 奖券标题
- `amount`: 面额展示文本
- `rows` / `cols`: 奖券网格行列数
- `isWinning`: 是否展示中奖态
- `prize`: 奖品信息（名称、图标、出现位置）
- `cover`: 刮层文案和颜色
- `theme`: 页面主题色配置
- `scratchThreshold`: 达到该刮开比例后判定完成（0-1）

## 部署说明

当前 `vite.config.ts` 中配置了：

```ts
base: '/scratch/'
```

这意味着项目会以 `/scratch/` 作为部署子路径。如果你要部署到根路径，请改为：

```ts
base: '/'
```
