# 西安轨道交通 · 一站一徽交互地图（Phase 1）

这是一个非官方的个人学习项目，将作者使用 Adobe Illustrator 绘制的西安地铁“一站一徽”矢量地图（SVG）接入现代前端框架，提供可缩放、可平移、可搜索、可点击查看站徽原图的基础交互体验。

> **重要说明**：`assets/source/` 下的原始 SVG 与 248 张 `.jpg` 站徽原图始终保持只读、未被修改。网站运行使用 `public/` 目录下的派生副本。

## 环境要求

- Node.js（推荐 v20+，本项目在 `v24.15.0` 下验证）
- Python 3（仅在需要重新从 `assets/source/` 同步 JSON 与 `public/` 资源副本时使用）

## 安装与启动

```powershell
# 1. 安装依赖（仅 react / react-dom 与 vite / typescript 开发依赖）
npm install

# 2. 启动本地开发服务器
npm run dev
```

启动后在浏览器访问终端显示的地址（默认 `http://127.0.0.1:5173/`）。

## 常用命令

- `npm run dev`：启动本地开发服务器
- `npm run build`：执行 TypeScript 严格类型检查并构建生产包到 `dist/`
- `npm run typecheck`：仅运行 TypeScript 类型检查
- `npm run preview`：预览 `dist/` 生产构建结果
- `python scripts/sync_phase1_assets.py`：当作者更新源 SVG 或 `assets/source/image/` 后，重新生成 `src/data/*.json` 并同步 `public/map/` 副本（需要重置原图副本时加 `--force-raw`）
- `powershell -ExecutionPolicy Bypass -File scripts/optimize_emblems.ps1`：使用 Windows 内置 `System.Drawing` 将 `assets/source/image/` 中的高分辨率原图生成轻量化网页展示副本到 `public/emblems/`（默认长边 `960px`、JPEG 质量 `82`，零额外依赖）

## 项目结构

```text
├── assets/source/                  # 权威只读源文件（SVG + 248 张站徽 JPG）
├── docs/phase-0/                   # Phase 0 SVG 结构审计与诊断预览
├── prototype/                      # Phase 0 纯原生 HTML/JS 最小验证原型
├── public/
│   ├── map/                        # SVG 运行副本
│   └── emblems/                    # 248 张按 ASCII stationId 命名的 JPG 运行副本
├── scripts/
│   └── sync_phase1_assets.py       # 只读扫描源资产并生成 JSON + public 副本
├── src/
│   ├── components/
│   │   ├── MetroMap.tsx            # <object> SVG 渲染、事件绑定、缩放平移与高亮
│   │   ├── SearchBar.tsx           # 中文名/拼音搜索与下拉定位
│   │   └── StationInfoPanel.tsx    # 站点/云巴/枢纽信息卡片与原图展示
│   ├── data/
│   │   ├── lines.json              # 14 条线路定义（色值提取自源 SVG <style>）
│   │   └── stations.json           # 272 个交互对象映射（248 地铁 + 18 云巴 + 6 枢纽）
│   ├── types/metro.ts              # TypeScript 数据类型
│   ├── utils/
│   │   ├── viewBox.ts              # 纯函数 viewBox 缩放/平移/聚焦计算
│   │   └── search.ts               # 纯函数站点搜索与排序
│   ├── App.tsx                     # 应用布局与状态串联
│   ├── main.tsx                    # React 入口
│   └── styles.css                  # 响应式界面样式
└── phase-1-implementation-report.md # Phase 1 实施报告与测试证据
```

## 当前范围（Phase 1）

- 支持：248 个地铁站徽、18 个高新云巴站点、6 个铁路/机场交通枢纽图标点击交互与红框高亮；原图 JPG 懒加载展示；中文名称/ID 搜索与自动聚焦；滚轮/按钮缩放、左键拖拽平移、重置全图。
- 暂不包含：路线规划、票价计算、后端/数据库、用户账号、实时时刻表等。
- 换乘站线路核验：全部 40 个 `Interchange` 站（37 个地铁换乘站 + 3 个接驳高新云巴的出站换乘站）的线路归属已由作者提供并标注核验日期 `2026-12-25`。
