import { useCallback, useMemo, useState } from 'react';
import linesData from './data/lines.json';
import stationsData from './data/stations.json';
import type { LineInfo, StationRecord } from './types/metro';
import { MetroMap } from './components/MetroMap';
import type { FocusRequest } from './components/MetroMap';
import { SearchBar } from './components/SearchBar';
import { StationInfoPanel } from './components/StationInfoPanel';

const lines = linesData as LineInfo[];
const stations = stationsData as StationRecord[];

export function App() {
  const [selectedStation, setSelectedStation] = useState<StationRecord | null>(null);
  const [focusRequest, setFocusRequest] = useState<FocusRequest | null>(null);

  const linesById = useMemo(() => {
    return new Map(lines.map((line) => [line.lineId, line]));
  }, []);

  const counts = useMemo(() => {
    return stations.reduce(
      (acc, station) => {
        acc[station.category] += 1;
        return acc;
      },
      { metro: 0, yunba: 0, hub: 0 },
    );
  }, []);

  const requestFocus = useCallback((station: StationRecord) => {
    setFocusRequest((prev) => ({
      stationId: station.stationId,
      seq: (prev?.seq ?? 0) + 1,
    }));
  }, []);

  const handleSearchSelect = useCallback(
    (station: StationRecord) => {
      setSelectedStation(station);
      requestFocus(station);
    },
    [requestFocus],
  );

  const handleClear = useCallback(() => {
    setSelectedStation(null);
  }, []);

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="brand">
          <h1 className="brand-title">西安轨道交通 · 一站一徽</h1>
          <span className="brand-subtitle">Phase 1 静态交互展示版（非官方个人作品）</span>
        </div>
        <SearchBar stations={stations} linesById={linesById} onSelect={handleSearchSelect} />
      </header>

      <main className="app-main">
        <MetroMap
          stations={stations}
          selectedStationId={selectedStation?.stationId ?? null}
          focusRequest={focusRequest}
          onSelectStation={setSelectedStation}
        />
        <StationInfoPanel
          station={selectedStation}
          linesById={linesById}
          counts={counts}
          onLocate={requestFocus}
          onClear={handleClear}
        />
      </main>
    </div>
  );
}
