import { useCallback, useEffect, useRef, useState } from 'react';
import type { StationRecord, ViewBox } from '../types/metro';
import {
  FULL_MAP_VIEWBOX,
  focusViewBoxOnBBox,
  formatViewBox,
  getZoomPercent,
  panViewBox,
  zoomViewBoxAt,
} from '../utils/viewBox';

import { resolvePublicUrl } from '../utils/assetUrl';

const SVG_NS = 'http://www.w3.org/2000/svg';
const MAP_SVG_URL = resolvePublicUrl('map/xian-metro-station-emblems.svg?v=20261223');
const DRAG_THRESHOLD_PX = 5;

export interface FocusRequest {
  stationId: string;
  seq: number;
}

interface MetroMapProps {
  stations: StationRecord[];
  selectedStationId: string | null;
  focusRequest: FocusRequest | null;
  onSelectStation: (station: StationRecord | null) => void;
}

interface DragState {
  startX: number;
  startY: number;
  startViewBox: ViewBox;
  moved: boolean;
}

export function MetroMap({
  stations,
  selectedStationId,
  focusRequest,
  onSelectStation,
}: MetroMapProps) {
  const objectRef = useRef<HTMLObjectElement | null>(null);
  const svgDocRef = useRef<Document | null>(null);
  const svgRootRef = useRef<SVGSVGElement | null>(null);
  const highlightLayerRef = useRef<SVGGElement | null>(null);
  const groupElementsRef = useRef<Map<string, SVGGElement>>(new Map());
  const viewBoxRef = useRef<ViewBox>(FULL_MAP_VIEWBOX);
  const dragRef = useRef<DragState | null>(null);
  const suppressNextClickRef = useRef(false);
  const onSelectRef = useRef(onSelectStation);
  const lastSelectedIdRef = useRef<string | null>(null);

  const [loadStatus, setLoadStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [zoomPercent, setZoomPercent] = useState(100);
  const [isDragging, setIsDragging] = useState(false);
  const [missingIds, setMissingIds] = useState<string[]>([]);
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    onSelectRef.current = onSelectStation;
  }, [onSelectStation]);

  const applyViewBox = useCallback((next: ViewBox) => {
    viewBoxRef.current = next;
    if (svgRootRef.current) {
      svgRootRef.current.setAttribute('viewBox', formatViewBox(next));
    }
    setZoomPercent(getZoomPercent(next));
  }, []);

  const handleZoomStep = useCallback(
    (factor: number) => {
      applyViewBox(zoomViewBoxAt(viewBoxRef.current, factor, 0.5, 0.5));
    },
    [applyViewBox],
  );

  const handleResetView = useCallback(() => {
    applyViewBox(FULL_MAP_VIEWBOX);
  }, [applyViewBox]);

  const updateHighlight = useCallback(
    (stationId: string | null) => {
      const svgDoc = svgDocRef.current;
      const highlightLayer = highlightLayerRef.current;
      const groupMap = groupElementsRef.current;

      if (lastSelectedIdRef.current) {
        const prevEl = groupMap.get(lastSelectedIdRef.current);
        prevEl?.classList.remove('map-station-selected');
      }
      if (highlightLayer) {
        highlightLayer.innerHTML = '';
      }

      lastSelectedIdRef.current = stationId;
      if (!stationId || !svgDoc || !highlightLayer) {
        return;
      }

      const groupEl = groupMap.get(stationId);
      const record = stations.find((item) => item.stationId === stationId);
      if (!groupEl || !record) {
        return;
      }

      groupEl.classList.add('map-station-selected');

      let box = record.bbox;
      try {
        const live = groupEl.getBBox();
        if (live.width > 0 && live.height > 0) {
          box = { x: live.x, y: live.y, width: live.width, height: live.height };
        }
      } catch {
        // Fallback to precomputed root SVG bbox when getBBox fails.
      }

      const pad = record.category === 'yunba' ? 4 : 5;
      const ring = svgDoc.createElementNS(SVG_NS, 'rect');
      ring.setAttribute('x', (box.x - pad).toFixed(2));
      ring.setAttribute('y', (box.y - pad).toFixed(2));
      ring.setAttribute('width', (box.width + pad * 2).toFixed(2));
      ring.setAttribute('height', (box.height + pad * 2).toFixed(2));
      ring.setAttribute('rx', record.category === 'yunba' ? '6' : '7');
      ring.setAttribute('fill', '#ef4444');
      ring.setAttribute('fill-opacity', '0.08');
      ring.setAttribute('stroke', '#dc2626');
      ring.setAttribute('stroke-width', record.category === 'yunba' ? '2.2' : '3');
      highlightLayer.appendChild(ring);
    },
    [stations],
  );

  // Sync selection highlight whenever React state changes.
  useEffect(() => {
    if (loadStatus === 'ready') {
      updateHighlight(selectedStationId);
    }
  }, [loadStatus, selectedStationId, updateHighlight]);

  // Smoothly focus camera when user selects a search result or clicks "定位".
  useEffect(() => {
    if (!focusRequest || loadStatus !== 'ready') {
      return;
    }
    const record = stations.find((item) => item.stationId === focusRequest.stationId);
    if (!record) {
      return;
    }
    const groupEl = groupElementsRef.current.get(record.stationId);
    let targetBox = record.bbox;
    if (groupEl) {
      try {
        const live = groupEl.getBBox();
        if (live.width > 0 && live.height > 0) {
          targetBox = { x: live.x, y: live.y, width: live.width, height: live.height };
        }
      } catch {
        // Fallback to JSON bbox.
      }
    }
    const padding = record.category === 'yunba' ? 110 : 150;
    applyViewBox(focusViewBoxOnBBox(targetBox, padding));
  }, [applyViewBox, focusRequest, loadStatus, stations]);

  // Wire up same-origin SVG DOM listeners with full cleanup.
  useEffect(() => {
    const obj = objectRef.current;
    if (!obj) {
      return;
    }

    let disposed = false;
    const cleanups: Array<() => void> = [];

    const clearBindings = () => {
      while (cleanups.length > 0) {
        const fn = cleanups.pop();
        fn?.();
      }
      groupElementsRef.current.clear();
      highlightLayerRef.current = null;
      svgDocRef.current = null;
      svgRootRef.current = null;
    };

    const initializeSvg = () => {
      if (disposed) {
        return;
      }
      clearBindings();

      let svgDoc: Document | null = null;
      try {
        svgDoc = obj.contentDocument;
      } catch {
        setLoadStatus('error');
        setErrorMessage('无法访问 SVG 文档（请确保通过本地 HTTP 服务打开页面）。');
        return;
      }

      if (!svgDoc || !svgDoc.documentElement || svgDoc.documentElement.localName !== 'svg') {
        setLoadStatus('error');
        setErrorMessage('加载的地图文件不是有效的 SVG 文档。');
        return;
      }

      const svgRoot = svgDoc.documentElement as unknown as SVGSVGElement;
      svgDocRef.current = svgDoc;
      svgRootRef.current = svgRoot;
      svgRoot.setAttribute('viewBox', formatViewBox(viewBoxRef.current));
      svgRoot.style.touchAction = 'none';
      svgRoot.style.userSelect = 'none';

      // Inject lightweight runtime styles without modifying original logo colors.
      const existingStyle = svgDoc.getElementById('app-runtime-style');
      existingStyle?.remove();
      const styleEl = svgDoc.createElementNS(SVG_NS, 'style');
      styleEl.setAttribute('id', 'app-runtime-style');
      styleEl.textContent = `
        svg {
          cursor: grab;
        }
        svg.is-panning {
          cursor: grabbing;
        }
        .map-station-group {
          cursor: pointer;
          pointer-events: bounding-box;
        }
        .map-station-group:hover {
          filter: drop-shadow(0 0 2.5px rgba(2, 132, 199, 0.9));
        }
        .map-station-selected {
          filter: drop-shadow(0 0 3px rgba(220, 38, 38, 0.95));
        }
      `;
      svgRoot.appendChild(styleEl);
      cleanups.push(() => styleEl.remove());

      const existingOverlay = svgDoc.getElementById('runtime-highlight-layer');
      existingOverlay?.remove();
      const highlightLayer = svgDoc.createElementNS(SVG_NS, 'g');
      highlightLayer.setAttribute('id', 'runtime-highlight-layer');
      highlightLayer.setAttribute('pointer-events', 'none');
      svgRoot.appendChild(highlightLayer);
      highlightLayerRef.current = highlightLayer;
      cleanups.push(() => highlightLayer.remove());

      const missing: string[] = [];
      const groupMap = groupElementsRef.current;

      for (const station of stations) {
        const element = svgDoc.getElementById(station.svgElementId);
        if (!element) {
          missing.push(`${station.stationId}:${station.svgElementId}`);
          continue;
        }
        const groupEl = element as unknown as SVGGElement;
        groupEl.classList.add('map-station-group');
        groupEl.setAttribute('data-station-id', station.stationId);
        groupMap.set(station.stationId, groupEl);

        const handleStationClick = (event: Event) => {
          event.stopPropagation();
          if (suppressNextClickRef.current) {
            suppressNextClickRef.current = false;
            return;
          }
          onSelectRef.current(station);
        };

        groupEl.addEventListener('click', handleStationClick);
        cleanups.push(() => {
          groupEl.removeEventListener('click', handleStationClick);
          groupEl.classList.remove('map-station-group', 'map-station-selected');
        });
      }

      const handleBlankClick = () => {
        if (suppressNextClickRef.current) {
          suppressNextClickRef.current = false;
          return;
        }
        onSelectRef.current(null);
      };
      svgRoot.addEventListener('click', handleBlankClick);
      cleanups.push(() => svgRoot.removeEventListener('click', handleBlankClick));

      const handleWheel = (event: WheelEvent) => {
        event.preventDefault();
        const rect = obj.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) {
          return;
        }
        const normX = Math.min(Math.max(event.clientX / rect.width, 0), 1);
        const normY = Math.min(Math.max(event.clientY / rect.height, 0), 1);
        const factor = event.deltaY < 0 ? 0.82 : 1.22;
        applyViewBox(zoomViewBoxAt(viewBoxRef.current, factor, normX, normY));
      };
      svgRoot.addEventListener('wheel', handleWheel, { passive: false });
      cleanups.push(() => svgRoot.removeEventListener('wheel', handleWheel));

      const handlePointerDown = (event: PointerEvent) => {
        if (event.button !== 0) {
          return;
        }
        suppressNextClickRef.current = false;
        dragRef.current = {
          startX: event.screenX,
          startY: event.screenY,
          startViewBox: viewBoxRef.current,
          moved: false,
        };
      };

      const handlePointerMove = (event: PointerEvent) => {
        const drag = dragRef.current;
        if (!drag) {
          return;
        }
        const dxScreen = event.screenX - drag.startX;
        const dyScreen = event.screenY - drag.startY;
        if (!drag.moved && Math.hypot(dxScreen, dyScreen) < DRAG_THRESHOLD_PX) {
          return;
        }
        if (!drag.moved) {
          drag.moved = true;
          svgRoot.classList.add('is-panning');
          setIsDragging(true);
        }

        const rect = obj.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) {
          return;
        }
        // Account for preserveAspectRatio="xMidYMid meet" scaling.
        const scaleX = drag.startViewBox.width / rect.width;
        const scaleY = drag.startViewBox.height / rect.height;
        const unitsPerPx = Math.max(scaleX, scaleY);
        applyViewBox(panViewBox(drag.startViewBox, dxScreen * unitsPerPx, dyScreen * unitsPerPx));
      };

      const finishDrag = () => {
        const drag = dragRef.current;
        if (!drag) {
          return;
        }
        if (drag.moved) {
          suppressNextClickRef.current = true;
          window.setTimeout(() => {
            suppressNextClickRef.current = false;
          }, 80);
        }
        dragRef.current = null;
        svgRoot.classList.remove('is-panning');
        setIsDragging(false);
      };

      svgRoot.addEventListener('pointerdown', handlePointerDown);
      svgRoot.addEventListener('pointermove', handlePointerMove);
      svgRoot.addEventListener('pointerup', finishDrag);
      svgRoot.addEventListener('pointercancel', finishDrag);
      window.addEventListener('pointerup', finishDrag);

      cleanups.push(() => {
        svgRoot.removeEventListener('pointerdown', handlePointerDown);
        svgRoot.removeEventListener('pointermove', handlePointerMove);
        svgRoot.removeEventListener('pointerup', finishDrag);
        svgRoot.removeEventListener('pointercancel', finishDrag);
        window.removeEventListener('pointerup', finishDrag);
      });

      setMissingIds(missing);
      setLoadStatus('ready');
      setErrorMessage(null);
      updateHighlight(lastSelectedIdRef.current);
    };

    const handleLoad = () => {
      initializeSvg();
    };
    const handleError = () => {
      if (!disposed) {
        setLoadStatus('error');
        setErrorMessage('地图 SVG 加载失败，请检查文件路径和本地 HTTP 服务是否正常运行。');
      }
    };

    obj.addEventListener('load', handleLoad);
    obj.addEventListener('error', handleError);

    if (obj.contentDocument?.documentElement?.localName === 'svg') {
      initializeSvg();
    }

    return () => {
      disposed = true;
      obj.removeEventListener('load', handleLoad);
      obj.removeEventListener('error', handleError);
      clearBindings();
    };
  }, [applyViewBox, reloadToken, stations, updateHighlight]);

  return (
    <section className={`map-viewport ${isDragging ? 'is-panning' : ''}`} aria-label="交互式地铁站徽地图">
      <div className="map-controls" role="toolbar" aria-label="地图缩放与重置控制">
        <button
          type="button"
          className="map-ctrl-btn"
          aria-label="放大地图"
          onClick={() => handleZoomStep(0.75)}
          disabled={loadStatus !== 'ready'}
        >
          +
        </button>
        <span className="map-zoom-label" aria-live="polite">
          {zoomPercent}%
        </span>
        <button
          type="button"
          className="map-ctrl-btn"
          aria-label="缩小地图"
          onClick={() => handleZoomStep(1.33)}
          disabled={loadStatus !== 'ready'}
        >
          −
        </button>
        <button
          type="button"
          className="map-ctrl-btn map-ctrl-reset"
          onClick={handleResetView}
          disabled={loadStatus !== 'ready'}
        >
          重置全图
        </button>
      </div>

      {loadStatus === 'loading' && (
        <div className="map-status-overlay">正在加载西安地铁站徽矢量图（约 4.3 MB）…</div>
      )}

      {loadStatus === 'error' && (
        <div className="map-status-overlay is-error">
          <p>{errorMessage}</p>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              setLoadStatus('loading');
              setReloadToken((prev) => prev + 1);
            }}
          >
            重试加载
          </button>
        </div>
      )}

      {loadStatus === 'ready' && missingIds.length > 0 && (
        <div className="map-warning-banner">
          警告：有 {missingIds.length} 个映射元素未在 SVG 中找到，请核查控制台或数据文件。
        </div>
      )}

      <object
        key={reloadToken}
        ref={objectRef}
        className="metro-svg-object"
        type="image/svg+xml"
        data={MAP_SVG_URL}
        aria-label="西安轨道交通一站一徽矢量地图"
      >
        当前浏览器不支持通过 object 加载 SVG，请使用现代桌面浏览器并通过本地 HTTP 服务访问。
      </object>
    </section>
  );
}
