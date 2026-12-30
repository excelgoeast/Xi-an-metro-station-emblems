import { useMemo, useState } from 'react';
import type { KeyboardEvent } from 'react';
import type { LineInfo, StationRecord } from '../types/metro';
import { searchStations } from '../utils/search';

interface SearchBarProps {
  stations: StationRecord[];
  linesById: Map<string, LineInfo>;
  onSelect: (station: StationRecord) => void;
}

const CATEGORY_TEXT: Record<StationRecord['category'], string> = {
  metro: '地铁',
  yunba: '云巴',
  hub: '枢纽',
};

export function SearchBar({ stations, linesById, onSelect }: SearchBarProps) {
  const [query, setQuery] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);

  const results = useMemo(() => searchStations(stations, query, 12), [stations, query]);

  const handleChoose = (station: StationRecord) => {
    setQuery(station.displayName);
    setIsOpen(false);
    setActiveIndex(0);
    onSelect(station);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (!isOpen || results.length === 0) {
      return;
    }
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveIndex((prev) => (prev + 1) % results.length);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((prev) => (prev - 1 + results.length) % results.length);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const target = results[activeIndex] ?? results[0];
      if (target) {
        handleChoose(target);
      }
    } else if (event.key === 'Escape') {
      setIsOpen(false);
    }
  };

  return (
    <div className="search-box">
      <div className="search-input-wrap">
        <input
          id="station-search-input"
          className="search-input"
          type="search"
          value={query}
          placeholder="搜索车站 / 云巴 / 枢纽（如：小寨、延平门、机场）"
          aria-label="搜索车站、云巴或交通枢纽"
          aria-expanded={isOpen && results.length > 0}
          aria-controls="station-search-results"
          autoComplete="off"
          onFocus={() => setIsOpen(true)}
          onBlur={() => {
            window.setTimeout(() => setIsOpen(false), 150);
          }}
          onChange={(event) => {
            setQuery(event.target.value);
            setIsOpen(true);
            setActiveIndex(0);
          }}
          onKeyDown={handleKeyDown}
        />
        {query && (
          <button
            type="button"
            className="search-clear-btn"
            aria-label="清空搜索"
            onClick={() => {
              setQuery('');
              setIsOpen(false);
              setActiveIndex(0);
            }}
          >
            ×
          </button>
        )}
      </div>

      {isOpen && query.trim() !== '' && (
        <ul
          id="station-search-results"
          className="search-results"
          role="listbox"
          aria-label="搜索结果"
        >
          {results.length === 0 ? (
            <li className="search-empty">未找到匹配站点，请尝试其他中文名称</li>
          ) : (
            results.map((station, index) => {
              const firstLine = station.lines[0] ? linesById.get(station.lines[0]) : undefined;
              return (
                <li key={station.stationId} role="option" aria-selected={index === activeIndex}>
                  <button
                    type="button"
                    className={`search-result-btn ${index === activeIndex ? 'is-active' : ''}`}
                    onMouseDown={(event) => {
                      event.preventDefault();
                      handleChoose(station);
                    }}
                  >
                    <span className="search-result-name">{station.displayName}</span>
                    <span className="search-result-meta">
                      {firstLine && (
                        <span
                          className="line-dot"
                          style={{ backgroundColor: firstLine.color }}
                          aria-hidden="true"
                        />
                      )}
                      <span>{CATEGORY_TEXT[station.category]}</span>
                      {station.isInterchange && station.category === 'metro' && (
                        <span className="tag-inline">换乘</span>
                      )}
                    </span>
                  </button>
                </li>
              );
            })
          )}
        </ul>
      )}
    </div>
  );
}
