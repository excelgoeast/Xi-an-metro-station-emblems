/**
 * Prefix public/ static asset paths with Vite's configured `base` URL so the
 * site works both at domain root (`/`) and under a GitHub Pages subpath
 * (`/Xi-an-metro-station-emblems/`).
 */
export function resolvePublicUrl(assetPath: string): string {
  const normalized = assetPath.replace(/^\/+/, '');
  return `${import.meta.env.BASE_URL}${normalized}`;
}
