import type { BoundingBox, ViewBox } from '../types/metro';

export const FULL_MAP_VIEWBOX: ViewBox = {
  x: 0,
  y: 0,
  width: 2834.65,
  height: 2125.98,
};

const MIN_VIEWBOX_WIDTH = 120;
const MAX_VIEWBOX_WIDTH = FULL_MAP_VIEWBOX.width * 1.15;
const PAN_MARGIN_RATIO = 0.2;

export function formatViewBox(vb: ViewBox): string {
  return `${vb.x.toFixed(2)} ${vb.y.toFixed(2)} ${vb.width.toFixed(2)} ${vb.height.toFixed(2)}`;
}

export function clampViewBox(vb: ViewBox): ViewBox {
  const aspect = FULL_MAP_VIEWBOX.height / FULL_MAP_VIEWBOX.width;
  const width = Math.min(Math.max(vb.width, MIN_VIEWBOX_WIDTH), MAX_VIEWBOX_WIDTH);
  const height = width * aspect;

  const marginX = FULL_MAP_VIEWBOX.width * PAN_MARGIN_RATIO;
  const marginY = FULL_MAP_VIEWBOX.height * PAN_MARGIN_RATIO;
  const minX = -marginX;
  const maxX = FULL_MAP_VIEWBOX.width - width + marginX;
  const minY = -marginY;
  const maxY = FULL_MAP_VIEWBOX.height - height + marginY;

  const x = minX <= maxX ? Math.min(Math.max(vb.x, minX), maxX) : (FULL_MAP_VIEWBOX.width - width) / 2;
  const y = minY <= maxY ? Math.min(Math.max(vb.y, minY), maxY) : (FULL_MAP_VIEWBOX.height - height) / 2;

  return { x, y, width, height };
}

export function zoomViewBoxAt(
  current: ViewBox,
  scaleFactor: number,
  normX = 0.5,
  normY = 0.5,
): ViewBox {
  const targetWidth = current.width * scaleFactor;
  const aspect = current.height / current.width;
  const clamped = clampViewBox({
    x: current.x,
    y: current.y,
    width: targetWidth,
    height: targetWidth * aspect,
  });

  const anchorX = current.x + current.width * normX;
  const anchorY = current.y + current.height * normY;

  return clampViewBox({
    x: anchorX - clamped.width * normX,
    y: anchorY - clamped.height * normY,
    width: clamped.width,
    height: clamped.height,
  });
}

export function panViewBox(current: ViewBox, deltaX: number, deltaY: number): ViewBox {
  return clampViewBox({
    x: current.x - deltaX,
    y: current.y - deltaY,
    width: current.width,
    height: current.height,
  });
}

export function focusViewBoxOnBBox(bbox: BoundingBox, padding = 140): ViewBox {
  const aspect = FULL_MAP_VIEWBOX.height / FULL_MAP_VIEWBOX.width;
  const centerX = bbox.x + bbox.width / 2;
  const centerY = bbox.y + bbox.height / 2;
  const rawWidth = Math.max(bbox.width + padding * 2, (bbox.height + padding * 2) / aspect);
  const width = Math.min(Math.max(rawWidth, 260), FULL_MAP_VIEWBOX.width);
  const height = width * aspect;

  return clampViewBox({
    x: centerX - width / 2,
    y: centerY - height / 2,
    width,
    height,
  });
}

export function getZoomPercent(current: ViewBox): number {
  return Math.round((FULL_MAP_VIEWBOX.width / current.width) * 100);
}
