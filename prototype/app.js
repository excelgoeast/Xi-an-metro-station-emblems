'use strict';

const SVG_NS = 'http://www.w3.org/2000/svg';
const DEFAULT_VIEWBOX = '0 0 2834.65 2125.98';

// 仅作为 Phase 0 最小验证样本，覆盖源 SVG 中所有典型结构类型
const TEST_STATIONS = [
  {
    svgGroupId: '户县',
    lineLayerId: 'Line_XH',
    structureLabel: '常规 rect + NAME(g) + LOGO(g)',
    csvBbox: { x: 234.09, y: 1811.28, w: 34.02, h: 34.02 },
  },
  {
    svgGroupId: '北苑',
    lineLayerId: 'Line_2',
    structureLabel: '自定义 path 底板 + NAME(g) + LOGO(g)',
    csvBbox: { x: 1324.25, y: 557.25, w: 34.02, h: 34.01 },
  },
  {
    svgGroupId: '三桥',
    lineLayerId: 'Line_1',
    structureLabel: '自定义 path 底板 + LOGO(path) + NAME(g)',
    csvBbox: { x: 783.24, y: 977.67, w: 34.01, h: 33.99 },
  },
  {
    svgGroupId: '机场西_T1_T2_T3_',
    lineLayerId: 'Line_14',
    structureLabel: 'circle 底板 + LOGO(g) + NAME(g) + data-name',
    csvBbox: { x: 500.89, y: 164.80, w: 34.02, h: 34.02 },
  },
  {
    svgGroupId: '秦陵西',
    lineLayerId: 'Line_9',
    structureLabel: 'rect 底板 + 20 条平铺 path（无 NAME/LOGO）',
    csvBbox: { x: 2708.93, y: 505.23, w: 34.02, h: 34.02 },
  },
  {
    svgGroupId: '延平门',
    lineLayerId: 'Interchange/First_belong_to_Line_3',
    structureLabel: '换乘层叠放（已移除 Line_3 重复副本）',
    csvBbox: { x: 1013.08, y: 1376.14, w: 34.02, h: 34.02 },
  },
];

const state = {
  svgDoc: null,
  svgRoot: null,
  mode: 'group', // 'group' | 'hotspot'
  showOutline: true,
  selectedId: null,
  clickCount: 0,
  stationRecords: new Map(), // svgGroupId -> { spec, groupEl, plateEl, displayName, source, bbox }
  overlayLayer: null,
  hotspotLayer: null,
  highlightLayer: null,
};

function el(id) {
  return document.getElementById(id);
}

function addLog(message) {
  const log = el('event-log');
  const item = document.createElement('li');
  const now = new Date();
  const ts = now.toTimeString().slice(0, 8);
  item.textContent = `[${ts}] ${message}`;
  log.prepend(item);
  while (log.children.length > 12) {
    log.removeChild(log.lastChild);
  }
}

function setStatus(text, type) {
  const pill = el('load-status');
  pill.textContent = text;
  pill.className = 'status-pill' + (type ? ` ${type}` : '');
}

function injectRuntimeStyles(svgDoc, svgRoot) {
  const styleEl = svgDoc.createElementNS(SVG_NS, 'style');
  styleEl.setAttribute('id', 'proto-runtime-style');
  styleEl.textContent = `
    .proto-interactive-group {
      cursor: pointer;
    }
    .proto-interactive-group:hover {
      filter: drop-shadow(0 0 2.5px rgba(2, 132, 199, 0.95));
    }
    .proto-group-selected {
      filter: drop-shadow(0 0 3px rgba(220, 38, 38, 1)) drop-shadow(0 0 6px rgba(220, 38, 38, 0.65));
    }
    .proto-hotspot-shape {
      fill: transparent;
      fill-opacity: 0;
      pointer-events: all;
      cursor: pointer;
    }
    .proto-outline-on .proto-hotspot-shape {
      fill: #0284c7;
      fill-opacity: 0.14;
      stroke: #0284c7;
      stroke-width: 1.5;
      stroke-dasharray: 3, 2;
    }
    .proto-hotspot-shape:hover {
      fill: #0284c7;
      fill-opacity: 0.24;
      stroke: #0369a1;
      stroke-width: 2;
    }
    .proto-group-disabled {
      pointer-events: none;
    }
  `;
  svgRoot.appendChild(styleEl);
}

function ensureOverlayLayers(svgDoc, svgRoot) {
  const old = svgDoc.getElementById('proto-runtime-overlay');
  if (old) {
    old.remove();
  }
  const overlay = svgDoc.createElementNS(SVG_NS, 'g');
  overlay.setAttribute('id', 'proto-runtime-overlay');

  const highlightLayer = svgDoc.createElementNS(SVG_NS, 'g');
  highlightLayer.setAttribute('id', 'proto-highlight-layer');
  highlightLayer.setAttribute('pointer-events', 'none');

  const hotspotLayer = svgDoc.createElementNS(SVG_NS, 'g');
  hotspotLayer.setAttribute('id', 'proto-hotspot-layer');

  overlay.appendChild(highlightLayer);
  overlay.appendChild(hotspotLayer);
  svgRoot.appendChild(overlay);

  state.overlayLayer = overlay;
  state.highlightLayer = highlightLayer;
  state.hotspotLayer = hotspotLayer;
}

function renderStationButtons() {
  const container = el('station-buttons');
  container.innerHTML = '';
  for (const spec of TEST_STATIONS) {
    const rec = state.stationRecords.get(spec.svgGroupId);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'station-btn';
    btn.dataset.stationId = spec.svgGroupId;

    const title = document.createElement('span');
    title.className = 'station-btn-title';
    title.textContent = rec
      ? `${rec.displayName}（id: ${spec.svgGroupId}）`
      : `${spec.svgGroupId}（未找到）`;

    const meta = document.createElement('span');
    meta.className = 'station-btn-meta';
    meta.textContent = `${spec.lineLayerId} · ${spec.structureLabel}`;

    btn.appendChild(title);
    btn.appendChild(meta);
    btn.addEventListener('click', () => {
      zoomToStation(spec.svgGroupId);
    });
    container.appendChild(btn);
  }
}

function zoomToStation(svgGroupId) {
  const rec = state.stationRecords.get(svgGroupId);
  if (!rec || !state.svgRoot) {
    return;
  }
  const pad = 65;
  const x = Math.max(0, rec.bbox.x - pad);
  const y = Math.max(0, rec.bbox.y - pad);
  const w = rec.bbox.width + pad * 2;
  const h = rec.bbox.height + pad * 2;
  state.svgRoot.setAttribute('viewBox', `${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)}`);
  addLog(`缩放定位到 ${rec.displayName} (${svgGroupId})`);
}

function resetViewBox() {
  if (!state.svgRoot) {
    return;
  }
  state.svgRoot.setAttribute('viewBox', DEFAULT_VIEWBOX);
  addLog('已重置为全图 viewBox');
}

function describeEventTarget(target) {
  if (!target) {
    return 'unknown';
  }
  const tag = target.localName || target.tagName;
  const cls = target.getAttribute ? (target.getAttribute('class') || '') : '';
  const tid = target.getAttribute ? (target.getAttribute('id') || '') : '';
  const parent = target.parentNode;
  const pid = parent && parent.getAttribute ? (parent.getAttribute('id') || '') : '';
  return `<${tag}>${tid ? `#${tid}` : ''}${cls ? `.${cls.split(' ').join('.')}` : ''}${pid ? ` (parent: #${pid})` : ''}`;
}

function updateSelectionUI(rec, targetDesc) {
  el('info-name').textContent = rec ? rec.displayName : '尚未选中';
  el('info-id').textContent = rec ? rec.spec.svgGroupId : '-';
  el('info-source').textContent = rec ? rec.source : '-';
  el('info-layer').textContent = rec ? rec.spec.lineLayerId : '-';
  el('info-structure').textContent = rec ? rec.spec.structureLabel : '-';
  el('info-mode').textContent = state.mode === 'group' ? '方案 1：父级 <g> 直接点击' : '方案 2：克隆底板透明热点';
  el('info-target').textContent = targetDesc || '-';
  el('info-bbox').textContent = rec
    ? `x=${rec.bbox.x.toFixed(2)}, y=${rec.bbox.y.toFixed(2)}, w=${rec.bbox.width.toFixed(2)}, h=${rec.bbox.height.toFixed(2)}`
    : '-';
  el('info-count').textContent = String(state.clickCount);

  document.querySelectorAll('.station-btn').forEach((btn) => {
    btn.classList.toggle('selected', rec && btn.dataset.stationId === rec.spec.svgGroupId);
  });
}

function clearSelection() {
  if (state.selectedId && state.stationRecords.has(state.selectedId)) {
    state.stationRecords.get(state.selectedId).groupEl.classList.remove('proto-group-selected');
  }
  state.selectedId = null;
  if (state.highlightLayer) {
    state.highlightLayer.innerHTML = '';
  }
  updateSelectionUI(null, '-');
  addLog('已清除选中状态');
}

function selectStation(svgGroupId, event) {
  const rec = state.stationRecords.get(svgGroupId);
  if (!rec) {
    return;
  }
  if (state.selectedId && state.stationRecords.has(state.selectedId)) {
    state.stationRecords.get(state.selectedId).groupEl.classList.remove('proto-group-selected');
  }

  state.selectedId = svgGroupId;
  state.clickCount += 1;
  rec.groupEl.classList.add('proto-group-selected');

  // 在顶层叠加醒目高亮框，确保即使放大或被遮挡也能一眼看出选中车站
  state.highlightLayer.innerHTML = '';
  const gb = rec.groupBBox;
  const ring = state.svgDoc.createElementNS(SVG_NS, 'rect');
  ring.setAttribute('x', (gb.x - 4).toFixed(2));
  ring.setAttribute('y', (gb.y - 4).toFixed(2));
  ring.setAttribute('width', (gb.width + 8).toFixed(2));
  ring.setAttribute('height', (gb.height + 8).toFixed(2));
  ring.setAttribute('rx', '4');
  ring.setAttribute('fill', 'none');
  ring.setAttribute('stroke', '#dc2626');
  ring.setAttribute('stroke-width', '2.5');
  state.highlightLayer.appendChild(ring);

  const targetDesc = describeEventTarget(event ? event.target : null);
  updateSelectionUI(rec, targetDesc);
  addLog(`[${state.mode}] 命中 ${rec.displayName} ← ${targetDesc}`);
}

function applyOutlineToggle() {
  if (!state.overlayLayer) {
    return;
  }
  state.overlayLayer.classList.toggle('proto-outline-on', state.showOutline);
  // 方案 1 勾选调试描边时，也在 highlightLayer 外绘制虚线框
  const oldDbg = state.svgDoc.getElementById('proto-group-debug-boxes');
  if (oldDbg) {
    oldDbg.remove();
  }
  if (state.mode === 'group' && state.showOutline) {
    const dbg = state.svgDoc.createElementNS(SVG_NS, 'g');
    dbg.setAttribute('id', 'proto-group-debug-boxes');
    dbg.setAttribute('pointer-events', 'none');
    for (const rec of state.stationRecords.values()) {
      const gb = rec.groupBBox;
      const box = state.svgDoc.createElementNS(SVG_NS, 'rect');
      box.setAttribute('x', gb.x.toFixed(2));
      box.setAttribute('y', gb.y.toFixed(2));
      box.setAttribute('width', gb.width.toFixed(2));
      box.setAttribute('height', gb.height.toFixed(2));
      box.setAttribute('fill', 'none');
      box.setAttribute('stroke', '#ea580c');
      box.setAttribute('stroke-width', '1.2');
      box.setAttribute('stroke-dasharray', '3,2');
      dbg.appendChild(box);
    }
    state.overlayLayer.appendChild(dbg);
  }
}

function applyMode(mode) {
  state.mode = mode;
  el('mode-group').classList.toggle('active', mode === 'group');
  el('mode-hotspot').classList.toggle('active', mode === 'hotspot');
  if (!state.svgDoc || !state.hotspotLayer) {
    return;
  }

  // 清空已有透明热点层，重建当前模式的交互绑定
  state.hotspotLayer.innerHTML = '';

  for (const rec of state.stationRecords.values()) {
    if (mode === 'group') {
      rec.groupEl.classList.remove('proto-group-disabled');
      rec.groupEl.classList.add('proto-interactive-group');
    } else {
      rec.groupEl.classList.remove('proto-interactive-group');
      rec.groupEl.classList.add('proto-group-disabled');

      // 克隆首个白色底板形状作为透明热点，绝对不修改原始底板的 fill
      const clone = rec.plateEl.cloneNode(false);
      clone.removeAttribute('id');
      clone.setAttribute('class', 'proto-hotspot-shape');
      clone.setAttribute('data-target-group-id', rec.spec.svgGroupId);
      clone.setAttribute('role', 'button');
      clone.setAttribute('aria-label', rec.displayName);
      clone.addEventListener('click', (event) => {
        event.stopPropagation();
        selectStation(rec.spec.svgGroupId, event);
      });
      state.hotspotLayer.appendChild(clone);
    }
  }

  applyOutlineToggle();
  if (state.selectedId && state.stationRecords.has(state.selectedId)) {
    updateSelectionUI(state.stationRecords.get(state.selectedId), el('info-target').textContent);
  } else {
    updateSelectionUI(null, '-');
  }
  addLog(`已切换到：${mode === 'group' ? '方案 1（父级 <g> 直接点击）' : '方案 2（克隆底板透明热点）'}`);
}

function initSvgDom() {
  const obj = el('metro-svg-object');
  const svgDoc = obj.contentDocument;
  if (!svgDoc) {
    setStatus('contentDocument 不可访问', 'err');
    addLog('ERROR: 无法读取 object.contentDocument（可能是 file:// 跨域限制）');
    return;
  }
  const svgRoot = svgDoc.documentElement;
  if (!svgRoot || svgRoot.localName !== 'svg') {
    setStatus('SVG 根节点异常', 'err');
    return;
  }

  state.svgDoc = svgDoc;
  state.svgRoot = svgRoot;

  injectRuntimeStyles(svgDoc, svgRoot);
  ensureOverlayLayers(svgDoc, svgRoot);

  state.stationRecords.clear();
  for (const spec of TEST_STATIONS) {
    // 严格使用 getElementById，避免拼接 #中文ID 的 CSS 选择器
    const groupEl = svgDoc.getElementById(spec.svgGroupId);
    if (!groupEl) {
      addLog(`WARN: 未找到 id=${spec.svgGroupId}`);
      continue;
    }
    const plateEl = groupEl.firstElementChild;
    const dataName = groupEl.getAttribute('data-name');
    const displayName = dataName || spec.svgGroupId;
    const source = dataName ? 'data-name' : 'id';
    const bbox = plateEl.getBBox();
    const groupBBox = groupEl.getBBox();

    // 方案 1 监听器只绑定一次；方案 2 会给原组加 pointer-events: none
    groupEl.addEventListener('click', (event) => {
      if (state.mode !== 'group') {
        return;
      }
      event.stopPropagation();
      selectStation(spec.svgGroupId, event);
    });

    state.stationRecords.set(spec.svgGroupId, {
      spec,
      groupEl,
      plateEl,
      displayName,
      source,
      bbox,
      groupBBox,
    });
  }

  // 点击空白处清除选中
  svgRoot.addEventListener('click', () => {
    clearSelection();
  });

  // 供自动化/手动验证读取
  window.__phase0Debug = {
    mode: () => state.mode,
    selectedId: () => state.selectedId,
    clickCount: () => state.clickCount,
    zoomToStation,
    resetViewBox,
    applyMode,
    getStationStats: () => {
      const out = {};
      for (const [id, rec] of state.stationRecords.entries()) {
        out[id] = {
          displayName: rec.displayName,
          source: rec.source,
          plateTag: rec.plateEl.localName,
          plateClass: rec.plateEl.getAttribute('class'),
          plateBBox: {
            x: Number(rec.bbox.x.toFixed(2)),
            y: Number(rec.bbox.y.toFixed(2)),
            width: Number(rec.bbox.width.toFixed(2)),
            height: Number(rec.bbox.height.toFixed(2)),
          },
          groupBBox: {
            x: Number(rec.groupBBox.x.toFixed(2)),
            y: Number(rec.groupBBox.y.toFixed(2)),
            width: Number(rec.groupBBox.width.toFixed(2)),
            height: Number(rec.groupBBox.height.toFixed(2)),
          },
          csvBbox: rec.spec.csvBbox,
        };
      }
      return out;
    },
  };

  renderStationButtons();
  applyMode('group');
  setStatus(`已加载（同源 contentDocument，已绑定 ${state.stationRecords.size} 个测试站）`, 'ok');
  addLog(`SVG 加载成功，viewBox=${svgRoot.getAttribute('viewBox')}`);
}

el('mode-group').addEventListener('click', () => applyMode('group'));
el('mode-hotspot').addEventListener('click', () => applyMode('hotspot'));
el('toggle-outline').addEventListener('change', (e) => {
  state.showOutline = e.target.checked;
  applyOutlineToggle();
});
el('btn-fit').addEventListener('click', resetViewBox);
el('btn-clear').addEventListener('click', clearSelection);

const svgObj = el('metro-svg-object');
svgObj.addEventListener('load', initSvgDom);
// 防止脚本绑定事件前 object 已完成加载
if (svgObj.contentDocument && svgObj.contentDocument.documentElement && svgObj.contentDocument.documentElement.localName === 'svg') {
  initSvgDom();
}
