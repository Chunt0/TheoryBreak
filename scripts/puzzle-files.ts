// The two kinds of puzzle file an agent writes (see content/puzzles/AUTHORING.md):
//   content/puzzles/redraw/<id>.json  diagrams and a formula card for a puzzle from the wiki
//   content/puzzles/new/<id>.json     a whole new puzzle
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import type { Diagram } from '../src/client/geometry/diagram';

export interface Formula { name: string; tex: string; note?: string }
export interface RedrawFile { diagram?: Diagram; figures?: Record<string, Diagram>; formulas?: Formula[] }
export type { NewPuzzle } from '../src/puzzles/render';
import type { NewPuzzle } from '../src/puzzles/render';
type Raw = { page: string; src: string };

const slug = (s: string) => s.toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
let rawCache: Raw[] | null = null;
const raw = () => (rawCache ??= (JSON.parse(readFileSync('content/puzzles/raw.json', 'utf8')) as { puzzles: Raw[] }).puzzles);

export function loadPuzzleFile(id: string): { kind: 'redraw' | 'new'; data: Partial<NewPuzzle> & RedrawFile; mainImage?: string } | null {
  for (const kind of ['redraw', 'new'] as const) {
    const fn = `content/puzzles/${kind}/${id}.json`;
    if (!existsSync(fn)) continue;
    const data = JSON.parse(readFileSync(fn, 'utf8')) as Partial<NewPuzzle> & RedrawFile;
    const r = raw().find((p) => slug(p.page) === id);
    const mainImage = r ? /\[\[([^\]|:]+)\.(?:png|jpe?g|gif|webp):pic\]\]/i.exec(r.src)?.[1] : undefined;
    return { kind, data, mainImage };
  }
  return null;
}

export const listFiles = (kind: 'redraw' | 'new'): string[] =>
  existsSync(`content/puzzles/${kind}`) ? readdirSync(`content/puzzles/${kind}`).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5)) : [];
