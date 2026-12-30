import type { StationRecord } from '../types/metro';

const CATEGORY_RANK: Record<StationRecord['category'], number> = {
  metro: 0,
  yunba: 1,
  hub: 2,
};

export function searchStations(
  stations: StationRecord[],
  rawQuery: string,
  limit = 12,
): StationRecord[] {
  const query = rawQuery.trim().toLowerCase();
  if (!query) {
    return [];
  }

  const scored: Array<{ station: StationRecord; score: number }> = [];

  for (const station of stations) {
    const name = station.displayName.toLowerCase();
    const id = station.stationId.toLowerCase();

    let score = -1;
    if (name === query) {
      score = 0;
    } else if (name.startsWith(query)) {
      score = 1;
    } else if (name.includes(query)) {
      score = 2;
    } else if (id.includes(query)) {
      score = 3;
    }

    if (score >= 0) {
      scored.push({
        station,
        score: score * 10 + CATEGORY_RANK[station.category],
      });
    }
  }

  scored.sort((a, b) => {
    if (a.score !== b.score) {
      return a.score - b.score;
    }
    return a.station.displayName.localeCompare(b.station.displayName, 'zh-CN');
  });

  return scored.slice(0, limit).map((item) => item.station);
}
