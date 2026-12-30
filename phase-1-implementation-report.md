# Phase 1 实施报告

## 1. 已实现功能

基于 **Vite + React + TypeScript** 初始化正式前端工程，并在**完全不修改原始源文件**的前提下完成了第一版可用静态交互地图网站：

1. **高保真矢量地图与交互（`src/components/MetroMap.tsx`）**
   - 使用 Phase 0 验证通过的 `<object type="image/svg+xml">` 同源 `contentDocument` 方式加载派生副本 `public/map/xian-metro-station-emblems.svg`（源 SVG 未改动）。
   - 使用 `svgDoc.getElementById()` 精确绑定全部 **272 个**可交互元素（248 个地铁站徽 + 18 个高新云巴站 + 6 个交通枢纽图标）。
   - 注入轻量运行时 CSS：`pointer-events: bounding-box`（彻底解决转曲站名笔画空隙、云巴小圆点及 2 条 `<path>` 枢纽图标不易点中的问题）；选中时在顶层 `runtime-highlight-layer` 绘制红框并配合轻微外发光，**不改变原始站徽配色**。
   - 完整实现**滚轮缩放、左键拖拽平移（含 5px 拖拽/点击防误触阈值）、`+`/`−` 缩放按钮、重置全图**，并在 `useEffect` 清理函数中移除全部事件监听器与注入节点（兼容 React StrictMode）。
   - 具备加载中提示、加载失败提示与“重试加载”按钮，以及缺失 ID 警告横幅。

2. **站点 / 云巴 / 枢纽信息面板（`src/components/StationInfoPanel.tsx`）**
   - 未选中时展示概览统计（`248` 地铁站徽 / `18` 高新云巴 / `6` 交通枢纽）与范围说明。
   - 选中后展示中文名称、类型徽标（地铁/云巴/枢纽/换乘站）、关联线路色标（色值直接提取自源 SVG `<style>`）、独立计费与出站换乘提示、懒加载原始站徽 `.jpg`（缺失或非地铁站展示合理占位）、“定位到地图中心”/“清除选中”按钮，以及可折叠的技术溯源信息栏。

3. **中文名称 / ASCII ID 搜索与自动定位（`src/components/SearchBar.tsx` + `src/utils/search.ts`）**
   - 支持输入中文站名（如“小寨”“延平门”“机场”）或 ASCII `stationId` 实时检索，支持键盘上下键/回车/Esc 操作。
   - 选中结果后自动选中对应站点、高亮显示并把地图视野居中放大到该站点。
   - 地铁站与云巴同名接驳站（`祝村`、`丈八四路`、`鱼化寨`）以及机场地铁站与机场枢纽图标均可明确区分、独立搜索和点击。

4. **结构化数据与资源同步脚本（`scripts/sync_phase1_assets.py`）**
   - 只读读取 `assets/source/` 生成 `src/data/lines.json`（14 条线路）和 `src/data/stations.json`（272 个交互对象，使用稳定 ASCII `stationId` 主键，与原 SVG ID 和中文名解耦）。
   - 将源 SVG 和 248 张已按中文站名重命名的 `.jpg` 原样复制到 `public/map/` 和 `public/emblems/<stationId>.jpg`（无压缩改画质，保留 `sourceImageFile` 溯源路径）。

---

## 2. 架构与依赖决策

- **技术栈**：Vite 6 + React 19 + TypeScript 5（开启 `strict: true`、`noUnusedLocals`、`noUnusedParameters`）。
- **依赖最小化**：运行时依赖仅 `react`、`react-dom`，未引入任何 UI 组件库、状态管理库或路由库。
- **地图缩放方案（为何未采用 `react-zoom-pan-pinch`）**：
  - 已按任务书评估 `react-zoom-pan-pinch`。由于本项目使用 `<object type="image/svg+xml">` 加载 4.3 MB 纯矢量 SVG，如果在外层套 CSS `transform: scale()`，缩放过大时易出现栅格化模糊或 `<object>` 合成裁剪问题，且多一层第三方黑盒兼容成本。
  - 因此改用纯函数 `src/utils/viewBox.ts` 直接驱动 SVG 根 `viewBox`：放大任意倍率仍保持 100% 锐利矢量、原生鼠标坐标命中零偏移、零额外依赖，核心逻辑不足 100 行，便于初学者理解与维护。
- **静态资源与中文文件名**：
  - 作者已将 `assets/source/image/` 中的 248 个 `.jpg` 批量重命名为中文站名（`0-小寨.jpg`、`3-鱼化寨.jpg` 等），实现与 SVG 站名 **248/248 零误差精确匹配**。
  - 运行副本复制至 `public/emblems/<stationId>.jpg` 使用 ASCII 文件名，既保护原始资产只读，又避免线上部署时的 URL 中文编码及 `·` 特殊字符兼容问题。

---

## 3. 实际执行的命令与测试结果

### 3.1 数据盘点、同步与构建

| 命令 | 结果 |
| --- | --- |
| `npm install` | 安装 69 个依赖包（0 漏洞） |
| `python scripts/sync_phase1_assets.py` | 输出 `lines.json`（14 条）、`stations.json`（272 条：`metro: 248`, `yunba: 18`, `hub: 6`），复制 SVG 与 248 张 `.jpg` 到 `public/` |
| 自动化映射完整性校验脚本 | `Missing svgElementId: 0`、`Missing public JPG: 0`、`Missing source JPG: 0`、`Bad lineId refs: 0` |
| `npm run build`（修复搜索框双 `×` 后复跑） | `tsc --noEmit && vite build` 通过（`dist/assets/index-C3V29lA-.js` 364.15 kB，`dist/assets/index-b5EwklD6.css` 6.59 kB，1.38s 完成） |
| `Get-FileHash -Algorithm SHA256 "assets/source/xian-metro-station-emblems.svg"` | 前后均为 `05070FE45E3028BE892D6191D0307494207578C69AAA4FFB0F7E895C6AAA1455`（源文件零修改） |

### 3.2 真实浏览器验证（`http://127.0.0.1:5173/`）

- **初始加载**：无加载错误、无 `.map-warning-banner`（272 个 SVG ID 全部命中绑定）、缩放指示 `100%`、右侧统计卡片显示 `248` / `18` / `6`，控制台无报错。
- **搜索定位测试**：
  - 搜索 `机场` 列出 4 项（`机场（T5）`、`机场西（T1、T2、T3）`、`西安咸阳国际机场（T1、T2、T3）`、`西安咸阳国际机场（T5）`）。
  - 选中 `西安咸阳国际机场（T5）` 缩放至 `648%`，显示枢纽徽标、红框高亮与无原图占位。
  - 选中 `小寨`、`延平门` 均正常缩放高亮且原图 JPG 正常加载；点击 `延平门` 站名文字空白缝隙可重新选中（验证 `pointer-events: bounding-box` 生效）。
- **代表性 SVG 结构测试**：
  - `户县`（常规 `rect`）、`北苑`（自定义 `path`）、`机场西（T1、T2、T3）`（`circle` + `data-name`）、`秦陵西`（20 条平铺 `path` 无 `NAME`/`LOGO`）、`西北工业大学`（换乘站，同时显示 `5号线` 与 `6号线` 两个色标）、`恒业大道`（`Line_YB` 云巴站）、`鱼化寨`（地铁与云巴两项独立搜索与独立选中，均显示出站换乘提示）均通过。
- **缩放、平移与变换后点击**：
  - `+`/`−` 缩放按钮验证正常（`882% -> 1176% -> 884% -> 665%`）。
  - 向右拖拽约 `120px` 地图正常平移且松开鼠标未误清除已选站点。
  - 缩放平移后直接点击画面中的 `阿房宫南` 正常更新信息面板并加载 `epanggong-south.jpg`。
  - 点击“重置全图”回到 `100%`，点击空白处清除选中回到统计概览。
- **发现并修复的小问题**：搜索框 `<input type="search">` 在有文字时同时显示了自定义清空按钮与浏览器原生取消按钮；已在 `src/styles.css` 中添加 `.search-input::-webkit-search-cancel-button { -webkit-appearance: none; appearance: none; }` 并重新执行 `npm run build` 验证通过。

### 3.3 自动化校验与人工/视觉抽检的边界说明

- **已 100% 自动校验**：全部 272 个 `svgElementId` 存在性、248 张 `assets/source/image/` 与 `public/emblems/` 图片精确一一对应及文件存在性、全部 `lineId` 引用有效性。
- **已在浏览器中实际点测**：上述代表性站点、换乘站、云巴站与枢纽图标（约十余个核心样本），**并非**逐一肉眼点击了全部 272 个站点。
- **未在当前环境中复核的细节**：修复 `.search-input::-webkit-search-cancel-button` 后已重新通过 `npm run build`，但未再次启动浏览器复拍搜索框聚焦截图；另外未在移动端真机上测试触摸双指缩放。

---

## 4. 未决数据与已知限制

1. **换乘站完整线路列表（`linesStatus: "partial-from-svg"`）**：40 个 `Interchange` 站中，`西北工业大学` 的 SVG ID 明确写了 `both_owned_by_5_6`（已展示 `5号线`、`6号线`），其余 39 个目前**仅**展示源 SVG 容器中标注的 `First_belong_to_Line_*` 那一条线路，绝未凭猜测补全。后续 Phase 2 需人工核验并补齐这 39 个换乘站的全部经过线路。
2. **图片体积**：`public/emblems/` 下的 248 张原图 JPG 合计约 `104.01 MiB`（平均约 `430 KiB`/张）。虽然浏览器已开启按需懒加载（点击某站才下载对应图片），但若将来部署至公网静态托管，建议考虑生成轻量化缩略图或 WebP 副本（同时保留 `assets/source/image/` 原图不动）。
3. **跨平台字体回退**：`Line_YB` 高新云巴站名在源 SVG 中为未转曲 `<text>`（`SimHei` 字体），在 macOS / Linux 上可能出现轻微字体回退或宽窄变化。
4. **交通枢纽详情**：6 个 `NOTE` 交通枢纽图标已可点击定位，但暂不含文字介绍或接驳信息（待后续阶段补充）。
5. **非目标功能**：当前版本不包含路线规划、票价计算、实时时刻表、后端或数据库。

---

## 5. 推荐下一步（Phase 2 方向）

1. 补齐并核验 39 个换乘站的完整途经线路清单及来源日期，更新 `src/data/stations.json`（及后续线路顺序与区间数据）。
2. 为 248 张展示用站徽图增加可选的轻量压缩/缩略图派生流水线，降低公网部署体积。
3. 视需要补充 6 个交通枢纽的文字简介、线网筛选/高亮某一条整线功能，以及移动端双指缩放支持。
4. 完成上述数据底座核验后，再决定是否启动路线规划与票价计算阶段。
