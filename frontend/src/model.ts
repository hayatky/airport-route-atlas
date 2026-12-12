export interface Package {
  ID: string;
  Code: string;
  Geo: string[] | null;
  Status: string;
  Group: string;
  Name: string;
  Title: string;
  Source: string;
  Author: string;
  Toggle: string;
  Path: string;
  Version: string;
  XML: string;
  Reason: string;
}
export interface Strip {
  Length: number;
  Width: number;
  Source: string;
  File: string;
}
export interface Report {
  Root: string;
  Total: number;
  Items: Package[];
  Strips: Record<string, Strip[]>;
  Warnings: string[];
}
export interface Airport {
  code: string;
  geo: string[];
  pos: [number, number];
  items: Package[];
  strips: Strip[];
}
export interface Route {
  a: Airport;
  b: Airport;
  nm: number;
  minutes: number;
  delta: number;
}
export const presets = [
  [390, 21, 0],
  [440, 26, 0],
  [485, 36, 0],
  [270, 18, 1100],
  [115, 10, 500],
];
export const defaults = () => [
  [0, 0],
  [1500, 30],
  [2000, 30],
  [2600, 40],
];
export const active = (i: Package) => i.Status === "導入";
export const installed = (a: Airport) =>
  a.items.some((i) => active(i) && i.Group !== "部分改修");
export const duplicate = (a: Airport) => a.items.filter(active).length > 1;
export const valid = (t: number[][]) =>
  Array.isArray(t) &&
  t.length === 4 &&
  t.every(
    (r, j) =>
      Array.isArray(r) &&
      r.length === 2 &&
      r.every(
        (n, k) =>
          Number.isInteger(n) &&
          n <= (k ? 300 : 9000) &&
          (j ? n > 0 && n >= t[j - 1][k] : n === 0),
      ),
  );
export function airports(r: Report, only: boolean) {
  const index = new Map<string, Airport>();
  for (const i of r.Items) {
    if (!i.Geo || !i.Code) continue;
    if (!index.has(i.Code)) {
      const strips = (r.Strips[i.Code] || [])
        .filter((s) => !only || s.Source === "BGL")
        .sort((a, b) => b.Length - a.Length || b.Width - a.Width);
      index.set(i.Code, {
        code: i.Code,
        geo: i.Geo,
        pos: [+i.Geo[1], +i.Geo[2]],
        items: [],
        strips,
      });
    }
    index.get(i.Code)!.items.push(i);
  }
  const rank = (i: Package) =>
    Number(active(i)) * 4 +
    (i.Group === "外部" ? 2 : i.Group === "ストア等" ? 1 : 0);
  for (const a of index.values()) a.items.sort((a, b) => rank(b) - rank(a));
  return [...index.values()].sort(
    (a, b) =>
      Number(b.geo[3] === "JP") - Number(a.geo[3] === "JP") ||
      a.code.localeCompare(b.code),
  );
}
export const match = (a: Airport, [l, w]: number[], min = 0) =>
  a.strips.find((s) => s.Length >= Math.max(l, min) && s.Width >= w);
export const fits = (a: Airport, t: number[], min = 0) =>
  (!t[0] && !t[1] && !min) || !!match(a, t, min);
export const region = (a: Airport, v: string) =>
  !v ||
  a.geo[8] === v ||
  (v === "EA" && ["JP", "CN", "TW", "HK", "KR", "MO"].includes(a.geo[3])) ||
  v === "#" + a.geo[3];
export function nauticalMiles([y, x]: number[], [v, u]: number[]) {
  const d = Math.PI / 180,
    h =
      Math.sin(((v - y) * d) / 2) ** 2 +
      Math.cos(y * d) * Math.cos(v * d) * Math.sin(((u - x) * d) / 2) ** 2;
  return ((2 * 6371000) / 1852) * Math.asin(Math.min(1, Math.sqrt(h)));
}
export function rankRoutes(
  pool: Airport[],
  start: string,
  area: string,
  target: number,
  speed: number,
  extra: number,
) {
  const valid = pool.filter((a) => !["closed", "heliport"].includes(a.geo[5]));
  const dest = valid.filter((a) => region(a, area)),
    out: Route[] = [];
  for (const a of start ? valid.filter((a) => a.code === start) : dest)
    for (const b of dest) {
      if (start ? a.code === b.code : a.code >= b.code) continue;
      const nm = nauticalMiles(a.pos, b.pos);
      if (nm < 10) continue;
      const minutes = Math.round(((nm * 1.08) / speed) * 60 + extra);
      out.push({ a, b, nm: Math.round(nm), minutes, delta: minutes - target });
    }
  return out.sort((a, b) => Math.abs(a.delta) - Math.abs(b.delta)).slice(0, 40);
}
