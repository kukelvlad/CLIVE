/**
 * The Route — map label placement.
 *
 * Labels used to be drawn centred inside the 56px circles. Long names
 * ("Pharmacy", "Post Office") are wider than a circle, and on maps where two
 * nodes are only ~58px apart (Post Office/School, Café/Pharmacy,
 * Post Office/Market) they ran into the neighbouring circle.
 *
 * This places every label *outside* its circle — below or above it — and picks,
 * for each label, the first candidate that does not touch another circle, another
 * label or a connecting line. Multi-word names may be split onto two lines when
 * that avoids a collision. Font stays at 14 (the 55+ floor).
 */

export interface Point {
  x: number;
  y: number;
}
type Rect = { x1: number; y1: number; x2: number; y2: number };

export interface MapLabel {
  id: string;
  lines: string[];
  /** Centre x for each line (textAnchor="middle"). */
  x: number;
  /** Baseline y for each line. */
  ys: number[];
  rect: Rect;
}

export const MAP_LABEL_FONT = 14;
const LINE_H = 17;
const PAD_X = 3;
const PAD_Y = 2;
const GAP = 3;

/** Atkinson Hyperlegible Bold advance widths at 14px (measured from the font file). */
const CHAR_W: Record<string, number> = {
  ' ': 4.5, A: 9.6, B: 9.0, C: 9.4, D: 9.8, E: 8.4, F: 8.0, G: 10.0, H: 9.5, I: 4.6, J: 7.0, K: 9.2, L: 7.5,
  M: 11.8, N: 9.8, O: 10.7, P: 8.8, Q: 10.7, R: 9.3, S: 8.7, T: 8.4, U: 9.6, V: 9.2, W: 13.2, X: 9.0, Y: 8.8,
  Z: 8.4, a: 7.7, b: 8.3, c: 7.3, d: 8.3, e: 7.9, f: 5.1, g: 8.3, h: 8.0, i: 4.4, j: 4.4, k: 7.9, l: 4.4,
  m: 12.4, n: 8.0, o: 8.0, p: 8.3, q: 8.3, r: 5.2, s: 7.5, t: 5.3, u: 8.0, v: 7.4, w: 11.2, x: 7.4, y: 7.3,
  z: 7.0, é: 7.9,
};
function textWidth(s: string): number {
  let w = 0;
  for (const ch of s) w += CHAR_W[ch] ?? 8.5;
  return w;
}

function rectsOverlap(a: Rect, b: Rect): boolean {
  return a.x1 < b.x2 && b.x1 < a.x2 && a.y1 < b.y2 && b.y1 < a.y2;
}
function circleHitsRect(cx: number, cy: number, r: number, rect: Rect): boolean {
  const nx = Math.max(rect.x1, Math.min(cx, rect.x2));
  const ny = Math.max(rect.y1, Math.min(cy, rect.y2));
  return (nx - cx) ** 2 + (ny - cy) ** 2 < r * r;
}
function segmentHitsRect(a: Point, b: Point, rect: Rect): boolean {
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  const n = Math.max(1, Math.ceil(len));
  for (let i = 0; i <= n; i++) {
    const x = a.x + ((b.x - a.x) * i) / n;
    const y = a.y + ((b.y - a.y) * i) / n;
    if (rect.x1 <= x && x <= rect.x2 && rect.y1 <= y && y <= rect.y2) return true;
  }
  return false;
}

export function placeMapLabels(
  nodes: { id: string; n: string; p: Point }[],
  edges: { a: Point; b: Point }[],
  nodeR: number
): MapLabel[] {
  const placed: Rect[] = [];
  const out: MapLabel[] = [];
  const order = [...nodes].sort((u, v) => u.p.x - v.p.x || u.p.y - v.p.y);

  for (const node of order) {
    const { x: cx, y: cy } = node.p;
    const lineOptions: string[][] = [[node.n]];
    if (node.n.includes(' ')) lineOptions.push(node.n.split(' '));

    let best: { cost: number; lines: string[]; rect: Rect } | null = null;
    for (const lines of lineOptions) {
      const w = Math.max(...lines.map(textWidth)) + PAD_X * 2;
      const h = LINE_H * lines.length + PAD_Y * 2;
      const candidates: { base: number; rect: Rect }[] = [
        { base: 0, rect: { x1: cx - w / 2, y1: cy + nodeR + GAP, x2: cx + w / 2, y2: cy + nodeR + GAP + h } },
        { base: 1, rect: { x1: cx - w / 2, y1: cy - nodeR - GAP - h, x2: cx + w / 2, y2: cy - nodeR - GAP } },
        { base: 5, rect: { x1: cx - w / 2, y1: cy + nodeR + GAP + LINE_H, x2: cx + w / 2, y2: cy + nodeR + GAP + LINE_H + h } },
        { base: 6, rect: { x1: cx - w / 2, y1: cy - nodeR - GAP - LINE_H - h, x2: cx + w / 2, y2: cy - nodeR - GAP - LINE_H } },
      ];
      for (const c of candidates) {
        let cost = c.base + (lines.length > 1 ? 2 : 0);
        for (const other of nodes) {
          if (other.id === node.id) continue;
          if (circleHitsRect(other.p.x, other.p.y, nodeR + 2, c.rect)) cost += 100;
        }
        for (const r of placed) if (rectsOverlap(r, c.rect)) cost += 100;
        for (const e of edges) if (segmentHitsRect(e.a, e.b, c.rect)) cost += 10;
        if (!best || cost < best.cost) best = { cost, lines, rect: c.rect };
      }
    }
    const b = best!;
    placed.push(b.rect);
    // Baselines: vertically centre the text block in the rect.
    const blockTop = b.rect.y1 + PAD_Y;
    const ys = b.lines.map((_, i) => blockTop + LINE_H * i + MAP_LABEL_FONT - 1);
    out.push({ id: node.id, lines: b.lines, x: (b.rect.x1 + b.rect.x2) / 2, ys, rect: b.rect });
  }
  return out;
}

/** Bounding box that contains all circles and all labels, with a small margin. */
export function mapViewBox(
  nodes: { p: Point }[],
  labels: MapLabel[],
  nodeR: number,
  fallback: { w: number; h: number }
): { x: number; y: number; w: number; h: number } {
  const xs1 = [0, ...nodes.map((n) => n.p.x - nodeR - 4), ...labels.map((l) => l.rect.x1 - 4)];
  const ys1 = [0, ...nodes.map((n) => n.p.y - nodeR - 4), ...labels.map((l) => l.rect.y1 - 4)];
  const xs2 = [fallback.w, ...nodes.map((n) => n.p.x + nodeR + 4), ...labels.map((l) => l.rect.x2 + 4)];
  const ys2 = [fallback.h, ...nodes.map((n) => n.p.y + nodeR + 4), ...labels.map((l) => l.rect.y2 + 4)];
  const x = Math.min(...xs1);
  const y = Math.min(...ys1);
  return { x, y, w: Math.max(...xs2) - x, h: Math.max(...ys2) - y };
}
