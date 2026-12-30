export type StationCategory = 'metro' | 'yunba' | 'hub';

export type LinesStatus =
  | 'verified-from-svg'
  | 'verified-by-author'
  | 'not-applicable';

export type HubType = 'rail' | 'airport';

export interface LineInfo {
  lineId: string;
  svgLayerId: string;
  displayName: string;
  shortLabel: string;
  color: string;
  systemType: 'metro' | 'yunba';
  fareNote: string | null;
}

export interface BoundingBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface StationRecord {
  stationId: string;
  svgElementId: string;
  svgContainer: string;
  displayName: string;
  category: StationCategory;
  isInterchange: boolean;
  lines: string[];
  linesStatus: LinesStatus;
  linesVerifiedDate: string | null;
  transferNote: string | null;
  hubType: HubType | null;
  plateTag: 'rect' | 'path' | 'circle' | 'none';
  hasNameLogoSubgroups: boolean;
  bbox: BoundingBox;
  imagePath: string | null;
  sourceImageFile: string | null;
}

export interface ViewBox {
  x: number;
  y: number;
  width: number;
  height: number;
}
