# Personal Xi'an Metro Map Webpage

## Project Context

This is an unofficial, personal "toy project." Its core component is a vector map of Xi'an Metro station emblems, created by the project author using Adobe Illustrator. The primary objective of the website is to faithfully render this map, with plans to incrementally add features such as station interactivity, station information, and route/fare lookup. Development priorities are as follows:

1. Preserve the visual fidelity of the original map and the author’s creative control.
2. Ensure data accuracy and clear provenance; explicitly label any unknown information—do not fabricate data.
3. Implement simple, verifiable features first, then expand the architecture.
4. Keep the codebase accessible and maintainable for undergraduate-level beginners.
5. Avoid unnecessary engineering complexity.

## Scope and Permissions

Unless the user explicitly authorizes moving to subsequent stages, the following restrictions apply:

- Do not initialize formal web applications (e.g., setting up Vite, React, or TypeScript projects) without authorization.
- Do not implement a full-scale website (e.g., route planning, fare calculation, backend services, databases, user accounts, or web APIs) without authorization.
- Do not unilaterally expand the scope of tasks for any given phase.
- Do not install new dependencies for the sake of convenience. If a new dependency is truly necessary, first explain its purpose, potential alternatives, and impact, and await user approval.

## Protection of Source Files

The original SVG file provided by the project author serves as the authoritative visual source and must be treated as a read-only asset. Location: `assets/source/xian-metro-station-emblems.svg`.

Rules:

- No script may overwrite, modify in-place, reformat, compress, or re-export this source file. If needed, tell the users how and what to modify (manually in Adobe Illustrator).
- All analytical outputs, diagnostic visualizations, or test versions must be saved to separate directories, such as `docs/phase-0/`, `prototype/`, or `generated/`.
- If events, styles, or diagnostic strokes need to be added to the SVG, they must be applied to the DOM in memory or to a derived copy; the original source file must remain untouched.
- Do not use SVGO or similar tools to rewrite the SVG (as compression, cleanup, or optimization processes may alter IDs, grouping, path order, styles, transformations, or Adobe Illustrator metadata) without user approval. Preserve the SVG’s `viewBox`, coordinate relationships, grouping hierarchy, rendering order, and `transform` semantics.
- Do not convert the SVG into a PNG to serve as the primary interactive map.

## SVG Processing Rules

An SVG is an XML document, not a simple text template. When processing, use an XML parser or the browser’s SVG DOM; do not rely on fragile regular expressions for bulk tag replacement. Please note the following:

- Elements may reside within an SVG XML namespace.
- The `<g>` element acts as a grouping container; a parent group may simultaneously contain placeholder shapes, station logos, and paths representing station names.
- `id` attributes exported from Illustrator may contain Chinese characters, punctuation, or automatically appended suffixes (e.g., `-2`, `-3`). Do not assume that an `id` always corresponds exactly to the official station name.
- If an element includes a `data-name` attribute, it may serve as a candidate for the display name; however, the original `id` must still be retained to identify and locate the SVG element.
- When using CSS selectors to target IDs containing Chinese characters or special symbols, ensure proper escaping. Prefer using the DOM method `getElementById()` rather than concatenating unescaped `#id` selectors.
- Do not assume that an element’s local coordinates are equivalent to the coordinates of the SVG root canvas. When calculating bounding boxes or generating overlays, you must account for any `transform` attributes applied to ancestor elements.
- Do not infer actual geographic distances or transit mileage based solely on the visual spacing between graphical elements on the map.

Preliminary observations regarding the current version’s structure are documented in `docs/phase-0/STARTUP-PROMPT.md`. These serve as points for review and verification; they are not definitive conclusions that can be accepted without validation.

## Data Boundaries

The objects displayed on the map and the network nodes used in future routing algorithms are distinct concepts and must be modeled separately.

- A single physical station may belong to multiple lines. The display data should maintain a stable identity for each physical station and record the lines to which it belongs.
- SVG element IDs should be used solely for locating elements within the source graphic; they must not serve as permanent primary keys for future operational data.
- Future application data should utilize stable, easily maintainable ASCII-based `stationId` values (e.g., `xiaozhai`), while preserving mappings to the original `svgElementId`, `lineId`, etc.
- Transfer stations should not be incorrectly modeled as multiple physical stations simply because they belong to multiple lines.
- Any separate `Interchange` layer within the SVG must be reviewed individually. Do not automatically register duplicate graphical elements found therein as new, distinct stations without visual verification.
- Layers with structures that differ from standard station-icon groupings—such as `Line_YB`—must be categorized separately; they should not be subjected to the same identification rules applied to standard station icons.
- For data such as distances, travel times, fares, and operational status, both the source and the date of verification must be recorded. Missing data should be explicitly marked as "unknown" rather than filled in with estimated values.

## Code Style

The following standards apply to all formal code developed in subsequent phases:

- Favor clear, direct implementations. Avoid creating abstraction layers for requirements that do not yet exist.
- Use English for filenames, variable names, and function names; use Chinese for user-facing station names, descriptions, and project documentation.
- Use `camelCase` for JavaScript/TypeScript variables and functions; `PascalCase` for React components and types; and `kebab-case` for CSS classes.
- Use UTF-8 encoding for JSON files, with `camelCase` for field names; do not include comments within JSON files.
- Use 2-space indentation, include semicolons, and prefer single quotes for strings. If an existing formatting configuration is in place, adhere to it.
- Enable strict type checking in TypeScript and avoid the use of `any`. If `any` is strictly necessary, provide a justification and limit its scope as much as possible. - Components should maintain a single responsibility. Keep data processing, algorithmic logic, and UI presentation separate.
- Avoid scattering business logic throughout JSX; algorithmic functions should, as much as possible, be pure functions that can be tested independently.
- Do not hardcode large datasets—such as site, route, or fare information—directly into components.
- Do not introduce global state management libraries unless the actual complexity of the project demonstrates that local component state is insufficient.
- Do not introduce additional UI frameworks, animation libraries, or toolchains solely for the sake of achieving a uniform style.
- Use comments to explain the "why" and any non-obvious constraints; do not simply restate what the code itself already expresses.
- Avoid writing useless placeholder functions, dead code, redundant configurations, or overly generalized utility functions.

## Testing and Evidence of Delivery

Every stage must be verified through actual execution; "code that looks correct" is not a substitute for verified runtime results. Delivery reports must, at a minimum, include:

- The specific commands executed;
- The tests run and their corresponding results;
- The methods and browser environments used for verification (where applicable);
- Any parts that could not be verified, along with the reasons why;
- Known issues, data gaps, and prerequisites for the next stage.

Do not fabricate terminal output, screenshots, test-pass records, or browser verification results. If the code cannot be run, state this clearly and provide reproducible steps for manual verification.

## File, Git, and Operational Safety

- Before beginning work, check the current directory, file structure, and `git status` (if exists).
- Do not overwrite or delete existing user files; always check whether a target path already exists before writing to it.
- Do not perform destructive operations such as `git reset --hard`, `git clean`, forced checkouts, or bulk deletions.
- Do not commit, push, create remote repositories, or modify Git history automatically. Ask users first.
- Do not scan user files outside the project directory, and do not traverse the entire disk in search of assets.
- Do not alter the user’s original Illustrator files or their filenames.
- Reports should be concise and verifiable, prioritizing conclusions, evidence, risks, and items requiring user decisions; avoid lengthy self-evaluations.
## Collaborating with the User

Users want to understand the underlying key technologies through out the establishment. For significant implementation details, provide a brief explanation covering:

1. The problems being solved;
2. The rationale behind the chosen implementation;
3. The source of key data;
4. Elements that the user might need to modify in the future;
5. How to verify that the implementation remains functional.

Avoid turning every line of code into a tutorial. Refrain from cluttering the current phase with unsolicited "best practices" or features intended for the future.

## Recommended Technical Approach

The recommended initial technical approach is as follows:

- Vite + React + TypeScript;
- Raw SVG files for map assets;
- Separate JSON data for stations, lines, edges, and fare rules;
- Purely front-end-based calculations (no back-end or database);
- Decisions regarding the addition of further dependencies should be made on a case-by-case basis, driven by actual requirements.

This serves only as a guide for future development, do not treat it as the approach actually applied. 
