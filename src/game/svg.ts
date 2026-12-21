const svgUriCache = new Map<string, string>();

export function svgToDataUri(svg: string): string {
  const cached = svgUriCache.get(svg);
  if (cached) return cached;
  const trimmed = svg.trim();
  const normalized = trimmed.includes('xmlns=')
    ? trimmed
    : trimmed.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ');
  const uri = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(normalized)}`;
  svgUriCache.set(svg, uri);
  return uri;
}
