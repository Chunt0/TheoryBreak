// Builds src/client/puzzles/data.json from the scraped wiki sources (content/puzzles/raw.json)
// and the technique write-ups (content/puzzles/techniques.md). Math is rendered with KaTeX here,
// so the page only needs KaTeX's stylesheet. Run: bun scripts/puzzles.ts
import { readFileSync, writeFileSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { renderDiagram } from '../src/client/geometry/diagram';
import { makeRenderer } from '../src/puzzles/render';
import { listFiles, loadPuzzleFile, type NewPuzzle, type RedrawFile } from './puzzle-files';

type RawPuzzle = { page: string; name: string; date: string; year: string; src: string; techniques_src: string; solution_src: string };
type Img = { w: number; h: number };

const raw = JSON.parse(readFileSync('content/puzzles/raw.json', 'utf8')) as { puzzles: RawPuzzle[] };
for (const p of raw.puzzles) for (const k of ['src', 'techniques_src', 'solution_src'] as const) p[k] = p[k].replace(/\r\n?/g, '\n');
// typos in the wiki source (unbalanced $ signs) that would garble the math around them
const FIXES: [string, string, string][] = [
  ['a semi-circle and a quarter circle in a quarter circle', 'Since $B is the centre', 'Since $B$ is the centre'],
  ['three regular hexagons and a semi-circle', 'hene is $4.', 'hence is $4$.'],
  ['striped semi-circle', '\\frac{\\sqrt{3}}{2}$ = \\sqrt{3}$', '\\frac{\\sqrt{3}}{2} = \\sqrt{3}$'],
  ['three squares', 'and $5.\n', 'and $5$.\n'],
  ['a square in a square', 'so $x = 15^\\circ$.\n$$\n', 'so $x = 15^\\circ$.\n'],
];
for (const [page, from, to] of FIXES) {
  const p = raw.puzzles.find((x) => x.page === page);
  if (!p || !p.solution_src.includes(from)) console.warn(`fix not applied: ${page}`);
  else p.solution_src = p.solution_src.replace(from, to);
}
// our own write-ups for puzzles the wiki hasn't solved yet
const extra = readFileSync('content/puzzles/extra-solutions.md', 'utf8').replace(/<!--[\s\S]*?-->/g, '');
for (const [, page, body] of extra.matchAll(/^@@ (.+)\n([\s\S]*?)(?=^@@ |(?![\s\S]))/gm)) {
  const p = raw.puzzles.find((x) => x.page.toLowerCase() === page.trim().toLowerCase());
  if (!p) throw new Error(`extra-solutions.md: no puzzle "${page}"`);
  p.solution_src = p.solution_src.replace(/^## Solution by\s*$/gm, '') + '\n\n' + body;
}
const imgs = JSON.parse(readFileSync('content/puzzles/images.json', 'utf8')) as Record<string, Img>;

const R = makeRenderer(readFileSync('content/puzzles/techniques.md', 'utf8'), imgs);
const { techs, techOf, render, formulaCard, checked, unknownLinks, norm } = R;

// ------------------------------------------------------------- puzzles

const slug = (s: string) => s.toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const firstImage = (src: string) => /\[\[([^\]|:]+)\.(?:png|jpe?g|gif|webp):pic\]\]/i.exec(src)?.[1];

const broken: string[] = [];
const puzzles = raw.puzzles.map((p) => {
  const self = p.page;
  const src = p.src;
  const redraw = loadPuzzleFile(slug(p.page));
  // a broken redraw file is skipped (the puzzle keeps its original drawing) rather than stopping the build
  let extraFiles: RedrawFile = {};
  if (redraw?.kind === 'redraw') {
    try {
      extraFiles = checked(slug(p.page), redraw.data);
    } catch (e) {
      broken.push((e as Error).message);
    }
  }
  const figures = extraFiles.figures;
  const title = (/^# (.+)$/m.exec(src)?.[1] ?? p.name).trim();
  const img = firstImage(src);
  const prompt = (/^>\s?(.+(?:\n>.*)*)/m.exec(src)?.[1] ?? '').replace(/^>\s?/gm, '');
  const thread = /\[on (?:twitter|bluesky|x|mastodon)[^\]]*\]\((https?:[^)]+)\)/i.exec(src)?.[1] ?? null;
  // the techniques page lists what the solutions use
  const listed = new Set<string>();
  const uses = new Set<string>();
  for (const line of p.techniques_src.split('\n')) if (/^\s*\*/.test(line)) render(line, { techs: listed, self });
  // solutions: one per "## Solution by …" heading; the restated puzzle at the top is dropped
  const solSrc = p.solution_src
    .replace(/^\[\[!(redirects|include)[^\]]*\]\]\s*$/gm, '')
    .replace(/^# .*$/gm, '')
    .replace(/^\s*\+--\s*\{\s*\.image\s*\}[\s\S]*?^=--\s*$/m, '')
    .replace(/^(Solution (?:by|using|with|via) .+)$/gm, '## $1');
  const parts = solSrc.split(/^(?=## )/m).map((x) => x.trim()).filter(Boolean);
  const solutions = parts
    .map((part) => {
      const h = /^## (.+)\n?/.exec(part);
      const heading = h ? h[1].trim() : 'Solution';
      const body = h ? part.slice(h[0].length).trim() : part;
      const used = new Set<string>();
      const titleHtml = render(heading, { techs: used, self }).replace(/^<p>|<\/p>$/g, '');
      const html = render(body, { techs: used, self, figures });
      for (const u of used) uses.add(u);
      return { title: titleHtml.replace(/^Solution (by|using|with|via)\s*/i, '').replace(/^the /, '') || 'Solution', tech: [...used], html };
    })
    .filter((s) => s.html.replace(/<[^>]+>/g, '').trim().length > 40);
  // anything else written on the puzzle page (e.g. "this problem has no unique answer")
  const note = src
    .replace(/^\[\[!(redirects|include)[^\]]*\]\]\s*$/gm, '')
    .replace(/^#.*$/gm, '').replace(/^_Posted on.*_$/gm, '')
    .replace(/^\s*\+--[\s\S]*?^=--\s*$/gm, '')
    .replace(/^\s*\*.*$/gm, '').replace(/^category:.*$/gm, '').trim();
  const d = img ? imgs[img] : undefined;
  return {
    id: slug(p.page),
    page: p.page,
    title,
    date: p.date,
    year: p.year,
    img: img && d ? { src: `puzzles/img/${encodeURIComponent(img)}.webp`, thumb: `puzzles/img/${encodeURIComponent(img)}.thumb.webp`, w: d.w, h: d.h } : null,
    svg: extraFiles.diagram ? renderDiagram(extraFiles.diagram, title) : null,
    prompt: render(prompt, { self }).replace(/^<p>|<\/p>$/g, ''),
    thread,
    formulas: formulaCard(extraFiles.formulas),
    note: note ? render(note, { self }) : '',
    // the hint names the main techniques; filtering also counts anything a solution leans on
    hint: [...(listed.size ? listed : uses)],
    tech: [...new Set([...listed, ...uses])],
    solutions,
  };
});

// ------------------------------------------------------------- puzzles written by an agent

if (broken.length) console.warn(`${broken.length} redraw file(s) skipped:\n${broken.join('\n')}`);
const made = listFiles('new').map((id) => R.renderNewPuzzle(id, loadPuzzleFile(id)!.data as NewPuzzle));
puzzles.unshift(...(made as unknown as typeof puzzles).sort((a, b) => b.date.localeCompare(a.date)));

// ------------------------------------------------------------- output

const count = new Map<string, number>();
for (const p of puzzles) for (const t of p.tech) count.set(t, (count.get(t) ?? 0) + 1);
const techniques = techs.map((t) => ({
  id: t.id,
  name: t.name,
  group: t.group,
  blurb: t.blurb,
  html: render(t.body, { self: t.name }),
  count: count.get(t.id) ?? 0,
}));
// a light index for the gallery, and one file per puzzle with its solutions
const out = 'src/client/puzzles/index.json';
rmSync('src/client/puzzles/p', { recursive: true, force: true });
rmSync('src/client/puzzles/data.json', { force: true });
mkdirSync('src/client/puzzles/p', { recursive: true });
for (const p of puzzles) writeFileSync(`src/client/puzzles/p/${p.id}.json`, JSON.stringify({ note: p.note, solutions: p.solutions, formulas: p.formulas, answer: (p as { answer?: string }).answer ?? '' }));
writeFileSync(out, JSON.stringify({
  techniques,
  puzzles: puzzles.map(({ note, solutions, formulas, ...p }) => { const { answer: _a, ...rest } = p as typeof p & { answer?: string }; return { ...rest, count: solutions.length, formulas: formulas.length }; }),
}));
const drawn = puzzles.filter((p) => p.svg).length;
console.log(`${drawn} of ${puzzles.length} puzzles redrawn, ${puzzles.filter((p) => p.formulas.length).length} with a formula card, ${made.length} made by an agent`);
const unsolved = puzzles.filter((p) => !p.solutions.length).length;
console.log(`${puzzles.length} puzzles (${unsolved} without a written solution), ${techniques.length} techniques → ${out}`);
if (unknownLinks.size) {
  const top = [...unknownLinks].sort((a, b) => b[1] - a[1]);
  writeFileSync('content/puzzles/unmatched-links.txt', top.map(([k, n]) => `${n}\t${k}`).join('\n'));
  console.log(`${unknownLinks.size} wiki links with no technique (content/puzzles/unmatched-links.txt)`);
}
if (!existsSync('src/client/puzzles/img')) console.warn('no images in src/client/puzzles/img');
