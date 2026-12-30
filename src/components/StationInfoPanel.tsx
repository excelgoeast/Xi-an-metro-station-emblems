import { useEffect, useState } from 'react';
import type { LineInfo, StationRecord } from '../types/metro';
import { resolvePublicUrl } from '../utils/assetUrl';

interface StationInfoPanelProps {
  station: StationRecord | null;
  linesById: Map<string, LineInfo>;
  counts: { metro: number; yunba: number; hub: number };
  onLocate: (station: StationRecord) => void;
  onClear: () => void;
}

const CATEGORY_LABELS: Record<StationRecord['category'], string> = {
  metro: '西安地铁站',
  yunba: '高新云巴站',
  hub: '交通枢纽图标',
};

const HUB_LABELS: Record<NonNullable<StationRecord['hubType']>, string> = {
  rail: '国铁枢纽',
  airport: '机场航站楼',
};

const LINES_STATUS_LABELS: Record<StationRecord['linesStatus'], string> = {
  'verified-from-svg': '源 SVG 图层核验',
  'verified-by-author': '作者提供核验',
  'not-applicable': '不适用',
};

// Choose dark text on light line colors (e.g., Line 5 / Line 8 / Line_YB) for readability.
function getReadableTextColor(hexColor: string): string {
  const hex = hexColor.replace('#', '');
  if (hex.length !== 6) {
    return '#ffffff';
  }
  const r = Number.parseInt(hex.slice(0, 2), 16);
  const g = Number.parseInt(hex.slice(2, 4), 16);
  const b = Number.parseInt(hex.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.62 ? '#0f172a' : '#ffffff';
}

export function StationInfoPanel({
  station,
  linesById,
  counts,
  onLocate,
  onClear,
}: StationInfoPanelProps) {
  const [imageError, setImageError] = useState(false);

  useEffect(() => {
    setImageError(false);
  }, [station?.stationId]);

  if (!station) {
    return (
      <aside className="info-panel" aria-label="站点信息面板">
        <div className="info-empty">
          <h2 className="info-empty-title">点击地图上的站点查看详情</h2>
          <p className="info-empty-desc">
            支持滚轮缩放、拖拽平移，也可以通过顶部搜索框快速定位站点。
          </p>
          <div className="stats-grid">
            <div className="stat-card">
              <span className="stat-value">{counts.metro}</span>
              <span className="stat-label">地铁站徽</span>
            </div>
            <div className="stat-card">
              <span className="stat-value">{counts.yunba}</span>
              <span className="stat-label">高新云巴</span>
            </div>
            <div className="stat-card">
              <span className="stat-value">{counts.hub}</span>
              <span className="stat-label">交通枢纽</span>
            </div>
          </div>
          <p className="info-footnote">
            说明：本页仅作静态展示与交互体验，暂不包含路线规划、票价计算或时刻表查询。全部 40 座换乘/接驳站的线路归属已由作者核验补齐；高新云巴独立计费。
          </p>
        </div>
      </aside>
    );
  }

  const resolvedLines = station.lines
    .map((lineId) => linesById.get(lineId))
    .filter((item): item is LineInfo => Boolean(item));

  return (
    <aside className="info-panel" aria-label="站点信息面板">
      <div className="info-header">
        <div className="info-badges">
          <span className={`category-badge category-${station.category}`}>
            {CATEGORY_LABELS[station.category]}
          </span>
          {station.hubType && (
            <span className="category-badge category-neutral">{HUB_LABELS[station.hubType]}</span>
          )}
          {station.isInterchange && station.category === 'metro' && (
            <span className="category-badge category-interchange">换乘站</span>
          )}
        </div>
        <h2 className="info-title">{station.displayName}</h2>
      </div>

      <div className="info-actions">
        <button type="button" className="btn btn-primary" onClick={() => onLocate(station)}>
          定位到地图中心
        </button>
        <button type="button" className="btn" onClick={onClear}>
          清除选中
        </button>
      </div>

      <section className="info-section">
        <h3 className="info-section-title">关联线路</h3>
        {resolvedLines.length === 0 ? (
          <p className="info-muted">该图标为外部交通枢纽，不直接归属单条地铁线路。</p>
        ) : (
          <div className="line-chip-list">
            {resolvedLines.map((line) => {
              const textColor = getReadableTextColor(line.color);
              return (
                <span
                  key={line.lineId}
                  className="line-chip"
                  style={{
                    backgroundColor: line.color,
                    color: textColor,
                    textShadow: textColor === '#ffffff' ? '0 1px 2px rgba(15, 23, 42, 0.35)' : 'none',
                  }}
                >
                  {line.displayName}
                </span>
              );
            })}
          </div>
        )}
        {station.transferNote && <p className="info-note">{station.transferNote}</p>}
      </section>

      <section className="info-section">
        <h3 className="info-section-title">原始站徽图片</h3>
        {station.imagePath && !imageError ? (
          <figure className="emblem-figure">
            <img
              className="emblem-image"
              src={resolvePublicUrl(station.imagePath)}
              alt={`${station.displayName} 站徽原图`}
              loading="lazy"
              onError={() => setImageError(true)}
            />
          </figure>
        ) : (
          <div className="emblem-fallback">
            {station.category === 'metro'
              ? '暂无法加载该站点原始 JPG 图片'
              : '该类型元素（云巴 / 交通枢纽）暂无独立站徽原图'}
          </div>
        )}
      </section>

      <details className="info-meta">
        <summary>技术定位与溯源信息</summary>
        <dl className="meta-list">
          <dt>stationId</dt>
          <dd>{station.stationId}</dd>
          <dt>SVG 元素 ID</dt>
          <dd>{station.svgElementId}</dd>
          <dt>SVG 所在图层</dt>
          <dd>{station.svgContainer}</dd>
          <dt>底板类型</dt>
          <dd>{station.plateTag}</dd>
          <dt>线路核验</dt>
          <dd>
            {LINES_STATUS_LABELS[station.linesStatus]}
            {station.linesVerifiedDate ? `（${station.linesVerifiedDate}）` : ''}
          </dd>
          {station.sourceImageFile && (
            <>
              <dt>原图来源</dt>
              <dd>{station.sourceImageFile}</dd>
            </>
          )}
        </dl>
      </details>
    </aside>
  );
}
