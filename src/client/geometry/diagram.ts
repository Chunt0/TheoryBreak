// Geometry diagrams as data, drawn to SVG. Coordinates are in "puzzle units" with y pointing UP
// (ordinary maths axes); the renderer scales and flips them. Colours are names, mapped to CSS
// classes (dg-*) so a diagram follows the app's theme. Used for the puzzle diagrams, the labelled
// solution figures, and puzzles an agent writes. The full format is in content/puzzles/AUTHORING.md.

export type XY = [number, number];
/** A named point from `points`, or literal coordinates. */
export type Pt = string | XY;
export type Colour = 'red' | 'orange' | 'yellow' | 'green' | 'teal' | 'blue' | 'purple' | 'pink' | 'grey' | 'white' | 'none';
export type Stroke = 'solid' | 'thin' | 'bold' | 'dash' | 'dot' | 'none';
/** Arc direction for path arcs: anticlockwise (the maths default) or clockwise. */
export type Dir = 'ccw' | 'cw';
export type PathCmd = ['M', Pt] | ['L', Pt] | ['A', Pt, Pt] | ['A', Pt, Pt, Dir] | ['Z'];

interface Paint {
  fill?: Colour;
  stroke?: Stroke;
  /** Keep only the part inside all of these shapes. */
  clip?: Shape[];
  /** Remove the parts inside any of these shapes. */
  cut?: Shape[];
}
export type Shape =
  | ({ poly: Pt[] } & Paint)
  | ({ circle: Pt; r: number } & Paint)
  | ({ sector: Pt; r: number; from: number; to: number } & Paint)
  | ({ segment: Pt; r: number; from: number; to: number } & Paint)
  | ({ path: PathCmd[] } & Paint);
export type Item =
  | Shape
  | { line: Pt[]; stroke?: Stroke; arrow?: 'end' | 'both' }
  | { arc: Pt; r: number; from: number; to: number; stroke?: Stroke }
  | { label: string; at: Pt; pos?: Pos; size?: 's' | 'm' | 'l'; colour?: Colour }
  | { dim: [Pt, Pt]; text: string; side?: 'left' | 'right'; offset?: number }
  | { angle: [Pt, Pt, Pt]; right?: boolean; label?: string; fill?: Colour; r?: number }
  | { ticks: [Pt, Pt]; n?: number }
  | { dot: Pt; colour?: Colour };
export type Pos = 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w' | 'nw' | 'c';

export interface Diagram {
  points?: Record<string, XY>;
  items: Item[];
}

const COLOURS: Colour[] = ['red', 'orange', 'yellow', 'green', 'teal', 'blue', 'purple', 'pink', 'grey', 'white', 'none'];
const STROKES: Stroke[] = ['solid', 'thin', 'bold', 'dash', 'dot', 'none'];
const SIZE = 360; // the longer side of the drawing, in SVG units
const PAD = 34;

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const f = (n: number) => (Math.round(n * 100) / 100).toString();
const rad = (deg: number) => (deg * Math.PI) / 180;
const isShape = (it: Item): it is Shape => 'poly' in it || 'circle' in it || 'sector' in it || 'segment' in it || 'path' in it;

/** Problems with a diagram (unknown points, bad colours, NaN…); empty when it can be drawn. */
export function validateDiagram(d: unknown): string[] {
  const errs: string[] = [];
  if (!d || typeof d !== 'object' || !Array.isArray((d as Diagram).items)) return ['diagram needs an "items" array'];
  const dg = d as Diagram;
  const pts = dg.points ?? {};
  for (const [k, v] of Object.entries(pts)) if (!Array.isArray(v) || v.length !== 2 || !v.every(Number.isFinite)) errs.push(`point ${k} is not [x, y]`);
  const pt = (p: unknown, where: string) => {
    if (typeof p === 'string') {
      if (!(p in pts)) errs.push(`${where}: unknown point "${p}"`);
    } else if (!Array.isArray(p) || p.length !== 2 || !p.every((n) => Number.isFinite(n))) errs.push(`${where}: bad point ${JSON.stringify(p)}`);
  };
  const num = (n: unknown, where: string) => {
    if (typeof n !== 'number' || !Number.isFinite(n)) errs.push(`${where}: not a number`);
  };
  const paint = (it: Paint, where: string) => {
    if (it.fill !== undefined && !COLOURS.includes(it.fill)) errs.push(`${where}: unknown colour "${it.fill}"`);
    if (it.stroke !== undefined && !STROKES.includes(it.stroke)) errs.push(`${where}: unknown stroke "${it.stroke}"`);
    for (const s of [...(it.clip ?? []), ...(it.cut ?? [])]) shape(s, `${where} clip/cut`);
  };
  const shape = (it: Shape, where: string) => {
    if ('poly' in it) {
      if (!Array.isArray(it.poly) || it.poly.length < 3) errs.push(`${where}: poly needs 3+ points`);
      else it.poly.forEach((p, i) => pt(p, `${where} poly[${i}]`));
    } else if ('circle' in it) {
      pt(it.circle, where);
      num(it.r, `${where} r`);
    } else if ('sector' in it || 'segment' in it) {
      pt('sector' in it ? it.sector : it.segment, where);
      num(it.r, `${where} r`);
      num(it.from, `${where} from`);
      num(it.to, `${where} to`);
    } else if ('path' in it) {
      if (!Array.isArray(it.path) || it.path[0]?.[0] !== 'M') errs.push(`${where}: path must start with ["M", point]`);
      else
        it.path.forEach((c, i) => {
          if (c[0] === 'M' || c[0] === 'L') pt(c[1], `${where} path[${i}]`);
          else if (c[0] === 'A') {
            pt(c[1], `${where} path[${i}] centre`);
            pt(c[2], `${where} path[${i}] end`);
            if (c[3] !== undefined && c[3] !== 'ccw' && c[3] !== 'cw') errs.push(`${where} path[${i}]: direction is "ccw" or "cw"`);
          } else if (c[0] !== 'Z') errs.push(`${where} path[${i}]: unknown command ${JSON.stringify(c[0])}`);
        });
    } else errs.push(`${where}: unknown shape`);
    paint(it, where);
  };
  dg.items.forEach((it, i) => {
    const w = `items[${i}]`;
    if (!it || typeof it !== 'object') return errs.push(`${w}: not an object`);
    if (isShape(it)) shape(it, w);
    else if ('line' in it) {
      if (!Array.isArray(it.line) || it.line.length < 2) errs.push(`${w}: line needs 2+ points`);
      else it.line.forEach((p, j) => pt(p, `${w} line[${j}]`));
    } else if ('arc' in it) {
      pt(it.arc, w);
      num(it.r, `${w} r`);
      num(it.from, `${w} from`);
      num(it.to, `${w} to`);
    } else if ('angle' in it) it.angle?.forEach((p, j) => pt(p, `${w} angle[${j}]`));
    else if ('label' in it && 'at' in it) {
      if (typeof it.label !== 'string') errs.push(`${w}: label must be text`);
      pt(it.at, w);
    } else if ('dim' in it) {
      pt(it.dim?.[0], w);
      pt(it.dim?.[1], w);
    } else if ('ticks' in it) it.ticks?.forEach((p, j) => pt(p, `${w} ticks[${j}]`));
    else if ('dot' in it) pt(it.dot, w);
    else errs.push(`${w}: unknown item (keys: ${Object.keys(it).join(', ')})`);
  });
  return errs;
}

/** Draw a diagram as an SVG string. `title` becomes its accessible name. */
export function renderDiagram(d: Diagram, title = ''): string {
  const pts = d.points ?? {};
  const P = (p: Pt): XY => (typeof p === 'string' ? (pts[p] ?? [0, 0]) : p);

  // bounds of the geometry (labels and dimension lines live in the padding)
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const grow = ([x, y]: XY) => {
    x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
  };
  const growArc = (c: XY, r: number, a: number, b: number) => {
    let e = b;
    while (e < a) e += 360;
    for (let t = a; t <= e; t += 5) grow([c[0] + r * Math.cos(rad(t)), c[1] + r * Math.sin(rad(t))]);
    grow([c[0] + r * Math.cos(rad(e)), c[1] + r * Math.sin(rad(e))]);
  };
  const growShape = (s: Shape) => {
    if (s.clip?.length) return; // clipped shapes lie inside their clip, which is drawn elsewhere
    if ('poly' in s) s.poly.forEach((p) => grow(P(p)));
    else if ('circle' in s) growArc(P(s.circle), s.r, 0, 360);
    else if ('sector' in s) {
      grow(P(s.sector));
      growArc(P(s.sector), s.r, s.from, s.to);
    } else if ('segment' in s) growArc(P(s.segment), s.r, s.from, s.to);
    else if ('path' in s) {
      let cur: XY = [0, 0];
      for (const c of s.path) {
        if (c[0] === 'M' || c[0] === 'L') grow((cur = P(c[1])));
        else if (c[0] === 'A') {
          const ctr = P(c[1]), end = P(c[2]);
          const r = Math.hypot(cur[0] - ctr[0], cur[1] - ctr[1]);
          let a = (Math.atan2(cur[1] - ctr[1], cur[0] - ctr[0]) * 180) / Math.PI;
          let b = (Math.atan2(end[1] - ctr[1], end[0] - ctr[0]) * 180) / Math.PI;
          if (c[3] === 'cw') [a, b] = [b, a];
          growArc(ctr, r, a, b);
          cur = end;
        }
      }
    }
  };
  for (const it of d.items) {
    if (isShape(it)) growShape(it);
    else if ('line' in it) it.line.forEach((p) => grow(P(p)));
    else if ('arc' in it) growArc(P(it.arc), it.r, it.from, it.to);
    else if ('label' in it && 'at' in it) grow(P(it.at));
    else if ('dot' in it) grow(P(it.dot));
    else if ('dim' in it) it.dim.forEach((p) => grow(P(p)));
  }
  if (!Number.isFinite(x0)) { x0 = 0; y0 = 0; x1 = 1; y1 = 1; }
  const S = SIZE / Math.max(x1 - x0, y1 - y0, 1e-9);
  const W = (x1 - x0) * S + 2 * PAD;
  const H = (y1 - y0) * S + 2 * PAD;
  const X = ([x, y]: XY): XY => [PAD + (x - x0) * S, PAD + (y1 - y) * S];
  const Q = (p: Pt) => X(P(p));
  const xy = (p: XY) => `${f(p[0])} ${f(p[1])}`;

  const arcD = (c: XY, r: number, a: number, b: number, move: boolean) => {
    let span = b - a;
    while (span <= 0) span += 360;
    if (span >= 360) span = 359.999;
    const s = X([c[0] + r * Math.cos(rad(a)), c[1] + r * Math.sin(rad(a))]);
    const e = X([c[0] + r * Math.cos(rad(a + span)), c[1] + r * Math.sin(rad(a + span))]);
    return `${move ? `M${xy(s)}` : `L${xy(s)}`} A${f(r * S)} ${f(r * S)} 0 ${span > 180 ? 1 : 0} 0 ${xy(e)}`;
  };
  const shapeD = (s: Shape): string => {
    if ('poly' in s) return `M${s.poly.map((p) => xy(Q(p))).join(' L')} Z`;
    if ('circle' in s) {
      const [cx, cy] = Q(s.circle);
      const r = s.r * S;
      return `M${f(cx - r)} ${f(cy)} a${f(r)} ${f(r)} 0 1 0 ${f(2 * r)} 0 a${f(r)} ${f(r)} 0 1 0 ${f(-2 * r)} 0 Z`;
    }
    if ('sector' in s) return `M${xy(Q(s.sector))} ${arcD(P(s.sector), s.r, s.from, s.to, false)} Z`;
    if ('segment' in s) return `${arcD(P(s.segment), s.r, s.from, s.to, true)} Z`;
    let out = '';
    let cur: XY = [0, 0];
    for (const c of s.path) {
      if (c[0] === 'M') out += `M${xy(Q((cur = P(c[1]))))} `;
      else if (c[0] === 'L') out += `L${xy(Q((cur = P(c[1]))))} `;
      else if (c[0] === 'Z') out += 'Z ';
      else {
        const ctr = P(c[1]), end = P(c[2]);
        const cw = c[3] === 'cw';
        const r = Math.hypot(cur[0] - ctr[0], cur[1] - ctr[1]);
        const a = Math.atan2(cur[1] - ctr[1], cur[0] - ctr[0]);
        const b = Math.atan2(end[1] - ctr[1], end[0] - ctr[0]);
        let span = cw ? a - b : b - a;
        while (span <= 1e-9) span += 2 * Math.PI;
        out += `A${f(r * S)} ${f(r * S)} 0 ${span > Math.PI ? 1 : 0} ${cw ? 1 : 0} ${xy(Q(end))} `;
        cur = end;
      }
    }
    return out.trim();
  };

  let uid = 0;
  const defs: string[] = [];
  const base = `dg${Math.random().toString(36).slice(2, 8)}`;
  const strokeCls = (s: Stroke | undefined, dflt: Stroke) => {
    const k = s ?? dflt;
    return k === 'none' ? 'dg-ns' : `dg-s dg-s-${k}`;
  };
  const paintAttrs = (s: Shape): string => {
    let a = '';
    if (s.clip?.length) {
      // nested clip paths intersect: one per shape
      let parent = '';
      for (const c of s.clip) {
        const id = `${base}c${uid++}`;
        defs.push(`<clipPath id="${id}"${parent ? ` clip-path="url(#${parent})"` : ''}><path d="${shapeD(c)}"/></clipPath>`);
        parent = id;
      }
      a += ` clip-path="url(#${parent})"`;
    }
    if (s.cut?.length) {
      const id = `${base}m${uid++}`;
      defs.push(`<mask id="${id}" maskUnits="userSpaceOnUse" x="0" y="0" width="${f(W)}" height="${f(H)}"><rect width="${f(W)}" height="${f(H)}" fill="#fff"/>${s.cut.map((c) => `<path d="${shapeD(c)}" fill="#000"/>`).join('')}</mask>`);
      a += ` mask="url(#${id})"`;
    }
    return a;
  };

  const body: string[] = [];
  for (const it of d.items) {
    if (isShape(it)) {
      const fill = it.fill && it.fill !== 'none' ? `dg-f-${it.fill}` : 'dg-nf';
      body.push(`<path d="${shapeD(it)}" class="${fill} ${strokeCls(it.stroke, 'solid')}" fill-rule="evenodd"${paintAttrs(it)}/>`);
    } else if ('line' in it) {
      const ps = it.line.map(Q);
      let heads = '';
      const head = (tip: XY, from: XY) => {
        const ang = Math.atan2(tip[1] - from[1], tip[0] - from[0]);
        const l = 9, w = 0.45;
        const a1: XY = [tip[0] - l * Math.cos(ang - w), tip[1] - l * Math.sin(ang - w)];
        const a2: XY = [tip[0] - l * Math.cos(ang + w), tip[1] - l * Math.sin(ang + w)];
        return `<path d="M${xy(a1)} L${xy(tip)} L${xy(a2)}" class="dg-s dg-s-solid dg-nf"/>`;
      };
      if (it.arrow) heads += head(ps[ps.length - 1], ps[ps.length - 2]);
      if (it.arrow === 'both') heads += head(ps[0], ps[1]);
      body.push(`<path d="M${ps.map(xy).join(' L')}" class="dg-nf ${strokeCls(it.stroke, 'solid')}"/>${heads}`);
    } else if ('arc' in it) {
      body.push(`<path d="${arcD(P(it.arc), it.r, it.from, it.to, true)}" class="dg-nf ${strokeCls(it.stroke, 'solid')}"/>`);
    } else if ('ticks' in it) {
      const [a, b] = it.ticks.map(Q);
      const m: XY = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const u: XY = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
      const nrm: XY = [-u[1], u[0]];
      const n = it.n ?? 1;
      let dd = '';
      for (let i = 0; i < n; i++) {
        const o = (i - (n - 1) / 2) * 5;
        const c: XY = [m[0] + u[0] * o, m[1] + u[1] * o];
        dd += `M${xy([c[0] + nrm[0] * 6, c[1] + nrm[1] * 6])} L${xy([c[0] - nrm[0] * 6, c[1] - nrm[1] * 6])} `;
      }
      body.push(`<path d="${dd.trim()}" class="dg-s dg-s-thin dg-nf"/>`);
    } else if ('angle' in it) {
      const [a, v, c] = it.angle.map(Q);
      const ua = Math.atan2(a[1] - v[1], a[0] - v[0]);
      const uc = Math.atan2(c[1] - v[1], c[0] - v[0]);
      let sweep = uc - ua;
      while (sweep <= -Math.PI) sweep += 2 * Math.PI;
      while (sweep > Math.PI) sweep -= 2 * Math.PI;
      const r = it.r ?? (it.right ? 11 : 16);
      const mid = ua + sweep / 2;
      if (it.right) {
        const p1: XY = [v[0] + r * Math.cos(ua), v[1] + r * Math.sin(ua)];
        const p3: XY = [v[0] + r * Math.cos(uc), v[1] + r * Math.sin(uc)];
        const p2: XY = [p1[0] + p3[0] - v[0], p1[1] + p3[1] - v[1]];
        body.push(`<path d="M${xy(p1)} L${xy(p2)} L${xy(p3)}" class="dg-s dg-s-thin dg-nf"/>`);
      } else {
        const p1: XY = [v[0] + r * Math.cos(ua), v[1] + r * Math.sin(ua)];
        const p3: XY = [v[0] + r * Math.cos(ua + sweep), v[1] + r * Math.sin(ua + sweep)];
        const arc = `A${r} ${r} 0 0 ${sweep > 0 ? 1 : 0} ${xy(p3)}`;
        if (it.fill && it.fill !== 'none') body.push(`<path d="M${xy(v)} L${xy(p1)} ${arc} Z" class="dg-f-${it.fill} dg-ns"/>`);
        body.push(`<path d="M${xy(p1)} ${arc}" class="dg-s dg-s-thin dg-nf"/>`);
      }
      if (it.label) {
        const lr = r + 11;
        body.push(text(it.label, [v[0] + lr * Math.cos(mid), v[1] + lr * Math.sin(mid)], 'c', 's'));
      }
    } else if ('dim' in it) {
      const [a, b] = it.dim.map(Q);
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const u: XY = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
      // "left" of a→b as drawn (screen coordinates have y down, so rotate the other way)
      const side = it.side === 'right' ? -1 : 1;
      const nrm: XY = [u[1] * side, -u[0] * side];
      const off = it.offset ?? 18;
      const a2: XY = [a[0] + nrm[0] * off, a[1] + nrm[1] * off];
      const b2: XY = [b[0] + nrm[0] * off, b[1] + nrm[1] * off];
      const head = (tip: XY, dir: XY) => {
        const l = 8, w = 4;
        return `M${xy([tip[0] - dir[0] * l + dir[1] * w, tip[1] - dir[1] * l - dir[0] * w])} L${xy(tip)} L${xy([tip[0] - dir[0] * l - dir[1] * w, tip[1] - dir[1] * l + dir[0] * w])}`;
      };
      body.push(
        `<path d="M${xy(a2)} L${xy(b2)} ${head(b2, u)} ${head(a2, [-u[0], -u[1]])}" class="dg-s dg-s-thin dg-nf"/>` +
          `<path d="M${xy(a)} L${xy([a2[0] + nrm[0] * 4, a2[1] + nrm[1] * 4])} M${xy(b)} L${xy([b2[0] + nrm[0] * 4, b2[1] + nrm[1] * 4])}" class="dg-s dg-s-thin dg-nf dg-ext"/>`,
      );
      body.push(text(it.text, [(a2[0] + b2[0]) / 2, (a2[1] + b2[1]) / 2], 'c', 'm', undefined, true));
    } else if ('dot' in it) {
      const [x, y] = Q(it.dot);
      body.push(`<circle cx="${f(x)}" cy="${f(y)}" r="3.2" class="${it.colour && it.colour !== 'none' ? `dg-f-${it.colour}` : 'dg-ink'}"/>`);
    } else if ('label' in it && 'at' in it) {
      body.push(text(it.label, Q(it.at), it.pos ?? 'c', it.size ?? 'm', it.colour));
    }
  }

  function text(s: string, at: XY, pos: Pos, size: 's' | 'm' | 'l', colour?: Colour, halo = false): string {
    const D = 11;
    const off: Record<Pos, XY> = { n: [0, -D], ne: [D * 0.75, -D * 0.75], e: [D, 0], se: [D * 0.75, D * 0.75], s: [0, D], sw: [-D * 0.75, D * 0.75], w: [-D, 0], nw: [-D * 0.75, -D * 0.75], c: [0, 0] };
    const [dx, dy] = off[pos];
    const anchor = pos.includes('e') ? 'start' : pos.includes('w') ? 'end' : 'middle';
    const baseline = pos === 'c' || pos === 'e' || pos === 'w' ? 'central' : pos.startsWith('n') ? 'auto' : 'hanging';
    // one letter (optionally with a prime or digit) is a name: italic
    const italic = /^[A-Za-z][′'0-9]?$/.test(s);
    const cls = `dg-t dg-t-${size}${italic ? ' dg-it' : ''}${colour && colour !== 'none' ? ` dg-tc-${colour}` : ''}${halo ? ' dg-halo' : ''}`;
    return `<text x="${f(at[0] + dx)}" y="${f(at[1] + dy)}" text-anchor="${anchor}" dominant-baseline="${baseline}" class="${cls}">${esc(s)}</text>`;
  }

  return (
    `<svg class="dg" viewBox="0 0 ${f(W)} ${f(H)}" width="${f(W)}" height="${f(H)}" xmlns="http://www.w3.org/2000/svg" role="img"${title ? ` aria-label="${esc(title)}"` : ' aria-hidden="true"'}>` +
    (defs.length ? `<defs>${defs.join('')}</defs>` : '') +
    body.join('') +
    '</svg>'
  );
}

/** The light theme's diagram colours, for an SVG shown outside the app (previews, exports). */
export const DIAGRAM_LIGHT: Record<string, string> = {
  ink: '#1b1c1f', bg: '#ffffff', red: '#f2777a', orange: '#f9a03f', yellow: '#fbd75b', green: '#5fc490', teal: '#4cc3c0',
  blue: '#6f9cf0', purple: '#ab86e8', pink: '#f08cc4', grey: '#c4c6cc', white: '#ffffff',
};

/** An SVG from renderDiagram with its own stylesheet, so it looks right on its own. */
export function standaloneSvg(svg: string, c: Record<string, string> = DIAGRAM_LIGHT): string {
  const fills = ['red', 'orange', 'yellow', 'green', 'teal', 'blue', 'purple', 'pink', 'grey', 'white']
    .map((k) => `.dg-f-${k}{fill:${c[k]}}.dg-tc-${k}{fill:${c[k]}}`).join('');
  const css =
    `.dg-s{stroke:${c.ink};stroke-linejoin:round;stroke-linecap:round}.dg-s-solid{stroke-width:2.2}.dg-s-thin{stroke-width:1.3}` +
    `.dg-s-bold{stroke-width:3.2}.dg-s-dash{stroke-width:1.8;stroke-dasharray:7 6}.dg-s-dot{stroke-width:2.2;stroke-dasharray:0.1 6}` +
    `.dg-ext{opacity:.45}.dg-ns{stroke:none}.dg-nf{fill:none}.dg-ink{fill:${c.ink}}${fills}` +
    `.dg-t{fill:${c.ink};font-family:Inter,Helvetica,Arial,sans-serif;font-weight:600}.dg-t-s{font-size:12.5px}.dg-t-m{font-size:15px}` +
    `.dg-t-l{font-size:21px;font-weight:700}.dg-it{font-family:'Times New Roman',serif;font-style:italic;font-weight:500;font-size:1.15em}` +
    `.dg-halo{paint-order:stroke;stroke:${c.bg};stroke-width:6px;stroke-linejoin:round}`;
  return svg.replace(/^<svg([^>]*)>/, `<svg$1><style>${css}</style><rect width="100%" height="100%" fill="${c.bg}"/>`);
}
