# Phase 1 Interactive Map Website

## 1. Objective

Initialize the formal frontend project and implement the first usable version of the Xi'an Metro station-emblem website.

The goal is a functional static exhibition website, not a complete transit-planning system.

Read the existing `AGENTS.md` and Phase 0 report before implementation. Respect all previously confirmed decisions.

Use **Vite + React + TypeScript**.

## 2. Core Requirements

### A. Interactive Metro Map

- Load the original SVG without modifying or overwriting it.
- Prefer the Phase 0 verified approach: `<object type="image/svg+xml">` with same-origin `contentDocument`.
- Bind click events to station parent `<g>` elements.
- Implement selected-station highlighting without destroying original logo colors.
- Support zoom, pan, and reset-to-full-map.
- Test that station clicks still work after zooming and panning.

You may evaluate `react-zoom-pan-pinch` for map navigation. Adopt it only if integration is straightforward. Do not introduce competing libraries.

### B. Station Information

Support all confirmed interactive elements:

- 248 metro stations, including Interchange elements.
- 18 Line_YB stations.
- 6 NOTE transport-hub icons.

Clicking an element should update a dedicated information panel.

Display available information such as:

- Station or hub name.
- Associated metro line(s), where applicable.
- Original station-emblem image.

Use the 248 existing JPG images in `assets/source/image/`.

Do not guess image-to-station mappings. Resolve deterministic filename mappings automatically and report ambiguous or missing matches.

### C. Search

Provide a simple Chinese-name search field.

Selecting a search result should select the corresponding station and bring it into the visible map area.

### D. Project Structure

Keep the implementation simple and modular.

Separate:

- Map rendering and interaction.
- Station information display.
- Search.
- Station data and SVG element mapping.
- General application layout.

Use stable ASCII `stationId` values in JSON, separate from original SVG IDs and Chinese display names.

Avoid placing large amounts of station data directly inside React components.

## 3. Scope Restrictions

This phase does NOT include:

- Dijkstra or other route-planning algorithms.
- Fare calculation.
- Backend services or databases.
- User accounts or authentication.
- Timetable or real-time transit information.
- Multi-stop route planning.
- Large UI frameworks or unnecessary dependencies.

Do not add features beyond the stated requirements without justification.

Do not fabricate station descriptions, line relationships, image mappings, or other factual data.

Where information is unavailable, use a reasonable visual fallback and document the missing data.

## 4. Engineering Requirements

- Preserve the original SVG and source images.
- Preserve existing project-level rules and documentation.
- Keep dependencies minimal.
- Handle SVG loading errors and event-listener cleanup correctly.
- Keep the SVG document and React application synchronized without unnecessary direct DOM manipulation.
- Ensure the website works through a local HTTP development server.
- Use responsive but uncomplicated CSS.

Implement only the simplest architecture that satisfies the requirements.

## 5. Testing and Acceptance

Verify:

1. The project starts successfully with the development command.
2. Production build completes successfully.
3. All 248 metro stations, 18 YB stations, and 6 transport-hub elements are correctly mapped.
4. Representative Rect, Circle, custom Path, nested Group, and irregular SVG structures work.
5. Clicking a station updates its information panel and highlights the correct SVG group.
6. Search selects the correct station.
7. Zooming, panning, and reset work correctly.
8. Station interaction still works after map transformations.
9. No duplicated event listeners or obvious browser-console errors occur.

Clearly distinguish automated mapping checks from manually tested visual interactions. Do not claim that every station has been visually inspected unless this has actually been done.

## 6. Deliverables

Provide:

- Complete runnable frontend source code.
- Structured station data and SVG mapping.
- Updated README with installation and startup instructions.
- `phase-1-implementation-report.md`, containing:
  - Implemented features.
  - Architecture and dependency decisions.
  - Actual commands and test results.
  - Unresolved data mappings.
  - Known limitations and recommended next steps.

Stop after completing Phase 1. Do not automatically proceed to route planning or fare calculation.