/**
 * Nsoromma, the Adinkra star ("child of the heavens"): eight tapering points
 * around an open ring. Returns an SVG path centred on 0,0; fill it with
 * `fill-rule="evenodd"` so the ring stays open.
 */
export function nsorommaPath(outer: number, inner = outer * 0.42, hole = outer * 0.25): string {
  const at = (radius: number, eighth: number) => {
    const angle = (eighth * Math.PI) / 4 - Math.PI / 2;
    return `${(Math.cos(angle) * radius).toFixed(2)} ${(Math.sin(angle) * radius).toFixed(2)}`;
  };

  let path = `M${at(outer, 0)}`;
  for (let point = 0; point < 8; point++) {
    // Pulling the curve towards the ring gives each point its hollow taper.
    path += `Q${at(inner * 0.98, point + 0.22)} ${at(inner, point + 0.5)}`;
    path += `Q${at(inner * 0.98, point + 0.78)} ${at(outer, point + 1)}`;
  }
  return `${path}ZM${hole} 0A${hole} ${hole} 0 1 0 ${-hole} 0A${hole} ${hole} 0 1 0 ${hole} 0Z`;
}
